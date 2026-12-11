/**
 * The 22 tRNAs encoded in human mitochondrial DNA, as reference data for the
 * tRNA cloverleaf.
 *
 * Every value is taken from a published source and is checked in the tests:
 *
 * - `sequence`: the gene in the revised Cambridge Reference Sequence
 *   (GenBank NC_012920.1), as RNA, with the 3' CCA that is added after
 *   transcription; mt-tRNA-His also carries the G added at position -1.
 * - `labels` (the position number of every base) and `residues` (the same
 *   bases with their modifications): Suzuki et al. 2020, Nat. Commun. 11:4269,
 *   Supplementary Data 4 (doi:10.1038/s41467-020-18068-6, CC BY 4.0). The
 *   numbering is the tRNA numbering of Sprinzl; "53i" and "60i" are bases that
 *   the table places after 53 and 60 without a number of their own.
 * - `tRNAdb`: the secondary structure tRNAdb gives for the same gene (release
 *   2026.2, doi:10.1093/nar/gkag1130, CC BY 4.0), written over `sequence`.
 * - `rnacentral`: the structure of the diagram RNAcentral publishes for the
 *   gene (R2DT; CC0). mt-tRNA-Ser(AGY) has no diagram there.
 *
 * The cloverleaf is drawn from `labels`. The two structures are kept so the
 * tests can compare the drawn pairs with them.
 */
export type MtTrnaReference = {
  /** Name of the tRNA, for example "mt-tRNA-Leu(UUR)". */
  id: string;
  /** HGNC gene symbol. */
  gene: string;
  anticodon: string;
  /** Place of the gene on NC_012920.1. */
  location: string;
  /** Mature sequence, parent bases only. */
  sequence: string;
  /** Position number of each base of `sequence`. */
  labels: string[];
  /** Each base of `sequence` with its published modification, as a residue name of the dictionary. */
  residues: string[];
  tRNAdb: { id: number; structure: string };
  rnacentral?: { urs: string; model: string; structure: string };
};

const words = (text: string) => text.split(" ");

export const MT_TRNA_REFERENCES: MtTrnaReference[] = [
  {
    id: "mt-tRNA-Ala",
    gene: "MT-TA",
    anticodon: "UGC",
    location: "NC_012920.1 5587-5655 (-)",
    sequence: "AAGGGCUUAGCUUAAUUAAAGUGGCUGAUUUGCGUUCAGUUGAUGCAGAGUGGGGUUUUGCAGUCCUUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A A G G G C U U m1A m2G C U U A A U U A A A G U m2G G C U G A U U U G C m1G psi psi C A G U U G A U G C A G A G U G G G G U U U U G C A G psi C C U U A C C A"),
    tRNAdb: { id: 63505, structure: "(((((((..((((.....)))).(((((.......)))))....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS000036D40A", model: "M_Ala", structure: "(((((((..((((.....)))).(((((.......)))))....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Cys",
    gene: "MT-TC",
    anticodon: "GCA",
    location: "NC_012920.1 5761-5826 (-)",
    sequence: "AGCUCCGAGGUGAUUUUCAUAUUGAAUUGCAAAUUCGAAGAAGCAGCUUCAAACCUGCCGGGGCUUCCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A G C U C C G A m1G G U G A U U U U C A U A psi psi G A A psi U G C A i6A A psi U C G A A G A A G C A G C U U C A m1A A C C U G C C G G G G C U U C C A"),
    tRNAdb: { id: 63507, structure: "(((((((..((((...)))).(((((.......)))))....((((........)))))))))))...." },
    rnacentral: { urs: "URS000018E119", model: "M_Cys", structure: "(((((((..((((...)))).(((((.......)))))....((((........)))))))))))...." },
  },
  {
    id: "mt-tRNA-Asp",
    gene: "MT-TD",
    anticodon: "GUC",
    location: "NC_012920.1 7518-7585 (+)",
    sequence: "AAGGUAUUAGAAAAACCAUUUCAUAACUUUGUCAAAGUUAAAUUAUAGGCUAAAUCCUAUAUAUCUUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A A G G U A U U m1A m2G A A A A A C C A U U U C A psi A A C U U U Q U C A A A G U U A A A U U A U A G G C U A A A U C C U A U A U A U C U U A C C A"),
    tRNAdb: { id: 63510, structure: "(((((((..((((.....)))).(((((.......)))))....(((((......))))))))))))...." },
    rnacentral: { urs: "URS00001FC4D3", model: "M_Asp", structure: "(((((((..((((.....)))).(((((.......)))))....(((((......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Glu",
    gene: "MT-TE",
    anticodon: "UUC",
    location: "NC_012920.1 14674-14742 (-)",
    sequence: "GUUCUUGUAGUUGAAAUACAACGAUGGUUUUUCAUAUCAUUGGUCGUGGUUGUAGUCCGUGCGAGAAUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G U U C U U G U m1A m2G U U G A A A U A C A A C m2G A psi G G U U U tm5s2U U C A U A psi C A U U G G U m5C G U G G U psi G U A G U C C G U G C G A G A A U A C C A"),
    tRNAdb: { id: 63517, structure: "(((((((..((((.....)))).(((((.......)))))....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS000034E9D0", model: "M_Glu", structure: "(((((((..((((.....)))).(((((.......)))))....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Phe",
    gene: "MT-TF",
    anticodon: "GAA",
    location: "NC_012920.1 577-647 (+)",
    sequence: "GUUUAUGUAGCUUACCUCCUCAAAGCAAUACACUGAAAAUGUUUAGACGGGCUCACAUCACCCCAUAAACACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 17a 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 54 55 56 57 58 59 60 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G U U U A U G U m1A m2G C U U A C C U C C U C A A A G C A A psi A C A C U G A A ms2i6A A psi G U U U A G A m5C G G G C U C A C A U C A C C C C A U A A A C A C C A"),
    tRNAdb: { id: 63498, structure: "(((((((..((((.........)))).(.(((.......))).)....(((.........))))))))))...." },
    rnacentral: { urs: "URS00003E8921", model: "M_Phe", structure: "(((((((..((((.........)))).(.(((.......))).)....(((.........))))))))))...." },
  },
  {
    id: "mt-tRNA-Gly",
    gene: "MT-TG",
    anticodon: "UCC",
    location: "NC_012920.1 9991-10058 (+)",
    sequence: "ACUCUUUUAGUAUAAAUAGUACCGUUAACUUCCAAUUAACUAGUUUUGACAACAUUCAAAAAAGAGUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A C U C U U U U m1A m2G U A U A A A U A G U A C C G psi U A A C U U C C A A psi psi A A C U A G U U U U G A C A A C A U U C A A A A A A G A G U A C C A"),
    tRNAdb: { id: 63512, structure: "(((((((..((((.....)))).(((((.......)))))....(((((......))))))))))))...." },
    rnacentral: { urs: "URS00000C6674", model: "M_Gly", structure: "(((((((..((((.....)))).(((((.......)))))....(((((......))))))))))))...." },
  },
  {
    id: "mt-tRNA-His",
    gene: "MT-TH",
    anticodon: "GUG",
    location: "NC_012920.1 12138-12206 (+)",
    sequence: "GGUAAAUAUAGUUUAACCAAAACAUCAGAUUGUGAAUCUGACAACAGAGGCUUACGACCCCUUAUUUACCCCA",
    labels: words("-1 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G G U A A A U A U m1A m2G U U U A A C C A A A A C A psi C A G A U U Q psi G A A psi C U G A C A A m5C A G A G G C U U A C G A C C C C U U A U U U A C C C C A"),
    tRNAdb: { id: 63514, structure: ".(((((((..((((.....)))).(((((.......)))))....((.((.......)).)))))))))...." },
    rnacentral: { urs: "URS00001FBD75", model: "M_His", structure: ".(((((((..((((.....)))).(((((.......)))))....((.((.......)).)))))))))...." },
  },
  {
    id: "mt-tRNA-Ile",
    gene: "MT-TI",
    anticodon: "GAU",
    location: "NC_012920.1 4263-4331 (+)",
    sequence: "AGAAAUAUGUCUGAUAAAAGAGUUACUUUGAUAGAGUAAAUAAUAGGAGCUUAAACCCCCUUAUUUCUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A G A A A U A U m1G U C U G A U A A A A G A m22G psi psi A C U U U G A U t6A G A G U A A A U A A U A G G A G C U U A A A C C C C C U U A U U U C U A C C A"),
    tRNAdb: { id: 63501, structure: "(((((((..(((......))).(((((.......))))).....(((.(.......).))))))))))...." },
    rnacentral: { urs: "URS000025082B", model: "M_Ile", structure: "(((((((..(((......))).(((((.......))))).....(((.(.......).))))))))))...." },
  },
  {
    id: "mt-tRNA-Lys",
    gene: "MT-TK",
    anticodon: "UUU",
    location: "NC_012920.1 8295-8364 (+)",
    sequence: "CACUGUAAAGCUAACUUAGCAUUAACCUUUUAAGUUAAAGAUUAAGAGAACCAACACCUCUUUACAGUGACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 53i 54 55 56 57 58 59 60 60i 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("C A C U G U A A m1A m2G C U A A C U U A G C A psi psi A A C C U tm5s2U U U t6A A G U U A A A G A U U A A G A G A A C C A m1A C A C C U C U U U A C A G U G A C C A"),
    tRNAdb: { id: 63511, structure: "(((((((..((((...)))).(((((.......))))).....(((((.........))))))))))))...." },
    rnacentral: { urs: "URS000007A90A", model: "M_Lys", structure: "(((((((..((((...)))).(((((.......))))).....(((((.........))))))))))))...." },
  },
  {
    id: "mt-tRNA-Leu(UUR)",
    gene: "MT-TL1",
    anticodon: "UAA",
    location: "NC_012920.1 3230-3304 (+)",
    sequence: "GUUAAGAUGGCAGAGCCCGGUAAUCGCAUAAAACUUAAAACUUUACAGUCAGAGGUUCAAUUCCUCUUCUUAACACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 17a 18 19 20 20a 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G U U A A G A U m1G m2G C A G A G C C C G G D A A U C G C A psi A A A A C U tm5U A A A A C U U U A C A G U m5C A G A G G m5U psi C A m1A U U C C U C U U C U U A A C A C C A"),
    tRNAdb: { id: 63500, structure: "(((((((..((.(..........).)).((((.........)))).....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS000061A10B", model: "M_LeuTAA", structure: "(((((((..((.(..........).)).((((.........)))).....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Leu(CUN)",
    gene: "MT-TL2",
    anticodon: "UAG",
    location: "NC_012920.1 12266-12336 (+)",
    sequence: "ACUUUUAAAGGAUAACAGCUAUCCAUUGGUCUUAGGCCCCAAAAAUUUUGGUGCAACUCCAAAUAAAAGUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A C U U U U A A m1A m2G G A U A A C A G C U A U C C A psi psi G G psi C U U A G m1G C C C C A A A A A U U U U G G U G C A A C U C C A A A U A A A A G U A C C A"),
    tRNAdb: { id: 63516, structure: "(((((((..((((.......)))).((((.........))))....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS000056BD99", model: "M_LeuTAG", structure: "(((((((..((((.......)))).((((.........))))....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Met",
    gene: "MT-TM",
    anticodon: "CAU",
    location: "NC_012920.1 4402-4469 (+)",
    sequence: "AGUAAGGUCAGCUAAAUAAGCUAUCGGGCCCAUACCCCGAAAAUGUUGGUUAUACCCUUCCCGUACUACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A G U A A G G U C A G C U A A A U A A G C U A psi C G G G C C f5C A U A C C C C G A A A A U G psi U G G U psi A U A C C C U U C C C G U A C U A C C A"),
    tRNAdb: { id: 63503, structure: "((((.((..((((.....)))).(((((.......)))))....(..((......))..))).))))...." },
    rnacentral: { urs: "URS000006E464", model: "RF00005", structure: "(((((((..((((.....)))).(((((.......)))))....(((((......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Asn",
    gene: "MT-TN",
    anticodon: "GUU",
    location: "NC_012920.1 5657-5729 (-)",
    sequence: "UAGAUUGAAGCCAGUUGAUUAGGGUGCUUAGCUGUUAACUAAGUGUUUGUGGGUUUAAGUCCCAUUGGUCUAGCCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 20 20a 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 47 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("U A G A U U G A m1A m2G C C A G U U G A D U A G G G U G C psi U A G C U Q U U t6A A C psi A A G U G U U U G U G G G m5U psi U A A G U C C C A U U G G U C U A G C C A"),
    tRNAdb: { id: 63506, structure: "(((((((..(((..........))).(((((.......))))).....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS00004206E2", model: "M_Asn", structure: "(((((((..(((..........))).(((((.......))))).....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Pro",
    gene: "MT-TP",
    anticodon: "UGG",
    location: "NC_012920.1 15956-16023 (-)",
    sequence: "CAGAGAAUAGUUUAAAUUAGAAUCUUAGCUUUGGGUGCUAAUGGUGGAGUUAAAGACUUUUUCUCUGACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 54 55 56 57 58 59 60 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("C A G A G A A U m1A G U U U A A A U U A G A A U C psi U A G C psi U U G G m1G psi G C U A A U G G U G G A G m5U psi A A A G A C U U U psi psi C U C U G A C C A"),
    tRNAdb: { id: 63519, structure: "(((((((..((((......)))).(((((.......)))))....(((((.....))))))))))))...." },
    rnacentral: { urs: "URS000002176F", model: "M_Pro", structure: "(((((((..((((......)))).(((((.......)))))....((((.......)))))))))))...." },
  },
  {
    id: "mt-tRNA-Gln",
    gene: "MT-TQ",
    anticodon: "UUG",
    location: "NC_012920.1 4329-4400 (-)",
    sequence: "UAGGAUGGGGUGUGAUAGGUGGCACGGAGAAUUUUGGAUUCUCAGGGAUGGGUUCGAUUCUCAUAGUCCUAGCCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("U A G G A U G G m1G G U G U G A U A G G D G G C A C G G A G A A U psi tm5s2U U G m1G A psi psi C U C A G G G A U G G G m5U psi C G A U U C U C A U A G U C C U A G C C A"),
    tRNAdb: { id: 63502, structure: "((((((...((((........)))).(((((.......)))))....(((((.......))))).))))))...." },
    rnacentral: { urs: "URS000019B78E", model: "M_Gln", structure: "((((((...((((........)))).(((((.......)))))....(((((.......))))).))))))...." },
  },
  {
    id: "mt-tRNA-Arg",
    gene: "MT-TR",
    anticodon: "UCG",
    location: "NC_012920.1 10405-10469 (+)",
    sequence: "UGGUAUAUAGUUUAAACAAAACGAAUGAUUUCGACUCAUUAAAUUAUGAUAAUCAUAUUUACCAACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 56 57 58 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("U G G U A U A U m1A m2G U U U A A m1A C A A A A C m2G A A U G A psi U U C G A C psi C A U U A A A U U A U G A U A A U C A U A U U U A C C A A C C A"),
    tRNAdb: { id: 63513, structure: "(((((.(..((((.....)))).(((((.......)))))....(((((...)))))).)))))...." },
    rnacentral: { urs: "URS00005983A6", model: "M_Arg", structure: "(((((.(..((((.....)))).(((((.......)))))....(((((...)))))).)))))...." },
  },
  {
    id: "mt-tRNA-Ser(UCN)",
    gene: "MT-TS1",
    anticodon: "UGA",
    location: "NC_012920.1 7446-7514 (-)",
    sequence: "GAAAAAGUCAUGGAGGCCAUGGGGUUGGCUUGAAACCAGCUUUGGGGGGUUCGAUUCCUUCCUUUUUUGCCA",
    labels: words("1 2 3 4 5 6 7 9 10 11 12 13 14 15 18 19 20 22 23 24 25 26 27a 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 43a 44 45 46 49 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G A A A A A G U C A U G G A G G C C A U G G G G psi U G G m3C U U G A ms2i6A A C C A G C U U U G G G G G G m5U psi C G m1A U U C C U U C C U U U U U U G C C A"),
    tRNAdb: { id: 63509, structure: "(((((((((((.......)))).(((((.......)))))....(((((.......))))))))))))...." },
    rnacentral: { urs: "URS000025B782", model: "M_SerTGA", structure: "(((((((((((.......)))).(((((.......)))))....(((((.......))))))))))))...." },
  },
  {
    id: "mt-tRNA-Ser(AGY)",
    gene: "MT-TS2",
    anticodon: "GCU",
    location: "NC_012920.1 12207-12265 (+)",
    sequence: "GAGAAAGCUCACAAGAACUGCUAACUCAUGCCCCCAUGUCUAACAACAUGGCUUUCUCACCA",
    labels: words("1 2 3 4 5 6 7 9 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 60 60i 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G A G A A A G C U C A C A A G A A C U G C U t6A A C U C A U G C C m5C m5C m5C A U G U C U A A C A A C A U G G C U U U C U C A C C A"),
    tRNAdb: { id: 63515, structure: "(((((((.....(.((.........)).)....(((((........))))))))))))...." },
  },
  {
    id: "mt-tRNA-Thr",
    gene: "MT-TT",
    anticodon: "UGU",
    location: "NC_012920.1 15888-15953 (+)",
    sequence: "GUCCUUGUAGUAUAAACUAAUACACCAGUCUUGUAAACCGGAGAUGAAAACCUUUUUCCAAGGACACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 56 57 58 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G U C C U U G U m1A m2G U A U A A A C U A A U A C A C C A G U m3C U U G U t6A A A C C G G A G A U G A A A A C C U U U U U C C A A G G A C A C C A"),
    tRNAdb: { id: 63518, structure: "(((((((..((((......)))).((.((.......)).))....(((((...))))))))))))...." },
    rnacentral: { urs: "URS00000FCDE9", model: "M_Thr", structure: "(((((((..((((......)))).((.((.......)).))....(((((...))))))))))))...." },
  },
  {
    id: "mt-tRNA-Val",
    gene: "MT-TV",
    anticodon: "UAC",
    location: "NC_012920.1 1602-1670 (+)",
    sequence: "CAGAGUGUAGCUUAACACAAAGCACCCAACUUACACUUAGGAGAUUUCAACUUAACUUGACCGCUCUGACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 54 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("C A G A G U G U m1A m2G C U U A A C A C A A A G C A C C C A A C U U A C A C psi U A G G A G A U U U C A A C U U A A C U U G A C C G C U C U G A C C A"),
    tRNAdb: { id: 63499, structure: "(((((((..((((......)))).((.((.......)).)).....((((......)))).)))))))...." },
    rnacentral: { urs: "URS00002D2D8F", model: "M_Val", structure: "(((((((..((((......)))).((.((.......)).)).....((((......)))).)))))))...." },
  },
  {
    id: "mt-tRNA-Trp",
    gene: "MT-TW",
    anticodon: "UCA",
    location: "NC_012920.1 5512-5579 (+)",
    sequence: "AGAAAUUUAGGUUAAAUACAGACCAAGAGCCUUCAAAGCCCUCAGUAAGUUGCAAUACUUAAUUUCUGCCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 54 55 56 57 58 59 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("A G A A A U U U m1A m2G G U U A A A U A C A G A C C A A G A G C C U tm5U C A ms2i6A A G C C C U C A G U A A G U U G C A A U A C U U A A U U U C U G C C A"),
    tRNAdb: { id: 63504, structure: "(((((((..((((.......)))).((.((.......)).))....((((......)))))))))))...." },
    rnacentral: { urs: "URS000012396D", model: "M_Trp", structure: "(((((((..((((.......)))).((.((.......)).))....((((......)))))))))))...." },
  },
  {
    id: "mt-tRNA-Tyr",
    gene: "MT-TY",
    anticodon: "GUA",
    location: "NC_012920.1 5826-5891 (-)",
    sequence: "GGUAAAAUGGCUGAGUGAAGCAUUGGACUGUAAAUCUAAAGACAGGGGUUAGGCCUCUUUUUACCACCA",
    labels: words("1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 43 44 45 46 48 49 50 51 52 53 55 56 57 58 59 61 62 63 64 65 66 67 68 69 70 71 72 73 74 75 76"),
    residues: words("G G U A A A A U m1G m2G C U G A G U G A A G C A psi psi G G A C U Q U A ms2i6A A psi C U A A A G A m5C A G G G G U U A G G C C U C U U U U U A C C A C C A"),
    tRNAdb: { id: 63508, structure: "(((((((..(((......))).(((((.......)))))....(((((.....))))))))))))...." },
    rnacentral: { urs: "URS00000F3F5E", model: "M_Tyr", structure: "(((((((..(((......))).(((((.......)))))....(((((.....))))))))))))...." },
  },
];
