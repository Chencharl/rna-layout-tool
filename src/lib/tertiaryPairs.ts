/**
 * Pairs of the three-dimensional structure that are not part of the drawn
 * helices (RnaStem.tertiary), and how they are shown.
 *
 * A line from one base to its partner works only when the two are neighbours
 * in the drawing. Two rules replace the long lines:
 *
 * - A pair of neighbouring bases is a short mark between them: the usual pair
 *   line for a cis Watson-Crick pair, and the Leontis-Westhof symbols (circle
 *   for the Watson-Crick edge, square for Hoogsteen, triangle for sugar;
 *   filled for cis, open for trans) for the other classes.
 * - A Watson-Crick pair of bases far apart in the drawing is `remote`. It is
 *   drawn twice, once beside each base, with the partner as a small copy: a
 *   partner strand. No line crosses the figure.
 *
 * A pair that fits neither rule (a single contact between distant bases, or
 * two bases with no room between them for a symbol) is not drawn.
 */
import type { RnaStem } from "./types";

export type PairPoint = { x: number; y: number };

/** A cis Watson-Crick pair up to this many pair widths long is drawn as a line. */
export const NEAR_WATSON_CRICK_REACH = 2.4;
/** Other pairs are drawn from this length (room for the symbols)… */
export const NEAR_SYMBOL_MIN_REACH = 0.9;
/** …to this length, in pair widths. */
export const NEAR_SYMBOL_MAX_REACH = 1.9;
/** A symbol line must pass every other base by this much, in pair widths (a base and a little air). */
export const SYMBOL_LINE_CLEARANCE = 0.2;

export type StructurePairPlacement = "near" | "remote" | "hidden";

function distanceToSegment(point: PairPoint, a: PairPoint, b: PairPoint) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared === 0 ? 0 : ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  const clamped = Math.max(0, Math.min(1, along));
  return Math.hypot(point.x - (a.x + dx * clamped), point.y - (a.y + dy * clamped));
}

/** The usual distance between the two bases of a helix pair. */
export function medianPairWidth(
  stems: ReadonlyArray<Pick<RnaStem, "from" | "to" | "tertiary">>,
  pointOf: (pos: number) => PairPoint | undefined,
): number {
  const widths = stems
    .filter((stem) => !stem.tertiary)
    .flatMap((stem) => {
      const from = pointOf(stem.from);
      const to = pointOf(stem.to);
      return from && to ? [Math.hypot(from.x - to.x, from.y - to.y)] : [];
    })
    .sort((left, right) => left - right);
  return widths.length > 0 ? widths[widths.length >> 1] : 0;
}

/**
 * Decide how one pair of the three-dimensional structure is shown, from where
 * its two bases are in the drawing. `points` holds every base, position 1 first.
 */
export function placeStructurePair(
  pairClass: string,
  from: number,
  to: number,
  points: ReadonlyArray<PairPoint>,
  pairWidth: number,
): StructurePairPlacement {
  const a = points[from - 1];
  const b = points[to - 1];
  if (!a || !b || pairWidth <= 0) {
    return "hidden";
  }
  const reach = Math.hypot(a.x - b.x, a.y - b.y) / pairWidth;

  if (pairClass === "cWW") {
    return reach <= NEAR_WATSON_CRICK_REACH ? "near" : "remote";
  }
  if (reach < NEAR_SYMBOL_MIN_REACH || reach > NEAR_SYMBOL_MAX_REACH) {
    return "hidden";
  }
  const blocked = points.some(
    (point, index) =>
      index !== from - 1 && index !== to - 1 && distanceToSegment(point, a, b) < pairWidth * SYMBOL_LINE_CLEARANCE,
  );
  return blocked ? "hidden" : "near";
}

/**
 * Remote pairs that stack on each other form one helix: 229-899, 231-897 and
 * 232-896 belong together (one base may be skipped on each strand).
 */
export function groupRemoteHelices(stems: ReadonlyArray<RnaStem>): RnaStem[][] {
  const groups: RnaStem[][] = [];
  [...stems]
    .filter((stem) => stem.tertiary && stem.remote)
    .sort((left, right) => left.from - right.from || right.to - left.to)
    .forEach((stem) => {
      const group = groups.find((candidate) => {
        const last = candidate[candidate.length - 1];
        const step = stem.from - last.from;
        const back = last.to - stem.to;
        return step >= 1 && step <= 2 && back >= 1 && back <= 2;
      });
      if (group) {
        group.push(stem);
      } else {
        groups.push([stem]);
      }
    });
  return groups;
}

export type PartnerBase = {
  /** Position of the partner base this small copy stands for. */
  pos: number;
  x: number;
  y: number;
  /** The base of the run it is drawn beside. */
  beside: number;
  /** The pair, when the two are paired (a skipped base of the partner strand has none). */
  stem?: RnaStem;
};

export type PartnerStrand = {
  /** The bases of the drawing this partner strand lies beside, 5′ to 3′. */
  run: number[];
  /** The partner bases, in the order of `run`. */
  partners: PartnerBase[];
  /** Unit vector from the run to the partner strand. */
  direction: PairPoint;
  /** Where the partner position numbers go: at both ends of the partner strand. */
  numbers: Array<{ pos: number; x: number; y: number; anchor: "start" | "middle" | "end" }>;
};

export type PartnerStrandOptions = {
  /** Distance from a base to its partner copy. */
  offset: number;
  /** Radius of a partner copy (the room it takes). */
  partnerRadius: number;
  /** Radius of a base of the drawing (the room it takes). */
  baseRadius: number;
};

const DIRECTIONS = 24;

/**
 * Place the partner strands of the remote helices: two per helix, one beside
 * each of its strands. The whole partner strand is the run moved one way, so
 * its pair lines are parallel; the way is the one that keeps it clearest of
 * the bases of the drawing (`all`) and of the partner strands placed before it.
 */
export function buildPartnerStrands(
  stems: ReadonlyArray<RnaStem>,
  pointOf: (pos: number) => PairPoint | undefined,
  all: ReadonlyArray<PairPoint>,
  options: PartnerStrandOptions,
): PartnerStrand[] {
  const groups = groupRemoteHelices(stems);
  if (groups.length === 0) {
    return [];
  }

  // Partner copies placed so far: later strands keep clear of them.
  const taken: PairPoint[] = [];
  const takenNumbers: PairPoint[] = [];

  const strands: PartnerStrand[] = [];
  const sides: Array<[(stem: RnaStem) => number, (stem: RnaStem) => number]> = [
    [(stem) => stem.from, (stem) => stem.to],
    [(stem) => stem.to, (stem) => stem.from],
  ];

  groups.forEach((group) => {
    sides.forEach(([own, other]) => {
      const pairs = group.map((stem) => ({ own: own(stem), other: other(stem), stem })).sort((a, b) => a.own - b.own);
      // The run with the bases skipped between two pairs; a skipped base faces the skipped partner base
      // when both strands skip the same number.
      const entries: Array<{ own: number; other: number; stem?: RnaStem }> = [];
      pairs.forEach((pair, index) => {
        if (index > 0) {
          const before = pairs[index - 1];
          const ownGap = pair.own - before.own - 1;
          const otherStep = Math.sign(pair.other - before.other);
          const otherGap = Math.abs(pair.other - before.other) - 1;
          if (ownGap > 0 && ownGap === otherGap) {
            for (let step = 1; step <= ownGap; step += 1) {
              entries.push({ own: before.own + step, other: before.other + otherStep * step });
            }
          }
        }
        entries.push(pair);
      });
      const placed = entries.flatMap((entry) => {
        const point = pointOf(entry.own);
        return point ? [{ ...entry, point }] : [];
      });
      if (placed.length === 0) {
        return;
      }

      const middle = {
        x: placed.reduce((sum, entry) => sum + entry.point.x, 0) / placed.length,
        y: placed.reduce((sum, entry) => sum + entry.point.y, 0) / placed.length,
      };
      const span = placed.reduce(
        (longest, entry) => Math.max(longest, Math.hypot(entry.point.x - middle.x, entry.point.y - middle.y)),
        0,
      );
      const reach = span + options.offset + options.baseRadius + options.partnerRadius + 4;
      const nearby = [...all, ...taken].filter(
        (point) => Math.hypot(point.x - middle.x, point.y - middle.y) <= reach,
      );
      const around = all.filter((point) => Math.hypot(point.x - middle.x, point.y - middle.y) <= reach * 2);
      // A number stands past the end of the strand, so it is checked against bases further out too.
      const aroundNumbers = [...all, ...taken].filter(
        (point) => Math.hypot(point.x - middle.x, point.y - middle.y) <= reach * 2 + 80,
      );
      const centre = {
        x: around.reduce((sum, point) => sum + point.x, 0) / Math.max(1, around.length),
        y: around.reduce((sum, point) => sum + point.y, 0) / Math.max(1, around.length),
      };
      const outward = Math.atan2(middle.y - centre.y, middle.x - centre.x);
      const enough = options.baseRadius + options.partnerRadius + options.offset * 0.5;

      let best: { score: number; x: number; y: number } | null = null;
      for (let step = 0; step < DIRECTIONS; step += 1) {
        const angle = (step * 2 * Math.PI) / DIRECTIONS;
        const x = Math.cos(angle);
        const y = Math.sin(angle);
        let clear = Infinity;
        placed.forEach((entry) => {
          const ghost = { x: entry.point.x + x * options.offset, y: entry.point.y + y * options.offset };
          nearby.forEach((point) => {
            clear = Math.min(clear, Math.hypot(point.x - ghost.x, point.y - ghost.y));
          });
        });
        // Among ways with room to spare, the one that points away from the structure around the run.
        const score = Math.min(clear, enough) + 0.01 * Math.cos(angle - outward);
        if (!best || score > best.score + 1e-9) {
          best = { score, x, y };
        }
      }
      if (!best) {
        return;
      }
      const direction = { x: best.x, y: best.y };

      const partners: PartnerBase[] = placed.map((entry) => ({
        pos: entry.other,
        x: entry.point.x + direction.x * options.offset,
        y: entry.point.y + direction.y * options.offset,
        beside: entry.own,
        stem: entry.stem,
      }));
      partners.forEach((partner) => taken.push({ x: partner.x, y: partner.y }));

      // Partner position numbers: past each end of the partner strand, continuing its line, so that a
      // number reads as the number of the end base. Other spots are tried when that one is taken.
      const turn = (vector: PairPoint, degrees: number) => {
        const angle = (degrees * Math.PI) / 180;
        return {
          x: vector.x * Math.cos(angle) - vector.y * Math.sin(angle),
          y: vector.x * Math.sin(angle) + vector.y * Math.cos(angle),
        };
      };
      const numberAt = (partner: PartnerBase, neighbour: PartnerBase | undefined) => {
        const gap = neighbour ? Math.hypot(partner.x - neighbour.x, partner.y - neighbour.y) : 0;
        const along = neighbour && gap > 0.01
          ? { x: (partner.x - neighbour.x) / gap, y: (partner.y - neighbour.y) / gap }
          : direction;
        const ways = [along, turn(along, 45), turn(along, -45), direction, turn(direction, 60), turn(direction, -60), turn(along, 90), turn(along, -90)];
        const halfWidth = String(partner.pos).length * 3.1;
        let first: PartnerStrand["numbers"][number] | null = null;
        for (const stretch of [1, 1.6, 2.2, 2.9]) {
          for (const way of ways) {
            const anchor: "start" | "middle" | "end" = way.x > 0.35 ? "start" : way.x < -0.35 ? "end" : "middle";
            const spot = {
              pos: partner.pos,
              x: partner.x + way.x * (options.partnerRadius + 7) * stretch,
              y: partner.y + way.y * (options.partnerRadius + 9) * stretch,
              anchor,
            };
            first ??= spot;
            const centre = anchor === "start" ? spot.x + halfWidth : anchor === "end" ? spot.x - halfWidth : spot.x;
            const probes = [centre - halfWidth, centre, centre + halfWidth].map((x) => ({ x, y: spot.y }));
            const clearOf = (points: ReadonlyArray<PairPoint>, room: number, skip?: PairPoint) =>
              points.every(
                (point) => point === skip || probes.every((probe) => Math.hypot(point.x - probe.x, point.y - probe.y) >= room),
              );
            if (
              clearOf(aroundNumbers, options.baseRadius + 5) &&
              clearOf(partners, options.partnerRadius + 4, partner) &&
              clearOf(takenNumbers, 15)
            ) {
              takenNumbers.push({ x: centre, y: spot.y });
              return spot;
            }
          }
        }
        const fallback = first as PartnerStrand["numbers"][number];
        takenNumbers.push({ x: fallback.x, y: fallback.y });
        return fallback;
      };
      const numbers =
        partners.length > 1
          ? [numberAt(partners[0], partners[1]), numberAt(partners[partners.length - 1], partners[partners.length - 2])]
          : [numberAt(partners[0], undefined)];

      strands.push({ run: placed.map((entry) => entry.own), partners, direction, numbers });
    });
  });

  return strands;
}

export type PairSymbol =
  | { shape: "circle"; cx: number; cy: number; r: number; filled: boolean }
  | { shape: "polygon"; points: string; filled: boolean };

/**
 * The Leontis-Westhof symbols of one pair, between `from` and `to`: one symbol
 * when both bases use the same edge, else one for each base, on its side.
 * `size` is the half width of a symbol.
 */
export function pairSymbols(pairClass: string, from: PairPoint, to: PairPoint, size: number): PairSymbol[] {
  const filled = pairClass[0] === "c";
  const edges = [pairClass[1], pairClass[2]];
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const across = { x: -along.y, y: along.x };
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const fixed = (value: number) => Number(value.toFixed(2));

  // `facing` is +1 when the symbol's base is `to`, -1 when it is `from`: a triangle points at the other base.
  const symbol = (edge: string, centre: PairPoint, facing: number): PairSymbol => {
    if (edge === "W") {
      return { shape: "circle", cx: fixed(centre.x), cy: fixed(centre.y), r: fixed(size), filled };
    }
    const corner = (a: number, c: number) =>
      `${fixed(centre.x + along.x * a + across.x * c)},${fixed(centre.y + along.y * a + across.y * c)}`;
    if (edge === "H") {
      const half = size * 0.92;
      return {
        shape: "polygon",
        points: [corner(-half, -half), corner(half, -half), corner(half, half), corner(-half, half)].join(" "),
        filled,
      };
    }
    return {
      shape: "polygon",
      points: [corner(-facing * size * 1.2, 0), corner(facing * size * 0.9, -size * 1.1), corner(facing * size * 0.9, size * 1.1)].join(" "),
      filled,
    };
  };

  if (edges[0] === edges[1]) {
    return [symbol(edges[0], middle, 1)];
  }
  const apart = size * 1.45;
  return [
    symbol(edges[0], { x: middle.x - along.x * apart, y: middle.y - along.y * apart }, -1),
    symbol(edges[1], { x: middle.x + along.x * apart, y: middle.y + along.y * apart }, 1),
  ];
}
