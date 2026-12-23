/**
 * Even arcs for crowded unpaired runs of a published diagram, Bubble style.
 *
 * A published drawing is made for letters. Where it sets unpaired bases closer
 * together than one circle per base allows, the circles would touch, and
 * pushing them apart one by one leaves a crooked line. Such a run is drawn
 * again as one circular arc from the paired base before it to the paired base
 * after it: every base one step from the next, on the side of the helix where
 * the published drawing has the run.
 *
 * Paired bases are never moved, and a run that is not crowded keeps its
 * published positions. A run also keeps them when the arc would come too close
 * to another part of the figure or would carry a base far from its published
 * place.
 */

export type LoopPoint = { x: number; y: number };

/** A base is not carried further than this many steps from its published place. */
export const EVEN_LOOP_MAX_SHIFT_STEPS = 1.5;

/** Smallest distance between two of the marked points (`Infinity` with fewer than two). */
export function closestDistance(points: ReadonlyArray<LoopPoint>, marked: ReadonlyArray<boolean>): number {
  const chosen = points.filter((_, index) => marked[index]).sort((left, right) => left.x - right.x);
  let closest = Number.POSITIVE_INFINITY;
  for (let left = 0; left < chosen.length; left += 1) {
    for (let right = left + 1; right < chosen.length && chosen[right].x - chosen[left].x < closest; right += 1) {
      const distance = Math.hypot(chosen[left].x - chosen[right].x, chosen[left].y - chosen[right].y);
      if (distance > 0 && distance < closest) {
        closest = distance;
      }
    }
  }
  return closest;
}

/**
 * `count` points between `from` and `to` on a circular arc, every point `chord`
 * from the next, the arc bulging to `side` (1: to the left of the direction
 * from `from` to `to` on screen, -1: to the right). `null` when the two ends are
 * too far apart for an arc of such chords.
 */
export function arcBetween(
  from: LoopPoint,
  to: LoopPoint,
  count: number,
  chord: number,
  side: 1 | -1,
): LoopPoint[] | null {
  const chords = count + 1;
  const span = Math.hypot(to.x - from.x, to.y - from.y);
  if (count < 1 || span < 1e-6 || span >= chords * chord - 1e-6) {
    return null;
  }

  // Radius of the circle on which `chords` chords of this length span the two ends.
  const spanAt = (radius: number) => 2 * radius * Math.sin(chords * Math.asin(Math.min(1, chord / (2 * radius))));
  let low = chord / (2 * Math.sin(Math.PI / chords)) + 1e-9;
  let high = 1e7;
  for (let step = 0; step < 80; step += 1) {
    const middle = (low + high) / 2;
    if (spanAt(middle) < span) {
      low = middle;
    } else {
      high = middle;
    }
  }
  const radius = (low + high) / 2;
  const angle = 2 * Math.asin(Math.min(1, chord / (2 * radius)));
  const half = (chords * angle) / 2;

  const alongX = (to.x - from.x) / span;
  const alongY = (to.y - from.y) / span;
  const outX = -alongY * side;
  const outY = alongX * side;
  const centreX = (from.x + to.x) / 2 - outX * radius * Math.cos(half);
  const centreY = (from.y + to.y) / 2 - outY * radius * Math.cos(half);

  const points: LoopPoint[] = [];
  for (let index = 1; index <= count; index += 1) {
    const turn = -half + index * angle;
    points.push({
      x: centreX + radius * (Math.sin(turn) * alongX + Math.cos(turn) * outX),
      y: centreY + radius * (Math.sin(turn) * alongY + Math.cos(turn) * outY),
    });
  }
  return points;
}

export type EvenLoopsResult = {
  points: LoopPoint[];
  /** Runs drawn again, as 0-based first and last index. */
  redrawn: Array<[number, number]>;
};

/**
 * Draw the crowded unpaired runs of a figure as even arcs.
 *
 * `paired[i]` marks the bases that keep their place. `step` is one backbone
 * step of the figure and `required` the smallest distance at which two circles
 * stand clear of each other. `joined(i)` says whether the backbone runs from
 * base `i` to base `i + 1` (false between two chains and where the drawing sets
 * a part apart). `accept` may turn an arc down for a reason of the figure's own;
 * it gets the arc, the run, and the positions as they are so far.
 */
export function evenCrowdedRuns(
  source: ReadonlyArray<LoopPoint>,
  paired: ReadonlyArray<boolean>,
  step: number,
  required: number,
  joined: (index: number) => boolean = () => true,
  accept: (arc: LoopPoint[], first: number, last: number, current: ReadonlyArray<LoopPoint>) => boolean = () => true,
): EvenLoopsResult {
  const points = source.map((point) => ({ x: point.x, y: point.y }));
  const redrawn: Array<[number, number]> = [];
  if (!(required > 0) || !(step > 0)) {
    return { points, redrawn };
  }

  // Grid of the current positions, for "what is near this point".
  const cellSize = required;
  const cellOf = (value: number) => Math.floor(value / cellSize);
  const cellKey = (column: number, row: number) => (column + 32768) * 65536 + (row + 32768);
  const cells = new Map<number, number[]>();
  const put = (index: number) => {
    const key = cellKey(cellOf(points[index].x), cellOf(points[index].y));
    const members = cells.get(key);
    if (members) {
      members.push(index);
    } else {
      cells.set(key, [index]);
    }
  };
  const take = (index: number) => {
    const members = cells.get(cellKey(cellOf(points[index].x), cellOf(points[index].y)));
    if (members) {
      members.splice(members.indexOf(index), 1);
    }
  };
  points.forEach((_, index) => put(index));

  /** Whether a base other than those from `first` to `last` is closer than `required` to the point. */
  const crowdedAt = (point: LoopPoint, first: number, last: number): boolean => {
    const column = cellOf(point.x);
    const row = cellOf(point.y);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const members = cells.get(cellKey(column + dx, row + dy));
        if (!members) {
          continue;
        }
        for (const other of members) {
          if (other >= first && other <= last) {
            continue;
          }
          if (Math.hypot(points[other].x - point.x, points[other].y - point.y) < required - 1e-6) {
            return true;
          }
        }
      }
    }
    return false;
  };

  let index = 0;
  while (index < points.length) {
    if (paired[index]) {
      index += 1;
      continue;
    }
    const first = index;
    let last = index;
    while (last + 1 < points.length && !paired[last + 1]) {
      last += 1;
    }
    index = last + 1;

    // A run needs a paired base at each end, on one unbroken strand.
    if (first === 0 || last === points.length - 1) {
      continue;
    }
    let unbroken = true;
    for (let at = first - 1; at <= last; at += 1) {
      unbroken = unbroken && joined(at);
    }
    if (!unbroken) {
      continue;
    }

    // Crowded: a base of the run stands closer to some other base than two circles allow.
    let crowded = false;
    for (let at = first; at <= last && !crowded; at += 1) {
      crowded = crowdedAt(points[at], at, at);
    }
    if (!crowded) {
      continue;
    }

    const from = points[first - 1];
    const to = points[last + 1];
    const span = Math.hypot(to.x - from.x, to.y - from.y);
    if (span < 1e-6) {
      continue;
    }
    // The side of the line between the two ends on which the published drawing has the run.
    let lean = 0;
    for (let at = first; at <= last; at += 1) {
      lean +=
        (points[at].x - (from.x + to.x) / 2) * (-(to.y - from.y) / span) +
        (points[at].y - (from.y + to.y) / 2) * ((to.x - from.x) / span);
    }
    const side = lean >= 0 ? 1 : -1;

    // One step per base where that fits; otherwise as close as two circles may stand.
    const count = last - first + 1;
    for (const chord of [step, required]) {
      const arc = arcBetween(from, to, count, chord, side);
      if (!arc) {
        continue;
      }
      const fits = arc.every(
        (point, offset) =>
          Math.hypot(point.x - source[first + offset].x, point.y - source[first + offset].y) <=
            step * EVEN_LOOP_MAX_SHIFT_STEPS && !crowdedAt(point, first - 1, last + 1),
      );
      if (!fits || !accept(arc, first, last, points)) {
        continue;
      }
      for (let at = first; at <= last; at += 1) {
        take(at);
        points[at] = arc[at - first];
        put(at);
      }
      redrawn.push([first, last]);
      break;
    }
  }

  return { points, redrawn };
}
