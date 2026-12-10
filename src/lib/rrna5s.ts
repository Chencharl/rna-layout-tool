import { getRenderableBase } from "./annotations";
import { DIAGRAM_TEXT_SPACING, placeOnCanvas, scaleDiagram } from "./publishedDiagram";
import { RRNA_5S_PUBLISHED_COORDINATES } from "./rrna5sDiagram";
import type { RnaNucleotide, RnaPairStatus, RnaStem } from "./types";

export type Rrna5STemplateRow = {
  position: number;
  base: "A" | "C" | "G" | "U";
  x: number;
  y: number;
  paired_with: number | null;
  region:
    | "terminal_stem"
    | "internal_stem"
    | "hairpin_loop"
    | "internal_loop"
    | "bulge"
    | "junction";
  label?: string;
};

export type RrnaStructureAnnotation = {
  position?: number;
  annotation_type:
    | "modification"
    | "bisulfite_shift"
    | "five_prime_chemistry"
    | "three_prime_heterogeneity"
    | "isoform"
    | "truncation"
    | "extension";
  label: string;
  color_group?: string;
  note?: string;
};

const RRNA_5S_LENGTH = 120;

/**
 * Reference used for the fixed 5S template.
 *
 * Sequence: human 5S rRNA, positions 1-120 (GenBank X71804.1; RNAcentral
 * URS000002B0D5).
 * Structure and drawing: the secondary-structure diagram RNAcentral publishes
 * for that sequence, drawn by R2DT from the Comparative RNA Web Site (CRW) 5S
 * template d.5.e.B.taurus. 35 base pairs: 30 Watson-Crick and 5 G-U on the
 * human sequence. Positions 119-120 are unpaired.
 *
 * Both the pairing and the position of every base are taken from that
 * diagram (rrna5sDiagram.ts). Nothing is predicted or arranged here.
 */
export const RRNA_5S_REFERENCE_SEQUENCE =
  "GUCUACGGCCAUACCACCCUGAACGCGCCCGAUCUCGUCUGAUCUCGGAAGCUAAGCAGGGUCGGGCCUGGUUAGUACUUGGAUGGGAGACCGCCUGGGAAUACCGGGUGCUGUAGGCUU";
export const RRNA_5S_REFERENCE_STRUCTURE =
  "(((((((((....((((((((.....((((((............))))..))....)))))).)).(((((......((.((.(((....))))).)).....))))).)))))))))..";

const TEMPLATE_CANVAS = { width: 1280, height: 980 };

function shouldShowPositionLabel(position: number) {
  return position === 1 || position % 10 === 0 || position === RRNA_5S_LENGTH;
}

export function parseReferencePairs(structure: string): Array<number | null> {
  const partner: Array<number | null> = Array.from({ length: structure.length }, () => null);
  const stack: number[] = [];

  structure.split("").forEach((symbol, index) => {
    if (symbol === "(") {
      stack.push(index);
    } else if (symbol === ")") {
      const open = stack.pop();
      if (open === undefined) {
        throw new Error("Reference structure is unbalanced.");
      }
      partner[open] = index;
      partner[index] = open;
    }
  });

  if (stack.length > 0) {
    throw new Error("Reference structure is unbalanced.");
  }

  return partner;
}

/** Region of every position, derived from the reference pairing. */
export function classifyRegions(partner: Array<number | null>): Array<Rrna5STemplateRow["region"]> {
  const count = partner.length;
  const regions: Array<Rrna5STemplateRow["region"]> = Array.from({ length: count }, () => "junction");
  // Enclosing pair (index of its 5' base) for every position, or -1 for the exterior.
  const enclosing: number[] = Array.from({ length: count }, () => -1);
  const stack: number[] = [];

  for (let index = 0; index < count; index += 1) {
    const mate = partner[index];
    if (mate !== null && mate < index) {
      stack.pop();
    }
    enclosing[index] = stack.length > 0 ? stack[stack.length - 1] : -1;
    if (mate !== null && mate > index) {
      stack.push(index);
    }
  }

  // Helices that continue the exterior-closing stack form the terminal stem.
  const terminal = new Set<number>();
  for (let index = 0; index < count; index += 1) {
    const mate = partner[index];
    if (mate === null || mate < index) {
      continue;
    }
    const parent = enclosing[index];
    const stacksOnParent = parent >= 0 && parent + 1 === index && (partner[parent] as number) - 1 === mate;
    if (parent === -1 || (stacksOnParent && terminal.has(parent))) {
      terminal.add(index);
    }
    const region = terminal.has(index) ? "terminal_stem" : "internal_stem";
    regions[index] = region;
    regions[mate] = region;
  }

  for (let index = 0; index < count; index += 1) {
    if (partner[index] !== null) {
      continue;
    }

    const open = enclosing[index];
    if (open === -1) {
      regions[index] = "junction";
      continue;
    }

    const close = partner[open] as number;
    let helices = 0;
    let unpairedBefore = 0;
    let unpairedAfter = 0;
    let cursor = open + 1;
    while (cursor < close) {
      const mate = partner[cursor];
      if (mate !== null && mate > cursor) {
        helices += 1;
        cursor = mate + 1;
      } else {
        if (helices === 0) {
          unpairedBefore += 1;
        } else {
          unpairedAfter += 1;
        }
        cursor += 1;
      }
    }

    if (helices === 0) {
      regions[index] = "hairpin_loop";
    } else if (helices === 1) {
      regions[index] = unpairedBefore === 0 || unpairedAfter === 0 ? "bulge" : "internal_loop";
    } else {
      regions[index] = "junction";
    }
  }

  return regions;
}

/**
 * Template rows at a given spacing. The published drawing is scaled so that
 * neighbouring bases are `spacing` apart and centred on the canvas.
 */
function buildTemplateRows(spacing: number): {
  rows: Rrna5STemplateRow[];
  canvasWidth: number;
  canvasHeight: number;
} {
  if (
    RRNA_5S_REFERENCE_SEQUENCE.length !== RRNA_5S_LENGTH ||
    RRNA_5S_REFERENCE_STRUCTURE.length !== RRNA_5S_LENGTH ||
    RRNA_5S_PUBLISHED_COORDINATES.length !== RRNA_5S_LENGTH
  ) {
    throw new Error("5S rRNA reference sequence, structure and diagram must all cover 120 positions.");
  }

  const partner = parseReferencePairs(RRNA_5S_REFERENCE_STRUCTURE);
  const regions = classifyRegions(partner);
  const placed = placeOnCanvas(scaleDiagram(RRNA_5S_PUBLISHED_COORDINATES, spacing), TEMPLATE_CANVAS);

  return {
    rows: placed.points.map((point, index) => {
      const mate = partner[index];
      const position = index + 1;

      return {
        position,
        base: RRNA_5S_REFERENCE_SEQUENCE[index] as Rrna5STemplateRow["base"],
        x: point.x,
        y: point.y,
        paired_with: mate === null ? null : mate + 1,
        region: regions[index],
        label: shouldShowPositionLabel(position) ? String(position) : undefined,
      };
    }),
    canvasWidth: placed.width,
    canvasHeight: placed.height,
  };
}

const TEXT_TEMPLATE = buildTemplateRows(DIAGRAM_TEXT_SPACING);

/** Rows for the text themes. */
export const RRNA_5S_TEMPLATE_ROWS: Rrna5STemplateRow[] = TEXT_TEMPLATE.rows;

export function getPairStatus(left: string, right: string): RnaPairStatus {
  const pair = `${left.toUpperCase()}-${right.toUpperCase()}`;

  if (["A-U", "U-A", "G-C", "C-G"].includes(pair)) {
    return "normal";
  }

  if (pair === "G-U" || pair === "U-G") {
    return "wobble";
  }

  return "custom";
}

/**
 * Nucleotides and stems for a 5S sequence. `spacing` is the distance between
 * neighbouring bases; the Bubble theme asks for a larger one. The figure is
 * the same drawing at either size.
 */
export function buildRrna5SLayout(sequence: string[], spacing: number = DIAGRAM_TEXT_SPACING) {
  const template = spacing === DIAGRAM_TEXT_SPACING ? TEXT_TEMPLATE : buildTemplateRows(spacing);
  const rows = template.rows;
  const isLengthMatched = sequence.length === RRNA_5S_LENGTH;
  const warnings = isLengthMatched
    ? []
    : [
        `5S rRNA template expects ${RRNA_5S_LENGTH} positions, but the sequence has ${sequence.length}. Showing the fixed template without partial sequence mapping.`,
      ];
  const nucleotides: RnaNucleotide[] = rows.map((row) => {
    const token = isLengthMatched ? sequence[row.position - 1] : row.base;

    return {
      pos: row.position,
      base: getRenderableBase(token) || row.base,
      x: row.x,
      y: row.y,
      sequenceIndex: isLengthMatched ? row.position : undefined,
      originalToken: isLengthMatched ? token : row.base,
      positionLabel: row.label,
      region: row.region,
      status: isLengthMatched ? "present" : "inferred",
      visible: true,
    };
  });
  const nucleotideByPos = new Map(nucleotides.map((nucleotide) => [nucleotide.pos, nucleotide]));
  const stems: RnaStem[] = rows.flatMap((row) => {
    if (!row.paired_with || row.position > row.paired_with) {
      return [];
    }

    const left = nucleotideByPos.get(row.position);
    const right = nucleotideByPos.get(row.paired_with);

    if (!left || !right) {
      return [];
    }

    return [
      {
        from: row.position,
        to: row.paired_with,
        pairStatus: getPairStatus(left.base, right.base),
      },
    ];
  });

  return {
    nucleotides,
    stems,
    warnings,
    recommendedCanvasWidth: template.canvasWidth,
    recommendedCanvasHeight: template.canvasHeight,
  };
}
