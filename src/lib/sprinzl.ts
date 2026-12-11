import { parseSequenceWithModifications, type ParsedSequenceToken } from "./annotations";
import {
  buildSprinzlGeometry,
  outwardArcPoints,
  roundLoopPoints,
  SPRINZL_SLOT_ORDER_INDEX,
  VARIABLE_ARM,
  variableArmPair,
} from "./geometry";
import { parseDotBracketStructure } from "./structureLayout";
import type { RnaNucleotide, RnaPairStatus, RnaRenderMode, RnaStem } from "./types";

type SlotRegion =
  | "acceptor"
  | "d-loop"
  | "anticodon"
  | "variable"
  | "t-loop"
  | "tail"
  | "extra";

type Slot = {
  id: string;
  pos: number;
  region: SlotRegion;
  x: number;
  y: number;
  enabled: boolean;
  occupied: boolean;
  base: string | null;
  modification: string | null;
  token?: string;
  sequenceIndex?: number;
};

type CcaTailMap = {
  startIndex: number;
  assignments: Array<{ slotId: "74" | "75" | "76"; parsedIndex: number }>;
  status: "full" | "partial" | "missing";
};

export type SprinzlLayoutResult = {
  mappedPositions: RnaNucleotide[];
  warnings: string[];
  unassignedExtraBases: string[];
  renderMode: RnaRenderMode;
  stems: RnaStem[];
};

const VARIABLE_STEM_CAPACITY = 7;
const VARIABLE_LOOP_CAPACITY = 5;

const ACCEPTOR_5 = ["1", "2", "3", "4", "5", "6", "7"];
const ACCEPTOR_3 = ["66", "67", "68", "69", "70", "71", "72"];
const ACCEPTOR_RIGHT_TO_LEFT = ["66", "67", "68", "69", "70", "71", "72", "73"];
const D_CORE = [
  "8",
  "9",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "20",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
];
const ANTICODON_CORE = [
  "27",
  "28",
  "29",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  "38",
  "39",
  "40",
  "41",
  "42",
  "43",
];
const VARIABLE_BRIDGE_5 = ["44", "45"];
const VARIABLE_CLASS_I_LOOP = ["v1", "v2", "v3", "v4", "v5"];
const VARIABLE_E_LOOP = ["e1", "e2", "e3", "e4", "e5"];
const VARIABLE_STEM_5 = ["e11", "e12", "e13", "e14", "e15", "e16", "e17"];
const VARIABLE_STEM_3 = ["e27", "e26", "e25", "e24", "e23", "e22", "e21"];
const VARIABLE_BRIDGE_3 = ["46", "47", "48"];
const T_CORE = [
  "49",
  "50",
  "51",
  "52",
  "53",
  "54",
  "55",
  "56",
  "57",
  "58",
  "59",
  "60",
  "61",
  "62",
  "63",
  "64",
  "65",
];

const CANONICAL_PAIR_IDS: Array<[string, string]> = [
  ["1", "72"],
  ["2", "71"],
  ["3", "70"],
  ["4", "69"],
  ["5", "68"],
  ["6", "67"],
  ["7", "66"],
  ["10", "25"],
  ["11", "24"],
  ["12", "23"],
  ["13", "22"],
  ["27", "43"],
  ["28", "42"],
  ["29", "41"],
  ["30", "40"],
  ["31", "39"],
  ["49", "65"],
  ["50", "64"],
  ["51", "63"],
  ["52", "62"],
  ["53", "61"],
  ["27a", "43a"],
  ["e11", "e21"],
  ["e12", "e22"],
  ["e13", "e23"],
  ["e14", "e24"],
  ["e15", "e25"],
  ["e16", "e26"],
  ["e17", "e27"],
];

const LOOP_SPACING = 40;
const D_LOOP_SLOTS = ["14", "15", "16", "17", "17a", "17b", "18", "19", "20", "20a", "20b", "21"];
const ANTICODON_LOOP_SLOTS = ["32", "33", "34", "35", "36", "37", "38"];
const T_LOOP_SLOTS = ["54", "55", "56", "57", "58", "59", "60"];

/**
 * Hairpin loop as a circle through the last pair of its stem. Only occupied
 * positions are placed, so a loop with fewer bases is a smaller circle rather
 * than a circle with gaps.
 */
function placeRoundLoop(
  slots: Map<string, Slot>,
  fromId: string,
  toId: string,
  slotIds: string[],
  outward: { x: number; y: number },
) {
  const from = slots.get(fromId);
  const to = slots.get(toId);
  const occupiedIds = slotIds.filter((slotId) => slots.get(slotId)?.occupied);

  if (!from || !to || occupiedIds.length === 0) {
    return;
  }

  roundLoopPoints(from, to, occupiedIds.length, LOOP_SPACING, outward).forEach((point, index) => {
    setSlotPoint(slots, occupiedIds[index], point);
  });
}

function occupiedSlotIds(slots: Map<string, Slot>, slotIds: string[]) {
  return slotIds.filter((slotId) => slots.get(slotId)?.occupied);
}

function setSlotPoint(slots: Map<string, Slot>, slotId: string, point: { x: number; y: number }) {
  const slot = slots.get(slotId);
  if (!slot) {
    return;
  }

  slot.x = Math.round(point.x);
  slot.y = Math.round(point.y);
}

const VARIABLE_LOOP_SPACING = 40;
const VARIABLE_LOOP_CLEARANCE = 36;
const VARIABLE_LOOP_MAX_SHIFT = 80;
const VARIABLE_LOOP_SLOTS = [...VARIABLE_BRIDGE_5, ...VARIABLE_CLASS_I_LOOP, ...VARIABLE_BRIDGE_3];
const JUNCTION_SLOTS = ["7", "66", "10", "25", "27", "43", "49", "65"];

/**
 * Short (class I) variable loop: every occupied position between the anticodon stem
 * (43) and the T stem (49) sits on one arc, evenly spaced, bulging away from the
 * centre of the cloverleaf. Fixed per-slot coordinates made the strand double back.
 */
function placeVariableLoopArc(slots: Map<string, Slot>, startId = "43") {
  const start = slots.get(startId);
  const end = slots.get("49");
  const loop = occupiedSlotIds(slots, VARIABLE_LOOP_SLOTS);

  if (!start || !end || loop.length === 0) {
    return;
  }

  const loopIds = new Set(loop);
  const others = [...slots.values()].filter((slot) => slot.enabled && slot.occupied && !loopIds.has(slot.id));

  outwardArcPoints(
    start,
    end,
    loop.length,
    VARIABLE_LOOP_SPACING,
    junctionCentre(slots),
    others,
    VARIABLE_LOOP_CLEARANCE,
    VARIABLE_LOOP_MAX_SHIFT,
  ).forEach((point, index) => {
    setSlotPoint(slots, loop[index], point);
  });
}

/** Occupied positions spread evenly on the straight segment between two anchors. */
function placeLinker(
  slots: Map<string, Slot>,
  slotIds: string[],
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const occupiedIds = occupiedSlotIds(slots, slotIds);

  occupiedIds.forEach((slotId, index) => {
    const fraction = (index + 1) / (occupiedIds.length + 1);
    setSlotPoint(slots, slotId, {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    });
  });
}

/**
 * Long (class II) variable arm: a straight helix with its pairs at right
 * angles to the arm, a round loop at the end, and the linker bases 44-45 and
 * 46-48 on straight runs from the anticodon stem and to the T stem.
 */
function placeClassIIVariableArm(slots: Map<string, Slot>) {
  const fivePrimeStem = occupiedSlotIds(slots, VARIABLE_STEM_5);
  const loop = occupiedSlotIds(slots, VARIABLE_E_LOOP);
  const threePrimeStem = occupiedSlotIds(slots, VARIABLE_STEM_3);
  const pairCount = Math.min(fivePrimeStem.length, threePrimeStem.length);

  if (pairCount === 0) {
    return;
  }

  fivePrimeStem.forEach((slotId, index) => {
    setSlotPoint(slots, slotId, variableArmPair(index).fivePrime);
  });

  // The 3′ strand is listed from the far end of the arm back to the junction.
  threePrimeStem.forEach((slotId, index) => {
    setSlotPoint(slots, slotId, variableArmPair(threePrimeStem.length - 1 - index).threePrime);
  });

  const last = variableArmPair(pairCount - 1);
  roundLoopPoints(last.fivePrime, last.threePrime, loop.length, LOOP_SPACING, VARIABLE_ARM.axis).forEach(
    (point, index) => {
      setSlotPoint(slots, loop[index], point);
    },
  );

  const first = variableArmPair(0);
  const anticodonEnd = slots.get("43");
  const tStart = slots.get("49");
  if (anticodonEnd) {
    placeLinker(slots, VARIABLE_BRIDGE_5, anticodonEnd, first.fivePrime);
  }
  if (tStart) {
    placeLinker(slots, VARIABLE_BRIDGE_3, first.threePrime, tStart);
  }
}

/**
 * Positions that only occur when every base comes with a published position
 * number (see `labels` of buildSprinzlTRnaLayout): the base before position 1
 * of tRNA-His, the extra pair that lengthens the anticodon stem of some
 * mitochondrial tRNAs, and bases a published table places after 53 or 60
 * without a number of their own.
 */
const PUBLISHED_ONLY_SLOTS = [
  { id: "-1", pos: 9901, x: 600, y: 60 },
  { id: "27a", pos: 2701, x: 580, y: 560 },
  { id: "43a", pos: 4301, x: 660, y: 560 },
  { id: "53i", pos: 5301, x: 920, y: 450 },
  { id: "60i", pos: 6001, x: 920, y: 370 },
];

/**
 * A stem with its loop. `fivePrime` runs from the junction to the loop, and
 * `threePrime[i]` is the base that faces `fivePrime[i]`.
 */
type Hairpin = {
  fivePrime: string[];
  threePrime: string[];
  loop: string[];
  outward: { x: number; y: number };
};

const D_HAIRPIN: Hairpin = {
  fivePrime: ["10", "11", "12", "13"],
  threePrime: ["25", "24", "23", "22"],
  loop: D_LOOP_SLOTS,
  outward: { x: -1, y: 0 },
};
const ANTICODON_HAIRPIN: Hairpin = {
  fivePrime: ["27a", "27", "28", "29", "30", "31"],
  threePrime: ["43a", "43", "42", "41", "40", "39"],
  loop: ANTICODON_LOOP_SLOTS,
  outward: { x: 0, y: 1 },
};
const T_HAIRPIN: Hairpin = {
  fivePrime: ["49", "50", "51", "52", "53"],
  threePrime: ["65", "64", "63", "62", "61"],
  loop: ["53i", ...T_LOOP_SLOTS, "60i"],
  outward: { x: 1, y: 0 },
};

/**
 * Round loop of a hairpin whose stem may be shorter than the frame. The loop
 * closes on the innermost row that has a base on both strands; bases of the
 * frame beyond that row are part of the loop. Returns false when no row has
 * both bases, that is, when the tRNA does not have this arm.
 */
function placeHairpinLoop(slots: Map<string, Slot>, hairpin: Hairpin) {
  const isOccupied = (slotId: string) => Boolean(slots.get(slotId)?.occupied);
  let closing = hairpin.fivePrime.length - 1;
  while (closing >= 0 && !(isOccupied(hairpin.fivePrime[closing]) && isOccupied(hairpin.threePrime[closing]))) {
    closing -= 1;
  }

  const from = slots.get(hairpin.fivePrime[closing]);
  const to = slots.get(hairpin.threePrime[closing]);
  if (!from || !to) {
    return false;
  }

  const loop = [
    ...hairpin.fivePrime.slice(closing + 1),
    ...hairpin.loop,
    ...hairpin.threePrime.slice(closing + 1).reverse(),
  ].filter(isOccupied);

  roundLoopPoints(from, to, loop.length, LOOP_SPACING, hairpin.outward).forEach((point, index) => {
    setSlotPoint(slots, loop[index], point);
  });

  return true;
}

/**
 * A tRNA without a D arm has nothing to its left: the anticodon stem stands
 * straight under the acceptor stem, and the bases that replace the D arm run
 * down between them in the same column.
 */
const THREE_ARM_FRAME = {
  tArm: { x: -22, y: -22 },
  anticodonArm: { x: 20, y: 40 },
};

/**
 * Where the arms sit when every base has a published number. The T stem is
 * drawn next to the acceptor stem, which it follows without a base between
 * them, and the anticodon stem moves with it so the variable region keeps
 * its room.
 */
const FOUR_ARM_FRAME = {
  tArm: { x: -22, y: -22 },
  anticodonArm: { x: -18, y: -4 },
};

function shiftSlots(slots: Map<string, Slot>, slotIds: string[], by: { x: number; y: number }) {
  slotIds.forEach((slotId) => {
    const slot = slots.get(slotId);
    if (slot) {
      slot.x += by.x;
      slot.y += by.y;
    }
  });
}

function junctionCentre(slots: Map<string, Slot>) {
  const junction = JUNCTION_SLOTS.map((slotId) => slots.get(slotId)).filter(
    (slot): slot is Slot => Boolean(slot),
  );

  return {
    x: junction.reduce((sum, slot) => sum + slot.x, 0) / junction.length,
    y: junction.reduce((sum, slot) => sum + slot.y, 0) / junction.length,
  };
}

/**
 * Geometry for a tRNA whose bases all carry a published position number. The
 * frame is the same cloverleaf; what differs from tRNA to tRNA (loop sizes,
 * stem lengths, an arm that is absent) is read from which positions exist.
 */
function placePublishedNumbering(slots: Map<string, Slot>) {
  const isOccupied = (slotId: string) => Boolean(slots.get(slotId)?.occupied);

  // A sixth anticodon-stem pair (27a-43a) sits at the junction; the rest of
  // the arm moves down by one row.
  if (isOccupied("27a") || isOccupied("43a")) {
    [...ANTICODON_CORE].forEach((slotId) => {
      const slot = slots.get(slotId);
      if (slot) {
        slot.y += LOOP_SPACING;
      }
    });
  }
  const anticodonStart = isOccupied("27a") ? "27a" : "27";
  const anticodonEnd = isOccupied("43a") ? "43a" : "43";

  if ([0, 1, 2, 3].some((row) => isOccupied(D_HAIRPIN.fivePrime[row]) && isOccupied(D_HAIRPIN.threePrime[row]))) {
    shiftSlots(slots, [...T_HAIRPIN.fivePrime, ...T_HAIRPIN.threePrime, ...T_HAIRPIN.loop], FOUR_ARM_FRAME.tArm);
    shiftSlots(slots, [...ANTICODON_HAIRPIN.fivePrime, ...ANTICODON_HAIRPIN.threePrime, ...ANTICODON_HAIRPIN.loop], FOUR_ARM_FRAME.anticodonArm);
  }

  const linker = occupiedSlotIds(slots, ["8", "9"]);
  const eight = slots.get("8");
  const nine = slots.get("9");

  if (placeHairpinLoop(slots, D_HAIRPIN)) {
    // One base between the acceptor and D stems sits midway between them.
    if (linker.length === 1 && eight && nine) {
      setSlotPoint(slots, linker[0], { x: (eight.x + nine.x) / 2, y: (eight.y + nine.y) / 2 });
    }
    // 26 sits midway between the D stem and the anticodon stem.
    const dEnd = slots.get("25");
    const anticodonTop = slots.get(anticodonStart);
    if (dEnd && anticodonTop && isOccupied("25")) {
      setSlotPoint(slots, "26", { x: (dEnd.x + anticodonTop.x) / 2, y: (dEnd.y + anticodonTop.y) / 2 });
    }
  } else {
    // No D arm: the bases between the acceptor stem and the anticodon stem
    // are one strand.
    shiftSlots(slots, [...T_HAIRPIN.fivePrime, ...T_HAIRPIN.threePrime, ...T_HAIRPIN.loop], THREE_ARM_FRAME.tArm);
    shiftSlots(slots, [...ANTICODON_HAIRPIN.fivePrime, ...ANTICODON_HAIRPIN.threePrime, ...ANTICODON_HAIRPIN.loop], THREE_ARM_FRAME.anticodonArm);
    const start = slots.get("7");
    const end = slots.get(anticodonStart);
    const strand = occupiedSlotIds(slots, [
      "8",
      "9",
      ...D_HAIRPIN.fivePrime,
      ...D_LOOP_SLOTS,
      ...[...D_HAIRPIN.threePrime].reverse(),
      "26",
    ]);

    if (start && end) {
      outwardArcPoints(start, end, strand.length, LOOP_SPACING, junctionCentre(slots)).forEach((point, index) => {
        setSlotPoint(slots, strand[index], point);
      });
    }
  }

  placeHairpinLoop(slots, ANTICODON_HAIRPIN);
  placeHairpinLoop(slots, T_HAIRPIN);

  if ([...VARIABLE_STEM_5, ...VARIABLE_E_LOOP, ...VARIABLE_STEM_3].some(isOccupied)) {
    placeClassIIVariableArm(slots);
    return "classII" as const;
  }

  placeVariableLoopArc(slots, anticodonEnd);
  return occupiedSlotIds(slots, VARIABLE_CLASS_I_LOOP).length > 0 ? ("classI" as const) : ("none" as const);
}

function compactOccupiedLoops(slots: Map<string, Slot>, variableMode: "none" | "classI" | "classII") {
  placeRoundLoop(slots, "13", "22", D_LOOP_SLOTS, { x: -1, y: 0 });
  placeRoundLoop(slots, "31", "39", ANTICODON_LOOP_SLOTS, { x: 0, y: 1 });
  placeRoundLoop(slots, "53", "61", T_LOOP_SLOTS, { x: 1, y: 0 });

  if (variableMode === "classII") {
    placeClassIIVariableArm(slots);
  } else {
    placeVariableLoopArc(slots);
  }
}

function getSlotRegion(id: string): SlotRegion {
  // "17a" and "27a" belong with 17 and 27.
  const numeric = /^-?\d/.test(id) ? parseInt(id, 10) : Number(id);

  if (id.startsWith("unassigned")) {
    return "extra";
  }

  if (id.startsWith("e")) {
    return "variable";
  }

  if (id.startsWith("v")) {
    return "variable";
  }

  if (numeric <= 9 || numeric >= 66) {
    return numeric >= 73 ? "tail" : "acceptor";
  }

  if (numeric <= 26 || id.startsWith("17") || id.startsWith("20")) {
    return "d-loop";
  }

  if (numeric <= 43) {
    return "anticodon";
  }

  if (numeric <= 48) {
    return "variable";
  }

  if (numeric <= 65) {
    return "t-loop";
  }

  return "extra";
}

function getSlotPos(id: string, index: number) {
  if (/^\d+$/.test(id)) {
    return Number(id);
  }

  if (id === "17a") {
    return 1701;
  }

  if (id === "17b") {
    return 1702;
  }

  if (id === "20a") {
    return 2001;
  }

  if (id === "20b") {
    return 2002;
  }

  if (id === "e1") {
    return 8001;
  }

  if (id === "e2") {
    return 8002;
  }

  if (id === "e3") {
    return 8003;
  }

  if (id === "e4") {
    return 8004;
  }

  if (id === "e5") {
    return 8005;
  }

  const variableStem = id.match(/^e([12])(\d+)$/);
  if (variableStem) {
    return Number(`8${variableStem[1]}${variableStem[2].padStart(2, "0")}`);
  }

  const published = PUBLISHED_ONLY_SLOTS.find((slot) => slot.id === id);
  if (published) {
    return published.pos;
  }

  const classILoop = id.match(/^v(\d+)$/);
  if (classILoop) {
    return Number(`45${classILoop[1].padStart(2, "0")}`);
  }

  return 9000 + index;
}

function createSlot(id: string, x: number, y: number, index: number): Slot {
  return {
    id,
    pos: getSlotPos(id, index),
    region: getSlotRegion(id),
    x,
    y,
    enabled: true,
    occupied: false,
    base: null,
    modification: null,
  };
}

function initializeSlots() {
  const rawCoordinates = [...buildSprinzlGeometry().values()];
  const slots = new Map<string, Slot>();

  rawCoordinates.forEach((coordinate, index) => {
    slots.set(coordinate.id, createSlot(coordinate.id, coordinate.x, coordinate.y, index));
  });
  PUBLISHED_ONLY_SLOTS.forEach((slot, index) => {
    slots.set(slot.id, createSlot(slot.id, slot.x, slot.y, rawCoordinates.length + index));
  });

  return slots;
}

function getCcaTailMap(tokens: ParsedSequenceToken[]): CcaTailMap {
  const bases = tokens.map((token) => token.base.toUpperCase());
  const joined = bases.join("");

  if (tokens.length >= 3) {
    const status = joined.endsWith("CCA")
      ? "full"
      : joined.endsWith("CA") || joined.endsWith("A")
        ? "partial"
        : "missing";

    return {
      startIndex: tokens.length - 3,
      assignments: [
        { slotId: "74", parsedIndex: tokens.length - 3 },
        { slotId: "75", parsedIndex: tokens.length - 2 },
        { slotId: "76", parsedIndex: tokens.length - 1 },
      ],
      status,
    };
  }

  if (tokens.length === 2) {
    return {
      startIndex: 0,
      assignments: [
        { slotId: "75", parsedIndex: 0 },
        { slotId: "76", parsedIndex: 1 },
      ],
      status: joined === "CA" ? "partial" : "missing",
    };
  }

  if (tokens.length === 1) {
    return {
      startIndex: 0,
      assignments: [{ slotId: "76", parsedIndex: 0 }],
      status: joined === "A" ? "partial" : "missing",
    };
  }

  return {
    startIndex: tokens.length,
    assignments: [],
    status: "missing",
  };
}

function occupySlot(
  slots: Map<string, Slot>,
  id: string,
  parsedToken: ParsedSequenceToken,
  sequenceIndex: number,
) {
  const slot = slots.get(id);
  if (!slot || !slot.enabled || slot.occupied) {
    return false;
  }

  slot.occupied = true;
  slot.base = parsedToken.base;
  slot.modification = parsedToken.modification;
  slot.token = parsedToken.token;
  slot.sequenceIndex = sequenceIndex;
  return true;
}

function occupySlotsFromStart(
  slots: Map<string, Slot>,
  slotIds: string[],
  entries: Array<{ parsedToken: ParsedSequenceToken; sequenceIndex: number }>,
) {
  const remaining = [...entries];

  for (const slotId of slotIds) {
    const entry = remaining.shift();
    if (!entry) {
      break;
    }

    occupySlot(slots, slotId, entry.parsedToken, entry.sequenceIndex);
  }

  return remaining;
}

function occupySlotsFromEnd(
  slots: Map<string, Slot>,
  slotIds: string[],
  entries: Array<{ parsedToken: ParsedSequenceToken; sequenceIndex: number }>,
) {
  const remaining = [...entries];

  for (const slotId of [...slotIds].reverse()) {
    const entry = remaining.pop();
    if (!entry) {
      break;
    }

    occupySlot(slots, slotId, entry.parsedToken, entry.sequenceIndex);
  }

  return remaining;
}

function applyDependencyRules(slots: Map<string, Slot>, variableMode: "none" | "classI" | "classII") {
  if (!slots.get("17")?.occupied) {
    ["17a", "17b"].forEach((slotId) => {
      const slot = slots.get(slotId);
      if (slot) {
        slot.enabled = false;
      }
    });
  }

  if (!slots.get("20")?.occupied) {
    ["20a", "20b"].forEach((slotId) => {
      const slot = slots.get(slotId);
      if (slot) {
        slot.enabled = false;
      }
    });
  }

  if (variableMode !== "classII") {
    [...VARIABLE_STEM_5, ...VARIABLE_E_LOOP, ...VARIABLE_STEM_3].forEach((slotId) => {
      const slot = slots.get(slotId);
      if (slot && !slot.occupied) {
        slot.enabled = false;
      }
    });
  }

  if (variableMode !== "classI") {
    VARIABLE_CLASS_I_LOOP.forEach((slotId) => {
      const slot = slots.get(slotId);
      if (slot && !slot.occupied) {
        slot.enabled = false;
      }
    });
  }
}

function getRenderMode(sequenceLength: number, variableMode: "none" | "classI" | "classII"): RnaRenderMode {
  if (sequenceLength < 71) {
    return "short_atypical";
  }

  if (variableMode === "classII") {
    return "long_variable_arm";
  }

  if (variableMode === "classI") {
    return "expanded_variable";
  }

  return "sprinzl_template";
}

function buildVariableSlotIds(variableCount: number) {
  if (variableCount <= VARIABLE_LOOP_CAPACITY) {
    return [];
  }

  const usableCount = Math.min(
    variableCount,
    VARIABLE_STEM_CAPACITY * 2 + VARIABLE_LOOP_CAPACITY,
  );
  let loopCount = Math.min(VARIABLE_LOOP_CAPACITY, Math.max(1, usableCount - 2));

  while ((usableCount - loopCount) % 2 !== 0 && loopCount > 1) {
    loopCount -= 1;
  }

  const pairCount = Math.min(
    VARIABLE_STEM_CAPACITY,
    Math.max(1, Math.floor((usableCount - loopCount) / 2)),
  );
  const usedLoopCount = Math.min(
    VARIABLE_LOOP_CAPACITY,
    Math.max(1, usableCount - pairCount * 2),
  );

  return [
    ...VARIABLE_STEM_5.slice(0, pairCount),
    ...VARIABLE_E_LOOP.slice(0, usedLoopCount),
    ...VARIABLE_STEM_3.slice(-pairCount),
  ];
}

function buildClassIVariableSlotIds(variableCount: number) {
  return VARIABLE_CLASS_I_LOOP.slice(0, Math.min(variableCount, VARIABLE_LOOP_CAPACITY));
}

function getPairStatus(left: string | null, right: string | null): RnaPairStatus {
  const pair = `${left?.toUpperCase() ?? ""}-${right?.toUpperCase() ?? ""}`;

  if (["A-U", "U-A", "G-C", "C-G"].includes(pair)) {
    return "normal";
  }

  if (pair === "G-U" || pair === "U-G") {
    return "wobble";
  }

  return "mismatch";
}

function makeStem(left: Slot, right: Slot): RnaStem {
  const pairStatus = getPairStatus(left.base, right.base);

  return {
    from: left.pos,
    to: right.pos,
    pairStatus,
    style: pairStatus === "mismatch" ? "dashed" : undefined,
  };
}

function buildCanonicalStems(slots: Map<string, Slot>) {
  return CANONICAL_PAIR_IDS.flatMap(([leftId, rightId]) => {
    const left = slots.get(leftId);
    const right = slots.get(rightId);

    if (!left?.occupied || !right?.occupied) {
      return [];
    }

    return [makeStem(left, right)];
  });
}

function buildDotBracketStems(
  dotBracket: string,
  sequenceLength: number,
  nodes: RnaNucleotide[],
): { stems: RnaStem[]; warnings: string[] } {
  const parsed = parseDotBracketStructure(dotBracket, sequenceLength);
  if (parsed.error) {
    return { stems: [], warnings: [parsed.error] };
  }

  const nodeBySequenceIndex = new Map(
    nodes
      .filter((node) => node.sequenceIndex !== undefined)
      .map((node) => [node.sequenceIndex as number, node]),
  );

  const stems = parsed.pairs.flatMap((pair) => {
    const left = nodeBySequenceIndex.get(pair.i);
    const right = nodeBySequenceIndex.get(pair.j);

    if (!left || !right) {
      return [];
    }

    const pairStatus = getPairStatus(left.base, right.base);
    return [
      {
        from: left.pos,
        to: right.pos,
        pairStatus,
        style: pairStatus === "mismatch" ? ("dashed" as const) : undefined,
      },
    ];
  });

  return { stems, warnings: [] };
}

function slotToNode(slot: Slot): RnaNucleotide {
  return {
    pos: slot.pos,
    base: slot.base ?? "",
    x: slot.x,
    y: slot.y,
    sequenceIndex: slot.sequenceIndex,
    slotOrder: SPRINZL_SLOT_ORDER_INDEX.get(slot.id),
    originalToken: slot.token,
    positionLabel: slot.id,
    sprinzlLabel: slot.id,
    region: slot.region,
    status: slot.occupied
      ? (slot.id.startsWith("e") || slot.id.startsWith("v") || /[abi]$/.test(slot.id)
          ? "inserted"
          : "present")
      : "missing",
    modification: slot.modification ?? undefined,
    visible: true,
  };
}

function finishLayout(
  slots: Map<string, Slot>,
  sequence: string[],
  warnings: string[],
  unassignedEntries: Array<{ parsedToken: ParsedSequenceToken; sequenceIndex: number }>,
  renderMode: RnaRenderMode,
  dotBracket?: string,
): SprinzlLayoutResult {
  const allNodes = [...slots.values()]
    .filter((slot) => slot.enabled && slot.occupied)
    .map(slotToNode)
    .sort((left, right) => {
      const leftOrder = left.slotOrder ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = right.slotOrder ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || left.pos - right.pos;
    });
  const dotBracketResult = dotBracket?.trim()
    ? buildDotBracketStems(dotBracket, sequence.length, allNodes)
    : null;
  const stems = dotBracketResult?.stems ?? buildCanonicalStems(slots);

  return {
    mappedPositions: allNodes,
    warnings: Array.from(new Set([...warnings, ...(dotBracketResult?.warnings ?? [])])),
    unassignedExtraBases: unassignedEntries.map((entry) => entry.parsedToken.token),
    renderMode,
    stems,
  };
}

function buildPublishedNumberingLayout(
  sequence: string[],
  parsedTokens: ParsedSequenceToken[],
  labels: string[],
  dotBracket?: string,
): SprinzlLayoutResult {
  const warnings: string[] = [];
  const slots = initializeSlots();
  const unassignedEntries: Array<{ parsedToken: ParsedSequenceToken; sequenceIndex: number }> = [];

  parsedTokens.forEach((parsedToken) => {
    const sequenceIndex = parsedToken.sequenceIndex;
    if (!occupySlot(slots, labels[sequenceIndex - 1], parsedToken, sequenceIndex)) {
      unassignedEntries.push({ parsedToken, sequenceIndex });
    }
  });

  placePublishedNumbering(slots);

  const tail = occupiedSlotIds(slots, ["74", "75", "76"]).length;
  if (tail === 0) {
    warnings.push("missing CCA tail");
  } else if (tail < 3) {
    warnings.push("partial CCA tail");
  }
  if (unassignedEntries.length > 0) {
    warnings.push("unassigned extra bases");
  }

  return finishLayout(slots, sequence, warnings, unassignedEntries, "published_numbering", dotBracket);
}

/**
 * `labels` gives the published position number of every token of `sequence`
 * ("1" ... "76", "17a", "27a", "-1" ...). With it each base goes to the place
 * of its number and nothing is guessed from the length of the sequence.
 */
export function buildSprinzlTRnaLayout(
  sequence: string[],
  options: { runValidation?: boolean; dotBracket?: string; labels?: string[] } = {},
): SprinzlLayoutResult {
  const parsedTokens = parseSequenceWithModifications(sequence);

  if (options.labels && options.labels.length === sequence.length && parsedTokens.length === sequence.length) {
    return buildPublishedNumberingLayout(sequence, parsedTokens, options.labels, options.dotBracket);
  }

  const warnings: string[] = [];
  const slots = initializeSlots();
  const tailMap = getCcaTailMap(parsedTokens);

  tailMap.assignments.forEach((assignment) => {
    const parsedToken = parsedTokens[assignment.parsedIndex];
    if (parsedToken) {
      occupySlot(slots, assignment.slotId, parsedToken, parsedToken.sequenceIndex);
    }
  });

  let remaining = parsedTokens
    .slice(0, tailMap.startIndex)
    .map((parsedToken) => ({
      parsedToken,
      sequenceIndex: parsedToken.sequenceIndex,
    }));

  remaining = occupySlotsFromStart(slots, ACCEPTOR_5, remaining);

  remaining = occupySlotsFromEnd(slots, ACCEPTOR_RIGHT_TO_LEFT, remaining);

  remaining = occupySlotsFromEnd(slots, T_CORE, remaining);

  remaining = occupySlotsFromStart(slots, D_CORE, remaining);

  remaining = occupySlotsFromStart(slots, ANTICODON_CORE, remaining);

  remaining = occupySlotsFromStart(slots, VARIABLE_BRIDGE_5, remaining);

  const variableCount = Math.max(0, remaining.length - VARIABLE_BRIDGE_3.length);
  const variableMode =
    variableCount === 0 ? "none" : variableCount <= VARIABLE_LOOP_CAPACITY ? "classI" : "classII";
  const variableSlots =
    variableMode === "classII"
      ? buildVariableSlotIds(variableCount)
      : variableMode === "classI"
        ? buildClassIVariableSlotIds(variableCount)
        : [];
  const unassignedEntries: Array<{ parsedToken: ParsedSequenceToken; sequenceIndex: number }> = [];

  if (variableMode === "classII" || variableMode === "classI") {
    for (const slotId of [...variableSlots, ...VARIABLE_BRIDGE_3]) {
      const entry = remaining.shift();
      if (!entry) {
        break;
      }

      occupySlot(slots, slotId, entry.parsedToken, entry.sequenceIndex);
    }
  } else {
    remaining = occupySlotsFromEnd(slots, VARIABLE_BRIDGE_3, remaining);
  }

  remaining.forEach((entry) => unassignedEntries.push(entry));
  applyDependencyRules(slots, variableMode);
  compactOccupiedLoops(slots, variableMode);

  if (tailMap.status === "missing") {
    warnings.push("missing CCA tail");
  } else if (tailMap.status === "partial") {
    warnings.push("partial CCA tail");
  }

  if (sequence.length < 71) {
    warnings.push("short atypical sequence");
  }

  if (variableMode === "classII") {
    warnings.push("long variable arm");
  }

  if (unassignedEntries.length > 0) {
    warnings.push("unassigned extra bases");
  }

  return finishLayout(slots, sequence, warnings, unassignedEntries, getRenderMode(sequence.length, variableMode), options.dotBracket);
}
