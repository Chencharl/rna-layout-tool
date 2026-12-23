import type { RnaNucleotide, RnaStem } from "./types";

/**
 * Geometry helpers for the "bubble" display theme: one circle per nucleotide,
 * a thin backbone underneath, and modification labels placed outside the figure.
 * Everything here is pure so it can be unit tested without a DOM.
 */

export type BubblePoint = { x: number; y: number };

export type BubbleLabelPlacement = {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  leaderFrom: BubblePoint;
  leaderTo: BubblePoint;
};

export const BUBBLE_MAX_RADIUS = 14;
export const BUBBLE_MIN_RADIUS = 7;
export const BUBBLE_GAP = 3;
export const BUBBLE_LABEL_FONT_SIZE = 12;
/**
 * A base counts as squeezed when every bubble overlapping it is a paired one
 * (those never move) and they sit on opposite sides of it, on one line: their
 * directions then add up to less than this share of their number (0.15 is
 * about 17 degrees off a straight line for two).
 */
const SQUEEZED_DIRECTION_SHARE = 0.15;

const ANTICODON_LABELS = new Set(["34", "35", "36"]);
/**
 * How far a base may sit off the line through its two neighbours and still
 * count as part of a straight run. Loop bases are further off than this.
 */
const STRAIGHT_RUN_BEND = 7.2;

/**
 * The pairs of the drawn secondary structure. Pairs marked `tertiary` join
 * bases that the drawing does not place as a pair, so they take no part in
 * sizing bubbles, in keeping paired bases in place or in placing labels.
 */
export function helixStems(stems: RnaStem[]): RnaStem[] {
  return stems.some((stem) => stem.tertiary) ? stems.filter((stem) => !stem.tertiary) : stems;
}

function isDrawable(nucleotide: RnaNucleotide) {
  return nucleotide.visible !== false;
}

/** Largest radius (capped) that keeps paired, template-fixed bubbles from touching. */
export function getBubbleRadius(nucleotides: RnaNucleotide[], stems: RnaStem[], gap = BUBBLE_GAP): number {
  const paired = new Set<number>();
  stems.forEach((stem) => {
    paired.add(stem.from);
    paired.add(stem.to);
  });

  const fixed = nucleotides.filter((nucleotide) => isDrawable(nucleotide) && paired.has(nucleotide.pos));
  let minDistance = Number.POSITIVE_INFINITY;

  for (let left = 0; left < fixed.length; left += 1) {
    for (let right = left + 1; right < fixed.length; right += 1) {
      const distance = Math.hypot(fixed[left].x - fixed[right].x, fixed[left].y - fixed[right].y);
      if (distance > 0 && distance < minDistance) {
        minDistance = distance;
      }
    }
  }

  if (!Number.isFinite(minDistance)) {
    return BUBBLE_MAX_RADIUS;
  }

  return Math.max(BUBBLE_MIN_RADIUS, Math.min(BUBBLE_MAX_RADIUS, (minDistance - gap) / 2));
}

/**
 * Display positions for every nucleotide. Paired bases keep their template
 * coordinates; unpaired bases that would overlap another bubble are nudged apart.
 * Stored coordinates are never changed.
 *
 * Only bubbles close to a base can touch it, so each base is compared with the
 * bases of the grid cells around it, and a base is looked at again only after
 * something near it has moved. The result is the same as comparing every base
 * with every other one on every pass (`exhaustive`, kept for the tests), which
 * takes seconds on an rRNA of a few thousand bases.
 */
export function spreadOverlappingBubbles(
  nucleotides: RnaNucleotide[],
  stems: RnaStem[],
  radius: number,
  gap = BUBBLE_GAP,
  options: { exhaustive?: boolean } = {},
): Map<number, BubblePoint> {
  const positions = new Map<number, BubblePoint>();
  const drawable = nucleotides.filter(isDrawable);
  drawable.forEach((nucleotide) => positions.set(nucleotide.pos, { x: nucleotide.x, y: nucleotide.y }));

  const paired = new Set<number>();
  stems.forEach((stem) => {
    paired.add(stem.from);
    paired.add(stem.to);
  });

  const all = drawable.map((nucleotide) => nucleotide.pos);
  const points = all.map((pos) => positions.get(pos) as BubblePoint);
  const isPaired = all.map((pos) => paired.has(pos));
  const everyIndex = all.map((_, index) => index);
  const free = everyIndex.filter((index) => !isPaired[index]);
  const required = radius * 2 + gap;
  const escapeSide = new Map<number, BubblePoint>();

  // The grid needs one point per position; with repeated positions every base is compared.
  const useGrid = !options.exhaustive && positions.size === all.length && required > 0;
  const cellSize = required * 3;
  const cellOf = (value: number) => Math.floor(value / cellSize);
  const cellKey = (column: number, row: number) => (column + 32768) * 65536 + (row + 32768);
  const cells = new Map<number, number[]>();
  /** Count of moves so far, and for each cell the count at the last move into or out of it. */
  let moves = 0;
  const cellMoved = new Map<number, number>();
  const seenAt = all.map(() => -1);

  if (useGrid) {
    points.forEach((point, index) => {
      const key = cellKey(cellOf(point.x), cellOf(point.y));
      const members = cells.get(key);
      if (members) {
        members.push(index);
      } else {
        cells.set(key, [index]);
      }
    });
  }

  /** Bases that can be within three bubble widths of a point, in drawing order. */
  const around = (point: BubblePoint): number[] => {
    if (!useGrid) {
      return everyIndex;
    }
    const column = cellOf(point.x);
    const row = cellOf(point.y);
    const found: number[] = [];
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        const members = cells.get(cellKey(column + dx, row + dy));
        if (members) {
          found.push(...members);
        }
      }
    }
    return found.sort((left, right) => left - right);
  };

  /** Whether anything in the cells around a point has moved since `since`. */
  const changedAround = (point: BubblePoint, since: number): boolean => {
    const column = cellOf(point.x);
    const row = cellOf(point.y);
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dy = -1; dy <= 1; dy += 1) {
        if ((cellMoved.get(cellKey(column + dx, row + dy)) ?? 0) > since) {
          return true;
        }
      }
    }
    return false;
  };

  for (let iteration = 0; iteration < 200; iteration += 1) {
    let moved = false;

    free.forEach((index) => {
      const pos = all[index];
      const current = points[index];

      // Nothing near this base has moved since it was last looked at: it would not move now either.
      if (useGrid && !changedAround(current, seenAt[index])) {
        return;
      }
      seenAt[index] = moves;
      const startX = current.x;
      const startY = current.y;

      // A base squeezed between two paired bases on one line (a bulge drawn
      // inside a helix) is pushed back and forth along that line and never
      // gets free. Once that is seen, the base
      // is also moved sideways, to the side with fewer bases (the outside of a
      // helix), and keeps that side until it no longer overlaps anything.
      let netX = 0;
      let netY = 0;
      let overlapping = 0;
      let onlyFixed = true;
      let total = 0;
      let axisX = 0;
      let axisY = 0;
      let nearX = 0;
      let nearY = 0;
      let nearCount = 0;
      around(current).forEach((otherIndex) => {
        if (all[otherIndex] === pos) {
          return;
        }
        const other = points[otherIndex];
        const dx = current.x - other.x;
        const dy = current.y - other.y;
        const distance = Math.hypot(dx, dy);
        if (distance < required * 3) {
          nearX += other.x;
          nearY += other.y;
          nearCount += 1;
        }
        if (distance >= required || distance < 0.01) {
          return;
        }
        const overlap = required - distance;
        netX += dx / distance;
        netY += dy / distance;
        overlapping += 1;
        onlyFixed = onlyFixed && isPaired[otherIndex];
        if (total === 0) {
          axisX = dx / distance;
          axisY = dy / distance;
        }
        total += overlap;
      });
      let side = escapeSide.get(pos);
      if (!side && onlyFixed && overlapping >= 2 && Math.hypot(netX, netY) < overlapping * SQUEEZED_DIRECTION_SHARE) {
        let sideX = -axisY;
        let sideY = axisX;
        const facing = sideX * (current.x - nearX / nearCount) + sideY * (current.y - nearY / nearCount);
        if (facing < 0 || (facing === 0 && (sideX < 0 || (sideX === 0 && sideY < 0)))) {
          sideX = -sideX;
          sideY = -sideY;
        }
        side = { x: sideX, y: sideY };
        escapeSide.set(pos, side);
      }
      let pushed = false;
      if (side && total > 0) {
        current.x += side.x * total * 0.5;
        current.y += side.y * total * 0.5;
        pushed = true;
      }

      // The base moves while it is pushed. The bases around it are looked up
      // again once it has gone far enough to meet bases outside the cells read.
      let candidates = around(current);
      let readX = current.x;
      let readY = current.y;
      for (let cursor = 0; cursor < candidates.length; cursor += 1) {
        const otherIndex = candidates[cursor];
        const otherPos = all[otherIndex];
        if (otherPos === pos) {
          continue;
        }

        const other = points[otherIndex];
        let dx = current.x - other.x;
        let dy = current.y - other.y;
        let distance = Math.hypot(dx, dy);

        if (distance >= required) {
          continue;
        }

        if (distance < 0.01) {
          // Coincident points: separate along a deterministic direction.
          dx = pos < otherPos ? -1 : 1;
          dy = 0;
          distance = 1;
        }

        const share = isPaired[otherIndex] ? 1 : 0.5;
        const push = (required - distance) * share * 0.5;
        current.x += (dx / distance) * push;
        current.y += (dy / distance) * push;
        pushed = true;

        if (useGrid && (Math.abs(current.x - readX) > required * 2 || Math.abs(current.y - readY) > required * 2)) {
          candidates = around(current);
          readX = current.x;
          readY = current.y;
          cursor = -1;
          while (cursor + 1 < candidates.length && candidates[cursor + 1] <= otherIndex) {
            cursor += 1;
          }
        }
      }

      if (!pushed) {
        return;
      }
      moved = true;

      if (useGrid) {
        moves += 1;
        const before = cellKey(cellOf(startX), cellOf(startY));
        const after = cellKey(cellOf(current.x), cellOf(current.y));
        cellMoved.set(before, moves);
        if (after !== before) {
          cellMoved.set(after, moves);
          const left = cells.get(before);
          if (left) {
            left.splice(left.indexOf(index), 1);
          }
          const joined = cells.get(after);
          if (joined) {
            joined.push(index);
          } else {
            cells.set(after, [index]);
          }
        }
      }
    });

    if (!moved) {
      break;
    }
  }

  return positions;
}

export function isAnticodonNucleotide(nucleotide: RnaNucleotide): boolean {
  const label = nucleotide.positionLabel ?? nucleotide.sprinzlLabel;
  return label !== undefined && ANTICODON_LABELS.has(label);
}

/** Spell a modification symbol the way it is printed in figures (psi -> Ψ). */
export function formatBubbleModification(symbol: string): string {
  return symbol.replace(/psi/g, "Ψ");
}

function estimateTextWidth(text: string, fontSize: number) {
  return Math.max(fontSize, text.length * fontSize * 0.6);
}

type Box = { left: number; right: number; top: number; bottom: number };
export type BubbleLabelBox = Box;

function boxesOverlap(a: Box, b: Box) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function boxHitsCircle(box: Box, center: BubblePoint, radius: number) {
  const nearestX = Math.max(box.left, Math.min(center.x, box.right));
  const nearestY = Math.max(box.top, Math.min(center.y, box.bottom));
  return Math.hypot(center.x - nearestX, center.y - nearestY) < radius;
}

/** True when the segment from `a` to `b` passes through `box`. */
function boxHitsSegment(box: Box, a: BubblePoint, b: BubblePoint) {
  let enter = 0;
  let leave = 1;
  const clip = (delta: number, low: number, high: number) => {
    if (delta === 0) {
      return low <= 0 && high >= 0;
    }
    const first = low / delta;
    const second = high / delta;
    enter = Math.max(enter, Math.min(first, second));
    leave = Math.min(leave, Math.max(first, second));
    return enter <= leave;
  };

  return clip(b.x - a.x, box.left - a.x, box.right - a.x) && clip(b.y - a.y, box.top - a.y, box.bottom - a.y);
}

/** True when `point` lies inside the four-sided cell `corners` (in order). */
function pointInCell(point: BubblePoint, corners: BubblePoint[]) {
  let sign = 0;
  for (let index = 0; index < corners.length; index += 1) {
    const from = corners[index];
    const to = corners[(index + 1) % corners.length];
    const cross = (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x);
    if (cross !== 0) {
      if (sign !== 0 && Math.sign(cross) !== sign) {
        return false;
      }
      sign = Math.sign(cross);
    }
  }
  return true;
}

function anchorFor(directionX: number): BubbleLabelPlacement["anchor"] {
  if (directionX > 0.35) {
    return "start";
  }

  if (directionX < -0.35) {
    return "end";
  }

  return "middle";
}

function labelBox(point: BubblePoint, anchor: BubbleLabelPlacement["anchor"], width: number, fontSize: number): Box {
  const left = anchor === "start" ? point.x : anchor === "end" ? point.x - width : point.x - width / 2;
  return {
    left: left - 1,
    right: left + width + 1,
    top: point.y - fontSize * 0.62,
    bottom: point.y + fontSize * 0.62,
  };
}

/**
 * Place one text label per requested nucleotide outside its bubble.
 * The preferred direction points away from the pairing partner (stems) or away
 * from the loop centre (unpaired bases). If that spot collides with a bubble or
 * an earlier label, nearby directions and larger distances are tried.
 * `stems` are the pairs of the drawn helices (see helixStems).
 */
export function buildBubbleLabelLayout(
  nucleotides: RnaNucleotide[],
  stems: RnaStem[],
  positions: Map<number, BubblePoint>,
  radius: number,
  labelTextByPos: Map<number, string>,
  fontSize = BUBBLE_LABEL_FONT_SIZE,
  reserved: ReadonlyArray<BubbleLabelBox> = [],
  otherLines: ReadonlyArray<readonly [BubblePoint, BubblePoint]> = [],
): Map<number, BubbleLabelPlacement> {
  const placements = new Map<number, BubbleLabelPlacement>();
  const drawable = nucleotides.filter((nucleotide) => isDrawable(nucleotide) && positions.has(nucleotide.pos));

  if (drawable.length === 0) {
    return placements;
  }

  const partnerByPos = new Map<number, number>();
  stems.forEach((stem) => {
    partnerByPos.set(stem.from, stem.to);
    partnerByPos.set(stem.to, stem.from);
  });

  // `otherLines`: drawn lines that are not pairs of a stem (tertiary pairs); a label keeps off them too.
  const pairLines = [
    ...stems.flatMap((stem) => {
      const from = positions.get(stem.from);
      const to = positions.get(stem.to);
      return from && to ? [[from, to] as const] : [];
    }),
    ...otherLines,
  ];

  // The cells of a stem: the space between two stacked pairs.
  const stemCells = stems.flatMap((stem) => {
    const next = stems.find((other) => other.from === stem.from + 1 && other.to === stem.to - 1);
    const corners = next
      ? [positions.get(stem.from), positions.get(next.from), positions.get(next.to), positions.get(stem.to)]
      : [];
    return corners.length === 4 && corners.every(Boolean) ? [corners as BubblePoint[]] : [];
  });

  const points = drawable.map((nucleotide) => positions.get(nucleotide.pos) as BubblePoint);
  const figureCentre = {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };

  const regionCentres = new Map<string, BubblePoint>();
  const regionMembers = new Map<string, BubblePoint[]>();
  drawable.forEach((nucleotide) => {
    const key = nucleotide.region ?? "unassigned";
    const members = regionMembers.get(key) ?? [];
    members.push(positions.get(nucleotide.pos) as BubblePoint);
    regionMembers.set(key, members);
  });
  regionMembers.forEach((members, key) => {
    regionCentres.set(key, {
      x: members.reduce((sum, point) => sum + point.x, 0) / members.length,
      y: members.reduce((sum, point) => sum + point.y, 0) / members.length,
    });
  });

  // Space already taken by other marks (the 5′ and 3′ labels) counts as placed.
  const placedBoxes: Box[] = [...reserved];
  const angleOffsets = [0, 25, -25, 50, -50, 80, -80, 115, -115, 150, -150, 180];
  const distances = [radius + 13, radius + 22, radius + 32];

  [...labelTextByPos.keys()]
    .sort((left, right) => left - right)
    .forEach((pos) => {
      const nucleotide = drawable.find((candidate) => candidate.pos === pos);
      const origin = positions.get(pos);
      const text = labelTextByPos.get(pos);

      if (!nucleotide || !origin || !text) {
        return;
      }

      const partner = partnerByPos.get(pos);
      const partnerPoint = partner !== undefined ? positions.get(partner) : undefined;
      const reference = partnerPoint ?? regionCentres.get(nucleotide.region ?? "unassigned") ?? figureCentre;
      let dx = origin.x - reference.x;
      let dy = origin.y - reference.y;

      // An unpaired base on a straight run between two stems of a cloverleaf
      // (8, 9, 26, a short variable region) has no loop to point away from:
      // its label goes square to the strand, on the side away from the junction.
      const index = drawable.indexOf(nucleotide);
      const before = index > 0 ? positions.get(drawable[index - 1].pos) : undefined;
      const after = index + 1 < drawable.length ? positions.get(drawable[index + 1].pos) : undefined;
      if (!partnerPoint && nucleotide.sprinzlLabel !== undefined && before && after) {
        const bend = Math.hypot(origin.x - (before.x + after.x) / 2, origin.y - (before.y + after.y) / 2);
        const along = { x: after.x - before.x, y: after.y - before.y };
        const length = Math.hypot(along.x, along.y);
        if (bend < STRAIGHT_RUN_BEND && length >= 6) {
          const side = (origin.x - figureCentre.x) * -along.y + (origin.y - figureCentre.y) * along.x >= 0 ? 1 : -1;
          dx = side * -along.y;
          dy = side * along.x;
        }
      }

      if (Math.hypot(dx, dy) < 6) {
        dx = origin.x - figureCentre.x;
        dy = origin.y - figureCentre.y;
      }

      if (Math.hypot(dx, dy) < 0.01) {
        dx = 0;
        dy = -1;
      }

      const baseAngle = Math.atan2(dy, dx);
      const width = estimateTextWidth(text, fontSize);
      let chosen: BubbleLabelPlacement | null = null;
      let fallback: BubbleLabelPlacement | null = null;
      let chosenBox: Box | null = null;

      for (const distance of distances) {
        for (const offset of angleOffsets) {
          const angle = baseAngle + (offset * Math.PI) / 180;
          const unitX = Math.cos(angle);
          const unitY = Math.sin(angle);
          const point = { x: origin.x + unitX * distance, y: origin.y + unitY * distance };
          const anchor = anchorFor(unitX);
          const box = labelBox(point, anchor, width, fontSize);
          const candidate: BubbleLabelPlacement = {
            x: point.x,
            y: point.y,
            anchor,
            leaderFrom: { x: origin.x + unitX * (radius + 2), y: origin.y + unitY * (radius + 2) },
            leaderTo: { x: origin.x + unitX * (distance - 4), y: origin.y + unitY * (distance - 4) },
          };

          if (!fallback) {
            fallback = candidate;
          }

          const hitsBubble = drawable.some((other) => {
            const centre = positions.get(other.pos) as BubblePoint;
            return boxHitsCircle(box, centre, radius + 1);
          });

          if (hitsBubble || placedBoxes.some((placed) => boxesOverlap(placed, box))) {
            continue;
          }

          // A label on a pair line reads as part of the stem.
          if (pairLines.some(([from, to]) => boxHitsSegment(box, from, to))) {
            continue;
          }

          // Nor does a label go inside a stem, between two pair lines.
          const boxCentre = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
          if (stemCells.some((cell) => pointInCell(boxCentre, cell))) {
            continue;
          }

          chosen = candidate;
          chosenBox = box;
          break;
        }

        if (chosen) {
          break;
        }
      }

      const placement = chosen ?? fallback;
      if (!placement) {
        return;
      }

      placements.set(pos, placement);
      placedBoxes.push(chosenBox ?? labelBox({ x: placement.x, y: placement.y }, placement.anchor, width, fontSize));
    });

  return placements;
}
