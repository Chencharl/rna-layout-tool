import type { RnaNucleotide, RnaStem } from "./types";

/**
 * Structure-driven arrangement for the fixed rRNA templates.
 *
 * Coordinates are built from a pairing map, never from a prediction:
 *   - stacked pairs become ladders,
 *   - hairpin loops are arcs that bulge away from their helix,
 *   - a loop with one inner helix keeps the arm straight; the longer side bulges,
 *   - a junction places its helices on a circle, or at fixed exit angles when
 *     the template supplies them,
 *   - the unpaired exterior follows the headings a template supplies (a strand
 *     drawn as a polyline with helices standing on it). Without headings it is
 *     a baseline, or an open ring when it is long.
 */

export type RadialPoint = { x: number; y: number };

export type RadialLayoutResult = {
  positions: Map<number, RadialPoint>;
  width: number;
  height: number;
};

/**
 * Template guidance. Every index is a 0-based position in the 5′→3′ chain.
 * Headings are degrees on screen, clockwise from the positive x axis
 * (0 = right, 90 = down, -90 = up).
 */
export type RadialGuide = {
  /** Heading of the step that arrives at an exterior position (unpaired base or 5′ base of a helix). */
  exteriorHeading?: (index: number) => number | undefined;
  /** Axis heading of a helix that stands on the exterior strand, by the index of its 5′ base. */
  exteriorStemAxis?: (openIndex: number) => number | undefined;
  /**
   * Exit angles for the helices of a junction, by the index of the closing
   * pair's 5′ base. Degrees of travel around the junction from the closing
   * helix: 90 = the side met first, 180 = straight ahead, 270 = the far side.
   */
  junctionExits?: (closingOpenIndex: number) => number[] | undefined;
};

export const RADIAL_SPACING = 30;
export const RADIAL_PAIR_WIDTH = 46;
const RADIAL_MARGIN = 70;
const EXTERIOR_RING_THRESHOLD = 12;
const SIBLING_STEM_GAP = 2.4;
const TWO_PI = Math.PI * 2;

/**
 * Extra room (in backbone steps) between a loop's closing pair and a helix that
 * leaves the loop right next to it. Without it such a helix points back toward
 * the parent and can run into it; the layout retries with more room until no
 * two positions collide.
 */
const CLOSING_PAD_STEPS = [0, 1.5, 2.5, 3.5, 5, 7];

type LoopItem = { kind: "base"; index: number } | { kind: "stem"; open: number; close: number };

const add = (a: RadialPoint, b: RadialPoint): RadialPoint => ({ x: a.x + b.x, y: a.y + b.y });
const subtract = (a: RadialPoint, b: RadialPoint): RadialPoint => ({ x: a.x - b.x, y: a.y - b.y });
const times = (a: RadialPoint, factor: number): RadialPoint => ({ x: a.x * factor, y: a.y * factor });
const distance = (a: RadialPoint, b: RadialPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: RadialPoint, b: RadialPoint): RadialPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const fromHeading = (degrees: number): RadialPoint => ({
  x: Math.cos((degrees * Math.PI) / 180),
  y: Math.sin((degrees * Math.PI) / 180),
});
const toHeading = (vector: RadialPoint) => (Math.atan2(vector.y, vector.x) * 180) / Math.PI;
/** Quarter turn clockwise on screen: the direction from a helix's 5′ base to its 3′ base, given its axis. */
const quarterTurn = (vector: RadialPoint): RadialPoint => ({ x: -vector.y, y: vector.x });

function unit(vector: RadialPoint, fallback: RadialPoint = { x: 1, y: 0 }): RadialPoint {
  const length = Math.hypot(vector.x, vector.y);
  return length < 1e-9 ? fallback : { x: vector.x / length, y: vector.y / length };
}

function solveRadius(chords: number[]): number {
  const longest = Math.max(...chords);
  const totalAngle = (radius: number) =>
    chords.reduce((sum, chord) => sum + 2 * Math.asin(Math.min(1, chord / (2 * radius))), 0);
  let low = longest / 2 + 1e-6;

  if (totalAngle(low) <= TWO_PI) {
    return low;
  }

  let high = Math.max(low * 2, chords.reduce((sum, chord) => sum + chord, 0));
  for (let iteration = 0; iteration < 60; iteration += 1) {
    const centre = (low + high) / 2;
    if (totalAngle(centre) > TWO_PI) {
      low = centre;
    } else {
      high = centre;
    }
  }

  return high;
}

/** Keep only properly nested pairs so the structure can be drawn without crossings. */
function buildPartnerTable(count: number, pairs: Array<[number, number]>): Array<number | null> {
  const partner: Array<number | null> = Array.from({ length: count }, () => null);
  const accepted: Array<[number, number]> = [];

  [...pairs]
    .map(([left, right]) => (left < right ? [left, right] : [right, left]) as [number, number])
    .filter(([left, right]) => left !== right)
    .sort((a, b) => a[0] - b[0] || b[1] - a[1])
    .forEach(([left, right]) => {
      if (partner[left] !== null || partner[right] !== null) {
        return;
      }

      const crosses = accepted.some(
        ([open, close]) => (open < left && left < close && close < right) || (left < open && open < right && right < close),
      );
      if (crosses) {
        return;
      }

      partner[left] = right;
      partner[right] = left;
      accepted.push([left, right]);
    });

  return partner;
}

function collectItems(partner: Array<number | null>, from: number, to: number): LoopItem[] {
  const items: LoopItem[] = [];
  let index = from;

  while (index <= to) {
    const mate = partner[index];
    if (mate !== null && mate > index && mate <= to) {
      items.push({ kind: "stem", open: index, close: mate });
      index = mate + 1;
    } else {
      items.push({ kind: "base", index });
      index += 1;
    }
  }

  return items;
}

/**
 * `count` points between `from` and `to`. They sit on a straight line when
 * they fit at normal spacing; otherwise on a circular arc of the needed length
 * that bulges toward `outward`.
 */
function arcRun(
  from: RadialPoint,
  to: RadialPoint,
  count: number,
  spacing: number,
  outward: RadialPoint,
): RadialPoint[] {
  if (count <= 0) {
    return [];
  }

  const chord = distance(from, to);
  const straight = () =>
    Array.from({ length: count }, (_, index) => {
      const fraction = (index + 1) / (count + 1);
      return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
    });

  if ((count + 1) * spacing <= chord * 1.02) {
    return straight();
  }

  const along = unit(subtract(to, from));
  const normal = { x: -along.y, y: along.x };
  const side = normal.x * outward.x + normal.y * outward.y >= 0 ? 1 : -1;
  const bulge = times(normal, side);
  const centreOfChord = middle(from, to);
  const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
  let best: RadialPoint[] = straight();

  // Lengthen the arc slightly until neighbours keep their distance (tight bulges need it).
  for (let stretch = 1; stretch <= 1.8; stretch += 0.04) {
    const needed = (count + 1) * spacing * stretch;
    const target = Math.max(1e-6, chord / needed);
    let low = 1e-6;
    let high = Math.PI - 1e-6;
    for (let iteration = 0; iteration < 60; iteration += 1) {
      const half = (low + high) / 2;
      if (Math.sin(half) / half > target) {
        low = half;
      } else {
        high = half;
      }
    }

    const half = (low + high) / 2;
    const radius = needed / (2 * half);
    const centre = subtract(centreOfChord, times(bulge, radius * Math.cos(half)));
    const startAngle = Math.atan2(from.y - centre.y, from.x - centre.x);
    const peakAngle = Math.atan2(bulge.y, bulge.x);
    const turn =
      Math.abs(wrap(startAngle + half - peakAngle)) <= Math.abs(wrap(startAngle - half - peakAngle)) ? 1 : -1;
    const points = Array.from({ length: count }, (_, index) => {
      const angle = startAngle + (turn * 2 * half * (index + 1)) / (count + 1);
      return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
    });

    best = points;
    const neighbourChord = 2 * radius * Math.sin(half / (count + 1));
    if (neighbourChord >= spacing * 0.98) {
      break;
    }
  }

  return best;
}

function countCollisions(points: RadialPoint[], minimum: number): number {
  let collisions = 0;
  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      if (distance(points[left], points[right]) < minimum) {
        collisions += 1;
      }
    }
  }
  return collisions;
}

export function buildRadialLayout(
  nucleotides: RnaNucleotide[],
  stems: RnaStem[],
  spacing = RADIAL_SPACING,
  pairWidth = RADIAL_PAIR_WIDTH,
  guide?: RadialGuide,
): RadialLayoutResult | null {
  let best: { result: RadialLayoutResult; collisions: number } | null = null;

  for (const closingPad of CLOSING_PAD_STEPS) {
    const result = buildRadialLayoutOnce(nucleotides, stems, spacing, pairWidth, closingPad, guide);
    if (!result) {
      return null;
    }

    const collisions = countCollisions([...result.positions.values()], spacing * 0.9);
    if (!best || collisions < best.collisions) {
      best = { result, collisions };
    }
    if (collisions === 0) {
      break;
    }
  }

  return best ? best.result : null;
}

function buildRadialLayoutOnce(
  nucleotides: RnaNucleotide[],
  stems: RnaStem[],
  spacing: number,
  pairWidth: number,
  closingPad: number,
  guide: RadialGuide | undefined,
): RadialLayoutResult | null {
  const chain = [...nucleotides].sort(
    (left, right) => (left.sequenceIndex ?? left.pos) - (right.sequenceIndex ?? right.pos) || left.pos - right.pos,
  );
  const count = chain.length;
  const indexByPos = new Map(chain.map((nucleotide, index) => [nucleotide.pos, index]));
  const pairs: Array<[number, number]> = [];

  stems.forEach((stem) => {
    const left = indexByPos.get(stem.from);
    const right = indexByPos.get(stem.to);
    if (left !== undefined && right !== undefined) {
      pairs.push([left, right]);
    }
  });

  const partner = buildPartnerTable(count, pairs);
  if (count === 0 || !partner.some((mate) => mate !== null)) {
    return null;
  }

  const points: Array<RadialPoint | null> = Array.from({ length: count }, () => null);

  /** Junction with helices at fixed exit angles: compact centre, unpaired runs bulge outward. */
  function placeGuidedJunction(
    items: LoopItem[],
    exits: number[],
    openPoint: RadialPoint,
    closePoint: RadialPoint,
    direction: RadialPoint,
  ) {
    const across = unit(subtract(closePoint, openPoint), quarterTurn(direction));
    const base = middle(openPoint, closePoint);
    const helices = items.filter((item): item is Extract<LoopItem, { kind: "stem" }> => item.kind === "stem");
    const ends = (rho: number) => {
      const centre = add(base, times(direction, rho));
      return {
        centre,
        helices: exits.map((degrees) => {
          const travel = (degrees * Math.PI) / 180;
          const outwardDirection = add(times(direction, -Math.cos(travel)), times(across, -Math.sin(travel)));
          const tangent = add(times(direction, Math.sin(travel)), times(across, -Math.cos(travel)));
          const foot = add(centre, times(outwardDirection, rho));
          return {
            open: subtract(foot, times(tangent, pairWidth / 2)),
            close: add(foot, times(tangent, pairWidth / 2)),
            direction: outwardDirection,
          };
        }),
      };
    };
    const gaps = (rho: number) => {
      const placed = ends(rho).helices;
      const values: number[] = [distance(openPoint, placed[0].open)];
      for (let index = 1; index < placed.length; index += 1) {
        values.push(distance(placed[index - 1].close, placed[index].open));
      }
      values.push(distance(placed[placed.length - 1].close, closePoint));
      return values;
    };

    // Unpaired bases waiting between consecutive helices, in travel order.
    const waiting: number[] = [];
    let tally = 0;
    items.forEach((item) => {
      if (item.kind === "base") {
        tally += 1;
      } else {
        waiting.push(tally);
        tally = 0;
      }
    });
    waiting.push(tally);
    // Each gap must fit one step, and a run of bases must not bulge deeper than
    // a half circle, or it would curl back onto the helix it leaves.
    const needed = waiting.map((bases) => Math.max(spacing * 0.98, ((bases + 1) * spacing * 2) / Math.PI));

    let rho = pairWidth / 2;
    while (rho < pairWidth * 40 && gaps(rho).some((gap, index) => gap < needed[index])) {
      rho += 1;
    }

    const placed = ends(rho);
    let cursor = openPoint;
    let pending: number[] = [];
    let helixIndex = 0;
    const flush = (target: RadialPoint) => {
      const outward = unit(subtract(middle(cursor, target), placed.centre), direction);
      arcRun(cursor, target, pending.length, spacing, outward).forEach((point, index) => {
        points[pending[index]] = point;
      });
      pending = [];
    };

    items.forEach((item) => {
      if (item.kind === "base") {
        pending.push(item.index);
        return;
      }

      const helix = placed.helices[helixIndex];
      flush(helix.open);
      placeLoop(helices[helixIndex].open, helices[helixIndex].close, helix.open, helix.close, helix.direction);
      cursor = helix.close;
      helixIndex += 1;
    });
    flush(closePoint);
  }

  function placeLoop(open: number, close: number, openPoint: RadialPoint, closePoint: RadialPoint, direction: RadialPoint) {
    points[open] = openPoint;
    points[close] = closePoint;

    if (close - open <= 1) {
      return;
    }

    // Stacked pair: continue the ladder.
    if (partner[open + 1] === close - 1 && open + 1 < close - 1) {
      placeLoop(
        open + 1,
        close - 1,
        add(openPoint, times(direction, spacing)),
        add(closePoint, times(direction, spacing)),
        direction,
      );
      return;
    }

    const items = collectItems(partner, open + 1, close - 1);
    const helices = items.filter((item): item is Extract<LoopItem, { kind: "stem" }> => item.kind === "stem");
    const across = unit(subtract(closePoint, openPoint), quarterTurn(direction));

    // Hairpin loop: one arc from the 5′ base round to the 3′ base.
    if (helices.length === 0) {
      arcRun(openPoint, closePoint, items.length, spacing, direction).forEach((point, index) => {
        points[(items[index] as { index: number }).index] = point;
      });
      return;
    }

    // Internal loop or bulge: the arm stays straight, the longer side bulges.
    if (helices.length === 1) {
      const inner = helices[0];
      const before = items.filter((item) => item.kind === "base" && item.index < inner.open) as Array<{ index: number }>;
      const after = items.filter((item) => item.kind === "base" && item.index > inner.close) as Array<{ index: number }>;
      const reach = spacing * (1 + Math.min(before.length, after.length));
      const innerOpen = add(openPoint, times(direction, reach));
      const innerClose = add(closePoint, times(direction, reach));

      arcRun(openPoint, innerOpen, before.length, spacing, times(across, -1)).forEach((point, index) => {
        points[before[index].index] = point;
      });
      arcRun(innerClose, closePoint, after.length, spacing, across).forEach((point, index) => {
        points[after[index].index] = point;
      });
      placeLoop(inner.open, inner.close, innerOpen, innerClose, direction);
      return;
    }

    const exits = guide?.junctionExits?.(open);
    if (exits && exits.length === helices.length) {
      placeGuidedJunction(items, exits, openPoint, closePoint, direction);
      return;
    }

    // Junction without guidance: everything on one circle.
    const chords: number[] = [];
    items.forEach((item, index) => {
      // Two helices that leave a loop side by side get extra room between them.
      const besideStem = item.kind === "stem" && index > 0 && items[index - 1].kind === "stem";
      // A helix right next to the closing pair is pushed round the loop so it does not fold back.
      const besideClosing = item.kind === "stem" && index === 0;
      chords.push(
        besideStem ? spacing * SIBLING_STEM_GAP : besideClosing ? spacing * (1 + closingPad) : spacing,
      );
      if (item.kind === "stem") {
        chords.push(pairWidth);
      }
    });
    chords.push(items[items.length - 1].kind === "stem" ? spacing * (1 + closingPad) : spacing);

    const radius = solveRadius([...chords, pairWidth]);
    const closingAngle = 2 * Math.asin(Math.min(1, pairWidth / (2 * radius)));
    const rawAngles = chords.map((chord) => 2 * Math.asin(Math.min(1, chord / (2 * radius))));
    const scale = (TWO_PI - closingAngle) / rawAngles.reduce((sum, angle) => sum + angle, 0);
    const height = Math.sqrt(Math.max(radius * radius - (pairWidth / 2) ** 2, 0));
    const centre = add(middle(openPoint, closePoint), times(direction, height));
    let angle = Math.atan2(openPoint.y - centre.y, openPoint.x - centre.x);
    const tangent = { x: -Math.sin(angle), y: Math.cos(angle) };
    const sweep = tangent.x * (openPoint.x - closePoint.x) + tangent.y * (openPoint.y - closePoint.y) >= 0 ? 1 : -1;
    let chordIndex = 0;
    const step = () => {
      angle += sweep * rawAngles[chordIndex] * scale;
      chordIndex += 1;
      return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
    };

    items.forEach((item) => {
      if (item.kind === "base") {
        points[item.index] = step();
        return;
      }

      const childOpen = step();
      const childClose = step();
      placeLoop(
        item.open,
        item.close,
        childOpen,
        childClose,
        unit(subtract(middle(childOpen, childClose), centre), direction),
      );
    });
  }

  const exterior = collectItems(partner, 0, count - 1);
  const exteriorUnpaired = exterior.filter((item) => item.kind === "base").length;
  const guided = Boolean(guide?.exteriorHeading || guide?.exteriorStemAxis);

  if (guided) {
    // Exterior strand as a polyline: every step follows the template's heading,
    // helices stand on the strand along the template's axis.
    let previous: RadialPoint | null = null;
    let heading = 0;

    exterior.forEach((item) => {
      const index = item.kind === "base" ? item.index : item.open;
      heading = guide?.exteriorHeading?.(index) ?? heading;
      const arrival: RadialPoint = previous ? add(previous, times(fromHeading(heading), spacing)) : { x: 0, y: 0 };

      if (item.kind === "base") {
        points[item.index] = arrival;
        previous = arrival;
        return;
      }

      const axis = fromHeading(guide?.exteriorStemAxis?.(item.open) ?? heading - 90);
      const closePoint = add(arrival, times(quarterTurn(axis), pairWidth));
      placeLoop(item.open, item.close, arrival, closePoint, axis);
      previous = closePoint;
      heading = toHeading(quarterTurn(axis));
    });
  } else if (exteriorUnpaired <= EXTERIOR_RING_THRESHOLD) {
    // Short exterior: straight baseline with helices growing upward.
    let cursor = 0;
    exterior.forEach((item, index) => {
      if (item.kind === "base") {
        points[item.index] = { x: cursor, y: 0 };
        cursor += spacing;
        return;
      }

      placeLoop(item.open, item.close, { x: cursor, y: 0 }, { x: cursor + pairWidth, y: 0 }, { x: 0, y: -1 });
      cursor += pairWidth + (exterior[index + 1]?.kind === "stem" ? spacing * SIBLING_STEM_GAP : spacing);
    });
  } else {
    // Long exterior without guidance: an open ring with helices pointing outward.
    const chords: number[] = [];
    exterior.forEach((item, index) => {
      if (index > 0) {
        const besideStem = item.kind === "stem" && exterior[index - 1].kind === "stem";
        chords.push(besideStem ? spacing * SIBLING_STEM_GAP : spacing);
      }
      if (item.kind === "stem") {
        chords.push(pairWidth);
      }
    });
    const gap = spacing * 4;
    const radius = solveRadius([...chords, gap]);
    const gapAngle = 2 * Math.asin(Math.min(1, gap / (2 * radius)));
    const rawAngles = chords.map((chord) => 2 * Math.asin(Math.min(1, chord / (2 * radius))));
    const total = rawAngles.reduce((sum, angle) => sum + angle, 0) || 1;
    const scale = (TWO_PI - gapAngle) / total;
    // Start left of the opening at the top and run counter-clockwise, so the 5′
    // end descends on the left as in a cloverleaf and the 3′ end returns on the right.
    let angle = -Math.PI / 2 - gapAngle / 2;
    let chordIndex = 0;
    const here = () => ({ x: radius * Math.cos(angle), y: radius * Math.sin(angle) });
    const advance = () => {
      angle -= rawAngles[chordIndex] * scale;
      chordIndex += 1;
    };

    exterior.forEach((item, index) => {
      if (index > 0) {
        advance();
      }

      if (item.kind === "base") {
        points[item.index] = here();
        return;
      }

      const childOpen = here();
      advance();
      const childClose = here();
      placeLoop(item.open, item.close, childOpen, childClose, unit(middle(childOpen, childClose)));
    });
  }

  const placed = points.filter((point): point is RadialPoint => point !== null);
  if (placed.length !== count) {
    return null;
  }

  const minX = Math.min(...placed.map((point) => point.x));
  const maxX = Math.max(...placed.map((point) => point.x));
  const minY = Math.min(...placed.map((point) => point.y));
  const maxY = Math.max(...placed.map((point) => point.y));
  const positions = new Map<number, RadialPoint>();

  chain.forEach((nucleotide, index) => {
    const point = points[index] as RadialPoint;
    positions.set(nucleotide.pos, {
      x: Math.round((point.x - minX + RADIAL_MARGIN) * 100) / 100,
      y: Math.round((point.y - minY + RADIAL_MARGIN) * 100) / 100,
    });
  });

  return {
    positions,
    width: Math.ceil(maxX - minX + RADIAL_MARGIN * 2),
    height: Math.ceil(maxY - minY + RADIAL_MARGIN * 2),
  };
}

/**
 * Apply the arrangement to a set of nucleotides, centred on the canvas.
 * Returns the input untouched when no pairs are available.
 */
export function arrangeNucleotidesRadially<T extends RnaNucleotide>(
  nucleotides: T[],
  stems: RnaStem[],
  canvas: { width: number; height: number },
  guide?: RadialGuide,
): { nucleotides: T[]; canvasWidth: number; canvasHeight: number } {
  const layout = buildRadialLayout(nucleotides, stems, RADIAL_SPACING, RADIAL_PAIR_WIDTH, guide);

  if (!layout) {
    return { nucleotides, canvasWidth: canvas.width, canvasHeight: canvas.height };
  }

  const canvasWidth = Math.max(canvas.width, layout.width);
  const canvasHeight = Math.max(canvas.height, layout.height);
  const offsetX = (canvasWidth - layout.width) / 2;
  const offsetY = (canvasHeight - layout.height) / 2;

  return {
    nucleotides: nucleotides.map((nucleotide) => {
      const point = layout.positions.get(nucleotide.pos);
      return point ? { ...nucleotide, x: Math.round(point.x + offsetX), y: Math.round(point.y + offsetY) } : nucleotide;
    }),
    canvasWidth,
    canvasHeight,
  };
}
