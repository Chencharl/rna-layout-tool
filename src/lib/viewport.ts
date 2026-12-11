/**
 * What part of the canvas is shown.
 *
 * Two views exist. The figure view is the framing of the figure itself: it
 * depends only on the project, and it is what gets exported. The screen view
 * is what the editor shows while the user zooms and pans; it starts as the
 * figure view and is widened to the shape of the canvas area on screen.
 */
import type { RnaProject } from "./types";

export type Viewport = { zoom: number; center: { x: number; y: number } };
export type ViewBox = { x: number; y: number; width: number; height: number };

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 12;
/** Largest zoom "Fit" picks, so a short sequence is not blown up to fill the canvas. */
const MAX_FIT_ZOOM = 3;
const ZOOM_STEP = 1.25;

export function clampZoom(zoom: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
}

export function zoomIn(zoom: number): number {
  return clampZoom(zoom * ZOOM_STEP);
}

export function zoomOut(zoom: number): number {
  return clampZoom(zoom / ZOOM_STEP);
}

/**
 * Zoom and centre that frame the figure. Zoom 1 shows the whole canvas; the
 * canvas always holds the figure, so the framing never zooms out past that.
 */
export function getViewportForProject(project: RnaProject): Viewport {
  const { canvasWidth, canvasHeight } = project.settings;

  if (project.nucleotides.length === 0) {
    return { zoom: 1, center: { x: canvasWidth / 2, y: canvasHeight / 2 } };
  }

  const xs = project.nucleotides.map((nucleotide) => nucleotide.x);
  const ys = project.nucleotides.map((nucleotide) => nucleotide.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padding = project.moleculeType === "tRNA" ? 28 : 84;
  const width = Math.max(240, maxX - minX + padding * 2);
  const height = Math.max(240, maxY - minY + padding * 2);
  const zoom = Math.max(1, Math.min(MAX_FIT_ZOOM, Math.min(canvasWidth / width, canvasHeight / height)));

  return {
    zoom,
    center: {
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2 + (project.moleculeType === "tRNA" ? 10 : 0),
    },
  };
}

function clampCenter(center: number, viewSize: number, canvasSize: number): number {
  if (viewSize >= canvasSize) {
    return canvasSize / 2;
  }

  return Math.max(viewSize / 2, Math.min(canvasSize - viewSize / 2, center));
}

/**
 * View box for a zoom and centre. With `aspect` (width / height of the area
 * on screen) the box is widened in one direction to that shape, so the canvas
 * area is used in full; without it the box has the shape of the canvas.
 */
export function getViewBox(project: RnaProject, viewport: Viewport, aspect?: number): ViewBox {
  const { canvasWidth, canvasHeight } = project.settings;
  const zoom = clampZoom(viewport.zoom);
  let width = canvasWidth / zoom;
  let height = canvasHeight / zoom;

  if (aspect && Number.isFinite(aspect) && aspect > 0) {
    if (aspect > width / height) {
      width = height * aspect;
    } else {
      height = width / aspect;
    }
  }

  const centerX = clampCenter(viewport.center.x, width, canvasWidth);
  const centerY = clampCenter(viewport.center.y, height, canvasHeight);

  return { x: centerX - width / 2, y: centerY - height / 2, width, height };
}

/** The exported framing: the figure view, in the shape of the canvas. */
export function getFigureViewBox(project: RnaProject): ViewBox {
  return getViewBox(project, getViewportForProject(project));
}
