/**
 * Placing bases where a published secondary-structure diagram puts them.
 *
 * The rRNA presets do not compute an arrangement of their own. Every base
 * takes its position from the published drawing named in the preset's data
 * file. The drawing is only scaled, by the same factor in both directions, so
 * that neighbouring bases end up one `spacing` apart, and then moved onto the
 * canvas. Its shape (which way each helix runs, how each loop is drawn) is
 * never changed here.
 */

export type DiagramPoint = { x: number; y: number };

/** Distance between neighbouring bases for the text themes. */
export const DIAGRAM_TEXT_SPACING = 22;
/** Distance between neighbouring bases in the Bubble theme: room for one circle per base, with air between circles. */
export const DIAGRAM_BUBBLE_SPACING = 32;
/** Free space kept between two circles of a published diagram in the Bubble theme. */
export const DIAGRAM_BUBBLE_GAP = 5;
/** Free space kept around the figure. */
export const DIAGRAM_MARGIN = 70;

/** One backbone step of a drawing: the median distance between consecutive bases. */
export function diagramStep(coordinates: ReadonlyArray<readonly [number, number]>): number {
  const steps: number[] = [];
  for (let index = 1; index < coordinates.length; index += 1) {
    steps.push(
      Math.hypot(
        coordinates[index][0] - coordinates[index - 1][0],
        coordinates[index][1] - coordinates[index - 1][1],
      ),
    );
  }
  steps.sort((left, right) => left - right);
  return steps.length > 0 ? steps[Math.floor(steps.length / 2)] : 1;
}

/** Factor that makes one backbone step of the drawing equal to `spacing`. */
export function diagramScale(coordinates: ReadonlyArray<readonly [number, number]>, spacing: number): number {
  return spacing / diagramStep(coordinates);
}

/** The drawing scaled so that one backbone step equals `spacing`. */
export function scaleDiagram(
  coordinates: ReadonlyArray<readonly [number, number]>,
  spacing: number,
): DiagramPoint[] {
  const factor = diagramScale(coordinates, spacing);
  return coordinates.map(([x, y]) => ({ x: x * factor, y: y * factor }));
}

/**
 * Move a set of points onto a canvas: centred, and with the canvas grown where
 * the figure plus its margin would not fit the minimum size.
 */
export function placeOnCanvas(
  points: ReadonlyArray<DiagramPoint>,
  minimum: { width: number; height: number },
): { points: DiagramPoint[]; width: number; height: number } {
  if (points.length === 0) {
    return { points: [], width: minimum.width, height: minimum.height };
  }

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const figureWidth = Math.max(...xs) - minX;
  const figureHeight = Math.max(...ys) - minY;
  const width = Math.max(minimum.width, Math.ceil(figureWidth + DIAGRAM_MARGIN * 2));
  const height = Math.max(minimum.height, Math.ceil(figureHeight + DIAGRAM_MARGIN * 2));
  const offsetX = (width - figureWidth) / 2 - minX;
  const offsetY = (height - figureHeight) / 2 - minY;

  return {
    points: points.map((point) => ({
      x: Math.round(point.x + offsetX),
      y: Math.round(point.y + offsetY),
    })),
    width,
    height,
  };
}
