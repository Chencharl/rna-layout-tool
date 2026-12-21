/**
 * Vector PDF from the exported SVG figure. The same file with the extension
 * `.ai` opens in Adobe Illustrator, which reads PDF.
 *
 * The figure is one page, one SVG unit to one point. Text stays text: it is
 * written in Arial and Arial Bold by name (not embedded: both are on macOS and
 * Windows, so Illustrator opens the labels as editable Arial), and the Greek
 * letters and the few signs Arial's Windows code page lacks (Ψ, ′, →, −) in
 * the standard Symbol font. Glyph widths are those of the Adobe core font
 * metrics for Helvetica, which Arial shares.
 *
 * Only what the editor draws is handled: rect, circle, ellipse, line,
 * polyline, polygon and text with tspan. Anything else is reported in
 * `skipped`, never dropped silently.
 */

// Widths of the characters 32 to 255 of the Windows code page, in 1/1000 em.
const WIDTHS_REGULAR: number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
  556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 0,
  556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667,
  278, 333, 556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333,
  400, 584, 333, 333, 333, 556, 537, 278, 333, 333, 365, 556, 834, 834, 834, 611,
  667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278,
  722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611,
  556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500,
];
const WIDTHS_BOLD: number[] = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
  611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 0,
  556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0,
  0, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667,
  278, 333, 556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333,
  400, 584, 333, 333, 333, 611, 556, 278, 333, 333, 365, 556, 834, 834, 834, 611,
  722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278, 278, 278,
  722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611,
  556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278,
  611, 611, 611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556,
];
// Unicode code point: [code in the Symbol font, width].
const SYMBOL_GLYPHS: Record<number, [number, number]> = {
  913: [65, 722], 914: [66, 667], 915: [71, 603], 917: [69, 611], 918: [90, 611], 919: [72, 722], 920: [81,
  741], 921: [73, 333], 922: [75, 722], 923: [76, 686], 924: [77, 889], 925: [78, 722], 926: [88, 645],
  927: [79, 722], 928: [80, 768], 929: [82, 556], 931: [83, 592], 932: [84, 611], 933: [85, 690], 934: [70,
  763], 935: [67, 722], 936: [89, 795], 945: [97, 631], 946: [98, 549], 947: [103, 411], 948: [100, 494],
  949: [101, 439], 950: [122, 494], 951: [104, 603], 952: [113, 521], 953: [105, 329], 954: [107, 549],
  955: [108, 549], 957: [110, 521], 958: [120, 493], 959: [111, 549], 960: [112, 549], 961: [114, 549],
  962: [86, 439], 963: [115, 603], 964: [116, 439], 965: [117, 576], 966: [102, 521], 967: [99, 549],
  968: [121, 686], 969: [119, 686], 977: [74, 631], 978: [161, 620], 981: [106, 603], 982: [118, 713],
  8242: [162, 247], 8243: [178, 411], 8260: [164, 167], 8465: [193, 686], 8472: [195, 987], 8476: [194, 795],
  8486: [87, 768], 8501: [192, 823], 8592: [172, 987], 8593: [173, 603], 8594: [174, 987], 8595: [175, 603],
  8596: [171, 1042], 8629: [191, 658], 8656: [220, 987], 8657: [221, 603], 8658: [222, 987], 8659: [223, 603],
  8660: [219, 1042], 8704: [34, 713], 8706: [182, 494], 8707: [36, 549], 8709: [198, 823], 8710: [68, 612],
  8711: [209, 713], 8712: [206, 713], 8713: [207, 713], 8715: [39, 439], 8719: [213, 823], 8721: [229, 713],
  8722: [45, 549], 8727: [42, 500], 8730: [214, 549], 8733: [181, 713], 8734: [165, 713], 8736: [208, 768],
  8743: [217, 603], 8744: [218, 603], 8745: [199, 768], 8746: [200, 768], 8747: [242, 274], 8756: [92, 863],
  8764: [126, 549], 8773: [64, 549], 8776: [187, 549], 8800: [185, 549], 8801: [186, 549], 8804: [163, 549],
  8805: [179, 549], 8834: [204, 713], 8835: [201, 713], 8836: [203, 713], 8838: [205, 713], 8839: [202, 713],
  8853: [197, 768], 8855: [196, 768], 8869: [94, 658], 8901: [215, 250], 8992: [243, 686], 8993: [245, 686],
  9001: [225, 329], 9002: [241, 329], 9674: [224, 494], 9824: [170, 753], 9827: [167, 753], 9829: [169, 753],
  9830: [168, 753],
};
// Code points of the Windows code page that are not Latin-1.
const CP1252_EXTRA: Record<number, number> = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};

// Arial, in em: used to place text the way the SVG baseline keywords ask.
const ARIAL = { ascent: 0.905, descent: 0.212, capHeight: 0.716, xHeight: 0.519 };

type FontKey = "F1" | "F2" | "F3";

interface SvgNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<SvgNode | string>;
}

interface Style {
  fill: string;
  stroke: string;
  strokeWidth: number;
  lineCap: string;
  dash: string;
  fontSize: number;
  fontWeight: string;
  anchor: string;
  baseline: string;
  fillOpacity: number;
  strokeOpacity: number;
  opacity: number;
}

export interface PdfExportResult {
  bytes: Uint8Array;
  /** Elements the converter does not draw, by tag name. Empty for the editor's own figures. */
  skipped: Record<string, number>;
  /** Characters with no glyph in Arial's code page or in Symbol; they are written as "?". */
  unsupportedCharacters: string[];
  width: number;
  height: number;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (whole, name: string) => {
    if (name.startsWith("#x")) return String.fromCodePoint(parseInt(name.slice(2), 16));
    if (name.startsWith("#")) return String.fromCodePoint(parseInt(name.slice(1), 10));
    return ENTITIES[name] ?? whole;
  });
}

/** A small reader for the well-formed SVG the editor serializes. */
export function parseSvgMarkup(markup: string): SvgNode {
  const root: SvgNode = { tag: "#root", attrs: {}, children: [] };
  const stack: SvgNode[] = [root];
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!DOCTYPE[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (let match = token.exec(markup); match; match = token.exec(markup)) {
    const parent = stack[stack.length - 1];
    if (match[1] !== undefined) {
      parent.children.push(match[1]);
    } else if (match[2] !== undefined) {
      if (stack.length > 1) stack.pop();
    } else if (match[3] !== undefined) {
      const node: SvgNode = { tag: match[3].replace(/^svg:/, ""), attrs: {}, children: [] };
      const attribute = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      for (let found = attribute.exec(match[4]); found; found = attribute.exec(match[4])) {
        node.attrs[found[1]] = decodeEntities(found[2] ?? found[3] ?? "");
      }
      parent.children.push(node);
      if (!match[5]) stack.push(node);
    } else if (match[6] !== undefined) {
      parent.children.push(decodeEntities(match[6]));
    }
  }
  const svg = root.children.find((child): child is SvgNode => typeof child !== "string" && child.tag === "svg");
  if (!svg) {
    throw new Error("The figure has no <svg> element.");
  }
  return svg;
}

const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255],
  gray: [128, 128, 128], grey: [128, 128, 128], silver: [192, 192, 192], yellow: [255, 255, 0],
  orange: [255, 165, 0], purple: [128, 0, 128],
};

/** CSS colour to red, green, blue in 0..1 and alpha; `null` for none or transparent. */
export function parseColor(value: string): { rgb: [number, number, number]; alpha: number } | null {
  const text = value.trim().toLowerCase();
  if (!text || text === "none" || text === "transparent") return null;
  if (text === "currentcolor") return { rgb: [0, 0, 0], alpha: 1 };
  const hex = /^#([0-9a-f]{3,8})$/.exec(text);
  if (hex) {
    const digits = hex[1];
    const full = digits.length <= 4 ? digits.split("").map((digit) => digit + digit).join("") : digits;
    if (full.length !== 6 && full.length !== 8) return null;
    const part = (index: number) => parseInt(full.slice(index, index + 2), 16) / 255;
    const alpha = full.length === 8 ? part(6) : 1;
    return alpha === 0 ? null : { rgb: [part(0), part(2), part(4)], alpha };
  }
  const functional = /^rgba?\(([^)]*)\)$/.exec(text);
  if (functional) {
    const parts = functional[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const channel = (part: string) => (part.endsWith("%") ? parseFloat(part) / 100 : parseFloat(part) / 255);
    const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
    if (!(alpha > 0)) return null;
    return { rgb: [channel(parts[0]), channel(parts[1]), channel(parts[2])], alpha: Math.min(alpha, 1) };
  }
  const named = NAMED_COLORS[text];
  return named ? { rgb: [named[0] / 255, named[1] / 255, named[2] / 255], alpha: 1 } : { rgb: [0, 0, 0], alpha: 1 };
}

function num(value: string | undefined, fallback = 0): number {
  if (value === undefined) return fallback;
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function fmt(value: number): string {
  const text = value.toFixed(3).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
}

function isBold(weight: string): boolean {
  return weight === "bold" || weight === "bolder" || num(weight, 400) >= 600;
}

/** One character as a font and a code in that font, with its width in 1/1000 em. */
function encodeCharacter(codePoint: number, bold: boolean): { font: FontKey; code: number; width: number } | null {
  const widths = bold ? WIDTHS_BOLD : WIDTHS_REGULAR;
  const latin = (codePoint >= 0x20 && codePoint <= 0x7e) || (codePoint >= 0xa0 && codePoint <= 0xff)
    ? codePoint
    : CP1252_EXTRA[codePoint];
  if (latin !== undefined) {
    return { font: bold ? "F2" : "F1", code: latin, width: widths[latin - 32] };
  }
  const symbol = SYMBOL_GLYPHS[codePoint];
  return symbol ? { font: "F3", code: symbol[0], width: symbol[1] } : null;
}

function pdfString(codes: number[]): string {
  let out = "(";
  codes.forEach((code) => {
    if (code === 0x28 || code === 0x29 || code === 0x5c) out += `\\${String.fromCharCode(code)}`;
    else if (code < 0x20 || code > 0x7e) out += `\\${code.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(code);
  });
  return `${out})`;
}

function hexUtf16(text: string): string {
  let out = "<FEFF";
  for (let index = 0; index < text.length; index += 1) {
    out += text.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0");
  }
  return `${out}>`;
}

function applyStyle(node: SvgNode, parent: Style): Style {
  const attrs: Record<string, string> = { ...node.attrs };
  (node.attrs.style ?? "").split(";").forEach((declaration) => {
    const colon = declaration.indexOf(":");
    if (colon > 0) attrs[declaration.slice(0, colon).trim()] = declaration.slice(colon + 1).trim();
  });
  const style: Style = { ...parent };
  if (attrs.fill !== undefined) style.fill = attrs.fill;
  if (attrs.stroke !== undefined) style.stroke = attrs.stroke;
  if (attrs["stroke-width"] !== undefined) style.strokeWidth = num(attrs["stroke-width"], 1);
  if (attrs["stroke-linecap"] !== undefined) style.lineCap = attrs["stroke-linecap"];
  if (attrs["stroke-dasharray"] !== undefined) style.dash = attrs["stroke-dasharray"];
  if (attrs["font-size"] !== undefined) {
    const size = attrs["font-size"];
    style.fontSize = size.endsWith("%") ? (parent.fontSize * parseFloat(size)) / 100
      : size.endsWith("em") ? parent.fontSize * parseFloat(size)
      : num(size, parent.fontSize);
  }
  if (attrs["font-weight"] !== undefined) style.fontWeight = attrs["font-weight"];
  if (attrs["text-anchor"] !== undefined) style.anchor = attrs["text-anchor"];
  if (attrs["dominant-baseline"] !== undefined) style.baseline = attrs["dominant-baseline"];
  if (attrs["fill-opacity"] !== undefined) style.fillOpacity = num(attrs["fill-opacity"], 1);
  if (attrs["stroke-opacity"] !== undefined) style.strokeOpacity = num(attrs["stroke-opacity"], 1);
  if (attrs.opacity !== undefined) style.opacity = parent.opacity * num(attrs.opacity, 1);
  return style;
}

function isHidden(node: SvgNode): boolean {
  const style = node.attrs.style ?? "";
  return node.attrs.display === "none" || node.attrs.visibility === "hidden" || /display\s*:\s*none/.test(style);
}

/**
 * Converts the standalone SVG of a figure (see `createStandaloneSvgMarkup`)
 * into a one-page PDF.
 */
export function svgMarkupToPdf(markup: string, options: { title?: string; creationDate?: Date } = {}): PdfExportResult {
  const svg = parseSvgMarkup(markup);
  const viewBox = (svg.attrs.viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  const [originX, originY, width, height] = viewBox.length === 4 && viewBox.every(Number.isFinite)
    ? viewBox
    : [0, 0, num(svg.attrs.width, 1280), num(svg.attrs.height, 980)];

  const skipped: Record<string, number> = {};
  const unsupported = new Set<string>();
  const graphicsStates: string[] = [];
  const content: string[] = [];

  const graphicsState = (fillAlpha: number, strokeAlpha: number): string => {
    if (fillAlpha >= 0.999 && strokeAlpha >= 0.999) return "";
    const key = `/ca ${fmt(fillAlpha)} /CA ${fmt(strokeAlpha)}`;
    let index = graphicsStates.indexOf(key);
    if (index < 0) index = graphicsStates.push(key) - 1;
    return `/GS${index + 1} gs `;
  };

  const paint = (path: string, style: Style, closed: boolean) => {
    const fill = closed ? parseColor(style.fill) : null;
    const stroke = style.strokeWidth > 0 ? parseColor(style.stroke) : null;
    if (!fill && !stroke) return;
    let ops = "q ";
    ops += graphicsState(
      fill ? fill.alpha * style.fillOpacity * style.opacity : 1,
      stroke ? stroke.alpha * style.strokeOpacity * style.opacity : 1,
    );
    if (fill) ops += `${fill.rgb.map(fmt).join(" ")} rg `;
    if (stroke) {
      ops += `${stroke.rgb.map(fmt).join(" ")} RG ${fmt(style.strokeWidth)} w `;
      if (style.lineCap === "round") ops += "1 J ";
      if (style.lineCap === "square") ops += "2 J ";
      const dash = style.dash.split(/[\s,]+/).map(Number).filter((value) => Number.isFinite(value) && value >= 0);
      if (style.dash && style.dash !== "none" && dash.length > 0 && dash.some((value) => value > 0)) {
        ops += `[${(dash.length % 2 ? [...dash, ...dash] : dash).map(fmt).join(" ")}] 0 d `;
      }
    }
    ops += `${path} ${fill && stroke ? "B" : fill ? "f" : "S"} Q`;
    content.push(ops);
  };

  const ellipsePath = (cx: number, cy: number, rx: number, ry: number): string => {
    const kx = rx * 0.5522847498;
    const ky = ry * 0.5522847498;
    const p = (x: number, y: number) => `${fmt(x)} ${fmt(y)}`;
    return [
      `${p(cx + rx, cy)} m`,
      `${p(cx + rx, cy + ky)} ${p(cx + kx, cy + ry)} ${p(cx, cy + ry)} c`,
      `${p(cx - kx, cy + ry)} ${p(cx - rx, cy + ky)} ${p(cx - rx, cy)} c`,
      `${p(cx - rx, cy - ky)} ${p(cx - kx, cy - ry)} ${p(cx, cy - ry)} c`,
      `${p(cx + kx, cy - ry)} ${p(cx + rx, cy - ky)} ${p(cx + rx, cy)} c h`,
    ].join(" ");
  };

  const rectPath = (x: number, y: number, w: number, h: number, rx: number, ry: number): string => {
    if (rx <= 0 && ry <= 0) return `${fmt(x)} ${fmt(y)} ${fmt(w)} ${fmt(h)} re`;
    const a = Math.min(rx || ry, w / 2);
    const b = Math.min(ry || rx, h / 2);
    const ka = a * (1 - 0.5522847498);
    const kb = b * (1 - 0.5522847498);
    const p = (px: number, py: number) => `${fmt(px)} ${fmt(py)}`;
    return [
      `${p(x + a, y)} m`,
      `${p(x + w - a, y)} l`,
      `${p(x + w - ka, y)} ${p(x + w, y + kb)} ${p(x + w, y + b)} c`,
      `${p(x + w, y + h - b)} l`,
      `${p(x + w, y + h - kb)} ${p(x + w - ka, y + h)} ${p(x + w - a, y + h)} c`,
      `${p(x + a, y + h)} l`,
      `${p(x + ka, y + h)} ${p(x, y + h - kb)} ${p(x, y + h - b)} c`,
      `${p(x, y + b)} l`,
      `${p(x, y + kb)} ${p(x + ka, y)} ${p(x + a, y)} c h`,
    ].join(" ");
  };

  interface Run {
    font: FontKey;
    codes: number[];
    size: number;
    rise: number;
    width: number;
    fill: string;
    alpha: number;
  }

  const collectRuns = (node: SvgNode, style: Style, rise: number, runs: Run[]) => {
    node.children.forEach((child) => {
      if (typeof child !== "string") {
        if (child.tag !== "tspan" || isHidden(child)) return;
        const childStyle = applyStyle(child, style);
        const shift = child.attrs["baseline-shift"];
        // Browsers raise "super" by half the line height of the raised text.
        const half = ((ARIAL.ascent + ARIAL.descent) / 2) * childStyle.fontSize;
        const extra = shift === undefined || shift === "baseline" ? 0
          : shift === "super" ? half
          : shift === "sub" ? -half
          : shift.endsWith("%") ? (parseFloat(shift) / 100) * childStyle.fontSize
          : num(shift);
        collectRuns(child, childStyle, rise + extra, runs);
        return;
      }
      const bold = isBold(style.fontWeight);
      Array.from(child.replace(/\s+/g, " ")).forEach((character) => {
        let glyph = encodeCharacter(character.codePointAt(0) ?? 0x3f, bold);
        if (!glyph) {
          unsupported.add(character);
          glyph = encodeCharacter(0x3f, bold)!;
        }
        const last = runs[runs.length - 1];
        const advance = (glyph.width / 1000) * style.fontSize;
        if (last && last.font === glyph.font && last.size === style.fontSize && last.rise === rise && last.fill === style.fill) {
          last.codes.push(glyph.code);
          last.width += advance;
        } else {
          runs.push({
            font: glyph.font, codes: [glyph.code], size: style.fontSize, rise, width: advance, fill: style.fill,
            alpha: style.fillOpacity * style.opacity,
          });
        }
      });
    });
  };

  const drawText = (node: SvgNode, style: Style) => {
    const runs: Run[] = [];
    collectRuns(node, style, 0, runs);
    // White space at the two ends of a text element does not count.
    while (runs.length > 0 && runs[0].codes[0] === 0x20 && runs[0].font !== "F3") {
      const first = runs[0];
      first.width -= ((isBold(style.fontWeight) ? WIDTHS_BOLD : WIDTHS_REGULAR)[0] / 1000) * first.size;
      first.codes.shift();
      if (first.codes.length === 0) runs.shift();
    }
    while (runs.length > 0) {
      const last = runs[runs.length - 1];
      if (last.font === "F3" || last.codes[last.codes.length - 1] !== 0x20) break;
      last.width -= ((isBold(style.fontWeight) ? WIDTHS_BOLD : WIDTHS_REGULAR)[0] / 1000) * last.size;
      last.codes.pop();
      if (last.codes.length === 0) runs.pop();
    }
    if (runs.length === 0) return;
    const total = runs.reduce((sum, run) => sum + run.width, 0);
    let x = num(node.attrs.x) + num(node.attrs.dx);
    if (style.anchor === "middle") x -= total / 2;
    if (style.anchor === "end") x -= total;
    const baselineOffset = style.baseline === "middle" ? (ARIAL.xHeight / 2) * style.fontSize
      : style.baseline === "central" ? ((ARIAL.ascent - ARIAL.descent) / 2) * style.fontSize
      : style.baseline === "hanging" ? ARIAL.capHeight * style.fontSize
      : style.baseline === "text-before-edge" || style.baseline === "text-top" ? ARIAL.ascent * style.fontSize
      : style.baseline === "text-after-edge" || style.baseline === "text-bottom" ? -ARIAL.descent * style.fontSize
      : 0;
    const y = num(node.attrs.y) + num(node.attrs.dy) + baselineOffset;
    let ops = "BT ";
    let state = "";
    runs.forEach((run) => {
      const colour = parseColor(run.fill);
      if (colour) {
        const next = `${graphicsState(colour.alpha * run.alpha, 1)}${colour.rgb.map(fmt).join(" ")} rg `;
        if (next !== state) {
          ops += next;
          state = next;
        }
        ops += `/${run.font} ${fmt(run.size)} Tf 1 0 0 -1 ${fmt(x)} ${fmt(y - run.rise)} Tm ${pdfString(run.codes)} Tj `;
      }
      x += run.width;
    });
    content.push(`q ${ops}ET Q`);
  };

  const walk = (node: SvgNode, parentStyle: Style) => {
    if (isHidden(node)) return;
    const style = applyStyle(node, parentStyle);
    const a = node.attrs;
    switch (node.tag) {
      case "svg":
      case "g":
      case "a":
        if (a.transform) skipped.transform = (skipped.transform ?? 0) + 1;
        node.children.forEach((child) => {
          if (typeof child !== "string") walk(child, style);
        });
        break;
      case "title":
      case "desc":
      case "metadata":
      case "defs":
      case "style":
        break;
      case "rect":
        if (num(a.width) > 0 && num(a.height) > 0) {
          paint(rectPath(num(a.x), num(a.y), num(a.width), num(a.height), num(a.rx), num(a.ry)), style, true);
        }
        break;
      case "circle":
        if (num(a.r) > 0) paint(ellipsePath(num(a.cx), num(a.cy), num(a.r), num(a.r)), style, true);
        break;
      case "ellipse":
        if (num(a.rx) > 0 && num(a.ry) > 0) paint(ellipsePath(num(a.cx), num(a.cy), num(a.rx), num(a.ry)), style, true);
        break;
      case "line":
        paint(`${fmt(num(a.x1))} ${fmt(num(a.y1))} m ${fmt(num(a.x2))} ${fmt(num(a.y2))} l`, style, false);
        break;
      case "polyline":
      case "polygon": {
        const values = (a.points ?? "").trim().split(/[\s,]+/).map(Number).filter(Number.isFinite);
        if (values.length >= 4) {
          let path = `${fmt(values[0])} ${fmt(values[1])} m`;
          for (let index = 2; index + 1 < values.length; index += 2) path += ` ${fmt(values[index])} ${fmt(values[index + 1])} l`;
          paint(node.tag === "polygon" ? `${path} h` : path, style, true);
        }
        break;
      }
      case "text":
        drawText(node, style);
        break;
      default:
        skipped[node.tag] = (skipped[node.tag] ?? 0) + 1;
    }
  };

  walk(svg, {
    fill: "#000000", stroke: "none", strokeWidth: 1, lineCap: "butt", dash: "", fontSize: 16, fontWeight: "400",
    anchor: "start", baseline: "auto", fillOpacity: 1, strokeOpacity: 1, opacity: 1,
  });

  // SVG y runs down the page, PDF y runs up: one flip for the whole figure.
  const stream = `1 0 0 -1 ${fmt(-originX)} ${fmt(height + originY)} cm\n${content.join("\n")}\n`;
  const fontObject = (name: string, widths: number[], descriptor: number) =>
    `<< /Type /Font /Subtype /TrueType /BaseFont /${name} /FirstChar 32 /LastChar 255 /Widths [${widths.join(" ")}] /Encoding /WinAnsiEncoding /FontDescriptor ${descriptor} 0 R >>`;
  const descriptorObject = (name: string, box: string, stem: number) =>
    `<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [${box}] /ItalicAngle 0 /Ascent 905 /Descent -212 /CapHeight 716 /XHeight 519 /StemV ${stem} >>`;
  const info = [`/Title ${hexUtf16(options.title ?? "RNA figure")}`, "/Creator (RNA Layout Tool)", "/Producer (RNA Layout Tool)"];
  if (options.creationDate) {
    const d = options.creationDate;
    const two = (value: number) => String(value).padStart(2, "0");
    info.push(`/CreationDate (D:${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}${two(d.getUTCMinutes())}${two(d.getUTCSeconds())}Z)`);
  }
  const extGState = graphicsStates.map((entry, index) => `/GS${index + 1} << /Type /ExtGState ${entry} >>`).join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(width)} ${fmt(height)}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R >>${extGState ? ` /ExtGState << ${extGState} >>` : ""} >> >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    fontObject("ArialMT", WIDTHS_REGULAR, 8),
    fontObject("Arial-BoldMT", WIDTHS_BOLD, 9),
    "<< /Type /Font /Subtype /Type1 /BaseFont /Symbol >>",
    descriptorObject("ArialMT", "-665 -325 2000 1006", 88),
    descriptorObject("Arial-BoldMT", "-628 -376 2000 1010", 140),
    `<< ${info.join(" ")} >>`,
  ];
  // Every character written is below 256, so one character is one byte.
  let file = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(file.length);
    file += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((offset) => {
    file += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(file.length);
  for (let index = 0; index < file.length; index += 1) {
    bytes[index] = file.charCodeAt(index) & 0xff;
  }
  return { bytes, skipped, unsupportedCharacters: [...unsupported], width, height };
}
