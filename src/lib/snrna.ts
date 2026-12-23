/**
 * U snRNA presets (U1, U2, U4, U5, U6), the U8 snoRNA preset and the 18S rRNA
 * preset.
 *
 * Like the 5S and 5.8S rRNA presets, these do not compute an arrangement. The pairing and
 * the position of every base are those of the secondary-structure diagram
 * RNAcentral publishes for the human reference sequence; U6 follows a figure
 * from the literature instead (snrnaDiagrams.ts says why and which), and 18S
 * rRNA the R2DT template of the human small subunit (rrna18sDiagram.ts). The
 * drawing is only scaled and centred on the canvas.
 */
import { getRenderableBase } from "./annotations";
import { DIAGRAM_TEXT_SPACING, placeOnCanvas, scaleDiagram } from "./publishedDiagram";
import { RRNA_18S_DIAGRAM } from "./rrna18sDiagram";
import { classifyRegions, getPairStatus, parseReferencePairs } from "./rrna5s";
import { SNRNA_DIAGRAMS, type PublishedSnrnaDiagram } from "./snrnaDiagrams";
import { medianPairWidth, placeStructurePair } from "./tertiaryPairs";
import type { RnaNucleotide, RnaStem } from "./types";

/**
 * Several of these diagrams are long and flat (U2 is about 70 bases wide and
 * 16 high), so the canvas takes the shape of the figure instead of the
 * default 1280 x 980: the figure plus its margin, and never less than this.
 */
const TEMPLATE_CANVAS = { width: 480, height: 320 };

/** Spacing of the text themes: wide enough for the letters of a stacked helix. */
export const SNRNA_TEXT_SPACING = DIAGRAM_TEXT_SPACING + 2;

/** Every preset drawn by `buildSnrnaLayout`: the snRNA / snoRNA diagrams and 18S rRNA. */
export const PUBLISHED_DIAGRAMS: ReadonlyArray<PublishedSnrnaDiagram> = [...SNRNA_DIAGRAMS, RRNA_18S_DIAGRAM];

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
 * Nucleotides and stems for one preset. A sequence of the reference length is
 * written onto the published positions one to one; any other length shows the
 * reference sequence with a warning, because the diagram has no place for
 * extra or missing bases.
 */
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
  const placed = placeOnCanvas(scaleDiagram(diagram.coordinates, spacing), TEMPLATE_CANVAS);
  const isLengthMatched = sequence.length === length;
  const warnings = isLengthMatched
    ? []
    : [
        `The ${diagram.label} diagram has ${length} positions, but the sequence has ${sequence.length}. Showing the reference sequence on the published diagram.`,
      ];

  const nucleotides: RnaNucleotide[] = placed.points.map((point, index) => {
    const position = index + 1;
    const referenceBase = diagram.sequence[index];
    const token = isLengthMatched ? sequence[index] : referenceBase;

    return {
      pos: position,
      base: getRenderableBase(token) || referenceBase,
      x: point.x,
      y: point.y,
      sequenceIndex: isLengthMatched ? position : undefined,
      originalToken: token,
      positionLabel: shouldShowPositionLabel(position, length) ? String(position) : undefined,
      region: regions[index],
      status: isLengthMatched ? "present" : "inferred",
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
  };
}
