"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { ModificationDictionary } from "@/components/ModificationDictionary";
import { RNACanvas } from "@/components/RNACanvas";
import { RNAInspector } from "@/components/RNAInspector";
import { RNAToolbar } from "@/components/RNAToolbar";
import { filterCurrentAnnotations, getCatalogItem } from "@/lib/biology";
import { createDefaultProject } from "@/lib/defaultProject";
import { exportSvgMarkupToPng } from "@/lib/exportPng";
import { createStandaloneSvgMarkup, getSvgFilename } from "@/lib/exportSvg";
import {
  downloadText,
  parseProjectFile,
  parseTemplateFile,
  serializeFigureData,
  slugifyTitle,
} from "@/lib/projectIO";
import { projectReducer } from "@/lib/projectReducer";
import { getAutoTitle } from "@/lib/projectTitle";
import { RRNA_5_8S_REFERENCE_SEQUENCE } from "@/lib/rrna5_8s";
import { RRNA_5S_REFERENCE_SEQUENCE } from "@/lib/rrna5s";
import { formatSequenceTokens, parseSequenceInput, validateSequenceTokens } from "@/lib/sequence";
import {
  BUILTIN_TEMPLATES,
  getTemplateById,
  remapProjectToTemplate,
  syncProjectToSequence,
} from "@/lib/templates";
import { buildSprinzlTRnaLayout } from "@/lib/sprinzl";
import type {
  RnaLabel,
  RnaNucleotide,
  RnaProject,
  RnaStem,
  RnaTemplate,
  ValidationMessage,
} from "@/lib/types";

const INITIAL_PROJECT = createDefaultProject();
type CanvasMode = "move-bases" | "move-labels" | "edit-bonds";
type SidePanel = "position" | "dictionary";

const REFERENCE_SEQUENCES: Record<string, string> = {
  rrna_5s_secondary_structure: RRNA_5S_REFERENCE_SEQUENCE,
  rrna_5_8s_secondary_structure: RRNA_5_8S_REFERENCE_SEQUENCE,
};

const MODE_HINTS: Record<CanvasMode, string> = {
  "move-bases": "Drag a base to move it. Click a base to edit it.",
  "move-labels": "Drag a label to reposition it.",
  "edit-bonds": "Click two bases to add a pair line. Click a pair line to remove it.",
};
type StemAlignmentGroup = {
  topOrLeft: number[];
  bottomOrRight: number[];
  orientation: "horizontal-arm" | "vertical-arm";
};

function areNeighboringStemPairs(left: RnaStem, right: RnaStem) {
  return Math.abs(left.from - right.from) === 1 && Math.abs(left.to - right.to) === 1;
}

function getStemAlignmentGroup(
  pos: number | null,
  stems: RnaStem[],
  nucleotides: RnaNucleotide[],
): StemAlignmentGroup | null {
  if (pos === null) {
    return null;
  }

  const orderedStems = [...stems].sort((left, right) => left.from - right.from);
  const selectedStemIndex = orderedStems.findIndex((stem) => stem.from === pos || stem.to === pos);

  if (selectedStemIndex === -1) {
    return null;
  }

  let start = selectedStemIndex;
  let end = selectedStemIndex;

  while (start > 0 && areNeighboringStemPairs(orderedStems[start - 1], orderedStems[start])) {
    start -= 1;
  }

  while (
    end < orderedStems.length - 1 &&
    areNeighboringStemPairs(orderedStems[end], orderedStems[end + 1])
  ) {
    end += 1;
  }

  const stemRun = orderedStems.slice(start, end + 1);
  const nucleotideMap = new Map(nucleotides.map((nucleotide) => [nucleotide.pos, nucleotide]));
  const pairedVectors = stemRun
    .map((stem) => {
      const from = nucleotideMap.get(stem.from);
      const to = nucleotideMap.get(stem.to);

      if (!from || !to) {
        return null;
      }

      return {
        dx: Math.abs(to.x - from.x),
        dy: Math.abs(to.y - from.y),
      };
    })
    .filter((vector): vector is { dx: number; dy: number } => Boolean(vector));
  const averageDx =
    pairedVectors.reduce((sum, vector) => sum + vector.dx, 0) / Math.max(1, pairedVectors.length);
  const averageDy =
    pairedVectors.reduce((sum, vector) => sum + vector.dy, 0) / Math.max(1, pairedVectors.length);

  return {
    topOrLeft: stemRun.map((stem) => stem.from),
    bottomOrRight: stemRun.map((stem) => stem.to),
    orientation: averageDx >= averageDy ? "vertical-arm" : "horizontal-arm",
  };
}

function getViewportForProject(project: RnaProject) {
  if (project.nucleotides.length === 0) {
    return {
      zoom: 1,
      center: {
        x: project.settings.canvasWidth / 2,
        y: project.settings.canvasHeight / 2,
      },
    };
  }

  const xs = project.nucleotides.map((nucleotide) => nucleotide.x);
  const ys = project.nucleotides.map((nucleotide) => nucleotide.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padding = project.moleculeType === "tRNA" ? 28 : 84;
  const width = Math.max(240, maxX - minX + padding * 2);
  const height = Math.max(240, maxY - minY + padding * 2);
  const zoom = Math.max(
    0.4,
    Math.min(
      3,
      Math.min(project.settings.canvasWidth / width, project.settings.canvasHeight / height),
    ),
  );

  return {
    zoom,
    center: {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2 + (project.moleculeType === "tRNA" ? 10 : 0),
    },
  };
}

export function RNAEditor() {
  const [project, dispatch] = useReducer(projectReducer, INITIAL_PROJECT);
  const [templates, setTemplates] = useState<RnaTemplate[]>(BUILTIN_TEMPLATES);
  const [sequenceText, setSequenceText] = useState(() =>
    formatSequenceTokens(INITIAL_PROJECT.sequence),
  );
  const [secondaryStructureText, setSecondaryStructureText] = useState("");
  // One notice at a time, shown in the status bar under the canvas.
  const [notice, setNotice] = useState<ValidationMessage | null>(null);
  const setSequenceMessage = setNotice;
  const setEditorMessage = setNotice;
  // The title follows the layout preset until the user types their own.
  const [titleIsAuto, setTitleIsAuto] = useState(true);
  const [sidePanel, setSidePanel] = useState<SidePanel>("position");
  const initialViewport = getViewportForProject(INITIAL_PROJECT);
  const [zoom, setZoom] = useState(initialViewport.zoom);
  const [viewportCenter, setViewportCenter] = useState(initialViewport.center);
  const [canvasMode, setCanvasMode] = useState<CanvasMode>("move-bases");
  const [selectedPos, setSelectedPos] = useState<number | null>(null);
  const [selectedLabelId, setSelectedLabelId] = useState<string | null>(null);
  const [bondStartPos, setBondStartPos] = useState<number | null>(null);
  const [transparentPng, setTransparentPng] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);
  const importMenuRef = useRef<HTMLDetailsElement>(null);

  const selectedNucleotide = useMemo(
    () => project.nucleotides.find((nucleotide) => nucleotide.pos === selectedPos),
    [project.nucleotides, selectedPos],
  );
  const labelsAtPosition = useMemo(
    () => project.labels.filter((label) => label.pos === selectedPos),
    [project.labels, selectedPos],
  );
  const selectedLabel = useMemo(
    () => project.labels.find((label) => label.id === selectedLabelId) ?? labelsAtPosition[0],
    [labelsAtPosition, project.labels, selectedLabelId],
  );

  useEffect(() => {
    setSequenceText(formatSequenceTokens(project.sequence));
  }, [project.sequence]);

  // Confirmations fade out; warnings and errors stay until the next action.
  useEffect(() => {
    if (notice?.level !== "success") {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (labelsAtPosition.length === 0) {
      setSelectedLabelId(null);
      return;
    }

    if (!selectedLabelId || !labelsAtPosition.some((label) => label.id === selectedLabelId)) {
      setSelectedLabelId(labelsAtPosition[0].id);
    }
  }, [labelsAtPosition, selectedLabelId]);

  function getDefaultLabelOffset(pos: number) {
    const existingCount = project.labels.filter((label) => label.pos === pos).length;

    return {
      dx: 34 + existingCount * 28,
      dy: -24 + existingCount * 18,
    };
  }

  function createCanvasLabel(
    pos: number,
    kind: "modification" | "adduct" | "note",
    text: string,
    color?: string,
  ) {
    const offset = getDefaultLabelOffset(pos);
    const id = `${kind}-${pos}-${project.labels.length + 1}-${Date.now()}`;

    dispatch({
      type: "add_label",
      label: {
        id,
        pos,
        kind,
        source: "current_user_input",
        text,
        color: color ?? getCatalogItem(text)?.color ?? "#334155",
        dx: offset.dx,
        dy: offset.dy,
        fontSize: kind === "note" ? 11 : 12,
        fontWeight: 700,
      },
    });
    setSelectedLabelId(id);
  }

  function replaceProject(nextProject: RnaProject) {
    const nextViewport = getViewportForProject(nextProject);
    dispatch({ type: "replace_project", project: nextProject });
    setSequenceText(formatSequenceTokens(nextProject.sequence));
    setSequenceMessage(null);
    setZoom(nextViewport.zoom);
    setViewportCenter(nextViewport.center);
    setSelectedPos((current) =>
      current === null ? null : Math.min(current, nextProject.nucleotides.length),
    );
    setSelectedLabelId(null);
  }

  function handleSequenceChange(value: string) {
    setSequenceText(value);
    const tokens = parseSequenceInput(value);
    const tokenErrors = validateSequenceTokens(tokens);

    if (tokenErrors.length > 0) {
      setSequenceMessage({
        id: "sequence-parse",
        level: "error",
        text: tokenErrors.join(" "),
      });
      return;
    }

    const currentTemplate = getTemplateById(project.templateId, templates);
    if (!currentTemplate) {
      setSequenceMessage({
        id: "sequence-template-missing",
        level: "error",
        text: `Current template "${project.templateId}" is missing.`,
      });
      return;
    }

    const nextProject = syncProjectToSequence(project, tokens, currentTemplate);

    replaceProject(nextProject);
    setSequenceMessage({
      id: "sequence-sync",
      level: "success",
      text: `Sequence updated to ${tokens.length} positions.`,
    });
  }

  function handleTemplateChange(templateId: string) {
    const template = getTemplateById(templateId, templates);

    if (!template) {
      setEditorMessage({
        id: "missing-template",
        level: "error",
        text: `Template "${templateId}" is not available.`,
      });
      return;
    }

    const remapped = remapProjectToTemplate(project, template);
    replaceProject(titleIsAuto ? { ...remapped, title: getAutoTitle(template) } : remapped);
    setEditorMessage({
      id: "template-switch-success",
      level: "success",
      text: `Switched to the ${template.name} layout.`,
    });
  }

  function handleToggleSetting(
    key:
      | "showPositionNumbers"
      | "showOnlyModifiedPositions"
      | "showSprinzlOverlay"
      | "runSprinzlValidation"
      | "showStemLines",
    value: boolean,
  ) {
    const nextProject = {
      ...project,
      settings: {
        ...project.settings,
        [key]: value,
      },
    };
    const shouldRebuildSprinzlTemplate =
      (key === "runSprinzlValidation" || key === "showSprinzlOverlay") &&
      (project.renderMode === "sprinzl_template" || project.renderMode === "sprinzl_validation");

    if (shouldRebuildSprinzlTemplate) {
      const template = getTemplateById(project.templateId, templates);

      if (template) {
        replaceProject(remapProjectToTemplate(nextProject, template));
        return;
      }
    }

    dispatch({ type: "update_setting", key, value });
  }

  async function handleProjectImport(file: File) {
    const text = await file.text();
    const result = parseProjectFile(text);

    if (result.errors.length > 0 || !result.project) {
      setEditorMessage({
        id: "project-import-failed",
        level: "error",
        text: result.errors.join(" "),
      });
      return;
    }

    if (
      result.embeddedTemplate &&
      !templates.some((template) => template.id === result.embeddedTemplate?.id)
    ) {
      setTemplates((current) => [...current, result.embeddedTemplate as RnaTemplate]);
    }

    replaceProject(result.project);
    setTitleIsAuto(false);
    setEditorMessage({
      id: "project-import-success",
      level: "success",
      text: `Imported project "${result.project.title}".`,
    });
  }

  async function handleTemplateImport(file: File) {
    const text = await file.text();
    const result = parseTemplateFile(text);

    if (result.errors.length > 0 || !result.template) {
      setEditorMessage({
        id: "template-import-failed",
        level: "error",
        text: result.errors.join(" "),
      });
      return;
    }

    setTemplates((current) => {
      const withoutOld = current.filter((template) => template.id !== result.template?.id);
      return [...withoutOld, result.template as RnaTemplate];
    });

    setEditorMessage({
      id: "template-import-success",
      level: "success",
      text: `Template "${result.template.name}" is available in the selector.`,
    });
  }

  function handleExportProject() {
    downloadText(
      serializeFigureData(project),
      `${slugifyTitle(project.title)}-figure.json`,
      "application/json",
    );
  }

  function handleExportSvg() {
    if (!svgRef.current) {
      return;
    }

    const markup = createStandaloneSvgMarkup(svgRef.current, project.title);
    downloadText(markup, getSvgFilename(project.title), "image/svg+xml");
  }

  async function handleExportPng() {
    if (!svgRef.current) {
      return;
    }

    try {
      const markup = createStandaloneSvgMarkup(svgRef.current, project.title);
      await exportSvgMarkupToPng(
        markup,
        project.title,
        project.settings.canvasWidth,
        project.settings.canvasHeight,
        transparentPng,
      );
      setEditorMessage({
        id: "png-success",
        level: "success",
        text: "PNG export completed.",
      });
    } catch (error) {
      setEditorMessage({
        id: "png-failure",
        level: "error",
        text: error instanceof Error ? error.message : "PNG export failed.",
      });
    }
  }

  function handleLabelOffsetChange(label: RnaLabel, dx: number, dy: number) {
    dispatch({
      type: "update_label",
      id: label.id,
      patch: { dx, dy },
    });
  }

  function handleBondNodeClick(pos: number) {
    setSelectedPos(pos);

    if (bondStartPos === null || bondStartPos === pos) {
      setBondStartPos(pos);
      return;
    }

    const from = project.nucleotides.find((nucleotide) => nucleotide.pos === bondStartPos);
    const to = project.nucleotides.find((nucleotide) => nucleotide.pos === pos);

    if (!from || !to) {
      setBondStartPos(pos);
      return;
    }

    dispatch({
      type: "add_stem",
      stem: {
        from: from.pos,
        to: to.pos,
        pairStatus: "custom",
      },
    });
    setBondStartPos(null);
  }

  function handleApplySecondaryStructure() {
    if (project.templateId !== "trna_classic") {
      setEditorMessage({
        id: "secondary-structure-nontrna",
        level: "warning",
        text: "Secondary structure import is currently wired for the tRNA Sprinzl layout.",
      });
      return;
    }

    const result = buildSprinzlTRnaLayout(project.sequence, {
      runValidation: project.settings.runSprinzlValidation,
      dotBracket: secondaryStructureText,
    });

    if (result.warnings.some((warning) => warning.startsWith("Dot-bracket") || warning.startsWith("Unmatched") || warning.startsWith("Unsupported"))) {
      setEditorMessage({
        id: "secondary-structure-error",
        level: "error",
        text: result.warnings.join(" "),
      });
      return;
    }

    const renderedNodes = project.settings.showSprinzlOverlay
      ? result.mappedPositions
      : result.mappedPositions.filter((node) => node.status !== "missing");
    const renderedPositions = new Set(renderedNodes.map((node) => node.pos));
    const nextProject: RnaProject = {
      ...project,
      nucleotides: renderedNodes,
      stems: result.stems.filter(
        (stem) => renderedPositions.has(stem.from) && renderedPositions.has(stem.to),
      ),
      labels: filterCurrentAnnotations(project.labels, Math.max(0, ...renderedPositions)).filter(
        (label) => renderedPositions.has(label.pos),
      ),
      mappingWarnings: result.warnings,
      renderMode: result.renderMode,
      unassignedExtraBases: result.unassignedExtraBases,
    };
    const nextViewport = getViewportForProject(nextProject);

    dispatch({ type: "replace_project", project: nextProject });
    setZoom(nextViewport.zoom);
    setViewportCenter(nextViewport.center);
    setEditorMessage({
      id: "secondary-structure-success",
      level: "success",
      text: `Applied ${nextProject.stems.length} tRNA secondary-structure pair lines.`,
    });
  }

  function handleAlignSelectedStem() {
    const group = getStemAlignmentGroup(selectedPos, project.stems, project.nucleotides);

    if (!group) {
      setEditorMessage({
        id: "stem-align-missing",
        level: "warning",
        text: "Select a nucleotide inside an acceptor, D, anticodon, or T stem before aligning.",
      });
      return;
    }

    const nucleotideMap = new Map(
      project.nucleotides.map((nucleotide) => [nucleotide.pos, nucleotide]),
    );
    const selectedGroup = [...group.topOrLeft, ...group.bottomOrRight]
      .map((pos) => nucleotideMap.get(pos))
      .filter((nucleotide): nucleotide is RnaNucleotide => Boolean(nucleotide));

    if (selectedGroup.length < 2) {
      setEditorMessage({
        id: "stem-align-empty",
        level: "warning",
        text: "The selected stem does not have enough visible positions to align.",
      });
      return;
    }

    const xs = selectedGroup.map((nucleotide) => nucleotide.x);
    const ys = selectedGroup.map((nucleotide) => nucleotide.y);
    const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centerY = (Math.min(...ys) + Math.max(...ys)) / 2;
    const step = 40;
    const gap = 80;
    const nextPositions: Array<{ pos: number; x: number; y: number }> = [];

    if (group.orientation === "vertical-arm") {
      const pairCount = Math.max(group.topOrLeft.length, group.bottomOrRight.length);
      const startY = centerY - ((pairCount - 1) * step) / 2;

      group.topOrLeft.forEach((pos, index) => {
        if (!nucleotideMap.has(pos)) {
          return;
        }
        nextPositions.push({
          pos,
          x: Math.round(centerX - gap / 2),
          y: Math.round(startY + index * step),
        });
      });
      group.bottomOrRight.forEach((pos, index) => {
        if (!nucleotideMap.has(pos)) {
          return;
        }
        nextPositions.push({
          pos,
          x: Math.round(centerX + gap / 2),
          y: Math.round(startY + index * step),
        });
      });
    } else {
      const pairCount = Math.max(group.topOrLeft.length, group.bottomOrRight.length);
      const startX = centerX - ((pairCount - 1) * step) / 2;

      group.topOrLeft.forEach((pos, index) => {
        if (!nucleotideMap.has(pos)) {
          return;
        }
        nextPositions.push({
          pos,
          x: Math.round(startX + index * step),
          y: Math.round(centerY - gap / 2),
        });
      });
      group.bottomOrRight.forEach((pos, index) => {
        if (!nucleotideMap.has(pos)) {
          return;
        }
        nextPositions.push({
          pos,
          x: Math.round(startX + index * step),
          y: Math.round(centerY + gap / 2),
        });
      });
    }

    dispatch({ type: "update_nucleotides", nucleotides: nextPositions });
    setEditorMessage({
      id: "stem-align-success",
      level: "success",
      text: "Aligned the selected ladder while keeping its local center in place.",
    });
  }

  const currentTemplate = getTemplateById(project.templateId, templates);
  const autoTitle = currentTemplate ? getAutoTitle(currentTemplate) : "Working layout";
  const referenceSequence = REFERENCE_SEQUENCES[project.templateId];
  const referenceSequenceLength =
    referenceSequence &&
    (project.mappingWarnings?.length ?? 0) > 0 &&
    project.sequence.join("") !== referenceSequence
      ? referenceSequence.length
      : null;
  const sequenceError =
    notice?.level === "error" && notice.id.startsWith("sequence-") ? notice.text : null;
  const selectedPositionLabel = selectedNucleotide
    ? selectedNucleotide.positionLabel ??
      selectedNucleotide.sprinzlLabel ??
      selectedNucleotide.sequenceIndex?.toString() ??
      selectedNucleotide.pos.toString()
    : null;

  function closeImportMenu() {
    if (importMenuRef.current) {
      importMenuRef.current.open = false;
    }
  }

  function handleThemeChange(value: RnaProject["settings"]["theme"]) {
    const isRrnaTemplate =
      project.templateId === "rrna_5s_secondary_structure" ||
      project.templateId === "rrna_5_8s_secondary_structure";
    const crossesBubble = (value === "bubble") !== (project.settings.theme === "bubble");

    // rRNA templates use a different arrangement in the Bubble theme, so
    // entering or leaving it rebuilds the scaffold for the new theme.
    if (isRrnaTemplate && crossesBubble && currentTemplate) {
      replaceProject(
        remapProjectToTemplate(
          { ...project, settings: { ...project.settings, theme: value } },
          currentTemplate,
        ),
      );
      return;
    }

    dispatch({ type: "update_setting", key: "theme", value });
  }

  const statusBar = (
    <div className="statusbar" role="status" aria-live="polite">
      <span className={notice ? `status-message ${notice.level}` : "status-message"}>
        {notice?.text ?? MODE_HINTS[canvasMode]}
      </span>
      <span className="status-meta">
        {selectedNucleotide
          ? `Position ${selectedPositionLabel} · ${selectedNucleotide.modification ?? selectedNucleotide.base}`
          : "No selection"}
      </span>
    </div>
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">
            <path d="M7 21 14 7l7 14" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <circle cx="7" cy="21" r="4.2" className="brand-dot" />
            <circle cx="14" cy="7" r="4.2" className="brand-dot accent" />
            <circle cx="21" cy="21" r="4.2" className="brand-dot" />
          </svg>
          <h1>RNA Layout Tool</h1>
        </div>

        <div className="title-block">
          <input
            className="title-input"
            aria-label="Figure title"
            value={project.title}
            placeholder={autoTitle}
            // Sized to its text so the layout summary sits right after the title.
            style={{ width: `${Math.max((project.title || autoTitle).length, 12) + 3}ch` }}
            onChange={(event) => {
              dispatch({ type: "update_title", title: event.target.value });
              setTitleIsAuto(event.target.value.trim() === "");
            }}
            onBlur={() => {
              if (!project.title.trim()) {
                dispatch({ type: "update_title", title: autoTitle });
                setTitleIsAuto(true);
              }
            }}
          />
          <span className="title-meta">
            {currentTemplate?.name ?? project.templateId} · {project.sequence.length} nt
          </span>
        </div>

        <div className="topbar-actions">
          <details className="menu" ref={importMenuRef}>
            <summary className="button">Import</summary>
            <div className="menu-list">
              <button
                type="button"
                onClick={() => {
                  closeImportMenu();
                  projectInputRef.current?.click();
                }}
              >
                Project JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  closeImportMenu();
                  templateInputRef.current?.click();
                }}
              >
                Template JSON
              </button>
            </div>
          </details>
          <span className="action-label">Export</span>
          <div className="button-group">
            <button type="button" className="button" onClick={handleExportProject}>
              JSON
            </button>
            <button type="button" className="button" onClick={() => void handleExportPng()}>
              PNG
            </button>
            <button type="button" className="button primary" onClick={handleExportSvg}>
              SVG
            </button>
          </div>
        </div>
      </header>

      <div className="workspace">
        <RNAToolbar
          project={project}
          templates={templates}
          sequenceText={sequenceText}
          sequenceError={sequenceError}
          secondaryStructureText={secondaryStructureText}
          transparentPng={transparentPng}
          referenceSequenceLength={referenceSequenceLength}
          onTemplateChange={handleTemplateChange}
          onMoleculeTypeChange={(value) =>
            dispatch({ type: "update_molecule_type", moleculeType: value })
          }
          onSequenceChange={handleSequenceChange}
          onLoadReferenceSequence={() => {
            if (referenceSequence) {
              handleSequenceChange(referenceSequence);
            }
          }}
          onSecondaryStructureChange={setSecondaryStructureText}
          onApplySecondaryStructure={handleApplySecondaryStructure}
          onReapplyLayout={() => {
            if (!currentTemplate) {
              return;
            }
            replaceProject(remapProjectToTemplate(project, currentTemplate));
            setEditorMessage({
              id: "layout-reset",
              level: "success",
              text: `Rebuilt the layout for ${project.sequence.length} positions.`,
            });
          }}
          onToggleSetting={handleToggleSetting}
          onThemeChange={handleThemeChange}
          onFontSettingChange={(key, value) => dispatch({ type: "update_setting", key, value })}
          onTransparentPngChange={setTransparentPng}
          onOpenDictionary={() => setSidePanel("dictionary")}
        />

        <RNACanvas
          project={project}
          svgRef={svgRef}
          zoom={zoom}
          viewportCenter={viewportCenter}
          onZoomChange={setZoom}
          onFit={() => {
            const nextViewport = getViewportForProject(project);
            setZoom(nextViewport.zoom);
            setViewportCenter(nextViewport.center);
          }}
          mode={canvasMode}
          selectedPos={selectedPos}
          statusBar={statusBar}
          onModeChange={setCanvasMode}
          onSelectPos={(pos) => {
            setSelectedPos(pos);
            if (pos === null) {
              setSelectedLabelId(null);
            }
          }}
          onNucleotidePositionChange={(pos, x, y) => {
            dispatch({ type: "update_nucleotide", pos, key: "x", value: x });
            dispatch({ type: "update_nucleotide", pos, key: "y", value: y });
          }}
          onLabelOffsetChange={handleLabelOffsetChange}
          onRemoveLabel={(id) => {
            dispatch({ type: "remove_label_by_id", id });
          }}
          onBondNodeClick={handleBondNodeClick}
          onRemoveStem={(stem) => {
            dispatch({ type: "remove_stem", from: stem.from, to: stem.to });
            if (bondStartPos === stem.from || bondStartPos === stem.to) {
              setBondStartPos(null);
            }
          }}
        />

        <aside className="sidebar sidebar-right" aria-label="Position editor and dictionary">
          <div className="tabs" role="tablist" aria-label="Right panel">
            <button
              type="button"
              role="tab"
              aria-selected={sidePanel === "position"}
              className={sidePanel === "position" ? "tab active" : "tab"}
              onClick={() => setSidePanel("position")}
            >
              Position
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sidePanel === "dictionary"}
              className={sidePanel === "dictionary" ? "tab active" : "tab"}
              onClick={() => setSidePanel("dictionary")}
            >
              Dictionary
            </button>
          </div>

          {sidePanel === "position" ? (
            <RNAInspector
              nucleotide={selectedNucleotide}
              labelsAtPosition={labelsAtPosition}
              selectedLabelId={selectedLabel?.id ?? null}
              totalPositions={project.nucleotides.length}
              onSelectPos={setSelectedPos}
              onSelectLabel={setSelectedLabelId}
              onOpenDictionary={() => setSidePanel("dictionary")}
              onBaseChange={(value) => {
                if (!selectedPos) {
                  return;
                }
                dispatch({ type: "update_nucleotide", pos: selectedPos, key: "base", value });
              }}
              onPositionLabelChange={(value) => {
                if (!selectedPos) {
                  return;
                }
                dispatch({
                  type: "update_nucleotide",
                  pos: selectedPos,
                  key: "positionLabel",
                  value,
                });
              }}
              onCoordinateChange={(key, value) => {
                if (!selectedPos || Number.isNaN(value)) {
                  return;
                }
                dispatch({ type: "update_nucleotide", pos: selectedPos, key, value });
              }}
              onCreateMark={(kind, text, color) => {
                if (!selectedPos) {
                  return;
                }

                if (kind === "modification") {
                  dispatch({ type: "update_nucleotide", pos: selectedPos, key: "base", value: text });
                  return;
                }

                createCanvasLabel(selectedPos, kind, text, color);
              }}
              onUpdateLabel={(id, key, value) => {
                dispatch({ type: "update_label", id, patch: { [key]: value } });
              }}
              onRemoveLabel={(id) => {
                dispatch({ type: "remove_label_by_id", id });
              }}
              onAlignSelectedStem={handleAlignSelectedStem}
              onInsertAfter={() => {
                const anchor = selectedNucleotide ?? project.nucleotides.at(-1);
                if (!anchor) {
                  return;
                }
                dispatch({
                  type: "insert_nucleotide",
                  afterPos: anchor.pos,
                  base: "A",
                  x: anchor.x + 42,
                  y: anchor.y,
                });
                setSelectedPos(anchor.pos + 1);
                setSelectedLabelId(null);
              }}
              onDeletePoint={() => {
                if (!selectedPos) {
                  return;
                }
                dispatch({ type: "delete_nucleotide", pos: selectedPos });
                setSelectedPos((current) => {
                  if (!current) {
                    return null;
                  }
                  return Math.max(1, current - 1);
                });
                setSelectedLabelId(null);
              }}
            />
          ) : (
            <ModificationDictionary
              nucleotides={project.nucleotides}
              selectedNucleotide={selectedNucleotide}
              onSelectPos={setSelectedPos}
              onApply={(token, entry) => {
                if (!selectedPos) {
                  return;
                }
                dispatch({ type: "update_nucleotide", pos: selectedPos, key: "base", value: token });
                setNotice({
                  id: "dictionary-apply",
                  level: "success",
                  text: `Position ${selectedPositionLabel} set to ${entry.symbol}.`,
                });
              }}
            />
          )}
        </aside>
      </div>

      <input
        ref={projectInputRef}
        type="file"
        accept="application/json"
        className="hidden-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void handleProjectImport(file);
          }
          event.target.value = "";
        }}
      />
      <input
        ref={templateInputRef}
        type="file"
        accept="application/json"
        className="hidden-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void handleTemplateImport(file);
          }
          event.target.value = "";
        }}
      />
    </div>
  );
}
