/**
 * Strand jumps: places where a published drawing sets a part of the molecule
 * apart and the next base of the chain is drawn far from the one before it.
 *
 * The published map joins the two with a long line that runs over other
 * helices. Here no line crosses the figure: the backbone stops at both ends,
 * and each end carries a short tick and a note naming the base the strand
 * continues with ("to 114" at base 113, "from 113" at base 114). The bases
 * stay where the published drawing puts them.
 */

export type JumpPoint = { x: number; y: number };

/** A backbone step longer than this many ordinary steps is a jump. */
export const STRAND_JUMP_STEPS = 12;

/**
 * Indexes (from 0) of the bases after which the strand jumps. `step` is one
 * ordinary backbone step of the drawing; `sameChain` says whether a base and
 * the next belong to one chain (two chains are never joined).
 */
export function findStrandJumps(
  coordinates: ReadonlyArray<readonly [number, number]>,
  step: number,
  sameChain: (index: number) => boolean = () => true,
): number[] {
  const jumps: number[] = [];
  for (let index = 0; index + 1 < coordinates.length; index += 1) {
    const distance = Math.hypot(
      coordinates[index + 1][0] - coordinates[index][0],
      coordinates[index + 1][1] - coordinates[index][1],
    );
    if (sameChain(index) && distance > STRAND_JUMP_STEPS * step) {
      jumps.push(index);
    }
  }
  return jumps;
}

export type JumpNote = {
  /** Position of the base the note stands at. */
  pos: number;
  text: string;
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  /** The tick from the base towards the note. */
  tick: { x1: number; y1: number; x2: number; y2: number };
};

export type JumpNoteOptions = {
  /** Radius of a drawn base. */
  baseRadius: number;
  /** Width of one character of the note. */
  characterWidth: number;
};

/** Middle of a note, from its anchor point. */
export function jumpNoteCentre(note: Pick<JumpNote, "x" | "y" | "anchor" | "text">, characterWidth: number): JumpPoint {
  const half = (note.text.length * characterWidth) / 2;
  return { x: note.anchor === "start" ? note.x + half : note.anchor === "end" ? note.x - half : note.x, y: note.y };
}

/**
 * The two notes of every jump. A note goes one step past its base, in the
 * direction the strand was running; when a base or an earlier note is in the
 * way it is turned around the base, a quarter of a right angle at a time, to
 * the nearest free side.
 *
 * `ends` lists each jump as the base before it and the base after it, each
 * with its neighbour on the strand (the base the strand arrives from, or
 * leaves to) and the number to show.
 */
export function placeJumpNotes(
  ends: ReadonlyArray<{
    from: { pos: number; label: string; point: JumpPoint; neighbour?: JumpPoint };
    to: { pos: number; label: string; point: JumpPoint; neighbour?: JumpPoint };
  }>,
  all: ReadonlyArray<JumpPoint>,
  options: JumpNoteOptions,
): JumpNote[] {
  const notes: JumpNote[] = [];
  const taken: JumpPoint[] = [];
  const reach = Math.ceil(options.baseRadius + 90);
  const place = (pos: number, text: string, point: JumpPoint, neighbour: JumpPoint | undefined) => {
    const dx = neighbour ? point.x - neighbour.x : 0;
    const dy = neighbour ? point.y - neighbour.y : -1;
    const along = Math.atan2(dy, dx);
    const nearby = all.filter(
      (other) => other !== point && Math.abs(other.x - point.x) <= reach && Math.abs(other.y - point.y) <= reach,
    );
    const half = (text.length * options.characterWidth) / 2;
    const candidate = (turn: number) => {
      const way = { x: Math.cos(along + turn), y: Math.sin(along + turn) };
      const anchor: JumpNote["anchor"] = way.x > 0.35 ? "start" : way.x < -0.35 ? "end" : "middle";
      const x = point.x + way.x * (options.baseRadius + 14);
      const y = point.y + way.y * (options.baseRadius + 16);
      const centre = jumpNoteCentre({ x, y, anchor, text }, options.characterWidth);
      const probes = [-1, -0.5, 0, 0.5, 1].map((share) => ({ x: centre.x + half * share, y: centre.y }));
      const free =
        nearby.every((other) => probes.every((probe) => Math.hypot(other.x - probe.x, other.y - probe.y) >= options.baseRadius + 7)) &&
        taken.every((other) => probes.every((probe) => Math.hypot(other.x - probe.x, other.y - probe.y) >= 13));
      const note: JumpNote = {
        pos,
        text,
        x,
        y,
        anchor,
        tick: {
          x1: point.x + way.x * (options.baseRadius + 2),
          y1: point.y + way.y * (options.baseRadius + 2),
          x2: point.x + way.x * (options.baseRadius + 10),
          y2: point.y + way.y * (options.baseRadius + 10),
        },
      };
      return { note, free, probes };
    };
    const turns = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map((turn) => (turn * Math.PI) / 8);
    const tried = turns.map(candidate);
    const chosen = tried.find((entry) => entry.free) ?? tried[0];
    taken.push(...chosen.probes);
    notes.push(chosen.note);
  };
  ends.forEach(({ from, to }) => {
    place(from.pos, `to ${to.label}`, from.point, from.neighbour);
    place(to.pos, `from ${from.label}`, to.point, to.neighbour);
  });
  return notes;
}
