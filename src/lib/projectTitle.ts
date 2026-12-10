import type { RnaTemplate } from "./types";

/**
 * Short structure names used in figure titles. The title of a figure follows
 * the structure that is on the canvas ("<structure> working layout"), so it
 * never names a specific RNA that the user did not enter.
 */
const STRUCTURE_LABELS: Record<string, string> = {
  trna_classic: "tRNA cloverleaf",
  linear_generic: "mRNA linear strand",
  mirna_hairpin: "miRNA hairpin",
  rrna_5s_secondary_structure: "5S rRNA",
  rrna_5_8s_secondary_structure: "5.8S rRNA",
  free_canvas: "Free canvas",
};

export const TITLE_SUFFIX = "working layout";

export function getStructureLabel(template: Pick<RnaTemplate, "id" | "name">): string {
  return STRUCTURE_LABELS[template.id] ?? template.name;
}

export function getAutoTitle(template: Pick<RnaTemplate, "id" | "name">): string {
  return `${getStructureLabel(template)} ${TITLE_SUFFIX}`;
}
