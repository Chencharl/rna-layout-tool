/**
 * U snRNA presets (U1, U2, U4, U5, U6) and the U8 snoRNA preset.
 *
 * Like the rRNA presets, these do not compute an arrangement. The pairing and
 * the position of every base are those of the secondary-structure diagram
 * RNAcentral publishes for the human reference sequence; U6 follows a figure
 * from the literature instead (snrnaDiagrams.ts says why and which). The
 * drawing is only scaled and centred on the canvas.
 */
import { getRenderableBase } from "./annotations";
import { DIAGRAM_TEXT_SPACING, placeOnCanvas, scaleDiagram } from "./publishedDiagram";
import { classifyRegions, getPairStatus, parseReferencePairs } from "./rrna5s";
import { SNRNA_DIAGRAMS, type PublishedSnrnaDiagram } from "./snrnaDiagrams";
import type { RnaNucleotide, RnaStem } from "./types";

/**
 * Several of these diagrams are long and flat (U2 is about 70 bases wide and
 * 16 high), so the canvas takes the shape of the figure instead of the
 * default 1280 x 980: the figure plus its margin, and never less than this.
 */
const TEMPLATE_CANVAS = { width: 480, height: 320 };

/** Spacing of the text themes: wide enough for the letters of a stacked helix. */
export const SNRNA_TEXT_SPACING = DIAGRAM_TEXT_SPACING + 2;

export function getSnrnaDiagram(templateId: string): PublishedSnrnaDiagram | undefined {
  return SNRNA_DIAGRAMS.find((diagram) => diagram.id === templateId);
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

  return {
    nucleotides,
    stems,
    warnings,
    recommendedCanvasWidth: placed.width,
    recommendedCanvasHeight: placed.height,
  };
}
