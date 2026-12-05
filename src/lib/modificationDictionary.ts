import {
  MODIFICATION_MAPPING_ENTRIES,
  getBaseForModificationSymbol,
  resolveModificationToken,
} from "./modificationMapping";
import type { RnaNucleotide } from "./types";

export type DictionaryBase = "A" | "C" | "G" | "U";

export type DictionaryEntry = {
  /** One-letter code used in sequences, when the dictionary has a usable one. */
  code: string | null;
  /** Short symbol drawn on the figure, for example ms2i6A. */
  symbol: string;
  /** Full chemical name. */
  name: string;
  /** Parent base the residue is drawn as. */
  base: DictionaryBase;
};

export type DictionaryUsage = {
  entry: DictionaryEntry;
  positions: Array<{ pos: number; label: string }>;
};

export const DICTIONARY_SOURCE_URL =
  "https://github.com/Chencharl/rna-layout-tool/blob/main/symblol_notebook/symbol_mapping.csv";

/** Names from symblol_notebook/symbol_mapping.csv, keyed by symbol. */
const NAME_BY_SYMBOL: Record<string, string> = {
  "?A": "unknown modified adenosine",
  m1A: "1-methyladenosine",
  m2A: "2-methyladenosine",
  i6A: "N6-isopentenyladenosine",
  ms2i6A: "2-methylthio-N6-isopentenyladenosine",
  m6A: "N6-methyladenosine",
  t6A: "N6-threonylcarbamoyladenosine",
  m6t6A: "N6-methyl-N6-threonylcarbamoyladenosine",
  ms2t6A: "2-methylthio-N6-threonylcarbamoyladenosine",
  Am: "2'-O-methyladenosine",
  I: "inosine",
  m1I: "1-methylinosine",
  "Ar(p)": "2'-O-ribosyladenosine (phosphate)",
  io6A: "N6-(cis-hydroxyisopentenyl)adenosine",
  "?C": "unknown modified cytidine",
  s2C: "2-thiocytidine",
  Cm: "2'-O-methylcytidine",
  ac4C: "N4-acetylcytidine",
  m5C: "5-methylcytidine",
  m3C: "3-methylcytidine",
  k2C: "lysidine",
  f5C: "5-formylcytidine",
  f5Cm: "5-formyl-2'-O-methylcytidine",
  "?G": "unknown modified guanosine",
  "G'": "di-guanosine",
  m1G: "1-methylguanosine",
  m2G: "N2-methylguanosine",
  Gm: "2'-O-methylguanosine",
  m22G: "N2,N2-dimethylguanosine",
  m22Gm: "N2,N2,2'-O-trimethylguanosine",
  m7G: "7-methylguanosine",
  fa7d7G: "archaeosine",
  Q: "queuosine",
  manQ: "mannosyl-queuosine",
  galQ: "galactosyl-queuosine",
  yW: "wybutosine",
  o2yW: "peroxywybutosine",
  "?U": "unknown modified uridine",
  mnm5U: "5-methylaminomethyluridine",
  s2U: "2-thiouridine",
  Um: "2'-O-methyluridine",
  s4U: "4-thiouridine",
  ncm5U: "5-carbamoylmethyluridine",
  mcm5U: "5-methoxycarbonylmethyluridine",
  mnm5s2U: "5-methylaminomethyl-2-thiouridine",
  mcm5s2U: "5-methoxycarbonylmethyl-2-thiouridine",
  cmo5U: "uridine 5-oxyacetic acid",
  mo5U: "5-methoxyuridine",
  cmnm5U: "5-carboxymethylaminomethyluridine",
  cmnm5s2U: "5-carboxymethylaminomethyl-2-thiouridine",
  acp3U: "3-(3-amino-3-carboxypropyl)uridine",
  "acp3U+Cy3B": "3-(3-amino-3-carboxypropyl)uridine + Cy3B",
  mchm5U: "5-(carboxyhydroxymethyl)uridine methyl ester",
  cmnm5Um: "5-carboxymethylaminomethyl-2'-O-methyluridine",
  ncm5Um: "5-carbamoylmethyl-2'-O-methyluridine",
  D: "dihydrouridine",
  "@": "dihydrouridine",
  psi: "pseudouridine",
  m1psi: "1-methylpseudouridine",
  psim: "2'-O-methylpseudouridine",
  m5U: "ribosylthymine",
  m5s2U: "5-methyl-2-thiouridine",
  m5Um: "5,2'-O-dimethyluridine",
  tm5s2U: "5-taurinomethyl-2-thiouridine",
  tm5U: "5-taurinomethyluridine",
  mcm5Um: "5-methoxycarbonylmethyl-2'-O-methyluridine",
  hm5C: "5-hydroxymethylcytidine",
  hm5Cm: "2'-O-methyl-5-hydroxymethylcytidine",
  OHyW: "hydroxywybutosine",
};

const PLAIN_SYMBOLS = new Set(["A", "C", "G", "U"]);

/** A code is usable in a sequence when it is one printable ASCII character. */
function isUsableCode(code: string) {
  return code.length === 1 && code >= "!" && code <= "~";
}

function buildDictionary(): DictionaryEntry[] {
  const bySymbol = new Map<string, DictionaryEntry>();

  MODIFICATION_MAPPING_ENTRIES.forEach(({ code, symbol }) => {
    if (PLAIN_SYMBOLS.has(symbol)) {
      return;
    }

    const base = getBaseForModificationSymbol(symbol);
    if (!base) {
      return;
    }

    const usableCode = isUsableCode(code) ? code : null;
    const existing = bySymbol.get(symbol);

    if (existing) {
      // The same symbol can be listed twice; keep the row whose code can be typed.
      if (!existing.code && usableCode) {
        existing.code = usableCode;
      }
      return;
    }

    bySymbol.set(symbol, {
      code: usableCode,
      symbol,
      name: NAME_BY_SYMBOL[symbol] ?? "",
      base,
    });
  });

  return [...bySymbol.values()];
}

export const MODIFICATION_DICTIONARY: DictionaryEntry[] = buildDictionary();

const ENTRY_BY_SYMBOL = new Map(MODIFICATION_DICTIONARY.map((entry) => [entry.symbol, entry]));

/** Looks up a sequence token (one-letter code or symbol) in the dictionary. */
export function findDictionaryEntry(token: string | undefined | null): DictionaryEntry | null {
  if (!token) {
    return null;
  }

  const resolved = resolveModificationToken(token);
  if (!resolved?.modification) {
    return null;
  }

  return ENTRY_BY_SYMBOL.get(resolved.modification) ?? null;
}

/** The token to write into a sequence for an entry: its code when it has one. */
export function getSequenceTokenForEntry(entry: DictionaryEntry): string {
  return entry.code ?? entry.symbol;
}

export function searchDictionary(
  query: string,
  base: DictionaryBase | "all" = "all",
): DictionaryEntry[] {
  const trimmed = query.trim();
  const needle = trimmed.toLowerCase();
  const matches = MODIFICATION_DICTIONARY.filter((entry) => {
    if (base !== "all" && entry.base !== base) {
      return false;
    }

    if (!needle) {
      return true;
    }

    return (
      entry.code === trimmed ||
      entry.symbol.toLowerCase().includes(needle) ||
      entry.name.toLowerCase().includes(needle)
    );
  });

  if (!needle) {
    return matches;
  }

  // Codes are case-sensitive (X and x are different residues), so an exact
  // code or symbol hit goes first; the rest keep the order of the table.
  const rank = (entry: DictionaryEntry) =>
    entry.code === trimmed ? 0 : entry.symbol === trimmed ? 1 : 2;

  return [...matches].sort((left, right) => rank(left) - rank(right));
}

/** Modified residues on the canvas, grouped by dictionary entry, in 5'→3' order. */
export function summarizeDictionaryUsage(nucleotides: RnaNucleotide[]): DictionaryUsage[] {
  const usage = new Map<string, DictionaryUsage>();

  [...nucleotides]
    .filter((nucleotide) => nucleotide.status !== "missing" && nucleotide.modification)
    .sort(
      (left, right) =>
        (left.sequenceIndex ?? left.pos) - (right.sequenceIndex ?? right.pos) ||
        left.pos - right.pos,
    )
    .forEach((nucleotide) => {
      const symbol = nucleotide.modification as string;
      const entry =
        ENTRY_BY_SYMBOL.get(symbol) ??
        ({
          code: null,
          symbol,
          name: "",
          base: (getBaseForModificationSymbol(symbol) ?? "U") as DictionaryBase,
        } satisfies DictionaryEntry);
      const group = usage.get(symbol) ?? { entry, positions: [] };

      group.positions.push({
        pos: nucleotide.pos,
        label:
          nucleotide.positionLabel ??
          nucleotide.sprinzlLabel ??
          nucleotide.sequenceIndex?.toString() ??
          nucleotide.pos.toString(),
      });
      usage.set(symbol, group);
    });

  return [...usage.values()];
}
