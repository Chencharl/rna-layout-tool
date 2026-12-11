import { slugifyTitle } from "./projectIO";
import type { ViewBox } from "./viewport";

/**
 * `figureView` is the framing to export. It replaces the view box of the
 * editor, so zooming or panning on screen never changes the exported figure.
 */
export function createStandaloneSvgMarkup(
  svgElement: SVGSVGElement,
  title: string,
  figureView?: ViewBox,
): string {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  if (figureView) {
    clone.setAttribute(
      "viewBox",
      `${figureView.x} ${figureView.y} ${figureView.width} ${figureView.height}`,
    );
  }
  const viewBox = clone.getAttribute("viewBox");

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");

  if (viewBox) {
    const [, , width, height] = viewBox.split(/\s+/).map(Number);
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
  }

  // Editor-only hooks and the editor's pointer style stay out of the exported figure.
  clone.removeAttribute("style");
  clone
    .querySelectorAll("[data-canvas-background]")
    .forEach((node) => node.removeAttribute("data-canvas-background"));

  if (!clone.querySelector("title")) {
    const titleNode = document.createElementNS("http://www.w3.org/2000/svg", "title");
    titleNode.textContent = title;
    clone.prepend(titleNode);
  }

  const serializer = new XMLSerializer();
  return `<?xml version="1.0" encoding="UTF-8"?>\n${serializer.serializeToString(clone)}`;
}

export function getSvgFilename(title: string): string {
  return `${slugifyTitle(title)}.svg`;
}
