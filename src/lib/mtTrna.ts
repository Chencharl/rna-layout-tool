import { getRenderableBase } from "./annotations";
import { MT_TRNA_REFERENCES, type MtTrnaReference } from "./mtTrnaReferences";
import { buildSprinzlTRnaLayout, type SprinzlLayoutResult } from "./sprinzl";

/**
 * Human mitochondrial tRNAs do not fit the frame of a cytosolic tRNA: their D
 * and T loops have from 3 to 10 bases, stems are a pair short or a pair long,
 * and mt-tRNA-Ser(AGY) has no D arm. Where a base belongs cannot be told from
 * the length of the sequence, so a sequence that is one of the 22 reference
 * mt-tRNAs is drawn with the position numbers published for that tRNA.
 */
export type MtTrnaMatch = {
  reference: MtTrnaReference;
  /** Published position number of each base of the sequence. */
  labels: string[];
  /** 1-based places in the sequence where the base is not the reference base. */
  differences: number[];
};

/** A variant of a reference may differ from it by this many bases. */
const MAX_DIFFERENCES = 3;
const TAIL_LENGTH = 3;

function parentBases(sequence: string[]) {
  return sequence.map((token) => getRenderableBase(token).toUpperCase().replace("T", "U"));
}

/**
 * The reference mt-tRNA that `sequence` is, if it is one: the mature tRNA, or
 * the same without all or part of the CCA end (the gene), or mt-tRNA-His
 * without the G at -1. Modified residues are compared by their parent base.
 * Up to three substituted bases are accepted, so that a variant of a
 * reference is drawn in the same frame; insertions and deletions are not.
 */
export function matchMtTrnaReference(sequence: string[]): MtTrnaMatch | undefined {
  const bases = parentBases(sequence);
  let best: MtTrnaMatch | undefined;

  for (const reference of MT_TRNA_REFERENCES) {
    const leads = reference.labels[0] === "-1" ? [0, 1] : [0];

    for (const lead of leads) {
      const end = lead + bases.length;
      const missingTail = reference.sequence.length - end;
      if (missingTail < 0 || missingTail > TAIL_LENGTH) {
        continue;
      }

      const differences: number[] = [];
      for (let index = 0; index < bases.length && differences.length <= MAX_DIFFERENCES; index += 1) {
        if (bases[index] !== reference.sequence[lead + index]) {
          differences.push(index + 1);
        }
      }

      if (differences.length <= MAX_DIFFERENCES && (!best || differences.length < best.differences.length)) {
        best = { reference, labels: reference.labels.slice(lead, end), differences };
      }
    }
  }

  return best;
}

function listPositions(labels: string[]) {
  if (labels.length <= 1) {
    return labels.join("");
  }

  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

export type TrnaCloverleafLayout = SprinzlLayoutResult & { mtReference?: MtTrnaReference };

/**
 * Cloverleaf for any tRNA sequence. A human mt-tRNA reference is drawn with
 * its published numbering; every other sequence with the general tRNA frame.
 */
export function buildTrnaCloverleafLayout(
  sequence: string[],
  options: { runValidation?: boolean; dotBracket?: string } = {},
): TrnaCloverleafLayout {
  const match = matchMtTrnaReference(sequence);
  if (!match) {
    return buildSprinzlTRnaLayout(sequence, options);
  }

  const layout = buildSprinzlTRnaLayout(sequence, { ...options, labels: match.labels });
  const warnings = [...layout.warnings];
  if (match.differences.length > 0) {
    const positions = match.differences.map((place) => match.labels[place - 1]);
    warnings.unshift(
      `${match.differences.length === 1 ? "Position" : "Positions"} ${listPositions(positions)} ${
        match.differences.length === 1 ? "differs" : "differ"
      } from the ${match.reference.id} reference. The figure keeps the frame of the reference.`,
    );
  }

  return { ...layout, warnings, mtReference: match.reference };
}

/** Sequence text for the editor: the reference with or without its published modifications. */
export function mtTrnaSequenceText(reference: MtTrnaReference, withModifications: boolean) {
  return withModifications ? reference.residues.join(" ") : reference.sequence;
}
