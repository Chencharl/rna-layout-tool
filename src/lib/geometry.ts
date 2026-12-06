const STEP = 40;
const GAP = 80;

type Coordinate = {
  id: string;
  x: number;
  y: number;
};

export const SPRINZL_SLOT_ORDER = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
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
  "17a",
  "17b",
  "18",
  "19",
  "20",
  "20a",
  "20b",
  "21",
  "22",
  "23",
  "24",
  "25",
  "26",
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
  "44",
  "45",
  "v1",
  "v2",
  "v3",
  "v4",
  "v5",
  "e11",
  "e12",
  "e13",
  "e14",
  "e15",
  "e16",
  "e17",
  "e1",
  "e2",
  "e3",
  "e4",
  "e5",
  "e27",
  "e26",
  "e25",
  "e24",
  "e23",
  "e22",
  "e21",
  "46",
  "47",
  "48",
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
  "66",
  "67",
  "68",
  "69",
  "70",
  "71",
  "72",
  "73",
  "74",
  "75",
  "76",
];

export const SPRINZL_SLOT_ORDER_INDEX = new Map(
  SPRINZL_SLOT_ORDER.map((slotId, index) => [slotId, index]),
);

type Point = { x: number; y: number };

/**
 * Hairpin loop drawn as a circle. Returns `count` positions between the two
 * bases of the closing pair (`from` on the 5′ strand, `to` on the 3′ strand),
 * on the `outward` side, with every backbone step `spacing` long. The closing
 * pair is a chord of the same circle, so the loop is round whatever its size.
 */
export function roundLoopPoints(
  from: Point,
  to: Point,
  count: number,
  spacing: number,
  outward: Point,
): Point[] {
  if (count <= 0) {
    return [];
  }

  const chord = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = count + 1;
  const totalAngle = (radius: number) =>
    steps * 2 * Math.asin(Math.min(1, spacing / (2 * radius))) +
    2 * Math.asin(Math.min(1, chord / (2 * radius)));
  let low = Math.max(spacing, chord) / 2;
  let radius = low;

  // With very few bases the steps cannot reach round at normal spacing; the
  // loop is then the half circle that stands on the closing pair.
  if (totalAngle(low) > Math.PI * 2) {
    let high = low * 2 + steps * spacing;
    for (let iteration = 0; iteration < 60; iteration += 1) {
      const middle = (low + high) / 2;
      if (totalAngle(middle) > Math.PI * 2) {
        low = middle;
      } else {
        high = middle;
      }
    }
    radius = high;
  }

  const outwardLength = Math.hypot(outward.x, outward.y) || 1;
  const out = { x: outward.x / outwardLength, y: outward.y / outwardLength };
  const lift = Math.sqrt(Math.max(radius * radius - (chord / 2) ** 2, 0));
  const centre = { x: (from.x + to.x) / 2 + out.x * lift, y: (from.y + to.y) / 2 + out.y * lift };
  const start = Math.atan2(from.y - centre.y, from.x - centre.x);
  const end = Math.atan2(to.y - centre.y, to.x - centre.x);
  // The loop is the long way round from `from` to `to`, through the outward side.
  let sweep = Math.atan2(Math.sin(end - start), Math.cos(end - start));
  const half = start + sweep / 2;
  if (Math.cos(half) * out.x + Math.sin(half) * out.y < 1e-9) {
    sweep -= Math.sign(sweep || 1) * Math.PI * 2;
  }

  return Array.from({ length: count }, (_, index) => {
    const angle = start + (sweep * (index + 1)) / steps;
    return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) };
  });
}

function roundLoopSlots(labels: string[], from: Point, to: Point, outward: Point) {
  return roundLoopPoints(from, to, labels.length, STEP, outward).map((point, index) => ({
    id: labels[index],
    x: Math.round(point.x),
    y: Math.round(point.y),
  }));
}

/**
 * Long (class II) variable arm: a helix that leaves the junction between the
 * anticodon stem (43) and the T stem (49), pointing down and to the right.
 * `fivePrimeBase` is where its first 5′ base (e11) sits; `axis` is the unit
 * vector along the arm and `across` the unit vector from the 5′ strand to the
 * 3′ strand.
 */
export const VARIABLE_ARM = (() => {
  const axisDegrees = 50;
  const radians = (axisDegrees * Math.PI) / 180;
  const axis = { x: Math.cos(radians), y: Math.sin(radians) };
  const across = { x: Math.sin(radians), y: -Math.cos(radians) };
  // 43 sits at (660, 560). The two bases 44 and 45 lead from it to e11, heading
  // right and slightly down so they clear the anticodon stem.
  const lead = (35 * Math.PI) / 180;
  const fivePrimeBase = { x: 660 + 140 * Math.cos(lead), y: 560 + 140 * Math.sin(lead) };

  return { axis, across, fivePrimeBase, step: STEP, width: GAP };
})();

/** Position of the n-th pair of the variable arm (0 = next to the junction). */
export function variableArmPair(index: number): { fivePrime: Point; threePrime: Point } {
  const { axis, across, fivePrimeBase, step, width } = VARIABLE_ARM;
  const fivePrime = {
    x: fivePrimeBase.x + axis.x * step * index,
    y: fivePrimeBase.y + axis.y * step * index,
  };

  return {
    fivePrime,
    threePrime: { x: fivePrime.x + across.x * width, y: fivePrime.y + across.y * width },
  };
}

function variableArmSlots() {
  const fivePrimeLabels = ["e11", "e12", "e13", "e14", "e15", "e16", "e17"];
  const threePrimeLabels = ["e21", "e22", "e23", "e24", "e25", "e26", "e27"];
  const loopLabels = ["e1", "e2", "e3", "e4", "e5"];
  const slots: Coordinate[] = [];

  fivePrimeLabels.forEach((id, index) => {
    const pair = variableArmPair(index);
    slots.push({ id, x: Math.round(pair.fivePrime.x), y: Math.round(pair.fivePrime.y) });
    slots.push({
      id: threePrimeLabels[index],
      x: Math.round(pair.threePrime.x),
      y: Math.round(pair.threePrime.y),
    });
  });

  const last = variableArmPair(fivePrimeLabels.length - 1);
  slots.push(...roundLoopSlots(loopLabels, last.fivePrime, last.threePrime, VARIABLE_ARM.axis));

  return slots;
}

function horizontalStemSlots(leftLabels: string[], rightLabels: string[], x: number, y: number) {
  return [
    ...leftLabels.map((id, index) => ({ id, x, y: y + index * STEP })),
    ...rightLabels.map((id, index) => ({ id, x: x + GAP, y: y + index * STEP })),
  ];
}

function verticalStemSlots(
  topLabels: string[],
  bottomLabels: string[],
  x: number,
  y: number,
  pitch = STEP,
  gap = GAP,
) {
  return [
    ...topLabels.map((id, index) => ({ id, x: x + index * pitch, y })),
    ...bottomLabels.map((id, index) => ({ id, x: x + index * pitch, y: y + gap })),
  ];
}

export function buildSprinzlGeometry() {
  const coordinates: Coordinate[] = [
    ...horizontalStemSlots(["1", "2", "3", "4", "5", "6", "7"], ["72", "71", "70", "69", "68", "67", "66"], 600, 100),
    // Linker bases sit slightly outside the straight line between their stems,
    // so the centre of the cloverleaf reads as one rounded loop.
    { id: "8", x: 558, y: 355 },
    { id: "9", x: 519, y: 377 },
    ...verticalStemSlots(["13", "12", "11", "10"], ["22", "23", "24", "25"], 365, 405),
    ...roundLoopSlots(
      ["14", "15", "16", "17", "17a", "17b", "18", "19", "20", "20a", "20b", "21"],
      { x: 365, y: 405 },
      { x: 365, y: 485 },
      { x: -1, y: 0 },
    ),
    { id: "26", x: 526, y: 530 },
    ...horizontalStemSlots(["27", "28", "29", "30", "31"], ["43", "42", "41", "40", "39"], 580, 560),
    ...roundLoopSlots(["32", "33", "34", "35", "36", "37", "38"], { x: 580, y: 720 }, { x: 660, y: 720 }, { x: 0, y: 1 }),
    { id: "44", x: 700, y: 535 },
    { id: "45", x: 735, y: 510 },
    { id: "v1", x: 760, y: 540 },
    { id: "v2", x: 790, y: 570 },
    { id: "v3", x: 825, y: 560 },
    { id: "v4", x: 840, y: 525 },
    { id: "v5", x: 807, y: 505 },
    ...variableArmSlots(),
    { id: "46", x: 770, y: 530 },
    { id: "47", x: 790, y: 570 },
    { id: "48", x: 800, y: 500 },
    ...verticalStemSlots(["65", "64", "63", "62", "61"], ["49", "50", "51", "52", "53"], 760, 370),
    ...roundLoopSlots(["54", "55", "56", "57", "58", "59", "60"], { x: 920, y: 450 }, { x: 920, y: 370 }, { x: 1, y: 0 }),
    { id: "73", x: 720, y: 80 },
    { id: "74", x: 760, y: 62 },
    { id: "75", x: 800, y: 54 },
    { id: "76", x: 840, y: 54 },
  ];

  return new Map(coordinates.map((coordinate) => [coordinate.id, coordinate]));
}
