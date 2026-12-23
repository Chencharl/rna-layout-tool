"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  BUBBLE_GAP,
  BUBBLE_LABEL_FONT_SIZE,
  BUBBLE_MAX_RADIUS,
  buildBubbleLabelLayout,
  formatBubbleModification,
  getBubbleRadius,
  helixStems,
  isAnticodonNucleotide,
  spreadOverlappingBubbles,
} from "@/lib/bubbleStyle";
import { getDisplayPosition } from "@/lib/numbering";
import { DIAGRAM_BUBBLE_GAP } from "@/lib/publishedDiagram";
import { jumpNoteCentre, placeJumpNotes } from "@/lib/strandJumps";
import { buildPartnerStrands, medianPairWidth, pairSymbols } from "@/lib/tertiaryPairs";
import { usesPublishedDiagram } from "@/lib/templates";
import { clampZoom, getViewBox, zoomIn, zoomOut } from "@/lib/viewport";
import type { RnaLabel, RnaProject, RnaStem } from "@/lib/types";

type CanvasMode = "move-bases" | "move-labels" | "edit-bonds";

const CANVAS_MODES: Array<{ mode: CanvasMode; label: string }> = [
  { mode: "move-bases", label: "Move bases" },
  { mode: "move-labels", label: "Move labels" },
  { mode: "edit-bonds", label: "Edit pairs" },
];

type RNACanvasProps = {
  project: RnaProject;
  svgRef: React.RefObject<SVGSVGElement | null>;
  zoom: number;
  viewportCenter: { x: number; y: number };
  onZoomChange: (zoom: number) => void;
  onViewportCenterChange: (center: { x: number; y: number }) => void;
  onFit: () => void;
  mode: CanvasMode;
  selectedPos: number | null;
  /** Rendered under the canvas: notices, hints, and the current selection. */
  statusBar?: React.ReactNode;
  onModeChange: (mode: CanvasMode) => void;
  onSelectPos: (pos: number | null) => void;
  onNucleotidePositionChange: (pos: number, x: number, y: number) => void;
  onLabelOffsetChange: (label: RnaLabel, dx: number, dy: number) => void;
  onRemoveLabel: (id: string) => void;
  onBondNodeClick: (pos: number) => void;
  onRemoveStem: (stem: RnaStem) => void;
};

type DragState =
  | {
      kind: "label";
      label: RnaLabel;
      startX: number;
      startY: number;
      originDx: number;
      originDy: number;
    }
  | {
      kind: "nucleotide";
      pos: number;
      offsetX: number;
      offsetY: number;
    };

const THEME_STYLES = {
  letter: {
    background: "#ffffff",
    stroke: "#111827",
    base: "#050505",
    number: "#111827",
    accent: "#111827",
    circleFill: "transparent",
    selectedFill: "rgba(250, 204, 21, 0.24)",
  },
  bubble: {
    background: "#ffffff",
    stroke: "#afb8c1",
    base: "#1f2328",
    number: "#59636e",
    accent: "#8c959f",
    circleFill: "#f6f8fa",
    selectedFill: "#fff8c5",
  },
} as const;

const BUBBLE_COLORS = {
  modified: "#cf222e",
  modifiedFill: "#ffebe9",
  anticodon: "#0969da",
  anticodonFill: "#ddf4ff",
  missing: "#d0d7de",
  selected: "#bf8700",
} as const;

function trimLine(
  from: { x: number; y: number },
  to: { x: number; y: number },
  radius: number,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy) || 1;
  const unitX = dx / distance;
  const unitY = dy / distance;

  return {
    x1: from.x + unitX * radius,
    y1: from.y + unitY * radius,
    x2: to.x - unitX * radius,
    y2: to.y - unitY * radius,
  };
}

/**
 * Where the 5′ or 3′ mark goes: one step past the end of the strand, in the
 * direction the strand was running. When a base already sits there (an end
 * that runs into a loop), the mark is turned around the end, a quarter of a
 * right angle at a time, to the nearest free side.
 */
function getTerminalLabelPosition(
  end: { x: number; y: number },
  neighbor?: { x: number; y: number },
  others: ReadonlyArray<{ x: number; y: number }> = [],
  distance = 28,
) {
  if (!neighbor) {
    return { x: end.x, y: end.y - distance };
  }

  const dx = end.x - neighbor.x;
  const dy = end.y - neighbor.y;
  const length = Math.hypot(dx, dy) || 1;
  const along = Math.atan2(dy / length, dx / length);
  // The mark is drawn from its left end on the baseline; this is about its middle.
  const isFree = (spot: { x: number; y: number }) =>
    others.every(
      (other) =>
        (other.x === end.x && other.y === end.y) ||
        Math.hypot(other.x - (spot.x + 9), other.y - (spot.y - 6)) >= 20,
    );
  const straight = {
    x: end.x + (dx / length) * distance,
    y: end.y + (dy / length) * distance,
  };
  if (isFree(straight)) {
    return straight;
  }

  const turns = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((turn) => (turn * Math.PI) / 8);
  for (const turn of turns) {
    const spot = {
      x: Math.round(end.x + Math.cos(along + turn) * distance),
      y: Math.round(end.y + Math.sin(along + turn) * distance),
    };
    if (isFree(spot)) {
      return spot;
    }
  }

  return straight;
}

function getRadialLabelPosition(
  point: { x: number; y: number },
  center: { x: number; y: number },
  distance: number,
) {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  const length = Math.hypot(dx, dy) || 1;

  return {
    x: point.x + (dx / length) * distance,
    y: point.y + (dy / length) * distance,
  };
}

/**
 * Puts a number on the side of a base that has the most room: sixteen
 * directions are tried and the one farthest from every other base and pair
 * line wins, so numbers sit outside helices and outside loops.
 */
function getClearLabelPosition(
  point: { x: number; y: number },
  obstacles: Array<{ x: number; y: number }>,
  distance: number,
) {
  const near = obstacles.filter((other) => {
    const gap = Math.hypot(other.x - point.x, other.y - point.y);
    return gap > 0.01 && gap < distance * 4;
  });
  let best = { x: point.x + distance * 0.8, y: point.y - distance * 0.6 };
  let bestClearance = -1;

  for (let step = 0; step < 16; step += 1) {
    // Start at the upper right, the usual place for a number.
    const angle = -Math.PI / 4 + (step * Math.PI) / 8;
    const candidate = {
      x: point.x + Math.cos(angle) * distance,
      y: point.y + Math.sin(angle) * distance,
    };
    const clearance = near.reduce(
      (smallest, other) =>
        Math.min(smallest, Math.hypot(other.x - candidate.x, other.y - candidate.y)),
      distance * 2,
    );

    if (clearance > bestClearance + 0.5) {
      best = candidate;
      bestClearance = clearance;
    }
  }

  return best;
}

/** Line and symbol colour of the non-Watson-Crick pair marks, in both styles. */
const TERTIARY_PAIR_STROKE = "#64748b";
/** Notes at a strand jump ("to 114", "from 113"): colour, and the width of one character at their size. */
/** A scroll or pinch counts as finished when no wheel event has come for this long. */
const VIEW_SETTLE_MS = 140;
const JUMP_NOTE_COLOR = "#64748b";
const JUMP_NOTE_CHARACTER = 5.6;

/** Partner strands (Watson-Crick pairs of bases far apart in the drawing), in both styles. */
const PARTNER_STRAND = { stroke: "#bc4c00", fill: "#fff1e5", band: "#ffe3c8" } as const;

function getStemStroke(pairStatus?: string) {
  if (pairStatus === "wobble") {
    return "#0f766e";
  }

  if (pairStatus === "mismatch") {
    return "#dc2626";
  }

  return undefined;
}

function getNucleotideDisplayText(nucleotide: RnaProject["nucleotides"][number]) {
  return nucleotide.modification && nucleotide.status !== "missing"
    ? nucleotide.modification
    : nucleotide.base;
}

function getNucleotideTextFill(
  nucleotide: RnaProject["nucleotides"][number],
  defaultFill: string,
) {
  if (nucleotide.status === "missing") {
    return "#94a3b8";
  }

  if (nucleotide.modification) {
    return "#ff0000";
  }

  return nucleotide.color ?? defaultFill;
}

function getNucleotideTextSize(
  nucleotide: RnaProject["nucleotides"][number],
  baseFontSize: number,
) {
  const displayText = getNucleotideDisplayText(nucleotide);

  if (!nucleotide.modification) {
    return baseFontSize;
  }

  return Math.max(10, baseFontSize - Math.max(0, displayText.length - 2) * 1.4);
}

function renderSymbolWithSuperscriptDigits(text: string, enabled: boolean) {
  if (!enabled) {
    return text;
  }

  return text.split(/(\d+)/).map((part, index) =>
    /^\d+$/.test(part) ? (
      <tspan key={`${part}-${index}`} baselineShift="super" fontSize="70%">
        {part}
      </tspan>
    ) : (
      <tspan key={`${part}-${index}`}>{part}</tspan>
    ),
  );
}

function getAnnotationColor(annotation: RnaProject["annotations"][number]) {
  if (annotation.color) {
    return annotation.color;
  }

  if (annotation.annotation_type === "bisulfite_shift") {
    return "#7c3aed";
  }

  if (annotation.annotation_type === "modification") {
    return "#dc2626";
  }

  if (
    annotation.annotation_type === "five_prime_chemistry" ||
    annotation.annotation_type === "three_prime_heterogeneity"
  ) {
    return "#2563eb";
  }

  return "#475569";
}

export function RNACanvas({
  project,
  svgRef,
  zoom,
  viewportCenter,
  onZoomChange,
  onViewportCenterChange,
  onFit,
  mode,
  selectedPos,
  statusBar,
  onModeChange,
  onSelectPos,
  onNucleotidePositionChange,
  onLabelOffsetChange,
  onRemoveLabel,
  onBondNodeClick,
  onRemoveStem,
}: RNACanvasProps) {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const theme = THEME_STYLES[project.settings.theme];
  // Shape of the canvas area on screen, so the view can use all of it.
  const [screenAspect, setScreenAspect] = useState<number | undefined>(undefined);
  const panRef = useRef<{
    clientX: number;
    clientY: number;
    centerX: number;
    centerY: number;
    moved: boolean;
  } | null>(null);
  const view = getViewBox(project, { zoom, center: viewportCenter }, screenAspect);
  const viewCenter = { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  const viewBoxText = `${view.x} ${view.y} ${view.width} ${view.height}`;
  // The view as it is on screen. Read by the pointer and wheel handlers.
  const viewStateRef = useRef({ zoom, viewCenter, viewWidth: view.width, viewHeight: view.height });
  const viewCallbacksRef = useRef({ onZoomChange, onViewportCenterChange });
  const viewSourceRef = useRef({ project, screenAspect, viewBoxText });
  // While the view is being moved (drag, scroll, pinch) it is written straight
  // to the <svg> and handed to the editor once the movement stops. Drawing the
  // whole figure again for every pointer event cannot keep up with the pointer
  // on a large figure, and the figure then lags behind the hand.
  const liveViewRef = useRef<{ zoom: number; center: { x: number; y: number } } | null>(null);
  const liveFrameRef = useRef<number | null>(null);
  const liveCommitRef = useRef<number | null>(null);
  const shownViewRef = useRef({ zoom, x: viewportCenter.x, y: viewportCenter.y });
  const zoomLabelRef = useRef<HTMLSpanElement | null>(null);
  // Base and label drags reach the editor once per frame, with the latest position.
  const pendingDragRef = useRef<(() => void) | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  useEffect(() => {
    viewCallbacksRef.current = { onZoomChange, onViewportCenterChange };
    viewSourceRef.current = { project, screenAspect, viewBoxText };
    const shown = shownViewRef.current;
    const changedOutside = shown.zoom !== zoom || shown.x !== viewportCenter.x || shown.y !== viewportCenter.y;
    shownViewRef.current = { zoom, x: viewportCenter.x, y: viewportCenter.y };
    if (liveViewRef.current && !changedOutside) {
      // Drawn again for another reason in the middle of a movement: the view on screen stays.
      return;
    }
    // The editor set the view (Fit, a zoom button, another preset): that view wins.
    if (liveViewRef.current) {
      liveViewRef.current = null;
      if (liveCommitRef.current !== null) {
        window.clearTimeout(liveCommitRef.current);
        liveCommitRef.current = null;
      }
    }
    viewStateRef.current = { zoom, viewCenter, viewWidth: view.width, viewHeight: view.height };
  });

  /** Write the moving view to the <svg> itself, at most once per frame. */
  function writeLiveView() {
    liveFrameRef.current = null;
    const live = liveViewRef.current;
    const svg = svgRef.current;
    if (!live || !svg) {
      return;
    }
    const source = viewSourceRef.current;
    const box = getViewBox(source.project, live, source.screenAspect);
    svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
    const label = zoomLabelRef.current?.firstChild;
    if (label) {
      label.nodeValue = `${Math.round(live.zoom * 100)}%`;
    }
  }

  function showLiveView(next: { zoom: number; center: { x: number; y: number } }) {
    const source = viewSourceRef.current;
    const box = getViewBox(source.project, next, source.screenAspect);
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const nextZoom = clampZoom(next.zoom);
    liveViewRef.current = { zoom: nextZoom, center };
    viewStateRef.current = { zoom: nextZoom, viewCenter: center, viewWidth: box.width, viewHeight: box.height };
    if (liveFrameRef.current === null) {
      liveFrameRef.current = window.requestAnimationFrame(writeLiveView);
    }
  }

  /** Hand the view on screen to the editor. */
  function commitLiveView() {
    if (liveCommitRef.current !== null) {
      window.clearTimeout(liveCommitRef.current);
      liveCommitRef.current = null;
    }
    const live = liveViewRef.current;
    if (!live) {
      return;
    }
    if (liveFrameRef.current !== null) {
      window.cancelAnimationFrame(liveFrameRef.current);
    }
    writeLiveView();
    liveViewRef.current = null;
    shownViewRef.current = { zoom: live.zoom, x: live.center.x, y: live.center.y };
    viewCallbacksRef.current.onZoomChange(live.zoom);
    viewCallbacksRef.current.onViewportCenterChange(live.center);
  }

  /** Drop a movement that has not reached the editor, before the editor sets a view of its own. */
  function discardLiveView() {
    if (liveCommitRef.current !== null) {
      window.clearTimeout(liveCommitRef.current);
      liveCommitRef.current = null;
    }
    if (liveFrameRef.current !== null) {
      window.cancelAnimationFrame(liveFrameRef.current);
      liveFrameRef.current = null;
    }
    if (!liveViewRef.current) {
      return;
    }
    liveViewRef.current = null;
    const source = viewSourceRef.current;
    svgRef.current?.setAttribute("viewBox", source.viewBoxText);
    const shown = shownViewRef.current;
    const box = getViewBox(source.project, { zoom: shown.zoom, center: { x: shown.x, y: shown.y } }, source.screenAspect);
    viewStateRef.current = {
      zoom: shown.zoom,
      viewCenter: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      viewWidth: box.width,
      viewHeight: box.height,
    };
  }

  function scheduleDrag(apply: () => void) {
    pendingDragRef.current = apply;
    if (dragFrameRef.current === null) {
      dragFrameRef.current = window.requestAnimationFrame(flushDrag);
    }
  }

  function flushDrag() {
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }
    const apply = pendingDragRef.current;
    pendingDragRef.current = null;
    apply?.();
  }

  // The wheel listener is attached once and reaches the functions above through this.
  const liveViewApiRef = useRef({ showLiveView, commitLiveView });
  useEffect(() => {
    liveViewApiRef.current = { showLiveView, commitLiveView };
  });
  useEffect(
    () => () => {
      [liveFrameRef.current, dragFrameRef.current].forEach((frame) => {
        if (frame !== null) {
          window.cancelAnimationFrame(frame);
        }
      });
      if (liveCommitRef.current !== null) {
        window.clearTimeout(liveCommitRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }

    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setScreenAspect(width / height);
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);

    // Ctrl / Cmd + wheel (and trackpad pinch) zooms about the pointer; a plain
    // wheel or two-finger scroll pans. Not passive, so the page does not scroll.
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const state = viewStateRef.current;
      const api = liveViewApiRef.current;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      const unitsPerPixel = state.viewWidth / rect.width;
      // The editor hears of the new view once the scroll or pinch has paused.
      if (liveCommitRef.current !== null) {
        window.clearTimeout(liveCommitRef.current);
      }
      liveCommitRef.current = window.setTimeout(() => liveViewApiRef.current.commitLiveView(), VIEW_SETTLE_MS);

      if (event.ctrlKey || event.metaKey) {
        const nextZoom = clampZoom(state.zoom * Math.exp(-event.deltaY * 0.01));
        if (nextZoom === state.zoom) {
          return;
        }
        const pointer = {
          x: state.viewCenter.x + (event.clientX - rect.left - rect.width / 2) * unitsPerPixel,
          y: state.viewCenter.y + (event.clientY - rect.top - rect.height / 2) * unitsPerPixel,
        };
        const ratio = state.zoom / nextZoom;
        api.showLiveView({
          zoom: nextZoom,
          center: {
            x: pointer.x - (pointer.x - state.viewCenter.x) * ratio,
            y: pointer.y - (pointer.y - state.viewCenter.y) * ratio,
          },
        });
        return;
      }

      api.showLiveView({
        zoom: state.zoom,
        center: {
          x: state.viewCenter.x + event.deltaX * unitsPerPixel,
          y: state.viewCenter.y + event.deltaY * unitsPerPixel,
        },
      });
    };
    svg.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      observer.disconnect();
      svg.removeEventListener("wheel", handleWheel);
    };
  }, [svgRef]);
  const isBubble = project.settings.theme === "bubble";
  // Both depend on the figure only, and take a moment on an rRNA of a few
  // thousand bases, so they are not worked out again when the view is moved.
  // Pairs of the drawn secondary structure; tertiary pairs are drawn but place nothing.
  const placedStems = useMemo(() => helixStems(project.stems), [project.stems]);
  // A published diagram is drawn for letters, so its circles get more air between them.
  const bubbleGap = usesPublishedDiagram(project.templateId) ? DIAGRAM_BUBBLE_GAP : BUBBLE_GAP;
  const bubbleRadius = useMemo(
    () => (isBubble ? getBubbleRadius(project.nucleotides, placedStems, bubbleGap) : BUBBLE_MAX_RADIUS),
    [isBubble, project.nucleotides, placedStems, bubbleGap],
  );
  const bubblePositions = useMemo(
    () => (isBubble ? spreadOverlappingBubbles(project.nucleotides, placedStems, bubbleRadius, bubbleGap) : null),
    [isBubble, project.nucleotides, placedStems, bubbleRadius, bubbleGap],
  );
  // Bubble style may nudge unpaired bases apart for display; stored coordinates stay untouched.
  const canvasNucleotides = bubblePositions
    ? project.nucleotides.map((nucleotide) => {
        const point = bubblePositions.get(nucleotide.pos);
        return point ? { ...nucleotide, x: point.x, y: point.y } : nucleotide;
      })
    : project.nucleotides;
  const orderedNucleotides = [...canvasNucleotides].sort((left, right) => left.pos - right.pos);
  const isConventionalTRna =
    project.moleculeType === "tRNA" && project.templateId === "trna_classic";
  const isRrnaTemplate = usesPublishedDiagram(project.templateId);
  const sequenceOrderedNucleotides = [...canvasNucleotides]
    .filter((nucleotide) => nucleotide.sequenceIndex !== undefined)
    .sort(
      (left, right) =>
        (left.sequenceIndex ?? Number.MAX_SAFE_INTEGER) -
          (right.sequenceIndex ?? Number.MAX_SAFE_INTEGER) ||
        left.pos - right.pos,
    );
  const slotOrderedNucleotides = [...canvasNucleotides]
    .filter(
      (nucleotide) =>
        nucleotide.sequenceIndex !== undefined &&
        nucleotide.slotOrder !== undefined &&
        nucleotide.status !== "missing" &&
        nucleotide.status !== "unassigned_extra",
    )
    .sort(
      (left, right) =>
        (left.slotOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.slotOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.pos - right.pos,
    );
  const isStructureConstrained =
    project.renderMode === "structure_constrained_mode" ||
    project.renderMode === "atypical_mode";
  const tRnaNodeRadius = 11;
  // A figure of several chains is drawn whole even when the sequence holds one chain only.
  const hasChains = canvasNucleotides.some((nucleotide) => nucleotide.chain !== undefined);
  const backboneSourceNodes = hasChains
    ? orderedNucleotides
    : isConventionalTRna && slotOrderedNucleotides.length > 0
      ? slotOrderedNucleotides
      : sequenceOrderedNucleotides.length > 0
        ? sequenceOrderedNucleotides
        : orderedNucleotides;
  const backboneSegments = backboneSourceNodes
    .slice(0, -1)
    .map((nucleotide, index) => ({
      from: nucleotide,
      to: backboneSourceNodes[index + 1],
    }))
    .filter((segment) => {
      // A figure of several chains (28S with 5.8S): the backbone stops between two chains.
      // It also stops where the published drawing sets a part of the molecule apart (strandJumps.ts).
      if (segment.from.chain !== segment.to.chain || segment.from.strandJump) {
        return false;
      }
      if (!isStructureConstrained) {
        return true;
      }

      return (
        segment.from.sequenceIndex !== undefined &&
        segment.to.sequenceIndex !== undefined &&
        segment.to.sequenceIndex === segment.from.sequenceIndex + 1
      );
    });
  // One rule for position numbers in every preset and both styles: nothing is
  // numbered until a switch asks for it. "Position numbers" numbers every
  // position of a tRNA and the ticks of a published diagram (1, every tenth
  // position, the last); "Numbers on modified positions" adds the modified ones.
  const getPositionText = (nucleotide: (typeof canvasNucleotides)[number]) =>
    nucleotide.positionLabel ??
    nucleotide.sprinzlLabel ??
    nucleotide.chainPosition?.toString() ??
    nucleotide.sequenceIndex?.toString() ??
    getDisplayPosition(nucleotide.pos, project.numberingMode);
  const getNumberText = (nucleotide: (typeof canvasNucleotides)[number]): string | undefined => {
    if (nucleotide.status === "missing") {
      return undefined;
    }
    if (!project.settings.showPositionNumbers) {
      return nucleotide.modification && project.settings.showOnlyModifiedPositions
        ? getPositionText(nucleotide) || undefined
        : undefined;
    }
    return (isRrnaTemplate && !nucleotide.modification ? nucleotide.positionLabel : getPositionText(nucleotide)) || undefined;
  };
  // Letter figures of published diagrams: numbers keep clear of the bases, the pair lines and each other.
  // Pairs outside the drawn secondary structure, when they are shown (tertiaryPairs.ts):
  // marks between neighbouring bases, and partner strands for Watson-Crick pairs of distant bases.
  const showTertiaryPairs = project.settings.showStemLines && project.settings.showTertiaryPairs !== false;
  const nucleotideByPos = new Map(canvasNucleotides.map((nucleotide) => [nucleotide.pos, nucleotide]));
  const tertiaryMarks = showTertiaryPairs
    ? project.stems.flatMap((stem) => {
        const from = stem.tertiary && !stem.remote ? nucleotideByPos.get(stem.from) : undefined;
        const to = stem.tertiary && !stem.remote ? nucleotideByPos.get(stem.to) : undefined;
        return from && to && from.status !== "missing" && to.status !== "missing" ? [{ stem, from, to }] : [];
      })
    : [];
  const partnerRadius = isBubble ? bubbleRadius * 0.7 : 7;
  const partnerStrands = useMemo(() => {
    if (!showTertiaryPairs || !project.stems.some((stem) => stem.remote)) {
      return [];
    }
    const drawn = canvasNucleotides.filter((nucleotide) => nucleotide.status !== "missing");
    const byPos = new Map(drawn.map((nucleotide) => [nucleotide.pos, nucleotide]));
    const pointOf = (pos: number) => byPos.get(pos);
    const pairWidth = medianPairWidth(project.stems, pointOf) || (isBubble ? 72 : 54);
    return buildPartnerStrands(project.stems, pointOf, drawn, {
      offset: pairWidth * 0.66,
      partnerRadius,
      baseRadius: isBubble ? bubbleRadius : 9,
    });
    // canvasNucleotides is derived from project.nucleotides and bubblePositions, which are listed.
  }, [showTertiaryPairs, project.stems, project.nucleotides, bubblePositions, isBubble, bubbleRadius, partnerRadius]);
  // Lines and marks the position numbers keep off.
  const tertiaryLines: Array<readonly [{ x: number; y: number }, { x: number; y: number }]> = [
    ...tertiaryMarks.map(({ from, to }) => [from, to] as const),
    ...partnerStrands.flatMap((strand) =>
      strand.partners.flatMap((partner) => {
        const beside = nucleotideByPos.get(partner.beside);
        return beside ? [[beside, partner] as const] : [];
      }),
    ),
  ];
  const partnerLabelBoxes = partnerStrands.flatMap((strand) => [
    ...strand.partners.map((partner) => ({
      left: partner.x - partnerRadius - 2,
      right: partner.x + partnerRadius + 2,
      top: partner.y - partnerRadius - 2,
      bottom: partner.y + partnerRadius + 2,
    })),
    ...strand.numbers.map((number) => {
      const width = String(number.pos).length * 6.2;
      const left = number.anchor === "start" ? number.x : number.anchor === "end" ? number.x - width : number.x - width / 2;
      return { left: left - 1, right: left + width + 1, top: number.y - 7, bottom: number.y + 7 };
    }),
  ]);
  // Strand jumps: instead of a line across the figure, each end names the base the strand continues with.
  const jumpNotes = useMemo(() => {
    const numberOf = (nucleotide: (typeof backboneSourceNodes)[number]) =>
      String(nucleotide.chainPosition ?? nucleotide.positionLabel ?? nucleotide.pos);
    const ends = backboneSourceNodes.flatMap((nucleotide, index) => {
      const next = backboneSourceNodes[index + 1];
      return nucleotide.strandJump && next && next.chain === nucleotide.chain
        ? [
            {
              from: { pos: nucleotide.pos, label: numberOf(nucleotide), point: nucleotide, neighbour: backboneSourceNodes[index - 1] },
              to: { pos: next.pos, label: numberOf(next), point: next, neighbour: backboneSourceNodes[index + 2] },
            },
          ]
        : [];
    });
    return ends.length > 0
      ? placeJumpNotes(ends, canvasNucleotides, { baseRadius: isBubble ? bubbleRadius : 9, characterWidth: JUMP_NOTE_CHARACTER })
      : [];
  }, [backboneSourceNodes, canvasNucleotides, isBubble, bubbleRadius]);
  const jumpNoteBoxes = jumpNotes.map((note) => {
    const centre = jumpNoteCentre(note, JUMP_NOTE_CHARACTER);
    const half = (note.text.length * JUMP_NOTE_CHARACTER) / 2;
    return { left: centre.x - half - 2, right: centre.x + half + 2, top: centre.y - 8, bottom: centre.y + 8 };
  });
  const numberObstacles: Array<{ x: number; y: number }> = [];
  const numberSpots = new Map<number, { x: number; y: number }>();
  if (isRrnaTemplate && !isBubble) {
    const visibleByPos = new Map(
      canvasNucleotides
        .filter((nucleotide) => nucleotide.status !== "missing")
        .map((nucleotide) => [nucleotide.pos, nucleotide]),
    );
    visibleByPos.forEach((nucleotide) => numberObstacles.push({ x: nucleotide.x, y: nucleotide.y }));
    jumpNoteBoxes.forEach((box) => {
      [box.left, (box.left + box.right) / 2, box.right].forEach((x) => numberObstacles.push({ x, y: (box.top + box.bottom) / 2 }));
    });
    placedStems.forEach((stem) => {
      const from = visibleByPos.get(stem.from);
      const to = visibleByPos.get(stem.to);
      if (!from || !to) {
        return;
      }
      [0.25, 0.5, 0.75].forEach((share) => {
        numberObstacles.push({
          x: from.x + (to.x - from.x) * share,
          y: from.y + (to.y - from.y) * share,
        });
      });
    });
    // A number keeps off the tertiary pair marks and the partner strands as well:
    // points along each line a few pixels apart, and the corners of each partner copy and number.
    partnerLabelBoxes.forEach((box) => {
      numberObstacles.push({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });
      numberObstacles.push({ x: box.left, y: (box.top + box.bottom) / 2 }, { x: box.right, y: (box.top + box.bottom) / 2 });
    });
    tertiaryLines.forEach(([from, to]) => {
      const steps = Math.max(2, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 9));
      for (let step = 1; step < steps; step += 1) {
        numberObstacles.push({
          x: from.x + ((to.x - from.x) * step) / steps,
          y: from.y + ((to.y - from.y) * step) / steps,
        });
      }
    });
    // Placed in 5'→3' order; each number then counts as taken space for the next ones.
    [...visibleByPos.values()]
      .sort((left, right) => left.pos - right.pos)
      .filter((nucleotide) => getNumberText(nucleotide) !== undefined)
      .forEach((nucleotide) => {
        const spot = getClearLabelPosition(nucleotide, numberObstacles, 19);
        numberSpots.set(nucleotide.pos, spot);
        numberObstacles.push(spot);
      });
  }
  const canvasCenter = {
    x: project.settings.canvasWidth / 2,
    y: project.settings.canvasHeight / 2,
  };
  const bubbleLabelText = new Map<number, string>();
  if (isBubble) {
    canvasNucleotides.forEach((nucleotide) => {
      if (nucleotide.status === "missing") {
        return;
      }

      const positionText = getPositionText(nucleotide);

      if (nucleotide.modification) {
        const showPosition =
          project.settings.showPositionNumbers || project.settings.showOnlyModifiedPositions;
        bubbleLabelText.set(
          nucleotide.pos,
          `${formatBubbleModification(nucleotide.modification)}${showPosition && positionText ? ` ${positionText}` : ""}`,
        );
      } else {
        const numberText = getNumberText(nucleotide);
        if (numberText) {
          bubbleLabelText.set(nucleotide.pos, numberText);
        }
      }
    });
  }
  // One strand per chain: a figure of several chains (28S with 5.8S) has a 5′ and a 3′ mark for
  // each, with the name of the chain beside it. Everything else is one strand with two marks.
  const strands: Array<typeof backboneSourceNodes> = [];
  backboneSourceNodes.forEach((nucleotide, index) => {
    if (index === 0 || nucleotide.chain !== backboneSourceNodes[index - 1].chain) {
      strands.push([]);
    }
    strands[strands.length - 1].push(nucleotide);
  });
  const terminalMarks: Array<{ end: "5'" | "3'"; x: number; y: number; chain?: string }> = [];
  strands.forEach((strand) => {
    const chain = strands.length > 1 ? strand[0].chain : undefined;
    const ends: Array<["5'" | "3'", (typeof strand)[number], (typeof strand)[number] | undefined]> = [
      ["5'", strand[0], strand[1]],
      ["3'", strand[strand.length - 1], strand[strand.length - 2]],
    ];
    ends.forEach(([end, terminal, neighbor]) => {
      // With several chains two ends can be next to each other; a mark then keeps off the marks before it.
      const taken = chain
        ? terminalMarks.flatMap((mark) => [
            { x: mark.x + 9, y: mark.y - 6 },
            { x: mark.x + 34, y: mark.y - 6 },
          ])
        : [];
      const spot = getTerminalLabelPosition(terminal, neighbor, [...canvasNucleotides, ...taken]);
      terminalMarks.push({ end, x: spot.x, y: spot.y, chain });
    });
  });
  const threePrimeLabel = terminalMarks.filter((mark) => mark.end === "3'").at(-1) ?? null;
  // The 5′ and 3′ marks are drawn at a fixed spot; position labels keep off them.
  const terminalLabelBoxes = terminalMarks.map((mark) => ({
    left: mark.x - 3,
    right: mark.x + 22 + (mark.chain ? 8 + mark.chain.length * 7 : 0),
    top: mark.y - 17,
    bottom: mark.y + 5,
  }));
  const bubbleLabelLayout =
    isBubble && bubblePositions
      ? buildBubbleLabelLayout(
          canvasNucleotides,
          placedStems,
          bubblePositions,
          bubbleRadius,
          bubbleLabelText,
          undefined,
          [...terminalLabelBoxes, ...partnerLabelBoxes, ...jumpNoteBoxes],
          tertiaryLines,
        )
      : null;

  function clientToSvg(clientX: number, clientY: number) {
    // The screen matrix accounts for the viewBox and for letterboxing when the
    // canvas area does not have the same aspect ratio as the figure.
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) {
      return { x: 0, y: 0 };
    }

    const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  }

  function handleCanvasMouseDown(event: React.MouseEvent<SVGSVGElement>) {
    // A press on empty canvas starts a pan; bases and labels stop the event first.
    const target = event.target as Element;
    if (event.button !== 0 || (target !== event.currentTarget && !target.hasAttribute("data-canvas-background"))) {
      return;
    }

    panRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      centerX: viewStateRef.current.viewCenter.x,
      centerY: viewStateRef.current.viewCenter.y,
      moved: false,
    };
    // Set on the element: a state change here would draw the whole figure again.
    event.currentTarget.style.cursor = "grabbing";
  }

  function handleMouseMove(event: React.MouseEvent<SVGSVGElement>) {
    const pan = panRef.current;
    if (pan) {
      const rect = event.currentTarget.getBoundingClientRect();
      const unitsPerPixel = rect.width > 0 ? viewStateRef.current.viewWidth / rect.width : 1;
      const dx = event.clientX - pan.clientX;
      const dy = event.clientY - pan.clientY;
      if (Math.hypot(dx, dy) > 3) {
        pan.moved = true;
      }
      showLiveView({
        zoom: viewStateRef.current.zoom,
        center: { x: pan.centerX - dx * unitsPerPixel, y: pan.centerY - dy * unitsPerPixel },
      });
      return;
    }

    if (!dragState) {
      return;
    }

    const point = clientToSvg(event.clientX, event.clientY);

    if (dragState.kind === "label") {
      const dx = dragState.originDx + (point.x - dragState.startX);
      const dy = dragState.originDy + (point.y - dragState.startY);
      const label = dragState.label;
      scheduleDrag(() => onLabelOffsetChange(label, Math.round(dx), Math.round(dy)));
      return;
    }

    const pos = dragState.pos;
    const x = Math.round(point.x + dragState.offsetX);
    const y = Math.round(point.y + dragState.offsetY);
    scheduleDrag(() => onNucleotidePositionChange(pos, x, y));
  }

  function handleMouseUp() {
    flushDrag();
    if (panRef.current) {
      commitLiveView();
    }
    setDragState(null);
    if (svgRef.current) {
      svgRef.current.style.cursor = "grab";
    }
    // The pan record is cleared after the click that follows, so that click
    // can tell a pan from a plain click on empty canvas.
    window.setTimeout(() => {
      panRef.current = null;
    }, 0);
  }

  function handleLabelMouseDown(
    event: React.MouseEvent<SVGElement>,
    label: RnaLabel,
  ) {
    event.stopPropagation();
    onSelectPos(label.pos);

    if (mode !== "move-labels") {
      return;
    }

    const point = clientToSvg(event.clientX, event.clientY);
    setDragState({
      kind: "label",
      label,
      startX: point.x,
      startY: point.y,
      originDx: label.dx,
      originDy: label.dy,
    });
  }

  function handleNucleotideMouseDown(
    event: React.MouseEvent<SVGGElement>,
    pos: number,
    x: number,
    y: number,
  ) {
    event.stopPropagation();
    onSelectPos(pos);

    if (mode === "edit-bonds") {
      onBondNodeClick(pos);
      return;
    }

    if (mode !== "move-bases") {
      return;
    }

    const point = clientToSvg(event.clientX, event.clientY);
    setDragState({
      kind: "nucleotide",
      pos,
      offsetX: x - point.x,
      offsetY: y - point.y,
    });
  }

  function handleCanvasClick(event: React.MouseEvent<SVGSVGElement>) {
    // Only a click on empty canvas clears the selection. The click that follows
    // a press on a base or label bubbles up here too and must leave it alone.
    const target = event.target as Element;
    if (target !== event.currentTarget && !target.hasAttribute("data-canvas-background")) {
      return;
    }
    if (panRef.current?.moved) {
      return;
    }

    onSelectPos(null);
  }

  return (
    <section className="stage" aria-label="Canvas">
      <div className="stage-toolbar">
        <div className="segmented" role="group" aria-label="Canvas tool">
          {CANVAS_MODES.map((item) => (
            <button
              key={item.mode}
              type="button"
              className={mode === item.mode ? "active" : ""}
              aria-pressed={mode === item.mode}
              onClick={() => onModeChange(item.mode)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="zoom-group" role="group" aria-label="Zoom">
          <button
            type="button"
            className="button icon"
            aria-label="Zoom out"
            onClick={() => {
              commitLiveView();
              onZoomChange(zoomOut(viewStateRef.current.zoom));
            }}
          >
            −
          </button>
          <span className="zoom-value" ref={zoomLabelRef}>{`${Math.round(zoom * 100)}%`}</span>
          <button
            type="button"
            className="button icon"
            aria-label="Zoom in"
            onClick={() => {
              commitLiveView();
              onZoomChange(zoomIn(viewStateRef.current.zoom));
            }}
          >
            +
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              discardLiveView();
              onFit();
            }}
          >
            Fit
          </button>
        </div>
      </div>
      <div className="canvas-shell">
        <svg
          ref={svgRef}
          viewBox={viewBoxText}
          width="100%"
          height="100%"
          style={{ cursor: "grab" }}
          onClick={handleCanvasClick}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          role="img"
          aria-label={`${project.title} RNA layout`}
        >
          <rect
            x="0"
            y="0"
            width={project.settings.canvasWidth}
            height={project.settings.canvasHeight}
            fill={theme.background}
            rx="24"
            data-canvas-background=""
          />
          {/* A run of bases that pairs with a distant strand: a soft band under it. */}
          {partnerStrands.map((strand) => {
            const points = strand.run.flatMap((pos) => {
              const nucleotide = nucleotideByPos.get(pos);
              return nucleotide ? [nucleotide] : [];
            });
            const key = `partner-band-${strand.run[0]}-${strand.partners[0].pos}`;
            const width = isBubble ? bubbleRadius * 2 + 10 : 26;

            return points.length > 1 ? (
              <polyline
                key={key}
                points={points.map((point) => `${point.x},${point.y}`).join(" ")}
                fill="none"
                stroke={PARTNER_STRAND.band}
                strokeWidth={width}
                strokeLinecap="round"
                strokeLinejoin="round"
                pointerEvents="none"
              />
            ) : points.length === 1 ? (
              <circle key={key} cx={points[0].x} cy={points[0].y} r={width / 2} fill={PARTNER_STRAND.band} pointerEvents="none" />
            ) : null;
          })}
          {isBubble ? (
            <g pointerEvents="none">
              {backboneSegments.map((segment) => (
                <line
                  key={`bubble-backbone-${segment.from.pos}-${segment.to.pos}`}
                  x1={segment.from.x}
                  y1={segment.from.y}
                  x2={segment.to.x}
                  y2={segment.to.y}
                  stroke={theme.stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              ))}
            </g>
          ) : null}
          {/* Pairs outside the drawn helices, between neighbouring bases. A cis Watson-Crick pair is a pair
              line like those of a helix, with a filled dot for G-U and an open circle for a non-canonical
              pair. The other classes are a thin line with the Leontis-Westhof symbols of the two edges. */}
          {tertiaryMarks.map(({ stem, from, to }) => {
            const removeStem = (event: React.MouseEvent<SVGElement>) => {
              event.preventDefault();
              event.stopPropagation();
              onRemoveStem(stem);
            };
            const key = `tertiary-${stem.from}-${stem.to}`;
            const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
            const linePointer = mode === "edit-bonds" ? "visibleStroke" : "none";

            if (stem.tertiary === "cWW") {
              const stroke = isBubble ? theme.accent : (getStemStroke(stem.pairStatus) ?? theme.accent);
              return (
                <g key={key}>
                  <line
                    {...trimLine(from, to, isBubble ? bubbleRadius + 3 : 13)}
                    stroke={stroke}
                    strokeWidth={isBubble ? "2.4" : "2.2"}
                    strokeLinecap="round"
                    pointerEvents={linePointer}
                    onContextMenu={removeStem}
                  />
                  {stem.pairStatus === "custom" || (isBubble && stem.pairStatus === "wobble") ? (
                    <circle
                      cx={middle.x}
                      cy={middle.y}
                      r={stem.pairStatus === "custom" ? "3.6" : "3.4"}
                      fill={stem.pairStatus === "custom" ? theme.background : stroke}
                      stroke={stem.pairStatus === "custom" ? stroke : theme.background}
                      strokeWidth={stem.pairStatus === "custom" ? "1.5" : "1"}
                      pointerEvents="none"
                    />
                  ) : null}
                </g>
              );
            }

            return (
              <g key={key}>
                <line
                  {...trimLine(from, to, isBubble ? bubbleRadius + 2 : 11)}
                  stroke={TERTIARY_PAIR_STROKE}
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  pointerEvents={linePointer}
                  onContextMenu={removeStem}
                />
                {pairSymbols(stem.tertiary ?? "", from, to, isBubble ? 3.6 : 3.2).map((symbol, index) =>
                  symbol.shape === "circle" ? (
                    <circle
                      key={index}
                      cx={symbol.cx}
                      cy={symbol.cy}
                      r={symbol.r}
                      fill={symbol.filled ? TERTIARY_PAIR_STROKE : theme.background}
                      stroke={TERTIARY_PAIR_STROKE}
                      strokeWidth="1.3"
                      pointerEvents="none"
                    />
                  ) : (
                    <polygon
                      key={index}
                      points={symbol.points}
                      fill={symbol.filled ? TERTIARY_PAIR_STROKE : theme.background}
                      stroke={TERTIARY_PAIR_STROKE}
                      strokeWidth="1.3"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  ),
                )}
              </g>
            );
          })}
          {/* Partner strands: the pair lines from each base of the run to the small copy of its partner. */}
          {partnerStrands.map((strand) => (
            <g key={`partner-lines-${strand.run[0]}-${strand.partners[0].pos}`}>
              {isBubble && strand.partners.length > 1 ? (
                <polyline
                  points={strand.partners.map((partner) => `${partner.x},${partner.y}`).join(" ")}
                  fill="none"
                  stroke={PARTNER_STRAND.stroke}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                  opacity="0.7"
                  pointerEvents="none"
                />
              ) : null}
              {strand.partners.map((partner) => {
                const beside = nucleotideByPos.get(partner.beside);
                const stem = partner.stem;
                if (!beside || !stem) {
                  return null;
                }
                const length = Math.hypot(partner.x - beside.x, partner.y - beside.y) || 1;
                const unit = { x: (partner.x - beside.x) / length, y: (partner.y - beside.y) / length };
                const start = isBubble ? bubbleRadius + 2 : 11;
                const end = length - partnerRadius - 2;
                const removeStem = (event: React.MouseEvent<SVGElement>) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onRemoveStem(stem);
                };

                return (
                  <g key={partner.pos}>
                    <line
                      x1={beside.x + unit.x * start}
                      y1={beside.y + unit.y * start}
                      x2={beside.x + unit.x * end}
                      y2={beside.y + unit.y * end}
                      stroke={PARTNER_STRAND.stroke}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      pointerEvents={mode === "edit-bonds" ? "visibleStroke" : "none"}
                      onContextMenu={removeStem}
                    />
                    {stem.pairStatus === "wobble" || stem.pairStatus === "custom" ? (
                      <circle
                        cx={beside.x + (unit.x * (start + end)) / 2}
                        cy={beside.y + (unit.y * (start + end)) / 2}
                        r="2.8"
                        fill={stem.pairStatus === "wobble" ? PARTNER_STRAND.stroke : theme.background}
                        stroke={PARTNER_STRAND.stroke}
                        strokeWidth={stem.pairStatus === "wobble" ? "0" : "1.3"}
                        pointerEvents="none"
                      />
                    ) : null}
                  </g>
                );
              })}
            </g>
          ))}
          {project.settings.showStemLines &&
            project.stems.map((stem) => {
              if (stem.tertiary) {
                return null;
              }
              const from = canvasNucleotides.find((nucleotide) => nucleotide.pos === stem.from);
              const to = canvasNucleotides.find((nucleotide) => nucleotide.pos === stem.to);

              if (!from || !to) {
                return null;
              }

              if (isBubble) {
                const removeStem = (event: React.MouseEvent<SVGElement>) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onRemoveStem(stem);
                };

                if (stem.pairStatus === "wobble" || stem.pairStatus === "custom") {
                  // G·U pairs are a filled dot; other non-Watson-Crick template pairs an open circle.
                  const isWobble = stem.pairStatus === "wobble";
                  return (
                    <circle
                      key={`${stem.from}-${stem.to}`}
                      cx={(from.x + to.x) / 2}
                      cy={(from.y + to.y) / 2}
                      r={isWobble ? "2.8" : "3.2"}
                      fill={isWobble ? theme.accent : theme.background}
                      stroke={theme.accent}
                      strokeWidth={isWobble ? "0" : "1.4"}
                      pointerEvents={mode === "edit-bonds" ? "visible" : "none"}
                      onContextMenu={removeStem}
                    />
                  );
                }

                return (
                  <line
                    key={`${stem.from}-${stem.to}`}
                    {...trimLine(from, to, bubbleRadius + 3)}
                    stroke={stem.pairStatus === "mismatch" ? "#dc2626" : theme.accent}
                    strokeDasharray={
                      stem.style === "dashed" || stem.pairStatus === "mismatch" ? "4 4" : undefined
                    }
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    pointerEvents={mode === "edit-bonds" ? "visibleStroke" : "none"}
                    onContextMenu={removeStem}
                  />
                );
              }

              if (stem.pairStatus === "custom") {
                // A pair that is neither Watson-Crick nor G·U (A·A, G·A, A·C):
                // an open circle, as in the Bubble theme, not the line of a Watson-Crick pair.
                return (
                  <circle
                    key={`${stem.from}-${stem.to}`}
                    cx={(from.x + to.x) / 2}
                    cy={(from.y + to.y) / 2}
                    r="2.6"
                    fill={theme.background}
                    stroke={theme.accent}
                    strokeWidth="1.3"
                    pointerEvents={mode === "edit-bonds" ? "visible" : "none"}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      onRemoveStem(stem);
                    }}
                  />
                );
              }

              return (
                <line
                  key={`${stem.from}-${stem.to}`}
                  {...trimLine(
                    from,
                    to,
                    13,
                  )}
                  stroke={getStemStroke(stem.pairStatus) ?? theme.accent}
                  strokeDasharray={stem.style === "dashed" ? "5 5" : undefined}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.95"
                  pointerEvents={mode === "edit-bonds" ? "visibleStroke" : "none"}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onRemoveStem(stem);
                  }}
                />
              );
            })}
          {canvasNucleotides.map((nucleotide) => (
            <g
              key={nucleotide.pos}
              onMouseDown={(event) =>
                handleNucleotideMouseDown(event, nucleotide.pos, nucleotide.x, nucleotide.y)
              }
            >
              {isBubble ? (
                <circle
                  cx={nucleotide.x}
                  cy={nucleotide.y}
                  r={bubbleRadius}
                  fill={
                    selectedPos === nucleotide.pos
                      ? theme.selectedFill
                      : nucleotide.status === "missing"
                        ? "#ffffff"
                        : nucleotide.modification
                          ? BUBBLE_COLORS.modifiedFill
                          : isAnticodonNucleotide(nucleotide)
                            ? BUBBLE_COLORS.anticodonFill
                            : theme.circleFill
                  }
                  stroke={
                    selectedPos === nucleotide.pos
                      ? BUBBLE_COLORS.selected
                      : nucleotide.status === "missing"
                        ? BUBBLE_COLORS.missing
                        : nucleotide.modification
                          ? BUBBLE_COLORS.modified
                          : isAnticodonNucleotide(nucleotide)
                            ? BUBBLE_COLORS.anticodon
                            : theme.stroke
                  }
                  strokeDasharray={nucleotide.status === "missing" ? "3 4" : undefined}
                  strokeWidth={
                    selectedPos === nucleotide.pos
                      ? "3"
                      : nucleotide.modification || isAnticodonNucleotide(nucleotide)
                        ? "2"
                        : "1.4"
                  }
                />
              ) : (
                <circle
                  cx={nucleotide.x}
                  cy={nucleotide.y}
                  r="16"
                  fill={selectedPos === nucleotide.pos ? theme.selectedFill : "transparent"}
                  stroke={
                    selectedPos === nucleotide.pos
                      ? "#f59e0b"
                      : nucleotide.status === "missing"
                        ? "#d1d5db"
                        : "transparent"
                  }
                  strokeDasharray={nucleotide.status === "missing" ? "3 5" : undefined}
                  strokeWidth={nucleotide.status === "missing" ? "1.4" : "2"}
                />
              )}
              <text
                x={nucleotide.x}
                y={nucleotide.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={
                  isBubble
                    ? Math.max(8, Math.min(project.settings.nucleotideFontSize - 3, bubbleRadius))
                    : getNucleotideTextSize(
                        nucleotide,
                        nucleotide.fontSize ??
                          (isConventionalTRna
                            ? Math.max(project.settings.nucleotideFontSize + 1, 15)
                            : project.settings.nucleotideFontSize),
                      )
                }
                fill={
                  isBubble
                    ? nucleotide.modification
                      ? BUBBLE_COLORS.modified
                      : isAnticodonNucleotide(nucleotide)
                        ? BUBBLE_COLORS.anticodon
                        : (nucleotide.color ?? theme.base)
                    : getNucleotideTextFill(nucleotide, theme.base)
                }
                fontFamily={
                  isConventionalTRna
                    ? "'Helvetica Neue', 'Arial', sans-serif"
                    : "'Avenir Next', 'Segoe UI', sans-serif"
                }
                fontWeight="700"
              >
                {nucleotide.status === "missing"
                  ? ""
                  : isBubble
                    ? nucleotide.base
                    : renderSymbolWithSuperscriptDigits(
                      getNucleotideDisplayText(nucleotide),
                      Boolean(nucleotide.modification),
                    )}
              </text>
              <circle
                cx={nucleotide.x}
                cy={nucleotide.y}
                r={isBubble ? bubbleRadius : isConventionalTRna ? tRnaNodeRadius : 18}
                fill="transparent"
                stroke="transparent"
              />
              {!isBubble && (
                (() => {
                  const displayLabel = getNumberText(nucleotide);

                  if (!displayLabel) {
                    return null;
                  }

                  const numberPosition = isConventionalTRna
                    ? getRadialLabelPosition(nucleotide, canvasCenter, tRnaNodeRadius + 9)
                    : isRrnaTemplate
                      ? (numberSpots.get(nucleotide.pos) ?? { x: nucleotide.x + 20, y: nucleotide.y - 14 })
                      : { x: nucleotide.x + 22, y: nucleotide.y - 18 };

                  return (
                    <text
                      x={numberPosition.x}
                      y={numberPosition.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={
                        isConventionalTRna
                          ? Math.max(project.settings.numberFontSize, 9)
                          : isRrnaTemplate
                            ? Math.max(project.settings.numberFontSize - 1, 8)
                            : project.settings.numberFontSize
                      }
                      fill={isRrnaTemplate ? "#9ca3af" : theme.number}
                      fontFamily="'IBM Plex Mono', 'SFMono-Regular', monospace"
                      fontWeight="600"
                      pointerEvents="none"
                    >
                      {displayLabel}
                    </text>
                  );
                })()
              )}
            </g>
          ))}
          {/* Partner strands: the small copies of the partner bases, with the partner position numbers. */}
          {partnerStrands.map((strand) => (
            <g key={`partner-bases-${strand.run[0]}-${strand.partners[0].pos}`} pointerEvents="none">
              {strand.partners.map((partner) => (
                <g key={partner.pos}>
                  {isBubble ? (
                    <circle
                      cx={partner.x}
                      cy={partner.y}
                      r={partnerRadius}
                      fill={PARTNER_STRAND.fill}
                      stroke={PARTNER_STRAND.stroke}
                      strokeWidth="1.2"
                    />
                  ) : null}
                  <text
                    x={partner.x}
                    y={partner.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={isBubble ? partnerRadius * 1.15 : 11}
                    fontWeight="700"
                    fill={PARTNER_STRAND.stroke}
                    fontFamily="'Helvetica Neue', 'Arial', sans-serif"
                  >
                    {nucleotideByPos.get(partner.pos)?.base ?? ""}
                  </text>
                </g>
              ))}
              {strand.numbers.map((number) => (
                <text
                  key={`number-${number.pos}`}
                  x={number.x}
                  y={number.y}
                  textAnchor={number.anchor}
                  dominantBaseline="middle"
                  fontSize={isBubble ? 10 : 9}
                  fontWeight="700"
                  fill={PARTNER_STRAND.stroke}
                  fontFamily="'Helvetica Neue', 'Arial', sans-serif"
                >
                  {number.pos}
                </text>
              ))}
            </g>
          ))}
          {isBubble && bubbleLabelLayout ? (
            <g pointerEvents="none">
              {canvasNucleotides.map((nucleotide) => {
                const placement = bubbleLabelLayout.get(nucleotide.pos);
                const text = bubbleLabelText.get(nucleotide.pos);

                if (!placement || !text) {
                  return null;
                }

                if (!nucleotide.modification) {
                  return (
                    <text
                      key={`bubble-number-${nucleotide.pos}`}
                      x={placement.x}
                      y={placement.y}
                      textAnchor={placement.anchor}
                      dominantBaseline="middle"
                      fontSize={Math.max(project.settings.numberFontSize, 9)}
                      fill={theme.number}
                      fontFamily="'Helvetica Neue', 'Arial', sans-serif"
                    >
                      {text}
                    </text>
                  );
                }

                const symbol = formatBubbleModification(nucleotide.modification);
                const positionText = text.slice(symbol.length).trim();

                return (
                  <g key={`bubble-label-${nucleotide.pos}`}>
                    <line
                      x1={placement.leaderFrom.x}
                      y1={placement.leaderFrom.y}
                      x2={placement.leaderTo.x}
                      y2={placement.leaderTo.y}
                      stroke={BUBBLE_COLORS.modified}
                      strokeWidth="1"
                    />
                    <text
                      x={placement.x}
                      y={placement.y}
                      textAnchor={placement.anchor}
                      dominantBaseline="middle"
                      fontSize={BUBBLE_LABEL_FONT_SIZE}
                      fontWeight="700"
                      fill={BUBBLE_COLORS.modified}
                      fontFamily="'Helvetica Neue', 'Arial', sans-serif"
                    >
                      {renderSymbolWithSuperscriptDigits(symbol, true)}
                      {positionText ? (
                        <tspan fontWeight="400" fontSize="80%" fill={theme.number}>
                          {` ${positionText}`}
                        </tspan>
                      ) : null}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : null}
          {project.labels.map((label) => {
            const target = canvasNucleotides.find((nucleotide) => nucleotide.pos === label.pos);

            if (!target) {
              return null;
            }

            const labelX = target.x + label.dx;
            const labelY = target.y + label.dy;
            const labelFontSize = label.fontSize ?? (isConventionalTRna ? 13 : 12);
            const labelWidth = Math.max(28, label.text.length * labelFontSize * 0.62 + 14);
            const labelHeight = labelFontSize + 9;

            return (
              <g
                key={label.id}
                cursor={mode === "move-labels" ? "grab" : "pointer"}
                onMouseDown={(event) => handleLabelMouseDown(event, label)}
              >
                <line
                  x1={target.x}
                  y1={target.y}
                  x2={labelX}
                  y2={labelY}
                  stroke={label.color}
                  strokeOpacity="0.42"
                  strokeWidth={isConventionalTRna ? "1" : "1.5"}
                  pointerEvents="none"
                />
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={isConventionalTRna ? "middle" : undefined}
                  dominantBaseline={isConventionalTRna ? "middle" : undefined}
                  fontSize={labelFontSize}
                  fontWeight={label.fontWeight ?? 700}
                  fill={label.color}
                  fontFamily={
                    isConventionalTRna
                      ? "'Helvetica Neue', 'Avenir Next', 'Segoe UI', sans-serif"
                      : "'Avenir Next', 'Segoe UI', sans-serif"
                  }
                >
                  {renderSymbolWithSuperscriptDigits(label.text, label.kind !== "note")}
                </text>
                {isConventionalTRna && isBubble ? (
                  <g
                    role="button"
                    aria-label={`Remove ${label.text}`}
                    cursor="pointer"
                    onMouseDown={(event) => {
                      event.stopPropagation();
                    }}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemoveLabel(label.id);
                    }}
                  >
                    <circle
                      cx={labelX + labelWidth / 2 + 8}
                      cy={labelY - labelHeight / 2 - 2}
                      r="7"
                      fill="#fee2e2"
                      stroke="#ef4444"
                      strokeWidth="1"
                    />
                    <text
                      x={labelX + labelWidth / 2 + 8}
                      y={labelY - labelHeight / 2 - 2}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize="10"
                      fill="#991b1b"
                      fontWeight="800"
                      pointerEvents="none"
                    >
                      ×
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
          {project.annotations.map((annotation) => {
            const target =
              annotation.position !== undefined
                ? canvasNucleotides.find((nucleotide) => nucleotide.pos === annotation.position)
                : undefined;
            const x = target ? target.x + 18 : annotation.x;
            const y = target ? target.y - 18 : annotation.y;
            const label = annotation.label ?? annotation.text;

            if (x === undefined || y === undefined || !label) {
              return null;
            }

            const color = getAnnotationColor(annotation);
            const showDot =
              annotation.annotation_type === "modification" ||
              annotation.annotation_type === "bisulfite_shift";

            return (
              <g key={annotation.id} pointerEvents="none">
                {showDot && target ? (
                  <circle
                    cx={target.x + 10}
                    cy={target.y - 10}
                    r="4"
                    fill={color}
                    opacity="0.86"
                  />
                ) : null}
                <text
                  x={x}
                  y={y}
                  fontSize="12"
                  fill={color}
                  fontWeight={showDot ? "700" : "600"}
                >
                  {label}
                </text>
              </g>
            );
          })}
          {jumpNotes.flatMap((note) => [
            <line
              key={`jump-tick-${note.pos}`}
              x1={note.tick.x1}
              y1={note.tick.y1}
              x2={note.tick.x2}
              y2={note.tick.y2}
              stroke={JUMP_NOTE_COLOR}
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray="1 3.2"
              pointerEvents="none"
            />,
            <text
              key={`jump-note-${note.pos}`}
              x={note.x}
              y={note.y}
              textAnchor={note.anchor}
              dominantBaseline="central"
              fontSize="11"
              fontWeight="600"
              fill={JUMP_NOTE_COLOR}
              fontFamily="'Avenir Next', 'Segoe UI', sans-serif"
              pointerEvents="none"
            >
              {note.text}
            </text>,
          ])}
          {terminalMarks.flatMap((mark, index) => [
            <text
              key={`terminal-${index}`}
              x={mark.x}
              y={mark.y}
              fontSize="18"
              fill={theme.base}
              fontWeight="700"
              fontFamily={
                isConventionalTRna
                  ? "'Helvetica Neue', 'Avenir Next', 'Segoe UI', sans-serif"
                  : "'Avenir Next', 'Segoe UI', sans-serif"
              }
              pointerEvents="none"
            >
              {mark.end}
            </text>,
            ...(mark.chain
              ? [
                  <text
                    key={`terminal-chain-${index}`}
                    x={mark.x + 20}
                    y={mark.y}
                    fontSize="13"
                    fill={theme.base}
                    fontWeight="600"
                    fontFamily="'Avenir Next', 'Segoe UI', sans-serif"
                    pointerEvents="none"
                  >
                    {mark.chain}
                  </text>,
                ]
              : []),
          ])}
          {isConventionalTRna && threePrimeLabel ? (
            <text
              x={threePrimeLabel.x + 20}
              y={threePrimeLabel.y + 10}
              fontSize="12"
              fill={theme.base}
              fontWeight="600"
              fontFamily="'Helvetica Neue', 'Avenir Next', 'Segoe UI', sans-serif"
              pointerEvents="none"
            >
              OH
            </text>
          ) : null}
        </svg>
      </div>
      {statusBar}
    </section>
  );
}
