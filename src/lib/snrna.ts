/**
 * U snRNA presets (U1, U2, U4, U5, U6), the U8 snoRNA preset, the 18S rRNA
 * preset and the 28S rRNA preset (28S drawn together with 5.8S).
 *
 * Like the 5S and 5.8S rRNA presets, these do not compute an arrangement. The pairing and
 * the position of every base are those of the secondary-structure diagram
 * RNAcentral publishes for the human reference sequence; U6 follows a figure
 * from the literature instead (snrnaDiagrams.ts says why and which), and 18S
 * rRNA and 28S rRNA the R2DT templates of the human small and large subunit
 * (rrna18sDiagram.ts, rrna28sDiagram.ts). The drawing is only scaled and
 * centred on the canvas.
 */
import { getRenderableBase } from "./annotations";
import { BUBBLE_MAX_RADIUS } from "./bubbleStyle";
import { closestDistance, evenCrowdedRuns } from "./evenLoops";
import {
  DIAGRAM_BUBBLE_GAP,
  DIAGRAM_BUBBLE_SPACING,
  DIAGRAM_TEXT_SPACING,
  diagramScale,
  diagramStep,
  placeOnCanvas,
  scaleDiagram,
} from "./publishedDiagram";
import { RRNA_18S_DIAGRAM } from "./rrna18sDiagram";
import { RRNA_28S_DIAGRAM } from "./rrna28sDiagram";
import { classifyRegions, getPairStatus, parseReferencePairs } from "./rrna5s";
import { SNRNA_DIAGRAMS, type PublishedSnrnaDiagram } from "./snrnaDiagrams";
import { findStrandJumps } from "./strandJumps";
import {
  NEAR_SYMBOL_MAX_REACH,
  NEAR_SYMBOL_MIN_REACH,
  NEAR_WATSON_CRICK_REACH,
  SYMBOL_LINE_CLEARANCE,
  medianPairWidth,
  placeStructurePair,
} from "./tertiaryPairs";
import type { RnaNucleotide, RnaStem } from "./types";

/**
 * Several of these diagrams are long and flat (U2 is about 70 bases wide and
 * 16 high), so the canvas takes the shape of the figure instead of the
 * default 1280 x 980: the figure plus its margin, and never less than this.
 */
const TEMPLATE_CANVAS = { width: 480, height: 320 };

/** Room kept beyond the limits of a structure-pair mark, in pair widths, when a run is drawn as an arc. */
const MARK_ROOM_MARGIN = 0.04;

/** Spacing of the text themes: wide enough for the letters of a stacked helix. */
export const SNRNA_TEXT_SPACING = DIAGRAM_TEXT_SPACING + 2;

/** Every preset drawn by `buildSnrnaLayout`: the snRNA / snoRNA diagrams, 18S rRNA and 28S rRNA. */
export const PUBLISHED_DIAGRAMS: ReadonlyArray<PublishedSnrnaDiagram> = [
  ...SNRNA_DIAGRAMS,
  RRNA_18S_DIAGRAM,
  RRNA_28S_DIAGRAM,
];

export function getSnrnaDiagram(templateId: string): PublishedSnrnaDiagram | undefined {
  return PUBLISHED_DIAGRAMS.find((diagram) => diagram.id === templateId);
}

export function isSnrnaTemplateId(templateId: string): boolean {
  return getSnrnaDiagram(templateId) !== undefined;
}

function shouldShowPositionLabel(position: number, length: number) {
  return position === 1 || position % 10 === 0 || position === length;
}

/**
 * The chain of every position, 5' to 3', for a drawing of more than one chain:
 * its name, the position within it and its length. Undefined for one chain.
 */
export function getDiagramChains(diagram: PublishedSnrnaDiagram) {
  if (!diagram.chains || diagram.chains.length < 2) {
    return undefined;
  }
  const covered = diagram.chains.reduce((sum, chain) => sum + chain.length, 0);
  if (covered !== diagram.sequence.length) {
    throw new Error(`${diagram.label}: the chains must cover the sequence.`);
  }
  return diagram.chains.flatMap((chain) =>
    Array.from({ length: chain.length }, (_, index) => ({
      name: chain.name,
      position: index + 1,
      length: chain.length,
    })),
  );
}

/** "5.8S (157 nt) followed by 28S (5,070 nt)", for messages about a figure of several chains. */
function describeChains(diagram: PublishedSnrnaDiagram) {
  return (diagram.chains ?? [])
    .map((chain) => `${chain.name} (${chain.length.toLocaleString("en-US")} nt)`)
    .join(" followed by ");
}

/**
 * Nucleotides and stems for one preset. A sequence of the reference length is
 * written onto the published positions one to one; any other length shows the
 * reference sequence with a warning, because the diagram has no place for
 * extra or missing bases.
 */
/**
 * The published drawing at the Bubble size, with its crowded unpaired runs drawn
 * as even arcs (evenLoops.ts). Paired bases and every run that is not crowded
 * keep the published positions.
 */
function evenBubbleLoops(
  diagram: PublishedSnrnaDiagram,
  spacing: number,
  partner: ReadonlyArray<number | null>,
  joined: (index: number) => boolean,
) {
  const scaled = scaleDiagram(diagram.coordinates, spacing);
  const paired = scaled.map((_, index) => partner[index] !== null);
  // Two circles stand clear at the distance of the closest two paired bases, as in getBubbleRadius.
  const required = Math.min(BUBBLE_MAX_RADIUS * 2 + DIAGRAM_BUBBLE_GAP, closestDistance(scaled, paired));

  // The marks of the structure pairs (tertiaryPairs.ts) are placed by where the bases are in
  // the published drawing. An arc is kept only if every mark still has its room afterwards.
  const published = diagram.coordinates.map(([x, y]) => ({ x, y }));
  const helixPairs = partner.flatMap((mate, index) => (mate !== null && mate > index ? [{ from: index + 1, to: mate + 1 }] : []));
  const publishedWidth = medianPairWidth(helixPairs, (pos) => published[pos - 1]);
  const marks = (diagram.structurePairs ?? []).filter(
    ([from, to, pairClass]) => placeStructurePair(pairClass, from, to, published, publishedWidth) === "near",
  );
  const width = publishedWidth * diagramScale(diagram.coordinates, spacing);
  const distanceToLine = (point: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
    const lengthSquared = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
    const along =
      lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / lengthSquared));
    return Math.hypot(point.x - (a.x + (b.x - a.x) * along), point.y - (a.y + (b.y - a.y) * along));
  };
  const keepsMarks = (
    arc: Array<{ x: number; y: number }>,
    first: number,
    last: number,
    current: ReadonlyArray<{ x: number; y: number }>,
  ) => {
    const at = (index: number) => (index >= first && index <= last ? arc[index - first] : current[index]);
    const inRun = (index: number) => index >= first && index <= last;
    return marks.every(([from, to, pairClass]) => {
      const a = at(from - 1);
      const b = at(to - 1);
      const moved = inRun(from - 1) || inRun(to - 1);
      if (pairClass === "cWW") {
        return !moved || Math.hypot(a.x - b.x, a.y - b.y) / width <= NEAR_WATSON_CRICK_REACH - MARK_ROOM_MARGIN;
      }
      const clearance = width * (SYMBOL_LINE_CLEARANCE + MARK_ROOM_MARGIN);
      if (!moved) {
        // The line of symbols of another pair: no base of the arc may stand on it.
        return arc.every((point) => distanceToLine(point, a, b) >= clearance);
      }
      const reach = Math.hypot(a.x - b.x, a.y - b.y) / width;
      return (
        reach >= NEAR_SYMBOL_MIN_REACH + MARK_ROOM_MARGIN &&
        reach <= NEAR_SYMBOL_MAX_REACH - MARK_ROOM_MARGIN &&
        current.every((_, index) => index === from - 1 || index === to - 1 || distanceToLine(at(index), a, b) >= clearance)
      );
    });
  };

  return evenCrowdedRuns(scaled, paired, spacing, required, joined, marks.length > 0 ? keepsMarks : undefined);
}

export function buildSnrnaLayout(
  diagram: PublishedSnrnaDiagram,
  sequence: string[],
  spacing: number = SNRNA_TEXT_SPACING,
) {
  const length = diagram.sequence.length;
  if (diagram.structure.length !== length || diagram.coordinates.length !== length) {
    throw new Error(`${diagram.label}: sequence, structure and diagram must cover the same positions.`);
  }

  const partner = parseReferencePairs(diagram.structure);
  const regions = classifyRegions(partner);
  const isLengthMatched = sequence.length === length;
  const chains = getDiagramChains(diagram);
  // Where the published drawing sets a part of the molecule apart (strandJumps.ts).
  const jumps = new Set(
    findStrandJumps(
      diagram.coordinates,
      diagramStep(diagram.coordinates),
      (index) => !chains || chains[index].name === chains[index + 1].name,
    ),
  );
  // At the Bubble size the crowded unpaired runs are drawn as even arcs; everything else,
  // and the whole figure at the Letter size, is the published drawing as it is.
  const evened =
    spacing >= DIAGRAM_BUBBLE_SPACING
      ? evenBubbleLoops(
          diagram,
          spacing,
          partner,
          (index) => !jumps.has(index) && (!chains || chains[index].name === chains[index + 1].name),
        )
      : { points: scaleDiagram(diagram.coordinates, spacing), redrawn: [] };
  const placed = placeOnCanvas(evened.points, TEMPLATE_CANVAS);
  // In a drawing of several chains, a sequence as long as one chain is that chain alone
  // (28S entered without 5.8S); the other chains then show their reference sequence.
  const sameLength = isLengthMatched ? [] : (diagram.chains ?? []).filter((chain) => chain.length === sequence.length);
  const enteredChain = chains && sameLength.length === 1 ? sameLength[0] : undefined;
  /** Index into `sequence` of the token drawn at a position, when the sequence supplies it. */
  const enteredIndex = (index: number) =>
    isLengthMatched
      ? index
      : enteredChain && chains?.[index].name === enteredChain.name
        ? chains[index].position - 1
        : undefined;
  const warnings = isLengthMatched
    ? []
    : enteredChain
      ? [
          `The sequence has ${sequence.length} positions and is drawn as ${enteredChain.name}. ${(diagram.chains ?? [])
            .filter((chain) => chain !== enteredChain)
            .map((chain) => `${chain.name} shows its reference sequence (${chain.accession})`)
            .join("; ")}.`,
        ]
      : [
          chains
            ? `The ${diagram.label} diagram has ${length} positions, ${describeChains(diagram)}. Enter both as one sequence, or one of them alone; the sequence has ${sequence.length}. Showing the reference sequences on the published diagram.`
            : `The ${diagram.label} diagram has ${length} positions, but the sequence has ${sequence.length}. Showing the reference sequence on the published diagram.`,
        ];

  const nucleotides: RnaNucleotide[] = placed.points.map((point, index) => {
    const position = index + 1;
    const referenceBase = diagram.sequence[index];
    const entered = enteredIndex(index);
    const token = entered !== undefined ? sequence[entered] : referenceBase;
    // In a drawing of several chains each chain is numbered on its own, from 1.
    const chain = chains?.[index];
    const numbered = chain ?? { position, length };

    return {
      pos: position,
      base: getRenderableBase(token) || referenceBase,
      x: point.x,
      y: point.y,
      sequenceIndex: entered !== undefined ? entered + 1 : undefined,
      ...(chain ? { chain: chain.name, chainPosition: chain.position } : {}),
      ...(jumps.has(index) ? { strandJump: true } : {}),
      originalToken: token,
      positionLabel: shouldShowPositionLabel(numbered.position, numbered.length) ? String(numbered.position) : undefined,
      region: regions[index],
      status: entered !== undefined ? "present" : "inferred",
      visible: true,
    };
  });

  const stems: RnaStem[] = [];
  partner.forEach((mate, index) => {
    if (mate === null || mate < index) {
      return;
    }
    stems.push({
      from: index + 1,
      to: mate + 1,
      pairStatus: getPairStatus(nucleotides[index].base, nucleotides[mate].base),
    });
  });

  // Pairs of the three-dimensional structure outside the nested structure. They never place a base.
  // Where the two bases are in the published drawing decides how a pair is shown (tertiaryPairs.ts):
  // a mark between neighbours, a partner strand for a distant Watson-Crick pair, or not at all.
  if (diagram.structurePairs?.length) {
    const published = diagram.coordinates.map(([x, y]) => ({ x, y }));
    const pairWidth = medianPairWidth(stems, (pos) => published[pos - 1]);
    diagram.structurePairs.forEach(([from, to, pairClass]) => {
      const placement = placeStructurePair(pairClass, from, to, published, pairWidth);
      const first = nucleotides[from - 1];
      const second = nucleotides[to - 1];
      if (placement === "hidden" || !first || !second) {
        return;
      }
      stems.push({
        from,
        to,
        tertiary: pairClass,
        // A cis Watson-Crick pair also says what kind it is: Watson-Crick, G-U, or non-canonical.
        ...(pairClass === "cWW" ? { pairStatus: getPairStatus(first.base, second.base) } : {}),
        ...(placement === "remote" ? { remote: true } : {}),
      });
    });
  }

  return {
    nucleotides,
    stems,
    warnings,
    recommendedCanvasWidth: placed.width,
    recommendedCanvasHeight: placed.height,
    /** Unpaired runs drawn as even arcs instead of at their published positions: first and last position. */
    evenRuns: evened.redrawn.map(([first, last]): [number, number] => [first + 1, last + 1]),
  };
}
