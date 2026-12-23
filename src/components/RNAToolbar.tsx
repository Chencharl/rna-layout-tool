import { useState } from "react";

import { mtTrnaSequenceText } from "@/lib/mtTrna";
import { MT_TRNA_REFERENCES, type MtTrnaReference } from "@/lib/mtTrnaReferences";
import type { RnaProject, RnaTemplate } from "@/lib/types";

type ToggleKey =
  | "showPositionNumbers"
  | "showOnlyModifiedPositions"
  | "showSprinzlOverlay"
  | "runSprinzlValidation"
  | "showStemLines"
  | "showTertiaryPairs";

type RNAToolbarProps = {
  project: RnaProject;
  templates: RnaTemplate[];
  sequenceText: string;
  sequenceError: string | null;
  secondaryStructureText: string;
  transparentPng: boolean;
  /** Length of the built-in reference sequence when the preset has one and the input does not fit. */
  referenceSequenceLength: number | null;
  /** Preset whose reference sequence is the one on the canvas, when that is not the current preset. */
  suggestedTemplate: RnaTemplate | null;
  /** Human mitochondrial tRNA that the sequence on the canvas is, if it is one. */
  mtReference: MtTrnaReference | null;
  onTemplateChange: (value: string) => void;
  onMoleculeTypeChange: (value: RnaProject["moleculeType"]) => void;
  onSequenceChange: (value: string) => void;
  onLoadReferenceSequence: () => void;
  onSecondaryStructureChange: (value: string) => void;
  onApplySecondaryStructure: () => void;
  onReapplyLayout: () => void;
  onToggleSetting: (key: ToggleKey, value: boolean) => void;
  onThemeChange: (value: RnaProject["settings"]["theme"]) => void;
  onFontSettingChange: (key: "nucleotideFontSize" | "numberFontSize", value: number) => void;
  onTransparentPngChange: (value: boolean) => void;
  onOpenDictionary: () => void;
};

const THEMES: Array<{ value: RnaProject["settings"]["theme"]; label: string }> = [
  { value: "bubble", label: "Bubble" },
  { value: "letter", label: "Letter" },
];

export function RNAToolbar({
  project,
  templates,
  sequenceText,
  sequenceError,
  secondaryStructureText,
  transparentPng,
  referenceSequenceLength,
  suggestedTemplate,
  mtReference,
  onTemplateChange,
  onMoleculeTypeChange,
  onSequenceChange,
  onLoadReferenceSequence,
  onSecondaryStructureChange,
  onApplySecondaryStructure,
  onReapplyLayout,
  onToggleSetting,
  onThemeChange,
  onFontSettingChange,
  onTransparentPngChange,
  onOpenDictionary,
}: RNAToolbarProps) {
  const isTrnaCloverleaf = project.templateId === "trna_classic";
  const warnings = project.mappingWarnings ?? [];
  const [mtWithModifications, setMtWithModifications] = useState(true);

  return (
    <aside className="sidebar sidebar-left" aria-label="Structure and display settings">
      <section className="group">
        <div className="group-heading">
          <h2>Structure</h2>
        </div>

        <div className="field-grid">
          <label className="field full-span">
            <span>Layout</span>
            <select
              value={project.templateId}
              onChange={(event) => onTemplateChange(event.target.value)}
            >
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field full-span">
            <span>Molecule type</span>
            <select
              value={project.moleculeType}
              onChange={(event) =>
                onMoleculeTypeChange(event.target.value as RnaProject["moleculeType"])
              }
            >
              <option value="tRNA">tRNA</option>
              <option value="mRNA">mRNA</option>
              <option value="rRNA">rRNA</option>
              <option value="snRNA">snRNA / snoRNA</option>
              <option value="custom">Custom</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span className="field-label-row">
            Sequence
            <span className="count">{project.sequence.length} nt</span>
          </span>
          <textarea
            className="mono sequence-input"
            value={sequenceText}
            onChange={(event) => onSequenceChange(event.target.value)}
            rows={6}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-invalid={sequenceError ? true : undefined}
          />
        </label>
        {sequenceError ? <p className="notice error">{sequenceError}</p> : null}
        <p className="hint">
          5′→3′. Modified residues use the one-letter codes of the lab dictionary, for example D,
          P, or X, or their names separated by spaces, for example m1A.{" "}
          <button type="button" className="text-link" onClick={onOpenDictionary}>
            Open dictionary
          </button>
        </p>

        {suggestedTemplate ? (
          <div className="notice warning">
            <p>
              This sequence is the reference of the {suggestedTemplate.name} preset, which draws it
              on its published diagram.
            </p>
            <button
              type="button"
              className="button"
              onClick={() => onTemplateChange(suggestedTemplate.id)}
            >
              Switch to {suggestedTemplate.name}
            </button>
          </div>
        ) : null}

        {warnings.length > 0 ? (
          <div className="notice warning">
            {warnings.map((warning, index) => (
              <p key={`${warning}-${index}`}>{warning}</p>
            ))}
            {referenceSequenceLength ? (
              <button type="button" className="button" onClick={onLoadReferenceSequence}>
                Load the {referenceSequenceLength}-nt reference sequence
              </button>
            ) : null}
          </div>
        ) : null}

        <button type="button" className="button block" onClick={onReapplyLayout}>
          Rebuild layout from sequence
        </button>
        <p className="hint">Discards manual moves and redraws the scaffold.</p>

        {isTrnaCloverleaf ? (
          <details className="disclosure" open={mtReference ? true : undefined}>
            <summary>Human mitochondrial tRNAs</summary>
            <label className="field">
              <span>Reference tRNA</span>
              <select
                value={mtReference?.id ?? ""}
                onChange={(event) => {
                  const reference = MT_TRNA_REFERENCES.find((entry) => entry.id === event.target.value);
                  if (reference) {
                    onSequenceChange(mtTrnaSequenceText(reference, mtWithModifications));
                  }
                }}
                aria-label="Human mitochondrial tRNA reference"
              >
                <option value="">Choose one of the 22</option>
                {MT_TRNA_REFERENCES.map((reference) => (
                  <option key={reference.id} value={reference.id}>
                    {reference.id} · {reference.anticodon} · {reference.sequence.length} nt
                  </option>
                ))}
              </select>
            </label>
            <label className="switch-row">
              <span>With published modifications</span>
              <input
                type="checkbox"
                className="switch"
                checked={mtWithModifications}
                onChange={(event) => {
                  setMtWithModifications(event.target.checked);
                  // Rewrite the sequence only while it is still the loaded reference.
                  if (mtReference && sequenceText.trim() === mtTrnaSequenceText(mtReference, mtWithModifications)) {
                    onSequenceChange(mtTrnaSequenceText(mtReference, event.target.checked));
                  }
                }}
              />
            </label>
            <p className="hint">
              {mtReference
                ? `Drawn as ${mtReference.id} (${mtReference.gene}). `
                : "A sequence that is one of these 22 tRNAs is recognised when pasted, with or without the CCA end. "}
              Each base is placed by its published position number (Suzuki et al. 2020), so short
              loops, short stems and the missing D arm of mt-tRNA-Ser(AGY) are drawn as they are.
            </p>
          </details>
        ) : null}

        {isTrnaCloverleaf ? (
          <details className="disclosure">
            <summary>Secondary structure (dot-bracket)</summary>
            <textarea
              className="mono"
              value={secondaryStructureText}
              onChange={(event) => onSecondaryStructureChange(event.target.value)}
              rows={3}
              spellCheck={false}
              placeholder="((((....))))...."
              aria-label="tRNA secondary structure in dot-bracket notation"
            />
            <p className="hint">
              Optional. Paste the tRNAscan-SE / GtRNAdb structure for this gene. Left blank, the
              standard Sprinzl stem pairs are used.
            </p>
            <button
              type="button"
              className="button block"
              onClick={onApplySecondaryStructure}
              disabled={!secondaryStructureText.trim()}
            >
              Apply structure
            </button>
          </details>
        ) : null}
      </section>

      <section className="group">
        <div className="group-heading">
          <h2>Display</h2>
        </div>

        <div className="field">
          <span>Figure style</span>
          <div className="segmented" role="group" aria-label="Figure style">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                type="button"
                className={project.settings.theme === theme.value ? "active" : ""}
                aria-pressed={project.settings.theme === theme.value}
                onClick={() => onThemeChange(theme.value)}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </div>

        <label className="switch-row">
          <span>Pair lines</span>
          <input
            type="checkbox"
            className="switch"
            checked={project.settings.showStemLines}
            onChange={(event) => onToggleSetting("showStemLines", event.target.checked)}
          />
        </label>

        {project.stems.some((stem) => stem.tertiary) ? (
          <label className="switch-row" title="Pairs of the three-dimensional structure beside the helices: the pseudoknot, non-canonical pairs, and partner strands for helices between distant parts">
            <span>Tertiary pairs</span>
            <input
              type="checkbox"
              className="switch"
              checked={project.settings.showTertiaryPairs !== false}
              disabled={!project.settings.showStemLines}
              onChange={(event) => onToggleSetting("showTertiaryPairs", event.target.checked)}
            />
          </label>
        ) : null}

        <label className="switch-row">
          <span>Position numbers</span>
          <input
            type="checkbox"
            className="switch"
            checked={project.settings.showPositionNumbers}
            onChange={(event) => onToggleSetting("showPositionNumbers", event.target.checked)}
          />
        </label>

        <label className="switch-row">
          <span>Numbers on modified positions</span>
          <input
            type="checkbox"
            className="switch"
            checked={Boolean(project.settings.showOnlyModifiedPositions)}
            onChange={(event) =>
              onToggleSetting("showOnlyModifiedPositions", event.target.checked)
            }
          />
        </label>

        <label className="switch-row">
          <span>Empty reference positions</span>
          <input
            type="checkbox"
            className="switch"
            checked={Boolean(project.settings.showSprinzlOverlay)}
            onChange={(event) => onToggleSetting("showSprinzlOverlay", event.target.checked)}
          />
        </label>

        <label className="field slider-field">
          <span className="field-label-row">
            Base size
            <span className="count">{project.settings.nucleotideFontSize}</span>
          </span>
          <input
            type="range"
            min="12"
            max="30"
            value={project.settings.nucleotideFontSize}
            onChange={(event) =>
              onFontSettingChange("nucleotideFontSize", Number(event.target.value))
            }
          />
        </label>

        <label className="field slider-field">
          <span className="field-label-row">
            Number size
            <span className="count">{project.settings.numberFontSize}</span>
          </span>
          <input
            type="range"
            min="8"
            max="18"
            value={project.settings.numberFontSize}
            onChange={(event) => onFontSettingChange("numberFontSize", Number(event.target.value))}
          />
        </label>
      </section>

      <section className="group">
        <div className="group-heading">
          <h2>Export options</h2>
        </div>
        <label className="switch-row">
          <span>Transparent PNG background</span>
          <input
            type="checkbox"
            className="switch"
            checked={transparentPng}
            onChange={(event) => onTransparentPngChange(event.target.checked)}
          />
        </label>
      </section>
    </aside>
  );
}
