const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, ".tmp-structure-tests");

fs.rmSync(outDir, { force: true, recursive: true });
execFileSync(
  path.join(root, "node_modules/.bin/tsc"),
  [
    "src/lib/structureLayout.ts",
    "src/lib/annotations.ts",
    "src/lib/modificationMapping.ts",
    "src/lib/geometry.ts",
    "src/lib/rrna5s.ts",
    "src/lib/biology.ts",
    "src/lib/sequence.ts",
    "src/lib/types.ts",
    "src/lib/sprinzl.ts",
    "src/lib/templates.ts",
    "src/lib/projectReducer.ts",
    "src/lib/defaultProject.ts",
    "src/lib/validation.ts",
    "src/lib/bubbleStyle.ts",
    "src/lib/publishedDiagram.ts",
    "src/lib/rrna5sDiagram.ts",
    "src/lib/rrna5_8sDiagram.ts",
    "src/lib/rrna5_8s.ts",
    "src/lib/projectTitle.ts",
    "src/lib/rrna18sDiagram.ts",
    "src/lib/rrna28sDiagram.ts",
    "src/lib/snrna.ts",
    "src/lib/strandJumps.ts",
    "src/lib/tertiaryPairs.ts",
    "src/lib/snrnaDiagrams.ts",
    "src/lib/viewport.ts",
    "src/lib/projectIO.ts",
    "src/lib/modificationDictionary.ts",
    "src/lib/mtTrna.ts",
    "src/lib/mtTrnaReferences.ts",
    "src/lib/exportPdf.ts",
    "--outDir",
    outDir,
    "--module",
    "commonjs",
    "--target",
    "ES2022",
    "--esModuleInterop",
    "--skipLibCheck",
  ],
  { cwd: root, stdio: "inherit" },
);

const { buildStructureConstrainedLayout, parseDotBracketStructure } = require(path.join(
  outDir,
  "structureLayout.js",
));
const { buildSprinzlTRnaLayout } = require(path.join(outDir, "sprinzl.js"));
const { parseSequenceInput } = require(path.join(outDir, "sequence.js"));
const { parseSequenceWithModifications } = require(path.join(outDir, "annotations.js"));
const { createDefaultProject } = require(path.join(outDir, "defaultProject.js"));
const {
  BUILTIN_TEMPLATES,
  getTemplateById,
  remapProjectToTemplate,
  syncProjectToSequence,
} = require(path.join(outDir, "templates.js"));
const { buildRrna5SLayout, RRNA_5S_TEMPLATE_ROWS } = require(path.join(outDir, "rrna5s.js"));

const cases = [
  {
    name: "Case A",
    sequence:
      "GGGCCCGUAGCUCAGCCCGGCAGAGCGGCGGGCUUUUACCCCGCGGAAGGUCCCGGGUUCAAAUCCCGGCGGGCCCGCCA",
    dotBracket:
      "(((((((..((((.........)))).(((((.......)))))........(((((.......))))))))))))....",
  },
  {
    name: "Case B",
    sequence:
      "GGGGCCGUCGUCUAGCCUGGCUAGGAUGCCAGCCUGGGGCGCUGGUGGUCCCGGGUUCAAAUCCCGGCGGCCCCACCA",
    dotBracket:
      "(((((((..((((..........)))).(((((.......))))).....(((((.......))))))))))))....",
  },
  {
    name: "Case C",
    sequence: "GACAAAUGUUUUCAGGUCUUCUAAAUCUGUUUUGGAGAAAUCCGUUUGUUUCCA",
    dotBracket: "(((((((............((((((.....)))))).......)))))))....",
  },
];

for (const testCase of cases) {
  const tokens = testCase.sequence.split("");
  const parsed = parseDotBracketStructure(testCase.dotBracket, tokens.length);
  const result = buildStructureConstrainedLayout(tokens, testCase.dotBracket);

  assert.equal(testCase.sequence.length, testCase.dotBracket.length, `${testCase.name} length`);
  assert.equal(parsed.error, null, `${testCase.name} parser error`);
  assert.equal(result.nodes.length, tokens.length, `${testCase.name} node count`);
  assert.equal(result.pairEdges.length, parsed.pairs.length, `${testCase.name} pair count`);
  assert.deepEqual(
    result.pairEdges.map((edge) => [edge.sourceIndex, edge.targetIndex]),
    parsed.pairs.map((pair) => [pair.i, pair.j]),
    `${testCase.name} exact pair edges`,
  );
  assert.equal(
    result.backboneEdges.every((edge, index) => edge.sourceIndex === index + 1 && edge.targetIndex === index + 2),
    true,
    `${testCase.name} adjacent backbone edges`,
  );
  assert.equal(
    result.stems.every((stem) => parsed.pairs.some((pair) => pair.i === stem.from && pair.j === stem.to)),
    true,
    `${testCase.name} no canonical extra pair lines`,
  );
  assert.equal(result.nodes.at(-1).sequenceIndex, tokens.length, `${testCase.name} 3 prime end`);
  assert.ok(result.ccaStatus === "full" || result.ccaStatus === "partial" || result.ccaStatus === "missing");
  assert.equal(
    result.domains.every((domain) => domain.type === "unknown" || domain.type.endsWith("_candidate")),
    true,
    `${testCase.name} tentative candidate/unknown domains`,
  );
  assert.equal(
    result.domains.every((domain) => !domain.stem || domain.score),
    true,
    `${testCase.name} scored stem domains`,
  );
  assert.equal(
    result.warnings.some((warning) => /stem mismatch \d+-\d+/.test(warning)),
    false,
    `${testCase.name} structure mode must not emit Sprinzl mismatch warnings`,
  );
}

const shortCase = buildStructureConstrainedLayout(
  cases[2].sequence.split(""),
  cases[2].dotBracket,
);
assert.equal(shortCase.renderMode, "atypical_mode", "Case C should stay compact/atypical");
assert.equal(
  shortCase.nodes.some((node) => node.positionLabel === "76" && node.sequenceIndex !== shortCase.nodes.length),
  false,
  "Case C should not force a fake full Sprinzl 1-76 template",
);
assert.equal(shortCase.domains.some((domain) => domain.type === "D_arm_candidate"), false);
assert.equal(shortCase.domains.some((domain) => domain.type === "T_arm_candidate"), false);

const cloverCase = buildStructureConstrainedLayout(cases[0].sequence.split(""), cases[0].dotBracket);
const acceptor = cloverCase.domains.find((domain) => domain.type === "acceptor_candidate");
const anticodon = cloverCase.domains.find((domain) => domain.type === "anticodon_arm_candidate");
const variable = cloverCase.domains.find((domain) => domain.type === "variable_region_candidate");
assert.equal(acceptor?.anchorPosition, "top", "acceptor should anchor top");
assert.equal(anticodon?.anchorPosition, "bottom", "anticodon should anchor bottom");
assert.equal(variable?.anchorPosition, "center-right", "variable region should stay localized");
assert.notEqual(cloverCase.anticodon.confidence, "unknown", "anticodon should be inferred from loop");
assert.equal(cloverCase.ccaStatus, "full", "Case A should detect full CCA");

const currentSources = new Set([
  "current_user_input",
  "current_project_annotation",
  "imported_current_project",
]);

const freeTemplate = getTemplateById("free_canvas", BUILTIN_TEMPLATES);
assert.ok(freeTemplate, "free canvas template should exist");
const rrna5sTemplate = getTemplateById("rrna_5s_secondary_structure", BUILTIN_TEMPLATES);
assert.ok(rrna5sTemplate, "5S rRNA secondary-structure template should exist");
assert.equal(rrna5sTemplate.name, "rRNA 5S Secondary Structure", "rRNA preset is literature-style 5S template");
assert.equal(getTemplateById("rrna_compact", BUILTIN_TEMPLATES)?.id, "rrna_5s_secondary_structure", "old compact preset id maps to 5S template");
assert.equal(RRNA_5S_TEMPLATE_ROWS.length, 120, "5S rRNA template has 120 fixed coordinate rows");
assert.equal(
  RRNA_5S_TEMPLATE_ROWS.every((row) => typeof row.x === "number" && typeof row.y === "number" && "paired_with" in row),
  true,
  "5S rRNA template rows expose position/base/x/y/paired_with/region fields",
);
const rrna5sLayout = buildRrna5SLayout(`${"A".repeat(120)}`.split(""));
assert.equal(rrna5sLayout.nucleotides.length, 120, "5S rRNA layout maps exact 120 nt sequence to template positions");
assert.ok(rrna5sLayout.stems.length > 25, "5S rRNA layout draws template-defined pairing lines");
assert.deepEqual(
  rrna5sLayout.stems.slice(0, 3).map((stem) => [stem.from, stem.to]),
  [
    [1, 118],
    [2, 117],
    [3, 116],
  ],
  "5S rRNA helix I pairs 1-9 with 110-118, as in the published diagram",
);

// The 5S template pairing comes from a published reference, not from a guess.
const {
  RRNA_5S_REFERENCE_SEQUENCE,
  RRNA_5S_REFERENCE_STRUCTURE,
} = require(path.join(outDir, "rrna5s.js"));
assert.equal(RRNA_5S_REFERENCE_SEQUENCE.length, 120, "5S reference sequence covers 120 positions");
assert.equal(RRNA_5S_REFERENCE_STRUCTURE.length, 120, "5S reference structure covers 120 positions");
assert.deepEqual(
  RRNA_5S_TEMPLATE_ROWS.map((row) => row.base).join(""),
  RRNA_5S_REFERENCE_SEQUENCE,
  "5S template placeholder bases are the human reference sequence",
);
const rrna5sReferenceLayout = buildRrna5SLayout(RRNA_5S_REFERENCE_SEQUENCE.split(""));
assert.equal(
  RRNA_5S_REFERENCE_STRUCTURE,
  // Secondary structure RNAcentral publishes for URS000002B0D5 (R2DT, CRW template d.5.e.B.taurus).
  "(((((((((....((((((((.....((((((............))))..))....)))))).)).(((((......((.((.(((....))))).)).....))))).)))))))))..",
  "5S pairing is the published structure of the human sequence",
);
assert.equal(rrna5sReferenceLayout.stems.length, 35, "5S reference structure has 35 base pairs");
assert.deepEqual(
  rrna5sReferenceLayout.stems.reduce((counts, stem) => {
    counts[stem.pairStatus] = (counts[stem.pairStatus] ?? 0) + 1;
    return counts;
  }, {}),
  { normal: 30, wobble: 5 },
  "every 5S reference pair is Watson-Crick or G-U on the human sequence",
);
RRNA_5S_TEMPLATE_ROWS.forEach((row) => {
  if (row.paired_with !== null) {
    assert.equal(
      RRNA_5S_TEMPLATE_ROWS[row.paired_with - 1].paired_with,
      row.position,
      `5S template pairing is symmetric at ${row.position}`,
    );
    assert.ok(row.region === "terminal_stem" || row.region === "internal_stem", "paired 5S positions are stem regions");
  } else {
    assert.ok(!row.region.endsWith("_stem"), "unpaired 5S positions are loop or junction regions");
  }
});
assert.deepEqual(
  RRNA_5S_TEMPLATE_ROWS.filter((row) => row.region === "terminal_stem").map((row) => row.position),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 110, 111, 112, 113, 114, 115, 116, 117, 118],
  "5S terminal stem is helix I",
);
assert.equal(RRNA_5S_TEMPLATE_ROWS[119].paired_with, null, "5S position 120 is unpaired");
assert.ok(
  RRNA_5S_TEMPLATE_ROWS.every((row) => row.x >= 60 && row.x <= 1220 && row.y >= 60 && row.y <= 920),
  "5S template coordinates fit the default canvas",
);
assert.deepEqual(
  rrna5sLayout.nucleotides
    .filter((node) => node.positionLabel)
    .slice(0, 5)
    .map((node) => node.positionLabel),
  ["1", "10", "20", "30", "40"],
  "5S rRNA uses sparse publication-style position labels",
);
const rrna5sMismatch = buildRrna5SLayout("ACGU".split(""));
assert.equal(rrna5sMismatch.nucleotides.length, 120, "5S rRNA length mismatch still shows the fixed template instead of a broken partial fold");
assert.ok(rrna5sMismatch.warnings.some((warning) => warning.includes("expects 120 positions")), "5S rRNA length mismatch reports a clear warning");

const plainSequence = "ACGUACGU".split("");
const contaminatedProject = {
  ...createDefaultProject(),
  templateId: "free_canvas",
  labels: [
    {
      id: "demo-leftover",
      pos: 2,
      kind: "modification",
      source: "demo",
      text: "m1A",
      color: "#be123c",
      dx: 0,
      dy: 0,
    },
    {
      id: "previous-leftover",
      pos: 3,
      kind: "adduct",
      source: "previous_render",
      text: "ms2i6A",
      color: "#0f766e",
      dx: 0,
      dy: 0,
    },
  ],
  mappingWarnings: ["stem mismatch 10-25"],
};
const plainRebuild = syncProjectToSequence(contaminatedProject, plainSequence, freeTemplate);
assert.equal(plainRebuild.nucleotides.length, plainSequence.length, "plain rebuild node count");
assert.deepEqual(
  plainRebuild.nucleotides.map((node) => node.base),
  plainSequence,
  "plain rebuild bases come only from current sequence",
);
assert.equal(
  plainRebuild.nucleotides.every((node, index) => node.sequenceIndex === index + 1),
  true,
  "plain rebuild keeps one node per sequence index",
);
assert.equal(plainRebuild.labels.length, 0, "demo/previous annotations are removed");
assert.deepEqual(plainRebuild.mappingWarnings, [], "old mapping warnings are removed");

const currentAnnotationProject = {
  ...plainRebuild,
  labels: [
    {
      id: "current-mark",
      pos: 4,
      kind: "note",
      source: "current_user_input",
      text: "manual",
      color: "#334155",
      dx: 4,
      dy: -4,
    },
    {
      id: "out-of-range-current-mark",
      pos: 99,
      kind: "note",
      source: "current_user_input",
      text: "bad",
      color: "#334155",
      dx: 4,
      dy: -4,
    },
  ],
};
const currentAnnotationRebuild = syncProjectToSequence(
  currentAnnotationProject,
  plainSequence,
  freeTemplate,
);
assert.deepEqual(
  currentAnnotationRebuild.labels.map((label) => label.id),
  ["current-mark"],
  "only explicit in-range current annotations survive rebuild",
);
assert.equal(
  currentAnnotationRebuild.labels.every((label) => currentSources.has(label.source)),
  true,
  "surviving labels must have current provenance",
);

const defaultProject = createDefaultProject();
assert.equal(defaultProject.labels.length, 0, "default demo labels must not enter render state");
assert.equal(
  defaultProject.settings.runSprinzlValidation,
  false,
  "Sprinzl validation is opt-in by default",
);
assert.equal(
  defaultProject.settings.showSprinzlOverlay,
  false,
  "Sprinzl overlay is off by default",
);
assert.equal(
  defaultProject.nucleotides.some((node) => node.status === "missing"),
  false,
  "Sprinzl missing placeholders stay out of actual nodes when overlay is off",
);

const trnaTemplate = getTemplateById("trna_classic", BUILTIN_TEMPLATES);
assert.ok(trnaTemplate, "tRNA template should exist");
const shortTemplateProject = syncProjectToSequence(
  {
    ...createDefaultProject(),
    settings: {
      ...createDefaultProject().settings,
      showSprinzlOverlay: false,
      runSprinzlValidation: false,
    },
  },
  plainSequence,
  trnaTemplate,
);
assert.equal(
  shortTemplateProject.nucleotides.length,
  plainSequence.length,
  "Sprinzl template without overlay renders only current sequence nodes",
);
assert.equal(
  shortTemplateProject.nucleotides.some((node) => node.status === "missing"),
  false,
  "Sprinzl overlay-off render has no ghost placeholders",
);

const overlayTemplateProject = syncProjectToSequence(
  {
    ...shortTemplateProject,
    settings: {
      ...shortTemplateProject.settings,
      showSprinzlOverlay: true,
    },
  },
  plainSequence,
  trnaTemplate,
);
assert.ok(
  overlayTemplateProject.nucleotides.length === plainSequence.length,
  "Sprinzl overlay does not convert empty reference slots into layout nodes",
);
assert.equal(
  overlayTemplateProject.nucleotides.some((node) => node.status === "missing"),
  false,
  "Sprinzl overlay keeps layout occupied-only",
);

function occupiedNodes(layout) {
  return layout.mappedPositions;
}

function nodeByLabel(layout, label) {
  return layout.mappedPositions.find((node) => node.positionLabel === label);
}

function occupiedSlotOrderLabels(layout) {
  return occupiedNodes(layout)
    .filter((node) => node.slotOrder !== undefined)
    .sort(
      (left, right) =>
        (left.slotOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.slotOrder ?? Number.MAX_SAFE_INTEGER) ||
        left.pos - right.pos,
    )
    .map((node) => node.positionLabel);
}

function biologicalBackbonePairs(layout) {
  const labels = occupiedSlotOrderLabels(layout);

  return labels.slice(0, -1).map((label, index) => [label, labels[index + 1]]);
}

function minDistanceBetween(nodes) {
  let minDistance = Number.POSITIVE_INFINITY;

  for (let leftIndex = 0; leftIndex < nodes.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < nodes.length; rightIndex += 1) {
      const left = nodes[leftIndex];
      const right = nodes[rightIndex];
      minDistance = Math.min(minDistance, Math.hypot(right.x - left.x, right.y - left.y));
    }
  }

  return minDistance;
}

const standardSequence = `${"A".repeat(73)}CCA`.split("");
const standardSlotLayout = buildSprinzlTRnaLayout(standardSequence);
assert.equal(occupiedNodes(standardSlotLayout).length, standardSequence.length, "76 nt slot render has one occupied slot per base");
assert.equal(nodeByLabel(standardSlotLayout, "73").sequenceIndex, 73, "discriminator base remains separate from CCA");
assert.equal(nodeByLabel(standardSlotLayout, "74").base, "C", "CCA slot 74");
assert.equal(nodeByLabel(standardSlotLayout, "75").base, "C", "CCA slot 75");
assert.equal(nodeByLabel(standardSlotLayout, "76").base, "A", "CCA slot 76");
assert.equal(nodeByLabel(standardSlotLayout, "76").sequenceIndex, standardSequence.length, "76 is the 3 prime terminal slot");
assert.equal(
  standardSlotLayout.stems.length,
  21,
  "standard slot layout draws canonical Sprinzl secondary-structure pairs by default",
);
assert.deepEqual(
  standardSlotLayout.stems.slice(0, 4).map((stem) => [stem.from, stem.to]),
  [
    [1, 72],
    [2, 71],
    [3, 70],
    [4, 69],
  ],
  "canonical Sprinzl acceptor stem pairs are emitted in gtRNAdb-style slot coordinates",
);

const shortSlotSequence = "ACGUACGUACGUACGUACGUACGUACGUACGUACGUACGUACGUACGUACGUACGUCCA".split("");
const shortSlotLayout = buildSprinzlTRnaLayout(shortSlotSequence);
assert.equal(shortSlotLayout.renderMode, "short_atypical", "short sequence is short/atypical, not compressed");
assert.equal(occupiedNodes(shortSlotLayout).length, shortSlotSequence.length, "short slot render keeps only current bases occupied");
assert.ok(
  occupiedNodes(shortSlotLayout).some((node) => node.region === "t-loop"),
  "short slot mapping preserves the downstream T loop from the 3 prime side",
);
assert.equal(
  shortSlotLayout.mappedPositions.some((node) => node.status === "missing"),
  false,
  "short slot layout does not emit missing placeholder nodes",
);
assert.equal(
  shortSlotLayout.stems.every((stem) =>
    shortSlotLayout.mappedPositions.some((node) => node.pos === stem.from) &&
    shortSlotLayout.mappedPositions.some((node) => node.pos === stem.to),
  ),
  true,
  "short slot layout skips pair lines when either slot is missing",
);
assert.equal(
  shortSlotLayout.mappedPositions.every(
    (node) => !node.pairingPartner || shortSlotLayout.stems.some(
      (stem) => stem.from === node.pos || stem.to === node.pos,
    ),
  ),
  true,
  "pairingPartner exists only for actually rendered pairs",
);
assert.equal(
  nodeByLabel(shortSlotLayout, "1").x,
  nodeByLabel(standardSlotLayout, "1").x,
  "short sequence keeps fixed slot coordinates",
);
assert.equal(
  nodeByLabel(shortSlotLayout, "72").x,
  nodeByLabel(standardSlotLayout, "72").x,
  "short sequence does not globally shrink acceptor slots",
);

const longSlotSequence = `${"A".repeat(82)}CCA`.split("");
const longSlotLayout = buildSprinzlTRnaLayout(longSlotSequence);
assert.equal(longSlotLayout.renderMode, "long_variable_arm", "long sequence expands variable region locally");
assert.ok(occupiedNodes(longSlotLayout).some((node) => node.positionLabel === "e11"), "long sequence occupies variable stem slot e11");
assert.ok(occupiedNodes(longSlotLayout).some((node) => node.positionLabel === "e1"), "long sequence occupies variable loop slot e1");
assert.equal(
  nodeByLabel(longSlotLayout, "1").x,
  nodeByLabel(standardSlotLayout, "1").x,
  "long sequence keeps acceptor coordinates fixed",
);
assert.equal(
  nodeByLabel(longSlotLayout, "72").x,
  nodeByLabel(standardSlotLayout, "72").x,
  "long sequence does not stretch canonical slots",
);
assert.equal(nodeByLabel(longSlotLayout, "76").sequenceIndex, longSlotSequence.length, "long sequence keeps 3 prime CCA at slot 76");
assert.equal(longSlotLayout.unassignedExtraBases.length, 0, "85 nt sequence fits by local variable expansion");
assert.ok(nodeByLabel(longSlotLayout, "e21").sequenceIndex, "long sequence fills paired e21 slot");
assert.ok(nodeByLabel(longSlotLayout, "e22").sequenceIndex, "long sequence fills paired e22 slot");
assert.equal(nodeByLabel(longSlotLayout, "e13"), undefined, "85 nt sequence does not create a missing third variable stem pair");
assert.deepEqual(
  occupiedSlotOrderLabels(longSlotLayout).filter((label) => label?.startsWith("e")),
  ["e11", "e12", "e1", "e2", "e3", "e4", "e5", "e22", "e21"],
  "85 nt variable arm follows biological e-order, not numeric or interleaved order",
);
assert.equal(
  minDistanceBetween(occupiedNodes(longSlotLayout).filter((node) => node.positionLabel?.startsWith("e"))) >= 36,
  true,
  "85 nt variable arm enforces occupied-only minimum spacing",
);
assert.equal(
  biologicalBackbonePairs(longSlotLayout).some(([from, to]) => from === "45" && to === "46"),
  false,
  "long variable arm inserts e slots between 45 and 46",
);
assert.equal(
  biologicalBackbonePairs(longSlotLayout).some(
    ([from, to]) => from?.startsWith("e") && ["74", "75", "76"].includes(to),
  ),
  false,
  "variable arm never connects directly to CCA tail",
);
assert.equal(occupiedSlotOrderLabels(longSlotLayout).at(-1), "76", "position 76 is terminal in biological slot order");

const fullVariableArmLayout = buildSprinzlTRnaLayout(`${"A".repeat(92)}CCA`.split(""));
assert.deepEqual(
  occupiedSlotOrderLabels(fullVariableArmLayout).filter((label) => label?.startsWith("e")),
  [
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
  ],
  "full variable arm follows strict 45 -> e11..e17 -> e1..e5 -> e27..e21 -> 46 topology",
);
assert.deepEqual(
  biologicalBackbonePairs(fullVariableArmLayout).filter(
    ([from, to]) => from === "45" || to === "46" || from?.startsWith("e") || to?.startsWith("e"),
  ),
  [
    ["45", "e11"],
    ["e11", "e12"],
    ["e12", "e13"],
    ["e13", "e14"],
    ["e14", "e15"],
    ["e15", "e16"],
    ["e16", "e17"],
    ["e17", "e1"],
    ["e1", "e2"],
    ["e2", "e3"],
    ["e3", "e4"],
    ["e4", "e5"],
    ["e5", "e27"],
    ["e27", "e26"],
    ["e26", "e25"],
    ["e25", "e24"],
    ["e24", "e23"],
    ["e23", "e22"],
    ["e22", "e21"],
    ["e21", "46"],
  ],
  "backbone edges around variable arm use strict biological topology",
);
assert.equal(occupiedSlotOrderLabels(fullVariableArmLayout).at(-1), "76", "full variable layout still terminates at 76");
assert.equal(
  ["e11", "e12", "e13", "e14", "e15", "e16", "e17"].every((label, index, labels) => {
    if (index === 0) {
      return true;
    }

    const previous = nodeByLabel(fullVariableArmLayout, labels[index - 1]);
    const current = nodeByLabel(fullVariableArmLayout, label);

    return current.x > previous.x && current.y > previous.y;
  }),
  true,
  "variable 5-prime stem is anchored as a diagonal down-right path",
);
assert.equal(
  ["e27", "e26", "e25", "e24", "e23", "e22", "e21"].every((label, index, labels) => {
    if (index === 0) {
      return true;
    }

    const previous = nodeByLabel(fullVariableArmLayout, labels[index - 1]);
    const current = nodeByLabel(fullVariableArmLayout, label);

    return current.x < previous.x && current.y < previous.y;
  }),
  true,
  "variable 3-prime return path is anchored up-left back toward 46",
);
assert.ok(
  nodeByLabel(fullVariableArmLayout, "e11").x > nodeByLabel(fullVariableArmLayout, "43").x &&
    nodeByLabel(fullVariableArmLayout, "e21").y > nodeByLabel(fullVariableArmLayout, "53").y,
  "variable arm stays right of anticodon and below T arm",
);
assert.ok(
  Math.hypot(
    nodeByLabel(fullVariableArmLayout, "e1").x - nodeByLabel(fullVariableArmLayout, "e17").x,
    nodeByLabel(fullVariableArmLayout, "e1").y - nodeByLabel(fullVariableArmLayout, "e17").y,
  ) < 65 &&
    Math.hypot(
      nodeByLabel(fullVariableArmLayout, "e5").x - nodeByLabel(fullVariableArmLayout, "e27").x,
      nodeByLabel(fullVariableArmLayout, "e5").y - nodeByLabel(fullVariableArmLayout, "e27").y,
    ) < 85,
  "variable distal loop remains locally connected",
);
assert.equal(
  minDistanceBetween(occupiedNodes(fullVariableArmLayout).filter((node) => node.positionLabel?.startsWith("e"))) >= 36,
  true,
  "full variable arm keeps all occupied e nodes separated",
);

const overflowBeyondCapacityLayout = buildSprinzlTRnaLayout(`${"A".repeat(100)}CCA`.split(""));
assert.ok(
  overflowBeyondCapacityLayout.unassignedExtraBases.length > 0,
  "bases beyond finite Sprinzl slot capacity are recorded as overflow metadata",
);
assert.equal(
  overflowBeyondCapacityLayout.mappedPositions.some((node) => node.positionLabel?.startsWith("unassigned")),
  false,
  "overflow beyond capacity does not create nodes",
);
assert.equal(
  occupiedSlotOrderLabels(overflowBeyondCapacityLayout).filter((label) => label?.startsWith("e")).length,
  19,
  "overflow beyond capacity fills only defined e slots",
);
assert.equal(occupiedSlotOrderLabels(overflowBeyondCapacityLayout).at(-1), "76", "overflow metadata cannot create a node after 76");

const occupiedOnlyProject = syncProjectToSequence(
  {
    ...createDefaultProject(),
    settings: {
      ...createDefaultProject().settings,
      showSprinzlOverlay: false,
      runSprinzlValidation: false,
    },
  },
  longSlotSequence,
  trnaTemplate,
);
assert.equal(
  occupiedOnlyProject.nucleotides.some((node) => node.status === "missing"),
  false,
  "overlay OFF removes empty slots from the rendered layout",
);
assert.equal(
  occupiedOnlyProject.nucleotides.some((node) => node.positionLabel === "e13"),
  false,
  "overlay OFF does not retain coordinates for unused variable slots",
);
assert.deepEqual(
  occupiedOnlyProject.nucleotides
    .filter((node) => node.positionLabel?.startsWith("e"))
    .sort(
      (left, right) =>
        (left.slotOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.slotOrder ?? Number.MAX_SAFE_INTEGER),
    )
    .map((node) => node.positionLabel),
  ["e11", "e12", "e1", "e2", "e3", "e4", "e5", "e22", "e21"],
  "overlay OFF variable arm is built from occupied slots only",
);

const userLongSeqA =
  "GCGGGUGUGCGGGAAUUGGUAGACCGGCUAGAUUCAGGAUCUAGGGUCUUUAUGGACCUGAGGGUUCAAGUCCCUUCACCCGCACCA".split("");
const userLongSeqB =
  "GGGCCCGUAGCUCAGCCUGGUAGAGCGGCGGGCUCUUAACCCGCGAGGGAGGAAGUCCCGGGUUCAAAUCCCGGCGGGCCCGCCA".split("");
for (const [index, userSequence] of [userLongSeqA, userLongSeqB].entries()) {
  const userLayout = buildSprinzlTRnaLayout(userSequence);
  const bySequence = occupiedNodes(userLayout).sort((left, right) => (left.sequenceIndex ?? 0) - (right.sequenceIndex ?? 0));
  assert.equal(nodeByLabel(userLayout, "74").base, "C", `user long sequence ${index + 1} maps CCA slot 74`);
  assert.equal(nodeByLabel(userLayout, "75").base, "C", `user long sequence ${index + 1} maps CCA slot 75`);
  assert.equal(nodeByLabel(userLayout, "76").base, "A", `user long sequence ${index + 1} maps CCA slot 76`);
  assert.equal(nodeByLabel(userLayout, "76").sequenceIndex, userSequence.length, `user long sequence ${index + 1} keeps 3 prime end at slot 76`);
  assert.equal(bySequence.at(-1)?.positionLabel, "76", `user long sequence ${index + 1} sequence-order terminal node is slot 76`);
  assert.equal(userLayout.unassignedExtraBases.length, 0, `user long sequence ${index + 1} does not push 3 prime bases into unassigned/variable`);
  assert.ok(occupiedNodes(userLayout).some((node) => node.region === "t-loop"), `user long sequence ${index + 1} preserves T loop`);
}

const overflowStressSequence =
  "GGAGAGCUGUCCGAGUGGUCGAAGGAGCACGAUUGGAAAUCGUGUAGGCGGUCAACUCCGUCUCAAGGGUUCGAAUCCCUUGCUCUCCGCCA".split("");
const overflowStressLayout = buildSprinzlTRnaLayout(overflowStressSequence);
const overflowStressOccupied = occupiedNodes(overflowStressLayout);
assert.equal(nodeByLabel(overflowStressLayout, "74").base, "C", "overflow stress maps CCA slot 74");
assert.equal(nodeByLabel(overflowStressLayout, "75").base, "C", "overflow stress maps CCA slot 75");
assert.equal(nodeByLabel(overflowStressLayout, "76").base, "A", "overflow stress maps CCA slot 76");
assert.equal(
  nodeByLabel(overflowStressLayout, "76").sequenceIndex,
  overflowStressSequence.length,
  "overflow stress keeps 3 prime end at slot 76",
);
assert.equal(
  overflowStressLayout.mappedPositions.some((node) => node.positionLabel?.startsWith("unassigned")),
  false,
  "overflow stress does not draw overflow as cloverleaf nodes",
);
assert.equal(
  overflowStressLayout.unassignedExtraBases.length,
  0,
  "overflow stress fits inside finite e-slot capacity",
);
assert.ok(nodeByLabel(overflowStressLayout, "e16").sequenceIndex, "overflow stress can occupy sixth variable stem pair");
assert.ok(nodeByLabel(overflowStressLayout, "e26").sequenceIndex, "overflow stress can occupy sixth variable stem partner");
assert.equal(nodeByLabel(overflowStressLayout, "e17"), undefined, "overflow stress does not invent unused e17");
assert.equal(
  overflowStressOccupied
    .filter((node) => node.slotOrder !== undefined)
    .every((node, index, nodes) => index === 0 || nodes[index - 1].slotOrder <= node.slotOrder),
  true,
  "overflow stress occupied nodes follow biological slot order",
);

const classIExtraLayout = buildSprinzlTRnaLayout(`${"A".repeat(76)}CCA`.split(""));
assert.equal(classIExtraLayout.renderMode, "expanded_variable", "class I excess is local but not a long variable arm");
assert.equal(
  occupiedNodes(classIExtraLayout).some((node) => node.positionLabel?.startsWith("e")),
  false,
  "class I variable handling keeps e slots disabled",
);
assert.equal(
  occupiedNodes(classIExtraLayout).some((node) => node.positionLabel?.startsWith("v")),
  true,
  "class I variable handling uses dedicated short-loop v slots",
);
assert.deepEqual(
  occupiedSlotOrderLabels(classIExtraLayout).filter((label) => label?.startsWith("v")),
  ["v1", "v2", "v3"],
  "Class I maps variable bases into v slots in backbone order",
);
assert.equal(
  classIExtraLayout.stems.some((stem) => {
    const from = classIExtraLayout.mappedPositions.find((node) => node.pos === stem.from);
    const to = classIExtraLayout.mappedPositions.find((node) => node.pos === stem.to);
    return from?.positionLabel?.startsWith("v") || to?.positionLabel?.startsWith("v");
  }),
  false,
  "Class I variable loop has no pairing",
);
assert.deepEqual(
  biologicalBackbonePairs(classIExtraLayout).filter(
    ([from, to]) => from === "45" || to === "46" || from?.startsWith("v") || to?.startsWith("v"),
  ),
  [
    ["45", "v1"],
    ["v1", "v2"],
    ["v2", "v3"],
    ["v3", "46"],
  ],
  "Class I backbone is 45 -> short loop -> 46",
);
assert.equal(
  occupiedNodes(longSlotLayout).some((node) => node.positionLabel?.startsWith("v")),
  false,
  "Class II variable arm never mixes in Class I v slots",
);

const noCcaLayout = buildSprinzlTRnaLayout("ACGUACGUACGU".split(""));
assert.equal(nodeByLabel(noCcaLayout, "74").base, "C", "3 prime anchor maps last third base to slot 74");
assert.equal(nodeByLabel(noCcaLayout, "75").base, "G", "3 prime anchor maps penultimate base to slot 75");
assert.equal(nodeByLabel(noCcaLayout, "76").base, "U", "3 prime anchor maps terminal base to slot 76");
assert.ok(noCcaLayout.warnings.includes("missing CCA tail"), "missing CCA is reported as warning only");

const modifiedSequence = [...standardSequence];
modifiedSequence[7] = "s4U";
modifiedSequence[15] = "D";
modifiedSequence[53] = "mU";
modifiedSequence[60] = "X";
const modifiedLayout = buildSprinzlTRnaLayout(modifiedSequence);
assert.equal(nodeByLabel(modifiedLayout, "8").modification, "s4U", "controlled parser separates s4U modification from base");
assert.equal(nodeByLabel(modifiedLayout, "16").modification, "D", "controlled parser separates D modification from base");
assert.equal(
  modifiedLayout.mappedPositions.find((node) => node.sequenceIndex === 54)?.modification,
  "mU",
  "controlled parser separates mU modification from base",
);
assert.equal(nodeByLabel(modifiedLayout, "8").base, "U", "modified-looking token renders its base");
assert.equal(
  modifiedLayout.mappedPositions.some((node) => node.base === "N" || node.base === "X"),
  false,
  "unknown sequence tokens do not create N or X nodes",
);

const mappedCodeTokens = parseSequenceInput('AKBJPT*,');
assert.deepEqual(
  mappedCodeTokens,
  ["A", "K", "B", "J", "P", "T", "*", ","],
  "raw sequence tokenizer preserves symbol_mapping code tokens as individual positions",
);
assert.deepEqual(
  parseSequenceWithModifications(mappedCodeTokens).map((token) => [token.base, token.modification]),
  [
    ["A", null],
    ["G", "m1G"],
    ["C", "Cm"],
    ["U", "Um"],
    ["U", "psi"],
    ["U", "m5U"],
    ["A", "ms2i6A"],
    ["U", "mchm5U"],
  ],
  "symbol_mapping code tokens resolve to the correct displayed modification and base",
);

const mappedSymbolTokens = parseSequenceInput("m1Ams2i6AGmm5Umm3Ctm5U");
assert.deepEqual(
  mappedSymbolTokens,
  ["m1A", "ms2i6A", "Gm", "m5Um", "m3C", "tm5U"],
  "raw sequence tokenizer uses longest known modification symbols before single bases",
);
assert.deepEqual(
  parseSequenceWithModifications(mappedSymbolTokens).map((token) => [token.base, token.modification]),
  [
    ["A", "m1A"],
    ["A", "ms2i6A"],
    ["G", "Gm"],
    ["U", "m5Um"],
    ["C", "m3C"],
    ["U", "tm5U"],
  ],
  "symbol_mapping symbols resolve without requiring spaces or brackets",
);

const modifiedProject = syncProjectToSequence(
  {
    ...createDefaultProject(),
    settings: {
      ...createDefaultProject().settings,
      showSprinzlOverlay: false,
      runSprinzlValidation: false,
    },
  },
  modifiedSequence,
  trnaTemplate,
);
const switchedBackToPlain = syncProjectToSequence(modifiedProject, standardSequence, trnaTemplate);
assert.equal(
  switchedBackToPlain.nucleotides.some((node) => node.modification),
  false,
  "switching sequences rebuilds nodes and removes previous parsed modifications",
);

const dotBracketPairs = ".".repeat(standardSequence.length).split("");
dotBracketPairs[0] = "(";
dotBracketPairs[standardSequence.length - 1] = ")";
const dotBracketSlotLayout = buildSprinzlTRnaLayout(standardSequence, {
  dotBracket: dotBracketPairs.join(""),
});
assert.deepEqual(
  dotBracketSlotLayout.stems.map((stem) => [stem.from, stem.to]),
  [[1, 76]],
  "Sprinzl slot renderer maps dot-bracket sequence-index pairs onto current slots",
);
assert.equal(
  nodeByLabel(dotBracketSlotLayout, "1").x,
  nodeByLabel(standardSlotLayout, "1").x,
  "dot-bracket does not move biological slots",
);

const mismatchSequence = Array.from({ length: 76 }, () => "A");
const noValidation = buildSprinzlTRnaLayout(mismatchSequence, { runValidation: false });
assert.notEqual(noValidation.renderMode, "sprinzl_validation", "validation off render mode");
assert.equal(
  noValidation.warnings.some((warning) => warning.startsWith("stem mismatch")),
  false,
  "Sprinzl mismatch warnings stay hidden when validation is off",
);

const withValidation = buildSprinzlTRnaLayout(mismatchSequence, { runValidation: true });
assert.equal(
  withValidation.warnings.some((warning) => warning.startsWith("stem mismatch")),
  false,
  "runValidation no longer creates canonical mismatch warnings in renderer mode",
);

const deterministicSnapshots = Array.from({ length: 10 }, () =>
  buildSprinzlTRnaLayout(overflowStressSequence).mappedPositions.map((node) => ({
    slot: node.positionLabel,
    x: node.x,
    y: node.y,
  })),
);
deterministicSnapshots.slice(1).forEach((snapshot, index) => {
  assert.deepEqual(
    snapshot,
    deterministicSnapshots[0],
    `Sprinzl slot layout is deterministic on rebuild ${index + 2}`,
  );
});


// --- Bubble display theme -------------------------------------------------
const {
  BUBBLE_GAP,
  BUBBLE_MAX_RADIUS,
  buildBubbleLabelLayout,
  formatBubbleModification,
  getBubbleRadius,
  helixStems,
  isAnticodonNucleotide,
  spreadOverlappingBubbles,
} = require(path.join(outDir, "bubbleStyle.js"));

function assertNoBubbleOverlap(positions, radius, label) {
  const points = [...positions.values()];
  for (let left = 0; left < points.length; left += 1) {
    for (let right = left + 1; right < points.length; right += 1) {
      const distance = Math.hypot(points[left].x - points[right].x, points[left].y - points[right].y);
      assert.ok(distance >= radius * 2, `${label}: bubbles ${left} and ${right} overlap (${distance.toFixed(1)})`);
    }
  }
}

// Yeast tRNA-Phe (public reference sequence) with its 14 known modifications as lab tokens.
const yeastPheTokens = 'GCGGAUUUALCUCAGDDGGGAGAGCRCCAGABU#AAYAP?UGGAG7UC?UGUGTPCG"UCCACAGAAUUCGCACCA'.split("");
assert.equal(yeastPheTokens.length, 76, "yeast tRNA-Phe has 76 positions");
const yeastPheTemplate = getTemplateById("trna_classic", BUILTIN_TEMPLATES);
const yeastPheProject = syncProjectToSequence(createDefaultProject(), yeastPheTokens, yeastPheTemplate);
const yeastPheModified = yeastPheProject.nucleotides.filter((nucleotide) => nucleotide.modification);
assert.equal(yeastPheModified.length, 14, "yeast tRNA-Phe maps 14 modified positions");

const bubbleRadius = getBubbleRadius(yeastPheProject.nucleotides, yeastPheProject.stems);
assert.ok(bubbleRadius > 10 && bubbleRadius <= BUBBLE_MAX_RADIUS, "template spacing allows a readable bubble radius");
const bubblePositions = spreadOverlappingBubbles(yeastPheProject.nucleotides, yeastPheProject.stems, bubbleRadius);
assert.equal(bubblePositions.size, yeastPheProject.nucleotides.length, "every nucleotide gets a bubble");
assertNoBubbleOverlap(bubblePositions, bubbleRadius, "yeast tRNA-Phe");
yeastPheProject.stems.forEach((stem) => {
  [stem.from, stem.to].forEach((pos) => {
    const stored = yeastPheProject.nucleotides.find((nucleotide) => nucleotide.pos === pos);
    assert.deepEqual(bubblePositions.get(pos), { x: stored.x, y: stored.y }, "paired bases keep template coordinates");
  });
});

assert.deepEqual(
  yeastPheProject.nucleotides.filter(isAnticodonNucleotide).map((nucleotide) => nucleotide.positionLabel),
  ["34", "35", "36"],
  "anticodon bubbles are positions 34-36",
);
assert.equal(formatBubbleModification("psi"), "Ψ", "psi is printed as Ψ");
assert.equal(formatBubbleModification("m1psi"), "m1Ψ", "psi inside a longer symbol is printed as Ψ");

const bubbleLabelText = new Map(
  yeastPheModified.map((nucleotide) => [
    nucleotide.pos,
    `${formatBubbleModification(nucleotide.modification)} ${nucleotide.positionLabel}`,
  ]),
);
const bubbleLabels = buildBubbleLabelLayout(
  yeastPheProject.nucleotides,
  yeastPheProject.stems,
  bubblePositions,
  bubbleRadius,
  bubbleLabelText,
);
assert.equal(bubbleLabels.size, 14, "every modified position gets an outside label");
const bubbleLabelBoxes = [];
bubbleLabels.forEach((placement, pos) => {
  const width = bubbleLabelText.get(pos).length * 12 * 0.6;
  const left = placement.anchor === "start" ? placement.x : placement.anchor === "end" ? placement.x - width : placement.x - width / 2;
  const box = { left, right: left + width, top: placement.y - 7, bottom: placement.y + 7 };
  bubblePositions.forEach((centre, otherPos) => {
    const nearestX = Math.max(box.left, Math.min(centre.x, box.right));
    const nearestY = Math.max(box.top, Math.min(centre.y, box.bottom));
    assert.ok(
      Math.hypot(centre.x - nearestX, centre.y - nearestY) >= bubbleRadius,
      `label at ${pos} must not cover bubble ${otherPos}`,
    );
  });
  bubbleLabelBoxes.forEach((other) => {
    assert.ok(
      !(box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top),
      `label at ${pos} must not cover another label`,
    );
  });
  bubbleLabelBoxes.push(box);
});

// Crowded unpaired bases are nudged apart; stored coordinates are not mutated.
const crowded = [
  { pos: 1, base: "G", x: 100, y: 100 },
  { pos: 2, base: "A", x: 104, y: 100 },
  { pos: 3, base: "U", x: 108, y: 100 },
  { pos: 4, base: "C", x: 200, y: 100 },
];
const crowdedStems = [{ from: 1, to: 4 }];
const crowdedPositions = spreadOverlappingBubbles(crowded, crowdedStems, 10);
assertNoBubbleOverlap(crowdedPositions, 10, "crowded loop");
assert.deepEqual(crowdedPositions.get(1), { x: 100, y: 100 }, "paired base stays fixed while free bases move");
assert.equal(crowded[1].x, 104, "input coordinates are not mutated");
assert.ok(BUBBLE_GAP > 0, "bubbles keep a visible gap");


// --- Bubble theme on rRNA presets: the published drawing, drawn larger -------
const { buildRrna5_8sLayout } = require(path.join(outDir, "rrna5_8s.js"));
const {
  DIAGRAM_BUBBLE_GAP,
  DIAGRAM_BUBBLE_SPACING,
  DIAGRAM_TEXT_SPACING,
  diagramStep,
} = require(path.join(outDir, "publishedDiagram.js"));
const { EVEN_LOOP_MAX_SHIFT_STEPS } = require(path.join(outDir, "evenLoops.js"));
const { RRNA_5S_PUBLISHED_COORDINATES } = require(path.join(outDir, "rrna5sDiagram.js"));
const { RRNA_5_8S_PUBLISHED_COORDINATES } = require(path.join(outDir, "rrna5_8sDiagram.js"));

// Public reference sequences (human 5S, 120 nt; human 5.8S, 157 nt).
const human5S = "GUCUACGGCCAUACCACCCUGAACGCGCCCGAUCUCGUCUGAUCUCGGAAGCUAAGCAGGGUCGGGCCUGGUUAGUACUUGGAUGGGAGACCGCCUGGGAAUACCGGGUGCUGUAGGCUU";
const human5_8S = "CGACUCUUAGCGGUGGAUCACUCGGCUCGUGCGUCGAUGAAGAACGCAGCUAGCUGCGAGAAUUAAUGUGAAUUGCAGGACACAUUGAUCAUCGACACUUCGAACGCACUUGCGGCCCCGGGUUCCUCCCGGGGCUACGCCUGUCUGAGCGUCGCUU";
assert.equal(human5S.length, 120, "human 5S reference is 120 nt");

[
  ["5S", buildRrna5SLayout(human5S.split(""), DIAGRAM_BUBBLE_SPACING)],
  ["5.8S", buildRrna5_8sLayout(human5_8S.split(""), DIAGRAM_BUBBLE_SPACING)],
].forEach(([name, layout]) => {
  const nodes = layout.nucleotides;
  const radius = getBubbleRadius(nodes, layout.stems, DIAGRAM_BUBBLE_GAP);
  assert.ok(radius >= 12, `${name}: the Bubble size leaves room for readable bubbles (radius ${radius})`);
  nodes.forEach((node) => {
    assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y), `${name}: finite coordinates`);
    assert.ok(node.x >= radius && node.x <= layout.recommendedCanvasWidth - radius, `${name}: x inside canvas`);
    assert.ok(node.y >= radius && node.y <= layout.recommendedCanvasHeight - radius, `${name}: y inside canvas`);
  });

  // Paired bases are drawn where the template puts them and must not touch.
  const paired = new Set(layout.stems.flatMap((stem) => [stem.from, stem.to]));
  const fixed = nodes.filter((node) => paired.has(node.pos));
  for (let left = 0; left < fixed.length; left += 1) {
    for (let right = left + 1; right < fixed.length; right += 1) {
      const distance = Math.hypot(fixed[left].x - fixed[right].x, fixed[left].y - fixed[right].y);
      assert.ok(distance >= radius * 2, `${name}: paired bubbles ${fixed[left].pos} and ${fixed[right].pos} overlap`);
    }
  }
  // Unpaired bases may sit a little closer in the drawing; the canvas nudges them apart for display.
  const shown = spreadOverlappingBubbles(nodes, layout.stems, radius, DIAGRAM_BUBBLE_GAP);
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      const a = shown.get(nodes[left].pos);
      const b = shown.get(nodes[right].pos);
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(distance >= radius * 2 + DIAGRAM_BUBBLE_GAP - 0.6, `${name}: bubbles ${nodes[left].pos} and ${nodes[right].pos} have no air between them (${distance.toFixed(1)})`);
      const stored = Math.hypot(nodes[left].x - nodes[right].x, nodes[left].y - nodes[right].y);
      assert.ok(stored >= DIAGRAM_BUBBLE_SPACING * 0.8, `${name}: positions ${nodes[left].pos} and ${nodes[right].pos} are ${stored.toFixed(1)} apart`);
    }
  }
});

// Theme decides which coordinates an rRNA template gets.
const rrna5sBase = { ...createDefaultProject(), sequence: human5S.split("") };
const rrna5sLetter = remapProjectToTemplate(
  { ...rrna5sBase, settings: { ...rrna5sBase.settings, theme: "letter" } },
  rrna5sTemplate,
);
const rrna5sBubble = remapProjectToTemplate(
  { ...rrna5sBase, settings: { ...rrna5sBase.settings, theme: "bubble" } },
  rrna5sTemplate,
);
assert.deepEqual(
  rrna5sLetter.nucleotides.map((node) => [node.x, node.y]),
  RRNA_5S_TEMPLATE_ROWS.map((row) => [row.x, row.y]),
  "Letter style keeps the fixed 5S template coordinates",
);
assert.notDeepEqual(
  rrna5sBubble.nucleotides.map((node) => [node.x, node.y]),
  rrna5sLetter.nucleotides.map((node) => [node.x, node.y]),
  "Bubble theme draws the 5S template at its own size",
);
{
  // Same drawing, only larger: Bubble coordinates are the Letter ones scaled about the centre.
  const centre = (nodes) => ({
    x: (Math.min(...nodes.map((node) => node.x)) + Math.max(...nodes.map((node) => node.x))) / 2,
    y: (Math.min(...nodes.map((node) => node.y)) + Math.max(...nodes.map((node) => node.y))) / 2,
  });
  const from = centre(rrna5sLetter.nucleotides);
  const to = centre(rrna5sBubble.nucleotides);
  const factor = DIAGRAM_BUBBLE_SPACING / DIAGRAM_TEXT_SPACING;
  rrna5sBubble.nucleotides.forEach((node, index) => {
    const source = rrna5sLetter.nucleotides[index];
    assert.ok(
      Math.abs(node.x - to.x - (source.x - from.x) * factor) <= 2 &&
        Math.abs(node.y - to.y - (source.y - from.y) * factor) <= 2,
      `5S position ${node.pos}: Bubble theme is the same drawing, scaled`,
    );
  });
  assert.ok(
    rrna5sBubble.nucleotides.every(
      (node) => node.x <= rrna5sBubble.settings.canvasWidth - 40 && node.y <= rrna5sBubble.settings.canvasHeight - 40,
    ),
    "the canvas grows to hold the larger 5S figure",
  );
}
assert.deepEqual(rrna5sBubble.stems, rrna5sLetter.stems, "Bubble theme never changes the template pairing");
const rrna5sBubbleEdited = syncProjectToSequence(rrna5sBubble, human5S.split(""), rrna5sTemplate);
assert.deepEqual(
  rrna5sBubbleEdited.nucleotides.map((node) => [node.x, node.y]),
  rrna5sBubble.nucleotides.map((node) => [node.x, node.y]),
  "editing the sequence in the Bubble theme keeps the bubble arrangement",
);


// Switching rRNA preset and then changing the sequence must not leave stale tick labels.
const rrna58Template = getTemplateById("rrna_5_8s_secondary_structure", BUILTIN_TEMPLATES);
const from5sTo58 = remapProjectToTemplate(rrna5sBubble, rrna58Template);
const resized58 = syncProjectToSequence(from5sTo58, human5_8S.split(""), rrna58Template);
const fresh58 = buildRrna5_8sLayout(human5_8S.split(""));
assert.deepEqual(
  resized58.nucleotides.map((node) => node.positionLabel ?? null),
  fresh58.nucleotides.map((node) => node.positionLabel ?? null),
  "5.8S tick labels come from the template after a length change",
);


// --- 5.8S: input is aligned to the reference window by sequence ---------------
const { RRNA_5_8S_REFERENCE_SEQUENCE } = require(path.join(outDir, "rrna5_8s.js"));
assert.equal(RRNA_5_8S_REFERENCE_SEQUENCE.length, 153, "5.8S reference window is 153 nt");
assert.equal(human5_8S.indexOf(RRNA_5_8S_REFERENCE_SEQUENCE), 1, "mature human 5.8S contains the reference window after one 5 prime base");

function pairCounts(layout) {
  return layout.stems.reduce((counts, stem) => {
    counts[stem.pairStatus] = (counts[stem.pairStatus] ?? 0) + 1;
    return counts;
  }, {});
}

const window58 = buildRrna5_8sLayout(RRNA_5_8S_REFERENCE_SEQUENCE.split(""));
assert.deepEqual(pairCounts(window58), { normal: 19, wobble: 1 }, "every 5.8S template pair is Watson-Crick or G-U on the reference window");
assert.deepEqual(window58.warnings, [], "the 153-nt reference window maps without warnings");
// The 5.8S pairing is the published human structure (RNAcentral R2DT, RiboVision template).
const { RRNA_5_8S_REFERENCE_STRUCTURE } = require(path.join(outDir, "rrna5_8s.js"));
assert.equal(RRNA_5_8S_REFERENCE_STRUCTURE.length, 153, "5.8S reference structure covers 153 positions");
assert.equal(window58.stems.length, 20, "5.8S reference structure has 20 base pairs");
assert.deepEqual(
  window58.stems.map((stem) => [stem.from, stem.to]),
  [
    [41, 100], [42, 99], [43, 98],
    [44, 57], [45, 56], [46, 55],
    [63, 94],
    [65, 91], [66, 90], [67, 89],
    [105, 112], [106, 111],
    [113, 135], [114, 134], [115, 133], [116, 132], [117, 131], [118, 130], [119, 129], [120, 128],
  ],
  "5.8S pairs match the published human structure",
);
const paired58 = new Set(window58.stems.flatMap((stem) => [stem.from, stem.to]));
assert.ok(
  [...Array(40).keys()].every((index) => !paired58.has(index + 1)),
  "5.8S positions 1-40 are unpaired in the standalone figure (they pair with 28S in the ribosome)",
);
assert.ok(
  [...Array(18).keys()].every((index) => !paired58.has(136 + index)),
  "5.8S positions 136-153 are unpaired in the standalone figure",
);

// Mature 157-nt human 5.8S: one extra 5 prime base and three extra 3 prime bases (CUU).
const mature58 = buildRrna5_8sLayout(human5_8S.split(""));
assert.deepEqual(pairCounts(mature58), { normal: 19, wobble: 1 }, "mature 157-nt human 5.8S keeps the template in register");
assert.deepEqual(
  mature58.stems.map((stem) => [stem.from - 1, stem.to - 1]),
  window58.stems.map((stem) => [stem.from, stem.to]),
  "mature 5.8S pairs are the reference pairs shifted by the single extra 5 prime base",
);
assert.ok(mature58.warnings.some((warning) => warning.includes("1 extra 5′ and 3 extra 3′")), "3 prime extension is reported");
const mature58Paired = new Set(mature58.stems.flatMap((stem) => [stem.from, stem.to]));
[1, 155, 156, 157].forEach((pos) => assert.ok(!mature58Paired.has(pos), `extension position ${pos} is unpaired`));
assert.equal(mature58.nucleotides[1].positionLabel, "1", "canonical numbering starts at the second base of the mature form");
assert.ok(
  mature58.nucleotides.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y)),
  "3 prime extension positions get coordinates",
);

// A 5 prime-extended form (long 5.8S) still aligns by sequence.
const long58 = buildRrna5_8sLayout(("UACGGAU" + human5_8S).split(""));
assert.deepEqual(pairCounts(long58), { normal: 19, wobble: 1 }, "5 prime-extended 5.8S keeps the template in register");

// A 5 prime-truncated form aligns to the 3 prime part of the window.
const truncated58 = buildRrna5_8sLayout(RRNA_5_8S_REFERENCE_SEQUENCE.slice(12).split(""));
assert.equal(truncated58.nucleotides[0].positionLabel ?? null, null, "truncated form starts inside the window");
assert.equal(truncated58.nucleotides[7].positionLabel, "20", "truncated 5.8S keeps canonical numbering");
assert.deepEqual(pairCounts(truncated58), { normal: 19, wobble: 1 }, "truncated 5.8S keeps all template pairs");

// Unrelated input falls back to the 3 prime alignment rule.
const unrelated58 = buildRrna5_8sLayout("A".repeat(160).split(""));
assert.equal(unrelated58.nucleotides[7].positionLabel, "1", "unrelated 160-nt input is 3 prime aligned (7 extra 5 prime positions)");
assert.equal(unrelated58.stems.length, 20, "fallback alignment still draws every template pair");

assert.ok(
  mature58.recommendedCanvasWidth >= Math.max(...mature58.nucleotides.map((node) => node.x)) + 40,
  "3 prime extension stays inside the recommended canvas width",
);
assert.ok(window58.recommendedCanvasWidth <= mature58.recommendedCanvasWidth, "canvas only widens for the 3 prime extension");


// 5.8S text-theme coordinates are generated from the pairing: nothing overlaps or leaves the canvas.
[
  ["153-nt window", window58],
  ["mature 157 nt", mature58],
  ["5 prime-extended", long58],
  ["5 prime-truncated", truncated58],
].forEach(([name, layout]) => {
  const nodes = layout.nucleotides;
  for (let left = 0; left < nodes.length; left += 1) {
    assert.ok(nodes[left].x >= 40 && nodes[left].x <= layout.recommendedCanvasWidth - 40, `5.8S ${name}: x inside canvas`);
    assert.ok(nodes[left].y >= 40 && nodes[left].y <= layout.recommendedCanvasHeight - 40, `5.8S ${name}: y inside canvas`);
    for (let right = left + 1; right < nodes.length; right += 1) {
      const distance = Math.hypot(nodes[left].x - nodes[right].x, nodes[left].y - nodes[right].y);
      assert.ok(distance >= 20, `5.8S ${name}: positions ${nodes[left].pos} and ${nodes[right].pos} overlap (${distance.toFixed(1)})`);
    }
  }
});
// The 5 prime end starts left of the opening and the chain first moves down the left side.
assert.ok(mature58.nucleotides[0].x < mature58.nucleotides[156].x, "5.8S 5 prime end sits left of the 3 prime end");
assert.ok(mature58.nucleotides[20].y > mature58.nucleotides[0].y, "5.8S leader descends from the 5 prime end");
assert.ok(
  Math.abs(mature58.nucleotides[20].x - mature58.nucleotides[0].x) <=
    (mature58.nucleotides[20].y - mature58.nucleotides[0].y) * 0.08,
  "5.8S 5 prime strand runs down, almost upright",
);
assert.ok(
  mature58.nucleotides.findIndex((node) => node.x === Math.min(...mature58.nucleotides.map((entry) => entry.x))) <= 24,
  "5.8S 5 prime strand is the left edge of the figure",
);
const short58 = buildRrna5_8sLayout(RRNA_5_8S_REFERENCE_SEQUENCE.slice(0, 40).split(""));
assert.equal(short58.stems.length, 0, "a fragment without any template pair has no stems");
assert.ok(short58.nucleotides.every((node) => Number.isFinite(node.x) && Number.isFinite(node.y)), "an unpaired fragment still gets coordinates");


// --- Regional relationships of the published drawings -------------------------
// 5S: helix I upright at the top with both ends up, helix II/III arm to the right,
// helix IV/V arm straight down and coaxial with helix I.
{
  const row = (position) => RRNA_5S_TEMPLATE_ROWS[position - 1];
  assert.ok(row(1).y < row(9).y, "5S helix I runs downward from the 5 prime end");
  assert.ok(row(118).y < row(110).y, "5S 3 prime strand of helix I ends at the top");
  assert.ok(row(1).x > row(118).x, "5S 5 prime strand is the right strand of helix I");
  assert.ok(Math.abs(row(1).x - row(9).x) <= 1, "5S helix I is upright");
  assert.ok(row(21).x > row(14).x + 100, "5S helix II/III arm extends to the right");
  assert.ok(Math.abs(row(21).y - row(14).y) <= 1, "5S helix II/III arm is horizontal");
  assert.ok(row(38).x > row(21).x, "5S hairpin loop C is at the right end of that arm");
  assert.ok(row(80).y > row(67).y + 100, "5S helix IV/V arm extends downward");
  assert.ok(Math.abs(row(108).x - row(110).x) <= 1, "5S helix IV/V arm is coaxial with helix I");
  assert.ok(row(88).y > row(80).y, "5S hairpin loop D is at the bottom");
  assert.ok(row(14).y > row(9).y && row(67).y > row(14).y, "5S arms leave the junction below helix I, the right arm above the lower arm");
}
// 5.8S: 5 prime strand down the left, bend, helix B upright, small hairpin on its left,
// long-loop hairpin on the upper right, GC-rich hairpin further right, 3 prime strand to the right.
{
  const node = (canonical) => window58.nucleotides[canonical - 1];
  assert.ok(node(20).y > node(1).y && Math.abs(node(20).x - node(1).x) <= (node(20).y - node(1).y) * 0.08, "5.8S 5 prime strand runs down, almost upright");
  assert.ok(node(32).x > node(21).x && node(32).y > node(21).y, "5.8S strand then turns down and to the right");
  assert.ok(node(40).x > node(33).x && node(40).y < node(33).y, "5.8S strand rises to the right into helix B");
  assert.ok(Math.abs(node(41).x - node(43).x) <= 1 && node(43).y < node(41).y, "5.8S helix B stands upright");
  assert.ok(node(41).x < node(100).x && Math.abs(node(41).y - node(100).y) <= 1, "5.8S helix B base pair is horizontal, 5 prime strand on the left");
  assert.ok(node(50).x < node(41).x, "5.8S small hairpin sits to the left of helix B");
  assert.ok(node(78).x > node(100).x && node(78).y < node(43).y, "5.8S long-loop hairpin sits on the upper right");
  assert.ok(node(104).x > node(101).x && node(104).y > node(101).y, "5.8S strand continues down and to the right after helix B");
  assert.ok(node(124).x > node(113).x && node(124).y < node(113).y, "5.8S GC-rich hairpin leans up and to the right");
  assert.ok(node(113).x > node(108).x, "5.8S GC-rich hairpin is to the right of the small hairpin");
  assert.ok(node(153).x > node(138).x && node(153).y < node(138).y, "5.8S 3 prime strand runs to the right, rising slightly");
  assert.equal(
    Math.max(...window58.nucleotides.map((entry) => entry.x)),
    node(153).x,
    "5.8S 3 prime end is the right edge of the figure",
  );
}

// The short variable loop is one outward arc from the anticodon stem to the T stem:
// evenly spaced, turning one way only, and clear of the bases around it.
{
  const phe = "GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA";
  const cases = [
    ["4 nt", phe.slice(0, 45) + phe.slice(46)],
    ["5 nt", phe],
    ["6 nt", phe.slice(0, 45) + "A" + phe.slice(45)],
    ["8 nt", phe.slice(0, 45) + "ACU" + phe.slice(45)],
    ["10 nt", phe.slice(0, 45) + "ACUGA" + phe.slice(45)],
  ];

  cases.forEach(([name, sequence]) => {
    const nodes = buildSprinzlTRnaLayout(sequence.split("")).mappedPositions;
    // Positions 43 and 49 close the anticodon stem and open the T stem; the loop is between them.
    const from = nodes.findIndex((entry) => entry.pos === 43);
    const to = nodes.findIndex((entry) => entry.pos === 49);
    assert.ok(from >= 0 && to > from, `${name} variable loop: anchors 43 and 49 are mapped`);
    const strand = nodes.slice(from, to + 1);
    const loop = strand.slice(1, -1);
    assert.equal(loop.length, Number.parseInt(name, 10), `${name} variable loop: every base is between 43 and 49`);

    const turns = [];
    for (let index = 1; index < strand.length - 1; index += 1) {
      const before = strand[index - 1];
      const here = strand[index];
      const after = strand[index + 1];
      turns.push((here.x - before.x) * (after.y - here.y) - (here.y - before.y) * (after.x - here.x));
    }
    assert.ok(
      turns.every((turn) => turn < 0) || turns.every((turn) => turn > 0),
      `${name} variable loop: the strand bends one way only and never doubles back`,
    );

    for (let index = 1; index < loop.length; index += 1) {
      const step = Math.hypot(loop[index].x - loop[index - 1].x, loop[index].y - loop[index - 1].y);
      assert.ok(Math.abs(step - 40) <= 2, `${name} variable loop: bases are evenly spaced (step ${step.toFixed(1)})`);
    }

    const centre = { x: 660, y: 450 };
    const chordMiddle = { x: (strand[0].x + strand[strand.length - 1].x) / 2, y: (strand[0].y + strand[strand.length - 1].y) / 2 };
    loop.forEach((entry) => {
      assert.ok(
        Math.hypot(entry.x - centre.x, entry.y - centre.y) > Math.hypot(chordMiddle.x - centre.x, chordMiddle.y - centre.y),
        `${name} variable loop: the arc bulges away from the cloverleaf centre`,
      );
      nodes.forEach((other) => {
        if (other === entry) {
          return;
        }
        assert.ok(
          Math.hypot(entry.x - other.x, entry.y - other.y) >= 36,
          `${name} variable loop: base ${entry.pos} keeps clear of base ${other.pos}`,
        );
      });
    });
  });
}

// --- Figure title follows the structure on the canvas -----------------------
{
  const { getAutoTitle } = require(path.join(outDir, "projectTitle.js"));
  const { BUILTIN_TEMPLATES: templates } = require(path.join(outDir, "templates.js"));
  const titles = Object.fromEntries(templates.map((template) => [template.id, getAutoTitle(template)]));

  assert.equal(titles.trna_classic, "tRNA cloverleaf working layout");
  assert.equal(titles.rrna_5s_secondary_structure, "5S rRNA working layout");
  assert.equal(titles.rrna_5_8s_secondary_structure, "5.8S rRNA working layout");
  templates.forEach((template) => {
    assert.match(titles[template.id], / working layout$/, `${template.id}: title ends in "working layout"`);
  });
  assert.equal(
    getAutoTitle({ id: "imported_template", name: "My hairpin" }),
    "My hairpin working layout",
    "imported templates use their own name in the title",
  );
  assert.equal(
    createDefaultProject().title,
    titles.trna_classic,
    "the default project is titled after its layout, not after a specific tRNA",
  );
}

// --- Modification dictionary: the table the sequence codes come from --------
{
  const {
    MODIFICATION_DICTIONARY,
    findDictionaryEntry,
    getSequenceTokenForEntry,
    searchDictionary,
    summarizeDictionaryUsage,
  } = require(path.join(outDir, "modificationDictionary.js"));
  const { resolveModificationToken } = require(path.join(outDir, "modificationMapping.js"));

  const symbols = MODIFICATION_DICTIONARY.map((entry) => entry.symbol);
  assert.equal(new Set(symbols).size, symbols.length, "each residue is listed once");
  assert.ok(!symbols.some((symbol) => ["A", "C", "G", "U"].includes(symbol)), "plain bases are not dictionary rows");

  MODIFICATION_DICTIONARY.forEach((entry) => {
    assert.ok(entry.name, `${entry.symbol} has a name`);
    assert.ok(entry.code === null || entry.code.length === 1, `${entry.symbol}: a code is one character`);
    // Whatever the dictionary tells the user to type must resolve back to the same residue.
    const resolved = resolveModificationToken(getSequenceTokenForEntry(entry));
    assert.equal(resolved && resolved.modification, entry.symbol, `${entry.symbol}: its sequence token resolves to itself`);
    assert.equal(resolved.base, entry.base, `${entry.symbol}: base matches`);
  });

  assert.equal(findDictionaryEntry("X").symbol, "acp3U");
  assert.equal(findDictionaryEntry("*").name, "2-methylthio-N6-isopentenyladenosine");
  assert.equal(findDictionaryEntry("ms2i6A").code, "*", "a symbol finds the same row as its code");
  assert.equal(findDictionaryEntry("G"), null, "plain bases are not dictionary hits");
  assert.equal(findDictionaryEntry("x").base, "U", "the dye-labelled acp3U is drawn as U");
  assert.equal(findDictionaryEntry("f5Cm").code, "f", "a symbol listed twice keeps the code that can be typed");

  assert.deepEqual(searchDictionary("queuosine").map((entry) => entry.symbol), ["Q", "manQ", "galQ"]);
  assert.ok(searchDictionary("", "A").every((entry) => entry.base === "A"));
  assert.equal(searchDictionary("X")[0].symbol, "acp3U", "an exact code hit is listed first");
  assert.equal(searchDictionary("x")[0].symbol, "acp3U+Cy3B", "codes match case-sensitively");
  assert.equal(searchDictionary("zzz").length, 0);

  const usage = summarizeDictionaryUsage(createDefaultProject().nucleotides);
  assert.deepEqual(
    usage.map((group) => [group.entry.symbol, group.positions.map((position) => position.label)]),
    [
      ["D", ["16", "20"]],
      ["ms2i6A", ["37"]],
      ["acp3U", ["47"]],
    ],
    "usage lists the modified residues of the figure with their positions",
  );
}

// --- Loops are round ---------------------------------------------------------
// A loop is round when its bases and the pair(s) that close it share one circle.
function circleThrough(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  const ux =
    ((a.x ** 2 + a.y ** 2) * (b.y - c.y) + (b.x ** 2 + b.y ** 2) * (c.y - a.y) + (c.x ** 2 + c.y ** 2) * (a.y - b.y)) / d;
  const uy =
    ((a.x ** 2 + a.y ** 2) * (c.x - b.x) + (b.x ** 2 + b.y ** 2) * (a.x - c.x) + (c.x ** 2 + c.y ** 2) * (b.x - a.x)) / d;
  return { x: ux, y: uy, radius: Math.hypot(a.x - ux, a.y - uy) };
}
function assertOnOneCircle(points, tolerance, message) {
  const circle = circleThrough(points[0], points[Math.floor(points.length / 2)], points[points.length - 1]);
  points.forEach((point, index) => {
    const offset = Math.abs(Math.hypot(point.x - circle.x, point.y - circle.y) - circle.radius);
    assert.ok(offset <= tolerance, `${message}: point ${index} is ${offset.toFixed(1)} off the circle`);
  });
  return circle;
}

{
  // tRNA: the D, anticodon and T loops are circles through the last pair of
  // their stem, with every backbone step the same length, whatever the loop size.
  const phe = "GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA";
  const leu = "GUCAGGAUGGCCGAGUGGUCUAAGGCGCCAGACUCAAGUUCUGGUCUCCGUAUGGAGGCGUGGGUUCGAAUCCCACUUCUGACACCA";
  const shortDLoop = phe.slice(0, 16) + phe.slice(18);
  const loops = [
    ["D loop", "13", "22", ["14", "15", "16", "17", "17a", "17b", "18", "19", "20", "20a", "20b", "21"]],
    ["anticodon loop", "31", "39", ["32", "33", "34", "35", "36", "37", "38"]],
    ["T loop", "53", "61", ["54", "55", "56", "57", "58", "59", "60"]],
  ];

  [
    ["tRNA-Phe", phe],
    ["tRNA-Leu", leu],
    ["short D loop", shortDLoop],
  ].forEach(([name, sequence]) => {
    const nodes = buildSprinzlTRnaLayout(sequence.split("")).mappedPositions;
    const byLabel = new Map(nodes.map((entry) => [entry.sprinzlLabel, entry]));

    loops.forEach(([loopName, fromLabel, toLabel, labels]) => {
      const ring = [fromLabel, ...labels.filter((label) => byLabel.has(label)), toLabel].map((label) => byLabel.get(label));
      assert.ok(ring.length >= 5, `${name} ${loopName}: loop positions are mapped`);
      assertOnOneCircle(ring, 1.5, `${name} ${loopName}`);
      ring.slice(0, -1).forEach((entry, index) => {
        const step = Math.hypot(entry.x - ring[index + 1].x, entry.y - ring[index + 1].y);
        assert.ok(Math.abs(step - 40) <= 1.5, `${name} ${loopName}: step ${index} is ${step.toFixed(1)}, not 40`);
      });
    });

    // Nothing in the figure overlaps, the long variable arm included.
    for (let left = 0; left < nodes.length; left += 1) {
      for (let right = left + 1; right < nodes.length; right += 1) {
        const gap = Math.hypot(nodes[left].x - nodes[right].x, nodes[left].y - nodes[right].y);
        assert.ok(
          gap >= 36,
          `${name}: ${nodes[left].sprinzlLabel} and ${nodes[right].sprinzlLabel} are ${gap.toFixed(1)} apart`,
        );
      }
    }
    assert.ok(nodes.every((entry) => entry.x >= 60 && entry.x <= 1220 && entry.y >= 40 && entry.y <= 940), `${name}: fits the default canvas`);
  });

  // Long variable arm: a straight helix, pairs at right angles to it, round loop at the end.
  const leuLayout = buildSprinzlTRnaLayout(leu.split(""));
  const leuByLabel = new Map(leuLayout.mappedPositions.map((entry) => [entry.sprinzlLabel, entry]));
  const armPairs = [];
  for (let index = 1; index <= 7; index += 1) {
    const fivePrime = leuByLabel.get(`e1${index}`);
    const threePrime = leuByLabel.get(`e2${index}`);
    if (fivePrime && threePrime) {
      armPairs.push([fivePrime, threePrime]);
    }
  }
  assert.ok(armPairs.length >= 3, "tRNA-Leu has a paired variable arm");
  const armAxis = { x: armPairs[1][0].x - armPairs[0][0].x, y: armPairs[1][0].y - armPairs[0][0].y };
  armPairs.forEach(([fivePrime, threePrime], index) => {
    const width = Math.hypot(threePrime.x - fivePrime.x, threePrime.y - fivePrime.y);
    const skew = ((threePrime.x - fivePrime.x) * armAxis.x + (threePrime.y - fivePrime.y) * armAxis.y) / (width * 40);
    assert.ok(Math.abs(width - 80) <= 1.5, `variable arm pair ${index + 1} keeps the pair width (${width.toFixed(1)})`);
    assert.ok(Math.abs(skew) <= 0.03, `variable arm pair ${index + 1} is at right angles to the arm`);
  });
  const armLoop = ["e1", "e2", "e3", "e4", "e5"].filter((label) => leuByLabel.has(label)).map((label) => leuByLabel.get(label));
  const lastPair = armPairs[armPairs.length - 1];
  assertOnOneCircle([lastPair[0], ...armLoop, lastPair[1]], 1.5, "variable arm loop");
  const strand = ["43", "44", "45", "e11"].map((label) => leuByLabel.get(label));
  strand.slice(0, -1).forEach((entry, index) => {
    const step = Math.hypot(entry.x - strand[index + 1].x, entry.y - strand[index + 1].y);
    assert.ok(step >= 36 && step <= 50, `linker into the variable arm: step ${index} is ${step.toFixed(1)}`);
  });
}

// --- rRNA figures are the published drawings ----------------------------------
// Every base sits where the published diagram puts it: the figure is that
// drawing scaled by one factor and moved, nothing else.
function assertIsPublishedDrawing(name, nodes, published, spacing, firstPublished = 1) {
  const factor = spacing / diagramStep(published);
  const anchor = nodes[firstPublished - 1];
  const [anchorX, anchorY] = published[firstPublished - 1];
  for (let index = firstPublished - 1; index < published.length; index += 1) {
    const expectedX = anchor.x + (published[index][0] - anchorX) * factor;
    const expectedY = anchor.y + (published[index][1] - anchorY) * factor;
    const off = Math.hypot(nodes[index].x - expectedX, nodes[index].y - expectedY);
    assert.ok(off <= 1.5, `${name}: position ${index + 1} is ${off.toFixed(1)} px away from the published drawing`);
  }
}
// In the Bubble style a crowded unpaired run is drawn as one even arc between the
// paired bases at its ends. Every other base is where the published drawing has it.
function assertIsPublishedBubbleDrawing(name, layout, published, spacing) {
  const nodes = layout.nucleotides;
  const factor = spacing / diagramStep(published);
  const expected = published.map(([x, y]) => ({
    x: nodes[0].x + (x - published[0][0]) * factor,
    y: nodes[0].y + (y - published[0][1]) * factor,
  }));
  const paired = new Set(layout.stems.filter((stem) => !stem.tertiary).flatMap((stem) => [stem.from, stem.to]));
  const evened = new Set();
  layout.evenRuns.forEach(([first, last]) => {
    assert.ok(first >= 2 && last <= nodes.length - 1 && first <= last, `${name}: run ${first}-${last} lies inside the molecule`);
    assert.ok(paired.has(first - 1) && paired.has(last + 1), `${name}: run ${first}-${last} ends at paired bases`);
    const along = { x: expected[last].x - expected[first - 2].x, y: expected[last].y - expected[first - 2].y };
    const side = (point) => along.x * (point.y - expected[first - 2].y) - along.y * (point.x - expected[first - 2].x);
    let publishedSide = 0;
    let drawnSide = 0;
    const steps = [];
    for (let pos = first; pos <= last; pos += 1) {
      assert.ok(!paired.has(pos), `${name}: position ${pos} of an even run is unpaired`);
      assert.ok(!evened.has(pos), `${name}: position ${pos} is in one run`);
      evened.add(pos);
      const off = Math.hypot(nodes[pos - 1].x - expected[pos - 1].x, nodes[pos - 1].y - expected[pos - 1].y);
      assert.ok(off <= spacing * EVEN_LOOP_MAX_SHIFT_STEPS + 1.5, `${name}: position ${pos} is ${off.toFixed(1)} px from its published place`);
      publishedSide += side(expected[pos - 1]);
      drawnSide += side(nodes[pos - 1]);
    }
    for (let pos = first - 1; pos <= last; pos += 1) {
      steps.push(Math.hypot(nodes[pos].x - nodes[pos - 1].x, nodes[pos].y - nodes[pos - 1].y));
    }
    assert.ok(Math.max(...steps) - Math.min(...steps) <= 3, `${name}: run ${first}-${last} is evenly spaced (${steps.map((step) => step.toFixed(1)).join(", ")})`);
    assert.ok(Math.max(...steps) <= spacing + 1.5, `${name}: run ${first}-${last} has steps of at most one backbone step`);
    assert.ok(publishedSide * drawnSide > 0 || Math.abs(publishedSide) < 1, `${name}: run ${first}-${last} is on the side of the published drawing`);
  });
  nodes.forEach((node, index) => {
    if (evened.has(index + 1)) {
      return;
    }
    const off = Math.hypot(node.x - expected[index].x, node.y - expected[index].y);
    assert.ok(off <= 1.5, `${name}: position ${index + 1} is ${off.toFixed(1)} px away from the published drawing`);
  });
  return evened.size;
}
{
  assert.equal(RRNA_5S_PUBLISHED_COORDINATES.length, 120, "published 5S drawing has 120 positions");
  assert.equal(RRNA_5_8S_PUBLISHED_COORDINATES.length, 153, "published 5.8S drawing has 153 positions");
  assertIsPublishedDrawing("5S text themes", RRNA_5S_TEMPLATE_ROWS, RRNA_5S_PUBLISHED_COORDINATES, DIAGRAM_TEXT_SPACING);
  assertIsPublishedDrawing(
    "5S Bubble theme",
    buildRrna5SLayout(human5S.split(""), DIAGRAM_BUBBLE_SPACING).nucleotides,
    RRNA_5S_PUBLISHED_COORDINATES,
    DIAGRAM_BUBBLE_SPACING,
  );
  // 5.8S: positions 1 and 2 are folded onto position 3 in the published drawing
  // and are straightened here; every other position is as published.
  const { RRNA_5_8S_TEXT_SPACING } = require(path.join(outDir, "rrna5_8s.js"));
  assertIsPublishedDrawing("5.8S text themes", window58.nucleotides, RRNA_5_8S_PUBLISHED_COORDINATES, RRNA_5_8S_TEXT_SPACING, 3);
  assertIsPublishedDrawing(
    "5.8S Bubble theme",
    buildRrna5_8sLayout(RRNA_5_8S_REFERENCE_SEQUENCE.split(""), DIAGRAM_BUBBLE_SPACING).nucleotides,
    RRNA_5_8S_PUBLISHED_COORDINATES,
    DIAGRAM_BUBBLE_SPACING,
    3,
  );
  // The mature form is the same drawing with one more base at the 5 prime end.
  assertIsPublishedDrawing(
    "mature 5.8S",
    mature58.nucleotides.slice(1),
    RRNA_5_8S_PUBLISHED_COORDINATES,
    RRNA_5_8S_TEXT_SPACING,
    3,
  );

  // Straightened and extended ends continue their strand in a line, one step at a time.
  const collinear = (a, b, c) =>
    Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / (Math.hypot(b.x - a.x, b.y - a.y) * Math.hypot(c.x - a.x, c.y - a.y));
  const nodes = mature58.nucleotides;
  [0, 1, 2].forEach((index) => {
    assert.ok(collinear(nodes[4], nodes[3], nodes[index]) <= 0.06, `5.8S 5 prime end: base ${index + 1} continues the strand`);
    const step = Math.hypot(nodes[index].x - nodes[index + 1].x, nodes[index].y - nodes[index + 1].y);
    assert.ok(Math.abs(step - RRNA_5_8S_TEXT_SPACING) <= 2, `5.8S 5 prime end: step ${index + 1} is one spacing`);
  });
  [154, 155, 156].forEach((index) => {
    assert.ok(collinear(nodes[152], nodes[153], nodes[index]) <= 0.06, `5.8S 3 prime extension: base ${index + 1} continues the strand`);
    const step = Math.hypot(nodes[index].x - nodes[index - 1].x, nodes[index].y - nodes[index - 1].y);
    assert.ok(Math.abs(step - RRNA_5_8S_TEXT_SPACING) <= 2, `5.8S 3 prime extension: step into ${index + 1} is one spacing`);
  });
}

{
  // 5S internal loops are drawn as in the published diagram: the two helices
  // stay in one line and the loop between them is longer than it is wide, not a circle.
  const row = (position) => RRNA_5S_TEMPLATE_ROWS[position - 1];
  // Loop E: closed by 71-104 and 78-98.
  const loopE = [71, 72, 73, 74, 75, 76, 77, 78, 98, 99, 100, 101, 102, 103, 104].map(row);
  const height = Math.max(...loopE.map((point) => point.y)) - Math.min(...loopE.map((point) => point.y));
  const width = Math.max(...loopE.map((point) => point.x)) - Math.min(...loopE.map((point) => point.x));
  assert.ok(height > width * 1.3, `5S loop E is elongated along its arm (${height} by ${width})`);
  assert.ok(Math.abs(row(71).x - row(78).x) <= 1 && Math.abs(row(104).x - row(98).x) <= 1, "5S helices IV and V stay in one line across loop E");
}

{
  // tRNA: the cloverleaf pairing of yeast tRNA-Phe is the published one
  // (RNAcentral URS000011107D, R2DT with the GtRNAdb template E_Phe).
  const phe = "GCGGAUUUAGCUCAGUUGGGAGAGCGCCAGACUGAAGAUCUGGAGGUCCUGUGUUCGAUCCACAGAAUUCGCACCA";
  const published = "(((((((..((((........)))).(((((.......))))).....(((((.......)))))))))))).";
  const expected = [];
  const open = [];
  published.split("").forEach((symbol, index) => {
    if (symbol === "(") open.push(index + 1);
    if (symbol === ")") expected.push(`${open.pop()}-${index + 1}`);
  });
  const layout = buildSprinzlTRnaLayout(phe.split(""));
  const indexByPos = new Map(layout.mappedPositions.map((entry) => [entry.pos, entry.sequenceIndex]));
  const drawn = layout.stems.map((stem) => `${indexByPos.get(stem.from)}-${indexByPos.get(stem.to)}`);
  assert.deepEqual([...drawn].sort(), [...expected].sort(), "tRNA-Phe cloverleaf pairs match the published structure");
}

// --- One-letter strings keep one token per position ---------------------------
{
  const { parseSequenceInput } = require(path.join(outDir, "sequence.js"));
  const { getRenderableBase } = require(path.join(outDir, "annotations.js"));
  // Human cytosolic tRNA-Phe as MODOMICS writes it: "?" (m5C) is followed by C.
  const humanPhe = 'GCCGAAAUALCUC"GDDGGGAGAGCRPPAGABU#AAWAPCUAAAG7DC?CUGGTPCG"UCCCGGGUUUCGGCACCA';
  const tokens = parseSequenceInput(humanPhe);
  assert.equal(tokens.length, 76, "76 characters give 76 positions");
  assert.deepEqual(tokens, humanPhe.split(""), "no two characters are merged into one position");
  assert.equal(tokens.map((token) => getRenderableBase(token)).join(""), "GCCGAAAUAGCUCAGUUGGGAGAGCGUUAGACUGAAGAUCUAAAGGUCCCUGGUUCGAUCCCGGGUUUCGGCACCA");
  // Names of more than one letter are still read in an unseparated string...
  assert.deepEqual(parseSequenceInput("m1AGCU"), ["m1A", "G", "C", "U"]);
  // ...and the left-out name is still accepted when it is set apart.
  assert.deepEqual(parseSequenceInput("G ?C U"), ["G", "?C", "U"]);
  const layout = buildSprinzlTRnaLayout(tokens);
  assert.equal(layout.unassignedExtraBases.length, 0, "every base of the 76-nt tRNA has a place");
  // The pairs drawn are those of the published structure of the gene
  // (RNAcentral URS000029CCC5, human tRNA-Phe-GAA-1, GtRNAdb template E_Phe).
  const published = "(((((((..((((........)))).(((((.......))))).....(((((.......)))))))))))).";
  const expected = [];
  const open = [];
  published.split("").forEach((symbol, index) => {
    if (symbol === "(") open.push(index + 1);
    if (symbol === ")") expected.push(`${open.pop()}-${index + 1}`);
  });
  const indexByPos = new Map(layout.mappedPositions.map((entry) => [entry.pos, entry.sequenceIndex]));
  const drawn = layout.stems.map((stem) => `${indexByPos.get(stem.from)}-${indexByPos.get(stem.to)}`);
  assert.deepEqual([...drawn].sort(), [...expected].sort(), "human tRNA-Phe cloverleaf pairs match the published structure");
}

// --- snRNA / snoRNA presets: the published RNAcentral diagrams -----------------
{
  const { SNRNA_DIAGRAMS } = require(path.join(outDir, "snrnaDiagrams.js"));
  const { buildSnrnaLayout, SNRNA_TEXT_SPACING } = require(path.join(outDir, "snrna.js"));
  const {
    usesPublishedDiagram,
    findReferencePreset,
    fitCanvasToFigure,
    DEFAULT_CANVAS,
  } = require(path.join(outDir, "templates.js"));
  const { getStructureLabel } = require(path.join(outDir, "projectTitle.js"));

  // Length, pair count and pair types of each published structure on the human sequence.
  const expected = {
    snrna_u1: { length: 164, pairs: 45, wobble: 5 },
    snrna_u2: { length: 188, pairs: 41, wobble: 3 },
    snrna_u4: { length: 144, pairs: 28, wobble: 1 },
    snrna_u5: { length: 116, pairs: 30, wobble: 2 },
    snrna_u6: { length: 106, pairs: 29, wobble: 4, other: 9 },
    snorna_u8: { length: 136, pairs: 24, wobble: 2 },
  };
  assert.deepEqual(SNRNA_DIAGRAMS.map((diagram) => diagram.id), Object.keys(expected), "six snRNA / snoRNA presets");

  SNRNA_DIAGRAMS.forEach((diagram) => {
    const want = expected[diagram.id];
    const template = getTemplateById(diagram.id, BUILTIN_TEMPLATES);
    assert.ok(template, `${diagram.label}: preset is offered`);
    assert.equal(template.moleculeType, "snRNA");
    assert.ok(usesPublishedDiagram(diagram.id), `${diagram.label}: uses a published diagram`);
    assert.equal(getStructureLabel(template), diagram.label, `${diagram.label}: title label`);
    assert.equal(diagram.sequence.length, want.length, `${diagram.label}: reference length`);
    assert.equal(diagram.structure.length, want.length, `${diagram.label}: structure length`);
    assert.equal(diagram.coordinates.length, want.length, `${diagram.label}: one position per base`);
    assert.match(diagram.sequence, /^[ACGU]+$/, `${diagram.label}: plain RNA sequence`);
    assert.match(diagram.rnacentral, /^URS[0-9A-F]{10}$/, `${diagram.label}: RNAcentral id`);

    const sequence = diagram.sequence.split("");
    const text = buildSnrnaLayout(diagram, sequence);
    const bubble = buildSnrnaLayout(diagram, sequence, DIAGRAM_BUBBLE_SPACING);
    assert.equal(text.nucleotides.length, want.length);
    assert.equal(text.warnings.length, 0, `${diagram.label}: reference sequence fits without warnings`);
    assert.equal(text.stems.length, want.pairs, `${diagram.label}: pair count of the published structure`);
    assert.equal(text.stems.filter((stem) => stem.pairStatus === "wobble").length, want.wobble, `${diagram.label}: G-U pairs`);
    assert.equal(text.stems.filter((stem) => stem.pairStatus === "custom").length, want.other ?? 0, `${diagram.label}: non-canonical pairs`);
    // Only U6 takes its structure from the literature instead of RNAcentral.
    assert.equal(diagram.source !== undefined, diagram.id === "snrna_u6", `${diagram.label}: structure source`);
    // U1 and U4 are RNAcentral diagrams corrected against a second publication.
    assert.equal(
      diagram.revision !== undefined,
      diagram.id === "snrna_u1" || diagram.id === "snrna_u4",
      `${diagram.label}: corrected against a second publication`,
    );
    assert.equal(text.nucleotides.map((node) => node.base).join(""), diagram.sequence);

    // Pairs drawn are exactly those of the published dot-bracket string.
    const stack = [];
    const pairs = [];
    diagram.structure.split("").forEach((symbol, index) => {
      if (symbol === "(") {
        stack.push(index + 1);
      } else if (symbol === ")") {
        pairs.push(`${stack.pop()}-${index + 1}`);
      } else {
        assert.equal(symbol, ".", `${diagram.label}: only nested pairs`);
      }
    });
    assert.equal(stack.length, 0, `${diagram.label}: balanced structure`);
    assert.deepEqual(text.stems.map((stem) => `${stem.from}-${stem.to}`).sort(), pairs.sort());

    // Every base sits where the published drawing puts it, in both sizes.
    assertIsPublishedDrawing(`${diagram.label} text themes`, text.nucleotides, diagram.coordinates, SNRNA_TEXT_SPACING);
    assert.deepEqual(text.evenRuns, [], `${diagram.label}: the Letter size is the published drawing as it is`);
    assertIsPublishedBubbleDrawing(`${diagram.label} Bubble theme`, bubble, diagram.coordinates, DIAGRAM_BUBBLE_SPACING);

    [
      ["text", text, 10],
      ["Bubble", bubble, 12],
    ].forEach(([name, layout, margin]) => {
      layout.nucleotides.forEach((node) => {
        assert.ok(node.x >= margin && node.x <= layout.recommendedCanvasWidth - margin, `${diagram.label} ${name}: x inside canvas`);
        assert.ok(node.y >= margin && node.y <= layout.recommendedCanvasHeight - margin, `${diagram.label} ${name}: y inside canvas`);
      });
    });

    // Bubble theme: one readable circle per base, and none overlapping once drawn.
    const radius = getBubbleRadius(bubble.nucleotides, bubble.stems, DIAGRAM_BUBBLE_GAP);
    assert.ok(radius >= 12, `${diagram.label}: bubble radius ${radius.toFixed(1)} is readable`);
    const spread = spreadOverlappingBubbles(bubble.nucleotides, bubble.stems, radius, DIAGRAM_BUBBLE_GAP);
    const drawn = bubble.nucleotides.map((node) => spread.get(node.pos));
    for (let left = 0; left < drawn.length; left += 1) {
      for (let right = left + 1; right < drawn.length; right += 1) {
        const distance = Math.hypot(drawn[left].x - drawn[right].x, drawn[left].y - drawn[right].y);
        assert.ok(distance >= radius * 2 + DIAGRAM_BUBBLE_GAP - 0.6, `${diagram.label}: bubbles ${left + 1} and ${right + 1} have no air between them (${distance.toFixed(1)})`);
      }
    }
    // Nudged bases stay close to their published place.
    bubble.nucleotides.forEach((node, index) => {
      const moved = Math.hypot(node.x - drawn[index].x, node.y - drawn[index].y);
      assert.ok(moved <= DIAGRAM_BUBBLE_SPACING, `${diagram.label}: base ${node.pos} is drawn ${moved.toFixed(1)} px from its published place`);
    });

    // A sequence of another length shows the reference on the same drawing.
    const short = buildSnrnaLayout(diagram, sequence.slice(0, 50));
    assert.equal(short.nucleotides.length, want.length);
    assert.equal(short.warnings.length, 1, `${diagram.label}: length mismatch is reported`);
    assert.ok(short.nucleotides.every((node) => node.status === "inferred"));

    // The reference sequence is recognised, with T for U and with modified residues.
    assert.equal(findReferencePreset(sequence), diagram.id, `${diagram.label}: reference is recognised`);
    assert.equal(findReferencePreset(diagram.sequence.replace(/U/g, "T").split("")), diagram.id);

    // Through the editor path: preset switch and sequence edit give the same figure.
    const base = createDefaultProject();
    const remapped = remapProjectToTemplate({ ...base, sequence }, template);
    const synced = syncProjectToSequence(remapped, sequence, template);
    assert.equal(remapped.moleculeType, "snRNA");
    assert.equal(remapped.renderMode, "published_diagram_template");
    assert.deepEqual(
      synced.nucleotides.map((node) => [node.x, node.y]),
      remapped.nucleotides.map((node) => [node.x, node.y]),
      `${diagram.label}: editing the sequence does not move the figure`,
    );
    assert.ok(remapped.settings.canvasWidth >= Math.max(...remapped.nucleotides.map((node) => node.x)) + 60, `${diagram.label}: canvas holds the figure`);
    assert.ok(remapped.settings.canvasHeight >= Math.max(...remapped.nucleotides.map((node) => node.y)) + 60);
    // The canvas has the shape of the figure: the same margin on every side.
    const minX = Math.min(...remapped.nucleotides.map((node) => node.x));
    const minY = Math.min(...remapped.nucleotides.map((node) => node.y));
    const maxX = Math.max(...remapped.nucleotides.map((node) => node.x));
    const maxY = Math.max(...remapped.nucleotides.map((node) => node.y));
    assert.ok(Math.abs(minX - (remapped.settings.canvasWidth - maxX)) <= 1, `${diagram.label}: figure is centred across`);
    assert.ok(Math.abs(minY - (remapped.settings.canvasHeight - maxY)) <= 1, `${diagram.label}: figure is centred down`);
    assert.ok(minX >= 69 && minX <= 71 && minY >= 69 && minY <= 71, `${diagram.label}: canvas is the figure plus its margin`);
  });

  // --- U6: the structure of Fig. 4 in Didychuk, Butcher & Brow 2018 ---------
  {
    const u6 = SNRNA_DIAGRAMS.find((diagram) => diagram.id === "snrna_u6");
    assert.equal(u6.source.doi, "10.1261/rna.065136.117");
    // The pairs of the figure, element by element, with the symbol it prints.
    const figure = {
      "5' stem-loop": "1-19 2-18 3-17 4-16 5-15 7-14 8-13",
      telestem: "24.95 26*93 27.92 28.91 29.90 30-89 31*88 33*86 34*85",
      "internal stem-loop": "53.82 54-81 55-80 56.79 57-78 58-77 59.76 60-75 61.73 62-72 63-71 64-70 65.69",
    };
    const layout = buildSnrnaLayout(u6, u6.sequence.split(""));
    const drawnPairs = new Map(layout.stems.map((stem) => [`${stem.from}-${stem.to}`, stem.pairStatus]));
    const symbols = { "-": "normal", "*": "wobble", ".": "custom" };
    let count = 0;
    Object.entries(figure).forEach(([element, list]) => {
      list.split(" ").forEach((entry) => {
        const [, from, symbol, to] = entry.match(/^(\d+)([-*.])(\d+)$/);
        assert.equal(drawnPairs.get(`${from}-${to}`), symbols[symbol], `U6 ${element}: ${entry}`);
        count += 1;
      });
    });
    assert.equal(count, layout.stems.length, "U6: no pair beyond the figure");
    // The RNAcentral diagram (Rfam RF00026) has the first five pairs of the 5' stem-loop.
    ["1-19", "2-18", "3-17", "4-16", "5-15"].forEach((pair) => assert.ok(drawnPairs.has(pair)));

    const at = (pos) => layout.nucleotides[pos - 1];
    // Stems stand upright: the two bases of a pair are level, rows one step apart.
    layout.stems.forEach((stem) => {
      assert.ok(Math.abs(at(stem.from).y - at(stem.to).y) < 0.01, `U6: pair ${stem.from}-${stem.to} is level`);
      assert.ok(at(stem.from).x < at(stem.to).x, `U6: 5' strand of ${stem.from}-${stem.to} on the left`);
    });
    // Arrangement of the figure: internal stem-loop on top of the telestem, on one axis;
    // the asymmetric bulge to their left; the 5' stem-loop lower left; the tail to the right.
    assert.ok(Math.abs(at(24).x - at(65).x) < 0.01 && Math.abs(at(95).x - at(69).x) < 0.01, "U6: telestem and internal stem-loop share an axis");
    assert.ok(at(67).y < at(65).y && at(65).y < at(53).y && at(53).y < at(34).y && at(34).y < at(24).y);
    for (let pos = 35; pos <= 52; pos += 1) {
      assert.ok(at(pos).x < at(34).x, `U6: bulge base ${pos} is left of the stems`);
      assert.ok(at(pos).y > at(56).y && at(pos).y < at(32).y, `U6: bulge base ${pos} sits between the two stems`);
    }
    assert.ok(at(74).x > at(73).x && at(74).y > at(73).y && at(74).y < at(75).y, "U6: U74 bulges out of the 3' strand");
    assert.ok(at(6).x < at(5).x, "U6: C6 bulges out of the 5' stem-loop");
    for (let pos = 1; pos <= 19; pos += 1) {
      assert.ok(at(pos).x < at(24).x, `U6: 5' stem-loop base ${pos} is left of the telestem`);
    }
    assert.ok(at(1).y > at(24).y && at(10).y < at(1).y, "U6: 5' stem-loop stands lower left, loop up");
    for (let pos = 100; pos <= 106; pos += 1) {
      assert.ok(Math.abs(at(pos).y - at(100).y) < 0.01 && at(pos).x > at(95).x, `U6: tail base ${pos} runs to the right`);
    }
    // Even spacing along the strand, and no two bases closer than a step.
    const step = SNRNA_TEXT_SPACING;
    for (let pos = 1; pos < 106; pos += 1) {
      const gap = Math.hypot(at(pos).x - at(pos + 1).x, at(pos).y - at(pos + 1).y);
      assert.ok(gap > step * 0.95 && gap < step * 1.25, `U6: ${pos} to ${pos + 1} is ${gap.toFixed(1)}`);
    }
    for (let left = 1; left <= 106; left += 1) {
      for (let right = left + 1; right <= 106; right += 1) {
        const gap = Math.hypot(at(left).x - at(right).x, at(left).y - at(right).y);
        assert.ok(gap > step * 0.95, `U6: ${left} and ${right} are ${gap.toFixed(1)} apart`);
      }
    }
  }

  // --- U1 and U4: RNAcentral diagrams corrected against a second publication --
  {
    // Base positions of an RNAcentral diagram kept in docs/reference.
    const readReference = (file) => {
      const svg = fs.readFileSync(path.join(root, "docs/reference", file), "utf8");
      const points = [];
      const pattern = /<g><title>(\d+) \([^<]*\)<\/title><text x="([-\d.e]+)" y="([-\d.e]+)"[^>]*>\s*([ACGU])\s*<\/text>/g;
      for (let match = pattern.exec(svg); match; match = pattern.exec(svg)) {
        points[Number(match[1]) - 1] = { x: Number(match[2]), y: Number(match[3]), base: match[4] };
      }
      return points;
    };
    const pairsOf = (structure) => {
      const open = [];
      const pairs = [];
      structure.split("").forEach((symbol, index) => {
        if (symbol === "(") open.push(index + 1);
        if (symbol === ")") pairs.push(`${open.pop()}-${index + 1}`);
      });
      return pairs;
    };
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // In the drawings of R2DT a backbone step is 30.24 and a pair 48.96 units.
    const STEP = 30.24;
    const PAIR = 48.96;
    const checkSpacing = (diagram) => {
      const at = (pos) => diagram.coordinates[pos - 1];
      const { from, to } = diagram.revision.moved;
      pairsOf(diagram.structure).forEach((pair) => {
        const [left, right] = pair.split("-").map(Number);
        const width = distance(at(left), at(right));
        assert.ok(width > PAIR * 0.95 && width < PAIR * 1.05, `${diagram.label}: pair ${pair} is ${width.toFixed(1)} wide`);
      });
      for (let pos = Math.max(from - 1, 1); pos <= Math.min(to, diagram.sequence.length - 1); pos += 1) {
        const gap = distance(at(pos), at(pos + 1));
        assert.ok(gap > STEP * 0.7 && gap < STEP * 1.15, `${diagram.label}: ${pos} to ${pos + 1} is ${gap.toFixed(1)}`);
      }
      for (let moved = from; moved <= to; moved += 1) {
        for (let other = 1; other <= diagram.sequence.length; other += 1) {
          if (other !== moved) {
            const gap = distance(at(moved), at(other));
            assert.ok(gap > STEP * 0.7, `${diagram.label}: ${moved} and ${other} are ${gap.toFixed(1)} apart`);
          }
        }
      }
    };

    // U1: pairs of Kondo et al. 2015, Fig. 1-figure supplement 2A.
    const u1 = SNRNA_DIAGRAMS.find((diagram) => diagram.id === "snrna_u1");
    assert.equal(u1.revision.doi, "10.7554/eLife.04986");
    const figureU1 = {
      "helix H": "12-122 13-121 14-120 15-119",
      "stem-loop 1": "17-47 18-46 19-45 20-44 21-43 23-42 24-41 25-40 26-39 27-38",
      "stem-loop 2": "48-91 49-90 50-89 51-88 52-87 56-83 57-82 58-81 60-79 61-78 62-77 63-76 64-75",
      "stem-loop 3": "92-117 93-116 94-115 95-113 96-112 97-111 98-110 99-109 100-108",
      "stem-loop 4": "138-163 139-162 140-161 141-160 142-159 143-158 146-155 147-154 148-153",
    };
    assert.deepEqual(pairsOf(u1.structure).sort(), Object.values(figureU1).join(" ").split(" ").sort(), "U1: the pairs of the figure");
    // The diagram RNAcentral draws from the Rfam consensus differs in three places.
    const rnacentralU1 =
      "...........((((((((((.(((((..........)))))))))))((((.(.(((.(((((..........))))).)))..))))).((((((.((.......)).))).))).))))...............((((((..(((....)))..)))))).";
    const drawnU1 = new Set(pairsOf(u1.structure));
    const publishedU1 = new Set(pairsOf(rnacentralU1));
    assert.deepEqual([...drawnU1].filter((pair) => !publishedU1.has(pair)).sort(), ["48-91", "98-110"]);
    assert.deepEqual([...publishedU1].filter((pair) => !drawnU1.has(pair)).sort(), ["16-48", "54-86"]);
    const referenceU1 = readReference("rnacentral-URS000032B6B6-human-U1.svg");
    assert.equal(referenceU1.map((point) => point.base).join(""), u1.sequence, "U1: reference diagram has the same sequence");
    assert.deepEqual(u1.revision.moved, { from: 17, to: 110 });
    const referenceAt = (pos) => [referenceU1[pos - 1].x, referenceU1[pos - 1].y];
    const drawnAt = (pos) => u1.coordinates[pos - 1];
    // Everything but stem-loops 1 and 2 and the top of stem-loop 3 is where RNAcentral draws it.
    for (let pos = 1; pos <= 164; pos += 1) {
      if (pos < 17 || (pos > 90 && pos < 98) || pos > 110) {
        assert.ok(distance(drawnAt(pos), referenceAt(pos)) < 0.02, `U1: position ${pos} is where RNAcentral draws it`);
      }
    }
    // Stem-loop 1 and stem-loop 2 keep the published drawing: each is turned as one piece,
    // so every distance inside it is the published one.
    const keepsShape = (name, from, to) => {
      for (let a = from; a <= to; a += 1) {
        for (let b = a + 1; b <= to; b += 1) {
          const off = Math.abs(distance(drawnAt(a), drawnAt(b)) - distance(referenceAt(a), referenceAt(b)));
          assert.ok(off < 0.03, `U1: ${name} keeps its shape (${a}, ${b})`);
        }
      }
    };
    keepsShape("stem-loop 1", 17, 47);
    keepsShape("stem-loop 2", 49, 90);
    // The four-way junction is the round loop of the published drawing, with the same ten places.
    const publishedLoop = [15, 16, 48, 49, 90, 91, 92, 117, 118, 119];
    const drawnLoop = [15, 16, 17, 47, 48, 91, 92, 117, 118, 119];
    const centre = [0, 1].map((axis) => publishedLoop.reduce((sum, pos) => sum + referenceAt(pos)[axis], 0) / publishedLoop.length);
    const radius = publishedLoop.reduce((sum, pos) => sum + distance(referenceAt(pos), centre), 0) / publishedLoop.length;
    drawnLoop.forEach((pos) => {
      const off = Math.abs(distance(drawnAt(pos), centre) - radius);
      assert.ok(off < STEP * 0.15, `U1: junction base ${pos} is on the published loop (${off.toFixed(1)} off)`);
    });
    assert.ok(distance(drawnAt(47), referenceAt(49)) < 1, "U1: C47 takes the place A49 has in the published loop");
    drawnLoop.forEach((pos, index) => {
      const next = drawnLoop[(index + 1) % drawnLoop.length];
      const paired = drawnU1.has(`${Math.min(pos, next)}-${Math.max(pos, next)}`);
      const gap = distance(drawnAt(pos), drawnAt(next));
      const expected = paired ? PAIR : STEP;
      assert.ok(Math.abs(gap - expected) < expected * 0.1, `U1: ${pos} to ${next} around the junction is ${gap.toFixed(1)}`);
    });
    checkSpacing(u1);

    // U4: the RNAcentral diagram and the 3' stem-loop of Wersig & Bindereif 1990, Fig. 1.
    const u4 = SNRNA_DIAGRAMS.find((diagram) => diagram.id === "snrna_u4");
    assert.equal(u4.revision.doi, "10.1093/nar/18.21.6223");
    const rnacentralU4 =
      "...................(((((.(((.....((.....))..))))))))................................((((((.(((((........))))).))).)))...........................";
    const terminal = ["127-144", "128-143", "129-142", "130-141", "131-140", "132-139", "133-138"];
    assert.deepEqual(pairsOf(u4.structure).sort(), [...pairsOf(rnacentralU4), ...terminal].sort(), "U4: the published pairs and the 3' stem-loop");
    // The four inner pairs are also in the Rfam RF00015 seed consensus for this sequence.
    const layoutU4 = buildSnrnaLayout(u4, u4.sequence.split(""));
    terminal.forEach((pair) => {
      const [from, to] = pair.split("-").map(Number);
      const stem = layoutU4.stems.find((item) => item.from === from && item.to === to);
      assert.equal(stem.pairStatus, "normal", `U4: ${pair} is a Watson-Crick pair`);
    });
    const referenceU4 = readReference("rnacentral-URS00003F07BD-human-U4.svg");
    assert.equal(referenceU4.map((point) => point.base).join(""), u4.sequence, "U4: reference diagram has the same sequence");
    assert.deepEqual(u4.revision.moved, { from: 127, to: 144 });
    for (let pos = 1; pos <= 126; pos += 1) {
      const off = distance(u4.coordinates[pos - 1], [referenceU4[pos - 1].x, referenceU4[pos - 1].y]);
      assert.ok(off < 0.02, `U4: position ${pos} is where RNAcentral draws it`);
    }
    const at4 = (pos) => u4.coordinates[pos - 1];
    for (let row = 0; row < 7; row += 1) {
      assert.ok(Math.abs(at4(127 + row)[1] - at4(144 - row)[1]) < 0.01, `U4: pair ${127 + row}-${144 - row} is level`);
      assert.ok(Math.abs(at4(127 + row)[0] - at4(127)[0]) < 0.01 && Math.abs(at4(144 - row)[0] - at4(144)[0]) < 0.01, "U4: the 3' stem stands upright");
    }
    // It stands on the strand like the stem-loop before it, loop up.
    assert.ok(Math.abs(at4(127)[1] - at4(117)[1]) < 0.01 && at4(127)[0] > at4(126)[0]);
    [134, 135, 136, 137].forEach((pos) => assert.ok(at4(pos)[1] < at4(133)[1], `U4: loop base ${pos} is above the stem`));
    checkSpacing(u4);
  }

  assert.equal(findReferencePreset(human5S.split("")), "rrna_5s_secondary_structure");
  assert.equal(findReferencePreset(RRNA_5_8S_REFERENCE_SEQUENCE.split("")), "rrna_5_8s_secondary_structure");
  assert.equal(findReferencePreset(createDefaultProject().sequence), undefined, "a tRNA is not mistaken for a preset reference");

  // --- Canvas size depends on the figure only --------------------------------
  const start = createDefaultProject();
  assert.equal(start.settings.canvasWidth, DEFAULT_CANVAS.width);
  assert.equal(start.settings.canvasHeight, DEFAULT_CANVAS.height);
  const u2 = getTemplateById("snrna_u2", BUILTIN_TEMPLATES);
  const u2Sequence = SNRNA_DIAGRAMS.find((diagram) => diagram.id === "snrna_u2").sequence.split("");
  // A new figure starts in the Bubble style; the plain-letter size is the smaller one.
  const startLetter = { ...start, settings: { ...start.settings, theme: "letter" } };
  const wide = remapProjectToTemplate({ ...startLetter, sequence: u2Sequence }, u2);
  assert.ok(wide.settings.canvasWidth > DEFAULT_CANVAS.width, "a wide figure widens the canvas");
  // Going back to a small figure gives back the default canvas: no leftover size.
  const trna = getTemplateById("trna_classic", BUILTIN_TEMPLATES);
  const back = remapProjectToTemplate({ ...wide, sequence: start.sequence, settings: { ...wide.settings, theme: "bubble" } }, trna);
  assert.equal(back.settings.canvasWidth, DEFAULT_CANVAS.width, "the canvas does not stay enlarged");
  assert.equal(back.settings.canvasHeight, DEFAULT_CANVAS.height);
  assert.deepEqual(
    back.nucleotides.map((node) => [node.x, node.y]),
    start.nucleotides.map((node) => [node.x, node.y]),
    "the same sequence gives the same figure whatever was drawn before",
  );
  // Bubble and text sizes of one preset each get their own canvas, both ways.
  const wideBubble = remapProjectToTemplate({ ...wide, settings: { ...wide.settings, theme: "bubble" } }, u2);
  const wideAgain = remapProjectToTemplate({ ...wideBubble, settings: { ...wideBubble.settings, theme: "letter" } }, u2);
  assert.ok(wideBubble.settings.canvasWidth > wide.settings.canvasWidth);
  assert.equal(wideAgain.settings.canvasWidth, wide.settings.canvasWidth, "leaving Bubble restores the text canvas");
  assert.deepEqual(wideAgain.nucleotides.map((node) => [node.x, node.y]), wide.nucleotides.map((node) => [node.x, node.y]));
  // A long strand on a generic preset no longer runs off the canvas.
  const linear = getTemplateById("linear_generic", BUILTIN_TEMPLATES);
  const longStrand = remapProjectToTemplate({ ...start, sequence: Array.from({ length: 900 }, () => "A") }, linear);
  assert.ok(longStrand.settings.canvasHeight >= Math.max(...longStrand.nucleotides.map((node) => node.y)) + 60, "900 nt fits the canvas");
  assert.equal(fitCanvasToFigure(longStrand), longStrand, "fitting twice changes nothing");

  // --- Views: the exported framing ignores zoom and pan ----------------------
  const { getViewportForProject, getViewBox, getFigureViewBox, clampZoom, zoomIn, zoomOut, MIN_ZOOM, MAX_ZOOM } = require(path.join(outDir, "viewport.js"));
  [start, wide, wideBubble, longStrand].forEach((project) => {
    const figure = getFigureViewBox(project);
    const { canvasWidth, canvasHeight } = project.settings;
    assert.ok(figure.x >= 0 && figure.y >= 0, "figure view starts inside the canvas");
    assert.ok(figure.x + figure.width <= canvasWidth + 1e-6 && figure.y + figure.height <= canvasHeight + 1e-6, "figure view ends inside the canvas");
    assert.ok(Math.abs(figure.width / figure.height - canvasWidth / canvasHeight) < 1e-9, "figure view has the shape of the canvas");
    project.nucleotides.forEach((node) => {
      assert.ok(node.x >= figure.x + 10 && node.x <= figure.x + figure.width - 10, "every base is inside the figure view (x)");
      assert.ok(node.y >= figure.y + 10 && node.y <= figure.y + figure.height - 10, "every base is inside the figure view (y)");
    });
    // The screen view has the shape of the screen area and still shows what the figure view shows.
    [0.5, 1, 2.4].forEach((aspect) => {
      const screen = getViewBox(project, getViewportForProject(project), aspect);
      assert.ok(Math.abs(screen.width / screen.height - aspect) < 1e-9, "screen view has the shape of the screen area");
      assert.ok(screen.width >= figure.width - 1e-6 && screen.height >= figure.height - 1e-6, "screen view shows at least the figure view");
    });
  });
  // Zoomed in on a big figure, panning reaches every corner and stops at the edge.
  const zoomed = { zoom: 4, center: { x: -5000, y: 1e6 } };
  const corner = getViewBox(wideBubble, zoomed, 1.5);
  assert.equal(corner.x, 0, "pan stops at the left edge");
  assert.ok(Math.abs(corner.y + corner.height - wideBubble.settings.canvasHeight) < 1e-6, "pan stops at the bottom edge");
  assert.equal(clampZoom(100), MAX_ZOOM);
  assert.equal(clampZoom(0), MIN_ZOOM);
  assert.ok(Math.abs(zoomOut(zoomIn(1)) - 1) < 1e-9, "zoom in then out returns to the same zoom");
}

// --- 18S rRNA: the R2DT / RiboVision template of the human small subunit ------
{
  const { RRNA_18S_DIAGRAM, RRNA_18S_TEMPLATE_DIFFERENCES } = require(path.join(outDir, "rrna18sDiagram.js"));
  const { buildSnrnaLayout, SNRNA_TEXT_SPACING, PUBLISHED_DIAGRAMS } = require(path.join(outDir, "snrna.js"));
  const { SNRNA_DIAGRAMS } = require(path.join(outDir, "snrnaDiagrams.js"));
  const { usesPublishedDiagram, findReferencePreset } = require(path.join(outDir, "templates.js"));
  const { getStructureLabel } = require(path.join(outDir, "projectTitle.js"));

  const diagram = RRNA_18S_DIAGRAM;
  const template = getTemplateById("rrna_18s_secondary_structure", BUILTIN_TEMPLATES);
  assert.ok(template, "18S: preset is offered");
  assert.equal(template.moleculeType, "rRNA");
  assert.equal(template.name, "rRNA 18S Secondary Structure");
  assert.ok(usesPublishedDiagram(diagram.id), "18S: uses a published diagram");
  assert.equal(getStructureLabel(template), "18S rRNA");
  assert.deepEqual(PUBLISHED_DIAGRAMS.map((entry) => entry.id), [...SNRNA_DIAGRAMS.map((entry) => entry.id), diagram.id, "rrna_28s_secondary_structure"]);
  assert.equal(diagram.sequence.length, 1869, "18S: NR_003286.4 has 1,869 nt");
  assert.equal(diagram.structure.length, 1869);
  assert.equal(diagram.coordinates.length, 1869);
  assert.match(diagram.sequence, /^[ACGU]+$/);
  assert.match(diagram.rnacentral, /^URS[0-9A-F]{10}$/);
  assert.ok(diagram.source, "18S: names the publication of the template");

  // The two template files kept in docs/reference: pairs (bpseq) and positions (traveler).
  const bpseq = fs
    .readFileSync(path.join(root, "docs/reference/r2dt-HS_SSU_3D-human-18S.bpseq"), "utf8")
    .split("\n")
    .filter((line) => /^\d/.test(line))
    .map((line) => line.trim().split(/\s+/));
  const points = [
    ...fs
      .readFileSync(path.join(root, "docs/reference/r2dt-HS_SSU_3D-human-18S.tr"), "utf8")
      .matchAll(/<point x="([-\d.]+)" y="([-\d.]+)" b="(\w)"\/>/g),
  ];
  assert.equal(bpseq.length, 1869, "18S: template lists 1,869 positions");
  assert.equal(points.length, 1869, "18S: template draws 1,869 positions");
  const templateSequence = bpseq.map((row) => row[1]).join("");
  assert.equal(points.map((point) => point[3]).join(""), templateSequence, "18S: both template files hold one sequence");

  // The reference sequence differs from the template's at two positions, both unpaired.
  const differences = [];
  templateSequence.split("").forEach((base, index) => {
    if (base !== diagram.sequence[index]) {
      differences.push({ position: index + 1, template: base, reference: diagram.sequence[index] });
    }
  });
  assert.deepEqual(differences, RRNA_18S_TEMPLATE_DIFFERENCES.map((entry) => ({ ...entry })), "18S: where reference and template sequence differ");
  differences.forEach(({ position }) => {
    assert.equal(bpseq[position - 1][2], "0", `18S: position ${position} is unpaired in the template`);
    assert.equal(diagram.structure[position - 1], ".");
  });

  // Every position is where the template puts it, and every pair is the template's.
  diagram.coordinates.forEach(([x, y], index) => {
    assert.ok(Math.abs(x - Number(points[index][1])) <= 0.0051, `18S: x of position ${index + 1} is the template's`);
    assert.ok(Math.abs(y - Number(points[index][2])) <= 0.0051, `18S: y of position ${index + 1} is the template's`);
  });
  const templatePairs = bpseq
    .filter((row) => Number(row[2]) > Number(row[0]))
    .map((row) => `${row[0]}-${row[2]}`);
  bpseq.forEach((row) => {
    if (row[2] !== "0") {
      assert.equal(bpseq[Number(row[2]) - 1][2], row[0], `18S: template pair of ${row[0]} is mutual`);
    }
  });
  const sequence = diagram.sequence.split("");
  const text = buildSnrnaLayout(diagram, sequence);
  const bubble = buildSnrnaLayout(diagram, sequence, DIAGRAM_BUBBLE_SPACING);
  assert.equal(text.warnings.length, 0);
  // The helices of the drawing are the template's pairs; the pairs of the 3D structure come after them.
  const helices = helixStems(text.stems);
  assert.deepEqual(helices.map((stem) => `${stem.from}-${stem.to}`).sort(), [...templatePairs].sort(), "18S: helix pairs drawn are the template's");
  assert.equal(helices.length, 470, "18S: 470 pairs");
  assert.equal(helices.filter((stem) => stem.pairStatus === "wobble").length, 58, "18S: 58 G-U pairs");
  assert.equal(helices.filter((stem) => stem.pairStatus === "custom").length, 0, "18S: every pair is Watson-Crick or G-U on the reference sequence");
  assert.deepEqual(text.stems.slice(0, 470), helices, "18S: helix pairs come first");

  // Pairs of the three-dimensional structure that the template does not hold.
  const structurePairs = diagram.structurePairs;
  const tertiary = text.stems.filter((stem) => stem.tertiary);
  assert.equal(structurePairs.length, 163, "18S: 163 pairs of the 3D structure beside the template's");
  // Only a cis Watson-Crick pair says whether it is Watson-Crick, G-U or non-canonical.
  assert.ok(tertiary.every((stem) => (stem.tertiary === "cWW") === (stem.pairStatus !== undefined)), "18S: only cis Watson-Crick pairs carry a pair kind");
  assert.equal(tertiary.filter((stem) => stem.pairStatus === "normal").length, 22, "18S: 22 further Watson-Crick pairs");
  assert.equal(tertiary.filter((stem) => stem.pairStatus === "wobble").length, 3, "18S: 3 further G-U pairs");
  assert.equal(tertiary.filter((stem) => stem.pairStatus === "custom").length, 25, "18S: 25 non-canonical cis Watson-Crick pairs");
  assert.equal(tertiary.find((stem) => stem.from === 10 && stem.to === 1201).pairStatus, "wobble");
  assert.equal(tertiary.find((stem) => stem.from === 939 && stem.to === 1003).pairStatus, "custom");
  const pairKeys = new Set();
  const crossesHelix = (from, to) =>
    helices.some((stem) => (stem.from < from && from < stem.to && stem.to < to) || (from < stem.from && stem.from < to && to < stem.to));
  structurePairs.forEach(([from, to, pairClass]) => {
    assert.ok(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from < to && to <= 1869, `18S: pair ${from}-${to} is in range`);
    assert.match(pairClass, /^[ct][WHS][WHS]$/, `18S: pair ${from}-${to} has a Leontis-Westhof class`);
    assert.ok(!templatePairs.includes(`${from}-${to}`), `18S: pair ${from}-${to} is not a template pair`);
    assert.ok(!pairKeys.has(`${from}-${to}`), `18S: pair ${from}-${to} is listed once`);
    pairKeys.add(`${from}-${to}`);
  });
  for (let index = 1; index < structurePairs.length; index += 1) {
    const [previous, current] = [structurePairs[index - 1], structurePairs[index]];
    assert.ok(previous[0] < current[0] || (previous[0] === current[0] && previous[1] < current[1]), "18S: structure pairs are in order");
  }
  // The central pseudoknot (helix 2): three Watson-Crick pairs and G10-U1201, all crossing the helices.
  [[10, 1201, "GU"], [12, 1199, "UA"], [13, 1198, "CG"], [14, 1197, "CG"]].forEach(([from, to, bases]) => {
    const pair = structurePairs.find((entry) => entry[0] === from && entry[1] === to);
    assert.ok(pair && pair[2] === "cWW", `18S: central pseudoknot pair ${from}-${to}`);
    assert.equal(diagram.sequence[from - 1] + diagram.sequence[to - 1], bases, `18S: bases of pair ${from}-${to}`);
    assert.ok(crossesHelix(from, to), `18S: pair ${from}-${to} crosses the nested helices`);
  });
  const watsonCrickEdge = structurePairs.filter((pair) => pair[2] === "cWW");
  const canonical = new Set(["AU", "UA", "GC", "CG", "GU", "UG"]);
  const basesOf = ([from, to]) => diagram.sequence[from - 1] + diagram.sequence[to - 1];
  assert.equal(watsonCrickEdge.length, 50, "18S: 50 cis Watson-Crick pairs outside the template");
  assert.equal(watsonCrickEdge.filter((pair) => crossesHelix(pair[0], pair[1])).length, 18, "18S: 18 of them cross the helices");
  assert.ok(
    watsonCrickEdge.filter((pair) => crossesHelix(pair[0], pair[1])).every((pair) => canonical.has(basesOf(pair))),
    "18S: the crossing pairs are Watson-Crick or G-U",
  );
  assert.equal(
    watsonCrickEdge.filter((pair) => !crossesHelix(pair[0], pair[1]) && !canonical.has(basesOf(pair))).length,
    25,
    "18S: 25 non-canonical pairs inside helices",
  );
  assert.equal(structurePairs.length - watsonCrickEdge.length, 113, "18S: 113 pairs on a Hoogsteen or sugar edge");
  // The long-range helix between the 5' and central domains (expansion segments 3 and 6).
  [229, 231, 232, 233, 234, 235, 236].forEach((from) => {
    assert.ok(pairKeys.has(`${from}-${1128 - from}`), `18S: pair ${from}-${1128 - from} of the long-range helix`);
  });
  // No other preset has such pairs, and none of them changes where a base is drawn.
  SNRNA_DIAGRAMS.forEach((entry) => {
    assert.equal(entry.structurePairs, undefined, `${entry.label}: no structure pairs`);
    assert.ok(buildSnrnaLayout(entry, entry.sequence.split("")).stems.every((stem) => !stem.tertiary));
  });
  const withoutPairs = buildSnrnaLayout({ ...diagram, structurePairs: undefined }, sequence, DIAGRAM_BUBBLE_SPACING);
  // Structure pairs place no base. They can only keep an unpaired run at its published
  // positions, or on a tighter arc, where the even arc would take the room of a mark.
  {
    const inRuns = (layout) => new Set(layout.evenRuns.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, k) => first + k)));
    const [withMarks, without] = [inRuns(bubble), inRuns(withoutPairs)];
    assert.ok([...withMarks].every((pos) => without.has(pos)), "18S: structure pairs add no even arc");
    const shiftX = bubble.nucleotides[0].x - withoutPairs.nucleotides[0].x;
    const shiftY = bubble.nucleotides[0].y - withoutPairs.nucleotides[0].y;
    bubble.nucleotides.forEach((node, index) => {
      if (without.has(node.pos)) return;
      const other = withoutPairs.nucleotides[index];
      assert.ok(Math.abs(node.x - other.x - shiftX) <= 1 && Math.abs(node.y - other.y - shiftY) <= 1, `18S: structure pairs move base ${node.pos}`);
    });
    const textWithout = buildSnrnaLayout({ ...diagram, structurePairs: undefined }, sequence);
    assert.deepEqual(text.nucleotides, textWithout.nucleotides, "18S Letter: structure pairs move no base");
  }
  assert.deepEqual(helixStems(bubble.stems), withoutPairs.stems);
  assert.equal(helixStems(withoutPairs.stems), withoutPairs.stems, "helixStems: a list without such pairs is returned as it is");

  // How the structure pairs are shown: marks between neighbours, partner strands for distant
  // Watson-Crick pairs, nothing for a lone contact between distant bases. No line crosses the figure.
  const {
    NEAR_SYMBOL_MAX_REACH,
    NEAR_SYMBOL_MIN_REACH,
    NEAR_WATSON_CRICK_REACH,
    SYMBOL_LINE_CLEARANCE,
    buildPartnerStrands,
    groupRemoteHelices,
    medianPairWidth,
    pairSymbols,
    placeStructurePair,
  } = require(path.join(outDir, "tertiaryPairs.js"));
  const listed = new Map(structurePairs.map((pair) => [`${pair[0]}-${pair[1]}`, pair[2]]));
  assert.ok(tertiary.every((stem) => listed.get(`${stem.from}-${stem.to}`) === stem.tertiary), "18S: every drawn structure pair is in the list, with its class");
  assert.deepEqual(
    bubble.stems.filter((stem) => stem.tertiary),
    tertiary,
    "18S: the same structure pairs are drawn in both sizes",
  );
  const marks = tertiary.filter((stem) => !stem.remote);
  const remote = tertiary.filter((stem) => stem.remote);
  assert.equal(tertiary.filter((stem) => stem.tertiary === "cWW").length, 50, "18S: every cis Watson-Crick pair is drawn");
  assert.equal(marks.filter((stem) => stem.tertiary === "cWW").length, 35, "18S: 35 Watson-Crick-edge pairs between neighbours");
  assert.equal(remote.length, 15, "18S: 15 Watson-Crick pairs of distant bases");
  assert.ok(remote.every((stem) => stem.tertiary === "cWW"), "18S: only Watson-Crick pairs get a partner strand");
  assert.equal(marks.filter((stem) => stem.tertiary !== "cWW").length, 57, "18S: 57 pairs drawn with edge symbols");
  assert.equal(structurePairs.length - tertiary.length, 56, "18S: 56 pairs of the list are not drawn");
  assert.equal(text.stems.length, 470 + 107);
  [[10, 1201], [12, 1199], [13, 1198], [14, 1197]].forEach(([from, to]) => {
    assert.ok(marks.some((stem) => stem.from === from && stem.to === to), `18S: pseudoknot pair ${from}-${to} is a pair line between neighbours`);
  });
  [text, bubble].forEach((layout) => {
    const point = (pos) => layout.nucleotides[pos - 1];
    const width = medianPairWidth(layout.stems, point);
    assert.ok(width > 0);
    layout.stems.filter((stem) => stem.tertiary).forEach((stem) => {
      const reach = Math.hypot(point(stem.from).x - point(stem.to).x, point(stem.from).y - point(stem.to).y) / width;
      if (stem.remote) {
        assert.ok(reach > NEAR_WATSON_CRICK_REACH, `18S: pair ${stem.from}-${stem.to} is far apart`);
      } else if (stem.tertiary === "cWW") {
        assert.ok(reach <= NEAR_WATSON_CRICK_REACH + 1e-6, `18S: pair ${stem.from}-${stem.to} is ${reach.toFixed(2)} pair widths long`);
      } else {
        assert.ok(reach >= NEAR_SYMBOL_MIN_REACH - 1e-6 && reach <= NEAR_SYMBOL_MAX_REACH + 1e-6, `18S: pair ${stem.from}-${stem.to} is ${reach.toFixed(2)} pair widths long`);
        // Nothing stands on the line that carries the symbols.
        const a = point(stem.from);
        const b = point(stem.to);
        layout.nucleotides.forEach((node) => {
          if (node.pos === stem.from || node.pos === stem.to) return;
          const t = Math.max(0, Math.min(1, ((node.x - a.x) * (b.x - a.x) + (node.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)));
          const gap = Math.hypot(node.x - (a.x + (b.x - a.x) * t), node.y - (a.y + (b.y - a.y) * t));
          assert.ok(gap >= width * SYMBOL_LINE_CLEARANCE - 1e-6, `18S: base ${node.pos} stands on the line of pair ${stem.from}-${stem.to}`);
        });
      }
    });
  });
  // Rules on their own.
  const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 50, y: 0 }, { x: 5, y: 1 }, { x: 17, y: 0 }];
  assert.equal(placeStructurePair("cWW", 1, 2, square, 10), "near");
  assert.equal(placeStructurePair("cWW", 1, 3, square, 10), "remote");
  assert.equal(placeStructurePair("tHS", 1, 3, square, 10), "hidden", "a lone contact between distant bases is not drawn");
  assert.equal(placeStructurePair("tHS", 1, 2, square, 10), "hidden", "a base on the line hides the pair");
  assert.equal(placeStructurePair("tHS", 2, 5, square, 10), "hidden", "no room for symbols");
  assert.equal(placeStructurePair("tHS", 1, 5, [square[0], square[1], square[2], { x: 5, y: 30 }, square[4]].map((p, i) => (i === 1 ? { x: 8, y: 30 } : p)), 10), "near");
  // The remote pairs form seven helices; the long one has seven pairs and skips 230 and 898.
  const helicesFar = groupRemoteHelices(text.stems);
  assert.deepEqual(helicesFar.map((group) => group.map((stem) => `${stem.from}-${stem.to}`).join(" ")), [
    "87-500",
    "229-899 231-897 232-896 233-895 234-894 235-893 236-892",
    "600-622 601-621",
    "656-1156",
    "666-1145 667-1144",
    "671-1161",
    "1085-1861",
  ]);
  // Partner strands, in the Bubble figure as drawn (bases spread) and in the Letter figure.
  const strandRadius = getBubbleRadius(bubble.nucleotides, helixStems(bubble.stems), DIAGRAM_BUBBLE_GAP);
  const strandSpread = spreadOverlappingBubbles(bubble.nucleotides, helixStems(bubble.stems), strandRadius, DIAGRAM_BUBBLE_GAP);
  const drawnBubble = bubble.nucleotides.map((node) => ({ ...node, ...strandSpread.get(node.pos) }));
  [
    ["Bubble", drawnBubble, bubble.stems, strandRadius, strandRadius * 0.7],
    ["Letter", text.nucleotides, text.stems, 9, 7],
  ].forEach(([style, nodes, stems, baseRadius, partnerRadius]) => {
    const point = (pos) => nodes[pos - 1];
    const offset = medianPairWidth(stems, point) * 0.66;
    const strands = buildPartnerStrands(stems, point, nodes, { offset, partnerRadius, baseRadius });
    assert.equal(strands.length, 14, `18S ${style}: two partner strands for each of the seven helices`);
    const copies = strands.flatMap((strand) => strand.partners);
    assert.equal(copies.length, 2 * 15 + 2, `18S ${style}: one copy for each base of a remote pair, and the two skipped bases`);
    copies.forEach((copy, index) => {
      const beside = point(copy.beside);
      assert.ok(Math.abs(Math.hypot(copy.x - beside.x, copy.y - beside.y) - offset) < 1e-6, `18S ${style}: copy of ${copy.pos} is one offset from base ${copy.beside}`);
      nodes.forEach((node) => {
        const gap = Math.hypot(node.x - copy.x, node.y - copy.y);
        assert.ok(gap >= baseRadius + partnerRadius, `18S ${style}: copy of ${copy.pos} beside ${copy.beside} overlaps base ${node.pos} (${gap.toFixed(1)})`);
      });
      copies.slice(index + 1).forEach((other) => {
        assert.ok(Math.hypot(other.x - copy.x, other.y - copy.y) >= partnerRadius * 2, `18S ${style}: copies of ${copy.pos} and ${other.pos} overlap`);
      });
    });
    const long = strands.find((strand) => strand.run[0] === 229);
    assert.deepEqual(long.run, [229, 230, 231, 232, 233, 234, 235, 236]);
    assert.deepEqual(long.partners.map((copy) => copy.pos), [899, 898, 897, 896, 895, 894, 893, 892]);
    assert.deepEqual(long.partners.map((copy) => Boolean(copy.stem)), [true, false, true, true, true, true, true, true], "the skipped base has a copy and no pair line");
    assert.deepEqual(long.numbers.map((number) => number.pos), [899, 892], "partner numbers at both ends");
    const back = strands.find((strand) => strand.run[0] === 892);
    assert.deepEqual(back.partners.map((copy) => copy.pos), [236, 235, 234, 233, 232, 231, 230, 229]);
    const single = strands.find((strand) => strand.run[0] === 87);
    assert.deepEqual([single.run, single.partners.map((copy) => copy.pos), single.numbers.map((number) => number.pos)], [[87], [500], [500]]);
    // Each number stands clear of the bases and of the copies.
    strands.forEach((strand) => strand.numbers.forEach((number) => {
      const half = String(number.pos).length * 3.1;
      const centre = number.anchor === "start" ? number.x + half : number.anchor === "end" ? number.x - half : number.x;
      nodes.forEach((node) => assert.ok(Math.hypot(node.x - centre, node.y - number.y) >= baseRadius + 5, `18S ${style}: partner number ${number.pos} is on base ${node.pos}`));
    }));
    assert.deepEqual(buildPartnerStrands(helixStems(stems), point, nodes, { offset, partnerRadius, baseRadius }), [], "no remote pairs, no partner strands");
  });
  // Leontis-Westhof symbols: circle for the Watson-Crick edge, square for Hoogsteen, triangle for sugar;
  // filled for cis; one symbol when both edges are the same, else one on each base's side.
  const left = { x: 0, y: 0 };
  const right = { x: 60, y: 0 };
  const corners = (symbol) => symbol.points.split(" ").map((corner) => corner.split(",").map(Number));
  assert.deepEqual(pairSymbols("cWW", left, right, 4), [{ shape: "circle", cx: 30, cy: 0, r: 4, filled: true }]);
  assert.deepEqual(pairSymbols("tWW", left, right, 4).map((symbol) => symbol.filled), [false]);
  const sheared = pairSymbols("tHS", left, right, 4);
  assert.deepEqual(sheared.map((symbol) => [symbol.shape, symbol.filled, corners(symbol).length]), [["polygon", false, 4], ["polygon", false, 3]]);
  assert.ok(Math.max(...corners(sheared[0]).map((corner) => corner[0])) < 30 && Math.min(...corners(sheared[1]).map((corner) => corner[0])) > 30, "the Hoogsteen square is on the first base's side, the sugar triangle on the second's");
  assert.deepEqual(pairSymbols("cSS", left, right, 4).map((symbol) => [symbol.shape, symbol.filled, corners(symbol).length]), [["polygon", true, 3]]);
  assert.deepEqual(pairSymbols("tWH", left, right, 4).map((symbol) => symbol.shape), ["circle", "polygon"]);
  const tilted = pairSymbols("tHH", left, { x: 0, y: 60 }, 4);
  assert.ok(corners(tilted[0]).every(([x, y]) => Math.abs(x) <= 4 && Math.abs(y - 30) <= 4), "a symbol turns with its pair");
  assert.match(diagram.structure, /^[.()]+$/, "18S: only nested pairs");
  assert.equal(text.nucleotides.map((node) => node.base).join(""), diagram.sequence);
  assert.equal(text.nucleotides.filter((node) => node.positionLabel).length, 188, "18S: ticks at 1, every tenth and the last position");

  assertIsPublishedDrawing("18S Letter style", text.nucleotides, diagram.coordinates, SNRNA_TEXT_SPACING);
  assert.deepEqual(text.evenRuns, [], "18S: the Letter size is the published drawing as it is");
  const evened18 = assertIsPublishedBubbleDrawing("18S Bubble style", bubble, diagram.coordinates, DIAGRAM_BUBBLE_SPACING);
  assert.deepEqual([bubble.evenRuns.length, evened18], [79, 263], "18S: 79 crowded runs, 263 bases, are drawn as even arcs");
  [text, bubble].forEach((layout) => {
    const xs = layout.nucleotides.map((node) => node.x);
    const ys = layout.nucleotides.map((node) => node.y);
    assert.ok(Math.min(...xs) >= 69 && Math.min(...ys) >= 69, "18S: figure keeps its margin");
    assert.ok(Math.abs(Math.min(...xs) - (layout.recommendedCanvasWidth - Math.max(...xs))) <= 1, "18S: figure is centred across");
    assert.ok(Math.abs(Math.min(...ys) - (layout.recommendedCanvasHeight - Math.max(...ys))) <= 1, "18S: figure is centred down");
  });

  // Bubble style: a readable circle per base, none overlapping, and no base far from its place.
  // As on the canvas, only the helix pairs size and hold the bubbles.
  const bubbleHelices = helixStems(bubble.stems);
  const radius = getBubbleRadius(bubble.nucleotides, bubbleHelices, DIAGRAM_BUBBLE_GAP);
  assert.ok(radius >= 12, `18S: bubble radius ${radius.toFixed(1)} is readable`);
  assert.equal(radius, getBubbleRadius(withoutPairs.nucleotides, withoutPairs.stems, DIAGRAM_BUBBLE_GAP), "18S: structure pairs leave the bubble size alone");
  const started = Date.now();
  const spread = spreadOverlappingBubbles(bubble.nucleotides, bubbleHelices, radius, DIAGRAM_BUBBLE_GAP);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 4000, `18S: bubbles are placed in ${elapsed} ms`);
  const drawn = bubble.nucleotides.map((node) => spread.get(node.pos));
  for (let left = 0; left < drawn.length; left += 1) {
    for (let right = left + 1; right < drawn.length; right += 1) {
      const dx = drawn[left].x - drawn[right].x;
      const dy = drawn[left].y - drawn[right].y;
      if (Math.abs(dx) < radius * 2 + DIAGRAM_BUBBLE_GAP && Math.abs(dy) < radius * 2 + DIAGRAM_BUBBLE_GAP) {
        assert.ok(Math.hypot(dx, dy) >= radius * 2 + DIAGRAM_BUBBLE_GAP - 0.6, `18S: bubbles ${left + 1} and ${right + 1} have no air between them`);
      }
    }
  }
  bubble.nucleotides.forEach((node, index) => {
    const moved = Math.hypot(node.x - drawn[index].x, node.y - drawn[index].y);
    assert.ok(moved <= DIAGRAM_BUBBLE_SPACING, `18S: base ${node.pos} is drawn ${moved.toFixed(1)} px from its published place`);
  });
  bubbleHelices.forEach((stem) => {
    [stem.from, stem.to].forEach((pos) => {
      const node = bubble.nucleotides[pos - 1];
      const point = spread.get(pos);
      assert.ok(node.x === point.x && node.y === point.y, `18S: paired base ${pos} is not moved`);
    });
  });

  // The reference is recognised, and the editor path gives the same figure.
  assert.equal(findReferencePreset(sequence), diagram.id);
  assert.equal(findReferencePreset(diagram.sequence.replace(/U/g, "T").split("")), diagram.id);
  const base = createDefaultProject();
  const remapped = remapProjectToTemplate({ ...base, sequence }, template);
  const synced = syncProjectToSequence(remapped, sequence, template);
  assert.equal(remapped.moleculeType, "rRNA");
  assert.equal(remapped.renderMode, "published_diagram_template");
  assert.equal(remapped.settings.theme, "bubble");
  assert.deepEqual(remapped.nucleotides.map((node) => [node.x, node.y]), bubble.nucleotides.map((node) => [node.x, node.y]));
  assert.deepEqual(synced.nucleotides.map((node) => [node.x, node.y]), remapped.nucleotides.map((node) => [node.x, node.y]), "18S: editing the sequence does not move the figure");
  assert.equal(remapped.settings.canvasWidth, bubble.recommendedCanvasWidth);
  assert.equal(remapped.settings.canvasHeight, bubble.recommendedCanvasHeight);
  const short = buildSnrnaLayout(diagram, sequence.slice(0, 500));
  assert.equal(short.nucleotides.length, 1869);
  assert.equal(short.warnings.length, 1, "18S: length mismatch is reported");
}

// --- 28S rRNA with 5.8S rRNA: the R2DT / RiboVision template of the human large subunit ---
{
  const { RRNA_28S_DIAGRAM, RRNA_28S_REFERENCE_SEQUENCE, RRNA_28S_PARTNER_5_8S_SEQUENCE } = require(path.join(outDir, "rrna28sDiagram.js"));
  const { buildSnrnaLayout, getDiagramChains, PUBLISHED_DIAGRAMS } = require(path.join(outDir, "snrna.js"));
  const { usesPublishedDiagram, findReferencePreset } = require(path.join(outDir, "templates.js"));
  const { getStructureLabel } = require(path.join(outDir, "projectTitle.js"));
  const { STRAND_JUMP_STEPS, findStrandJumps, placeJumpNotes, jumpNoteCentre } = require(path.join(outDir, "strandJumps.js"));

  const diagram = RRNA_28S_DIAGRAM;
  const template = getTemplateById("rrna_28s_secondary_structure", BUILTIN_TEMPLATES);
  assert.ok(template, "28S: preset is offered");
  assert.equal(template.moleculeType, "rRNA");
  assert.equal(template.name, "rRNA 28S Secondary Structure (with 5.8S)");
  assert.ok(usesPublishedDiagram(diagram.id), "28S: uses a published diagram");
  assert.equal(getStructureLabel(template), "28S and 5.8S rRNA");
  assert.equal(RRNA_28S_PARTNER_5_8S_SEQUENCE.length, 157, "28S: NR_003285.3 (5.8S) has 157 nt");
  assert.equal(RRNA_28S_REFERENCE_SEQUENCE.length, 5070, "28S: NR_003287.4 has 5,070 nt");
  assert.equal(diagram.sequence, RRNA_28S_PARTNER_5_8S_SEQUENCE + RRNA_28S_REFERENCE_SEQUENCE, "28S: 5.8S first, then 28S");
  assert.equal(diagram.sequence.length, 5227);
  assert.equal(diagram.structure.length, 5227);
  assert.equal(diagram.coordinates.length, 5227);
  assert.match(diagram.sequence, /^[ACGU]+$/);
  assert.deepEqual(
    diagram.chains.map((chain) => [chain.name, chain.accession, chain.length]),
    [["5.8S", "NR_003285.3", 157], ["28S", "NR_003287.4", 5070]],
  );
  diagram.chains.forEach((chain) => assert.match(chain.rnacentral, /^URS[0-9A-F]{10}$/));
  assert.ok(diagram.source, "28S: names the publication of the template");
  assert.equal(diagram.structurePairs, undefined, "28S: the template pairs only");
  assert.equal(findReferencePreset(diagram.sequence.split("")), diagram.id, "28S: the two reference sequences together are recognised");
  // The 157-nt 5.8S here is the 153-nt sequence of the 5.8S preset with one more base in front and three behind.
  const { RRNA_5_8S_REFERENCE_SEQUENCE } = require(path.join(outDir, "rrna5_8s.js"));
  assert.equal(RRNA_28S_PARTNER_5_8S_SEQUENCE, `C${RRNA_5_8S_REFERENCE_SEQUENCE}CUU`);

  // The two template files kept in docs/reference: pairs (bpseq) and positions (traveler).
  const bpseq = fs
    .readFileSync(path.join(root, "docs/reference/r2dt-HS_LSU_3D-human-28S-5_8S.bpseq"), "utf8")
    .split("\n")
    .filter((line) => /^\d/.test(line))
    .map((line) => line.trim().split(/\s+/));
  const points = [
    ...fs
      .readFileSync(path.join(root, "docs/reference/r2dt-HS_LSU_3D-human-28S-5_8S.tr"), "utf8")
      .matchAll(/<point x="([-\d.]+)" y="([-\d.]+)" b="(\w)"\/>/g),
  ];
  assert.equal(bpseq.length, 5227, "28S: template lists 5,227 positions");
  assert.equal(points.length, 5227, "28S: template draws 5,227 positions");
  assert.equal(bpseq.map((row) => row[1]).join(""), diagram.sequence, "28S: the template sequence is the two reference sequences, with no difference");
  assert.equal(points.map((point) => point[3]).join(""), diagram.sequence, "28S: both template files hold one sequence");
  diagram.coordinates.forEach(([x, y], index) => {
    assert.ok(Math.abs(x - Number(points[index][1])) <= 0.0051, `28S: x of position ${index + 1} is the template's`);
    assert.ok(Math.abs(y - Number(points[index][2])) <= 0.0051, `28S: y of position ${index + 1} is the template's`);
  });
  const templatePairs = bpseq.filter((row) => Number(row[2]) > Number(row[0])).map((row) => `${row[0]}-${row[2]}`);
  bpseq.forEach((row) => {
    if (row[2] !== "0") {
      assert.equal(bpseq[Number(row[2]) - 1][2], row[0], `28S: template pair of ${row[0]} is mutual`);
    }
  });

  const sequence = diagram.sequence.split("");
  const text = buildSnrnaLayout(diagram, sequence);
  const bubble = buildSnrnaLayout(diagram, sequence, DIAGRAM_BUBBLE_SPACING);
  assert.equal(text.warnings.length, 0);
  assert.deepEqual(text.stems.map((stem) => `${stem.from}-${stem.to}`).sort(), [...templatePairs].sort(), "28S: pairs drawn are the template's");
  assert.equal(text.stems.length, 1553, "28S: 1,553 pairs");
  assert.equal(text.stems.filter((stem) => stem.pairStatus === "wobble").length, 139, "28S: 139 G-U pairs");
  assert.equal(text.stems.filter((stem) => stem.pairStatus === "custom").length, 0, "28S: every pair is Watson-Crick or G-U");
  assert.equal(text.stems.filter((stem) => stem.from <= 157 && stem.to > 157).length, 38, "28S: 38 pairs join 5.8S and 28S");
  assert.ok(text.stems.every((stem) => !stem.tertiary && !stem.remote));

  // Two chains: each base knows its chain and its number there, and each chain is numbered from 1.
  const chains = getDiagramChains(diagram);
  assert.equal(chains.length, 5227);
  [text, bubble].forEach((layout) => {
    layout.nucleotides.forEach((node, index) => {
      const expected = index < 157 ? ["5.8S", index + 1, 157] : ["28S", index - 156, 5070];
      assert.equal(node.pos, index + 1);
      assert.equal(node.chain, expected[0], `28S: chain of position ${index + 1}`);
      assert.equal(node.chainPosition, expected[1], `28S: number of position ${index + 1} in its chain`);
      assert.equal(node.sequenceIndex, index + 1);
      assert.equal(node.status, "present");
      const tick = expected[1] === 1 || expected[1] % 10 === 0 || expected[1] === expected[2];
      assert.equal(node.positionLabel, tick ? String(expected[1]) : undefined, `28S: number shown at position ${index + 1}`);
    });
  });
  assert.equal(text.nucleotides[156].positionLabel, "157", "28S: the last base of 5.8S is numbered");
  assert.equal(text.nucleotides[157].positionLabel, "1", "28S: 28S starts at 1");
  assert.equal(text.nucleotides[5226].positionLabel, "5070");
  // No other preset has chains.
  PUBLISHED_DIAGRAMS.filter((entry) => entry.id !== diagram.id).forEach((entry) => {
    assert.equal(getDiagramChains(entry), undefined, `${entry.label}: one chain`);
    const layout = buildSnrnaLayout(entry, entry.sequence.split(""));
    assert.ok(layout.nucleotides.every((node) => node.chain === undefined && node.chainPosition === undefined && node.strandJump === undefined), `${entry.label}: no chain and no strand jump`);
  });

  // Strand jumps: six places where the published drawing sets a part apart. No backbone line is drawn there.
  const jumps = text.nucleotides.filter((node) => node.strandJump);
  assert.deepEqual(jumps.map((node) => [node.chain, node.chainPosition]), [["28S", 113], ["28S", 159], ["28S", 1339], ["28S", 1516], ["28S", 4734], ["28S", 4964]]);
  assert.deepEqual(bubble.nucleotides.filter((node) => node.strandJump).map((node) => node.pos), jumps.map((node) => node.pos));
  assert.ok(!text.nucleotides[156].strandJump, "28S: the end of 5.8S is an end, not a jump");
  [text, bubble].forEach((layout, which) => {
    const spacing = which === 0 ? 24 : DIAGRAM_BUBBLE_SPACING;
    for (let index = 0; index + 1 < layout.nucleotides.length; index += 1) {
      const [a, b] = [layout.nucleotides[index], layout.nucleotides[index + 1]];
      if (a.chain !== b.chain) continue;
      const steps = Math.hypot(a.x - b.x, a.y - b.y) / spacing;
      assert.equal(steps > STRAND_JUMP_STEPS, Boolean(a.strandJump), `28S: step ${a.pos}-${b.pos} is ${steps.toFixed(1)} steps`);
      if (!a.strandJump) assert.ok(steps < 8, `28S: backbone step ${a.pos}-${b.pos} is ${steps.toFixed(1)} steps long`);
    }
  });
  assert.deepEqual(findStrandJumps([[0, 0], [1, 0], [30, 0], [31, 0]], 1), [1]);
  assert.deepEqual(findStrandJumps([[0, 0], [1, 0], [30, 0], [31, 0]], 1, (index) => index !== 1), [], "two chains are not joined by a jump");
  assert.deepEqual(findStrandJumps([[0, 0], [12, 0]], 1), [], "twelve steps is not yet a jump");

  // Bubble style: paired bases and uncrowded runs at their published places, crowded runs on even arcs.
  assert.deepEqual(text.evenRuns, [], "28S: the Letter size is the published drawing as it is");
  const evened28 = assertIsPublishedBubbleDrawing("28S Bubble style", bubble, diagram.coordinates, DIAGRAM_BUBBLE_SPACING);
  assert.deepEqual([bubble.evenRuns.length, evened28], [196, 430], "28S: 196 crowded runs, 430 bases, are drawn as even arcs");
  // A readable circle per base, none overlapping, and no base far from its place.
  const radius = getBubbleRadius(bubble.nucleotides, bubble.stems, DIAGRAM_BUBBLE_GAP);
  assert.ok(radius >= 12, `28S: bubble radius ${radius.toFixed(1)} is readable`);
  const started = Date.now();
  const spread = spreadOverlappingBubbles(bubble.nucleotides, bubble.stems, radius, DIAGRAM_BUBBLE_GAP);
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 6000, `28S: bubbles are placed in ${elapsed} ms`);
  const drawn = bubble.nucleotides.map((node) => ({ ...node, ...spread.get(node.pos) }));
  const byColumn = [...drawn].sort((left, right) => left.x - right.x);
  for (let left = 0; left < byColumn.length; left += 1) {
    for (let right = left + 1; right < byColumn.length && byColumn[right].x - byColumn[left].x < radius * 2 + DIAGRAM_BUBBLE_GAP; right += 1) {
      const distance = Math.hypot(byColumn[left].x - byColumn[right].x, byColumn[left].y - byColumn[right].y);
      assert.ok(distance >= radius * 2 + DIAGRAM_BUBBLE_GAP - 0.6, `28S: bubbles ${byColumn[left].pos} and ${byColumn[right].pos} have no air between them (${distance.toFixed(1)})`);
    }
  }
  bubble.nucleotides.forEach((node, index) => {
    const moved = Math.hypot(node.x - drawn[index].x, node.y - drawn[index].y);
    assert.ok(moved <= DIAGRAM_BUBBLE_SPACING, `28S: base ${node.pos} is drawn ${moved.toFixed(1)} px from its published place`);
  });
  [text, bubble].forEach((layout) => {
    const xs = layout.nucleotides.map((node) => node.x);
    const ys = layout.nucleotides.map((node) => node.y);
    assert.ok(Math.abs(Math.min(...xs.slice(0, 5227)) - (layout.recommendedCanvasWidth - xs.reduce((a, b) => Math.max(a, b)))) <= 1, "28S: figure is centred across");
    assert.ok(Math.abs(ys.reduce((a, b) => Math.min(a, b)) - (layout.recommendedCanvasHeight - ys.reduce((a, b) => Math.max(a, b)))) <= 1, "28S: figure is centred down");
  });

  // The notes at the jumps: "to N" at the base before, "from N" at the base after, clear of every base and of each other.
  [
    ["Bubble", drawn, radius],
    ["Letter", text.nucleotides, 9],
  ].forEach(([style, nodes, baseRadius]) => {
    const ends = nodes.flatMap((node, index) =>
      node.strandJump
        ? [{
            from: { pos: node.pos, label: String(node.chainPosition), point: node, neighbour: nodes[index - 1] },
            to: { pos: nodes[index + 1].pos, label: String(nodes[index + 1].chainPosition), point: nodes[index + 1], neighbour: nodes[index + 2] },
          }]
        : [],
    );
    const notes = placeJumpNotes(ends, nodes, { baseRadius, characterWidth: 5.6 });
    assert.deepEqual(
      notes.map((note) => `${note.pos}: ${note.text}`),
      ["270: to 114", "271: from 113", "316: to 160", "317: from 159", "1496: to 1340", "1497: from 1339", "1673: to 1517", "1674: from 1516", "4891: to 4735", "4892: from 4734", "5121: to 4965", "5122: from 4964"],
      `28S ${style}: both ends of every jump name the base the strand continues with`,
    );
    const centres = notes.map((note) => ({ ...jumpNoteCentre(note, 5.6), half: (note.text.length * 5.6) / 2, pos: note.pos }));
    centres.forEach((centre, index) => {
      const base = nodes[centre.pos - 1];
      assert.ok(Math.hypot(centre.x - base.x, centre.y - base.y) <= baseRadius + 16 + centre.half + 1, `28S ${style}: the note of ${centre.pos} stands at its base`);
      [-1, 0, 1].forEach((share) => {
        const probe = { x: centre.x + centre.half * share, y: centre.y };
        nodes.forEach((node) => {
          if (Math.abs(node.x - probe.x) < 40 && Math.abs(node.y - probe.y) < 40) {
            assert.ok(Math.hypot(node.x - probe.x, node.y - probe.y) >= baseRadius + 7, `28S ${style}: the note of ${centre.pos} is on base ${node.pos}`);
          }
        });
      });
      centres.slice(index + 1).forEach((other) => {
        assert.ok(Math.abs(other.y - centre.y) >= 13 || Math.abs(other.x - centre.x) >= other.half + centre.half, `28S ${style}: the notes of ${centre.pos} and ${other.pos} overlap`);
      });
    });
    notes.forEach((note) => {
      const base = nodes[note.pos - 1];
      assert.ok(Math.abs(Math.hypot(note.tick.x1 - base.x, note.tick.y1 - base.y) - (baseRadius + 2)) < 1e-6, "the tick starts at the edge of the base");
    });
  });

  // One chain entered alone is drawn as that chain; the other shows its reference sequence.
  const only28 = RRNA_28S_REFERENCE_SEQUENCE.split("");
  only28[9] = "m";
  const alone = buildSnrnaLayout(diagram, only28);
  assert.equal(alone.warnings.length, 1);
  assert.match(alone.warnings[0], /drawn as 28S\. 5\.8S shows its reference sequence \(NR_003285\.3\)\./);
  assert.deepEqual(alone.stems.map((stem) => [stem.from, stem.to]), text.stems.map((stem) => [stem.from, stem.to]));
  alone.nucleotides.forEach((node, index) => {
    assert.equal(node.x, text.nucleotides[index].x);
    assert.equal(node.y, text.nucleotides[index].y);
    assert.equal(node.sequenceIndex, index < 157 ? undefined : index - 156, `28S alone: sequence place of position ${index + 1}`);
    assert.equal(node.status, index < 157 ? "inferred" : "present");
    assert.equal(node.originalToken, index < 157 ? diagram.sequence[index] : only28[index - 157]);
  });
  assert.equal(alone.nucleotides[166].originalToken, "m", "28S alone: position 10 of the entered sequence is position 10 of 28S");
  const only58 = buildSnrnaLayout(diagram, RRNA_28S_PARTNER_5_8S_SEQUENCE.split(""));
  assert.match(only58.warnings[0], /drawn as 5\.8S\. 28S shows its reference sequence \(NR_003287\.4\)\./);
  assert.equal(only58.nucleotides[0].sequenceIndex, 1);
  assert.equal(only58.nucleotides[157].sequenceIndex, undefined);
  // Editing a base of the chain that is shown from its reference leaves the entered sequence alone.
  const { projectReducer } = require(path.join(outDir, "projectReducer.js"));
  const { createDefaultProject } = require(path.join(outDir, "defaultProject.js"));
  const project = { ...createDefaultProject(), templateId: diagram.id, sequence: only28, nucleotides: alone.nucleotides, stems: alone.stems };
  const editedReference = projectReducer(project, { type: "update_nucleotide", pos: 10, key: "base", value: "A" });
  assert.deepEqual(editedReference.sequence, only28, "28S alone: a 5.8S base is not part of the sequence");
  assert.equal(editedReference.nucleotides[9].base, "A");
  const editedEntered = projectReducer(project, { type: "update_nucleotide", pos: 158, key: "base", value: "A" });
  assert.equal(editedEntered.sequence[0], "A", "28S alone: the first base of 28S is the first of the sequence");
  assert.deepEqual(editedEntered.sequence.slice(1), only28.slice(1));
  const neither = buildSnrnaLayout(diagram, "ACGU".split(""));
  assert.match(neither.warnings[0], /5\.8S \(157 nt\) followed by 28S \(5,070 nt\)/);
  assert.ok(neither.nucleotides.every((node) => node.status === "inferred" && node.sequenceIndex === undefined));
  assert.equal(neither.nucleotides.map((node) => node.base).join(""), diagram.sequence);
}

// --- Even arcs for crowded unpaired runs (Bubble style of the published diagrams) ---
{
  const { arcBetween, closestDistance, evenCrowdedRuns } = require(path.join(outDir, "evenLoops.js"));
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // An arc: every chord the same, from one end to the other, on the side asked for.
  [[1, 30, 20], [2, 30, 55.6], [7, 32, 75], [12, 30, 40]].forEach(([count, chord, span]) => {
    [1, -1].forEach((side) => {
      const from = { x: 10, y: 5 };
      const to = { x: 10 + span, y: 5 };
      const arc = arcBetween(from, to, count, chord, side);
      assert.equal(arc.length, count);
      const line = [from, ...arc, to];
      line.slice(1).forEach((point, index) => {
        assert.ok(Math.abs(far(point, line[index]) - chord) < 1e-6, `arc of ${count}: chord ${index} is ${far(point, line[index]).toFixed(3)}`);
      });
      // On screen y grows downward: side 1 is to the left of the direction of travel, which is down here.
      assert.ok(arc.every((point) => (point.y - 5) * side > 0), `arc of ${count} lies on side ${side}`);
    });
  });
  assert.equal(arcBetween({ x: 0, y: 0 }, { x: 60, y: 0 }, 1, 30, 1), null, "two ends two steps apart leave no room for an arc of one");
  assert.equal(arcBetween({ x: 0, y: 0 }, { x: 0, y: 0 }, 2, 30, 1), null);
  assert.equal(closestDistance([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 100, y: 0 }, { x: 1, y: 0 }], [true, true, true, false]), 5);
  assert.equal(closestDistance([{ x: 0, y: 0 }], [true]), Infinity);

  // A helix with a bulge drawn too close to the strand: the bulge becomes the tip of an even triangle.
  const helix = [
    { x: 0, y: 0 }, { x: 0, y: 30 }, { x: 8, y: 45 }, { x: 0, y: 60 }, { x: 0, y: 90 },
    { x: 70, y: 90 }, { x: 70, y: 60 }, { x: 70, y: 30 }, { x: 70, y: 0 },
  ];
  const helixPaired = [true, true, false, true, true, true, true, true, true];
  const evened = evenCrowdedRuns(helix, helixPaired, 30, 28);
  assert.deepEqual(evened.redrawn, [[2, 2]]);
  assert.ok(Math.abs(far(evened.points[2], helix[1]) - 30) < 1e-6 && Math.abs(far(evened.points[2], helix[3]) - 30) < 1e-6, "the bulge is one step from both neighbours");
  assert.ok(evened.points[2].x > 8, "the bulge stays on the side the drawing has it on");
  helix.forEach((point, index) => {
    if (index !== 2) assert.deepEqual(evened.points[index], point, `paired base ${index} is not moved`);
  });
  assert.deepEqual(helix[2], { x: 8, y: 45 }, "the input is not changed");
  // Not crowded: nothing is drawn again.
  const roomy = helix.map((point, index) => (index === 2 ? { x: 26, y: 45 } : point));
  assert.deepEqual(evenCrowdedRuns(roomy, helixPaired, 30, 28), { points: roomy, redrawn: [] });
  // A broken strand, or a run at the end of the molecule, keeps its positions.
  assert.deepEqual(evenCrowdedRuns(helix, helixPaired, 30, 28, (index) => index !== 2).redrawn, []);
  assert.deepEqual(evenCrowdedRuns(helix.slice(2), helixPaired.slice(2), 30, 28).redrawn, []);
  // An arc that would run into another base is not drawn, and neither is one the figure turns down.
  const blocked = [...helix, { x: 27, y: 45 }];
  assert.deepEqual(evenCrowdedRuns(blocked, [...helixPaired, true], 30, 28).redrawn, []);
  assert.deepEqual(evenCrowdedRuns(helix, helixPaired, 30, 28, undefined, () => false).redrawn, []);
}

// --- Bubbles are spread the same way with and without the neighbour grid ------
{
  const { PUBLISHED_DIAGRAMS, buildSnrnaLayout } = require(path.join(outDir, "snrna.js"));
  const same = (name, nodes, stems, radius) => {
    const fast = spreadOverlappingBubbles(nodes, stems, radius);
    const slow = spreadOverlappingBubbles(nodes, stems, radius, undefined, { exhaustive: true });
    let moved = 0;
    nodes.forEach((node) => {
      const a = fast.get(node.pos);
      const b = slow.get(node.pos);
      assert.ok(a.x === b.x && a.y === b.y, `${name}: base ${node.pos} is placed the same way by both searches`);
      moved += a.x !== node.x || a.y !== node.y ? 1 : 0;
    });
    return moved;
  };
  PUBLISHED_DIAGRAMS.filter((diagram) => diagram.sequence.length < 400).forEach((diagram) => {
    [DIAGRAM_BUBBLE_SPACING, 22].forEach((spacing) => {
      const layout = buildSnrnaLayout(diagram, diagram.sequence.split(""), spacing);
      [getBubbleRadius(layout.nucleotides, layout.stems), 14].forEach((radius) => {
        same(`${diagram.label} at ${spacing}`, layout.nucleotides, layout.stems, radius);
      });
    });
  });
  // The first 420 positions of 18S, with their pairs: crowded enough to move many bases.
  const eighteen = PUBLISHED_DIAGRAMS.find((diagram) => diagram.id === "rrna_18s_secondary_structure");
  const part = buildSnrnaLayout(eighteen, eighteen.sequence.split(""), 22);
  const nodes = part.nucleotides.slice(0, 420);
  const stems = helixStems(part.stems).filter((stem) => stem.from <= 420 && stem.to <= 420);
  assert.ok(same("18S positions 1-420", nodes, stems, 14) >= 100, "18S positions 1-420: the comparison moves many bases");
  // Scattered points with no pairs: every base may move, and some start on top of each other.
  let seed = 7;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const crowd = Array.from({ length: 260 }, (_, index) => ({
    pos: index + 1,
    base: "A",
    x: Math.round(200 + random() * 420),
    y: Math.round(200 + random() * 420),
    visible: true,
  }));
  crowd[11].x = crowd[10].x;
  crowd[11].y = crowd[10].y;
  assert.ok(
    same("scattered points", crowd, [{ from: 1, to: 2 }, { from: 40, to: 90 }], 12) >= 200,
    "scattered points: the comparison moves most bases",
  );
}

// --- PDF and AI export: a vector page with the text kept as text -------------
{
  const { svgMarkupToPdf, parseColor } = require(path.join(outDir, "exportPdf.js"));
  const latin1 = (bytes) => Buffer.from(bytes).toString("latin1");
  for (const file of fs.readdirSync(path.join(root, "docs")).filter((name) => name.endsWith(".svg"))) {
    const markup = fs.readFileSync(path.join(root, "docs", file), "utf8");
    const result = svgMarkupToPdf(markup, { title: file });
    const pdf = latin1(result.bytes);
    assert.ok(pdf.startsWith("%PDF-1.4\n"), `${file}: a PDF file`);
    assert.deepEqual(result.skipped, {}, `${file}: every element of the figure is drawn`);
    assert.deepEqual(result.unsupportedCharacters, [], `${file}: every character has a glyph`);
    // The page is the figure, one SVG unit to one point.
    const [, , width, height] = /viewBox="([^"]+)"/.exec(markup)[1].split(/\s+/).map(Number);
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf);
    assert.ok(Math.abs(Number(box[1]) - width) < 0.01 && Math.abs(Number(box[2]) - height) < 0.01, `${file}: page size`);
    // The cross-reference table points at every object, and the stream is as long as it says.
    const startxref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(pdf)[1]);
    assert.ok(pdf.slice(startxref).startsWith("xref\n"), `${file}: startxref`);
    const offsets = [...pdf.slice(startxref).matchAll(/(\d{10}) 00000 n /g)].map((match) => Number(match[1]));
    offsets.forEach((offset, index) => {
      assert.ok(pdf.slice(offset).startsWith(`${index + 1} 0 obj\n`), `${file}: object ${index + 1} is at its offset`);
    });
    const stream = /\/Length (\d+) >>\nstream\n([\s\S]*?)endstream/.exec(pdf);
    assert.equal(stream[2].length, Number(stream[1]), `${file}: stream length`);
    // Every text element and every shape of the figure is on the page.
    const count = (pattern, text) => (text.match(pattern) ?? []).length;
    assert.equal(count(/^q BT /gm, stream[2]), count(/<text[\s>]/g, markup), `${file}: one text object per text element`);
    assert.equal(
      count(/ (?:B|f|S) Q$/gm, stream[2]),
      count(/<(?:circle|line|polyline|polygon)[\s>]/g, markup) + count(/<rect[\s>]/g, markup) - count(/<(?:circle|rect)[^>]*fill="(?:transparent|none)"(?![^>]*stroke="(?!transparent|none))[^>]*>/g, markup),
      `${file}: one path per visible shape`,
    );
    // Bases are written one by one, in the same number as the sequence shown.
    if (file === "trna-phe-bubble.svg") {
      assert.ok(pdf.includes("/BaseFont /ArialMT") && pdf.includes("/BaseFont /Arial-BoldMT") && pdf.includes("/BaseFont /Symbol"));
      assert.ok(!pdf.includes("/FontFile"), "the fonts are named, not embedded, so Illustrator keeps the text editable");
      // Pseudouridine is the Psi of the Symbol font (code 0x59), not a question mark.
      assert.equal(count(/\/F3 [\d.]+ Tf [^\n]*?\(Y\) Tj/g, stream[2]), count(/>Ψ/g, markup), "every Ψ is written with Symbol");
      assert.equal(count(/\(\?\) Tj/g, stream[2]), 0);
      // Superscripts stay raised: the digit of m2G is smaller and above the baseline of the m.
      const raised = /\/F2 ([\d.]+) Tf 1 0 0 -1 [\d.]+ ([\d.]+) Tm \(m\) Tj \/F2 ([\d.]+) Tf 1 0 0 -1 [\d.]+ ([\d.]+) Tm \(2\) Tj/.exec(stream[2]);
      assert.ok(raised && Number(raised[3]) < Number(raised[1]) && Number(raised[4]) < Number(raised[2]), "m2G keeps its raised digit");
    }
  }
  // What the converter cannot draw is reported, never dropped silently.
  const odd = svgMarkupToPdf('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><path d="M0 0L10 10"/><text x="5" y="20">中 A&amp;B</text></svg>');
  assert.deepEqual(odd.skipped, { path: 1 });
  assert.deepEqual(odd.unsupportedCharacters, ["中"]);
  assert.ok(latin1(odd.bytes).includes("(? A&B) Tj"), "an unknown character is written as a question mark, entities are decoded");
  assert.deepEqual(parseColor("#fff"), { rgb: [1, 1, 1], alpha: 1 });
  assert.deepEqual(parseColor("rgba(255, 0, 0, 0.5)"), { rgb: [1, 0, 0], alpha: 0.5 });
  assert.equal(parseColor("transparent"), null);
  assert.equal(parseColor("none"), null);
}

// --- Figure styles: Bubble (the default) and Letter (plain letters) ---------
{
  const { parseProjectFile, serializeProject } = require(path.join(outDir, "projectIO.js"));
  const base = createDefaultProject();
  const withTheme = (theme) => serializeProject({ ...base, settings: { ...base.settings, theme } });

  assert.equal(base.settings.theme, "bubble", "a new figure starts in the Bubble style");
  for (const [saved, opened] of [
    ["bubble", "bubble"],
    ["letter", "letter"],
    // The plain-letter style was called Publication, and before that Light.
    ["publication", "letter"],
    ["light", "letter"],
    ["something-else", "bubble"],
  ]) {
    const result = parseProjectFile(withTheme(saved));
    assert.deepEqual(result.errors, [], `a file saved as "${saved}" opens`);
    assert.equal(result.project.settings.theme, opened, `a file saved as "${saved}" opens as ${opened}`);
  }
}

// --- Human mitochondrial tRNAs: drawn by their published position numbers ----
{
  const { buildTrnaCloverleafLayout, matchMtTrnaReference, mtTrnaSequenceText } = require(
    path.join(outDir, "mtTrna.js"),
  );
  const { MT_TRNA_REFERENCES } = require(path.join(outDir, "mtTrnaReferences.js"));
  const trnaTemplate = getTemplateById("trna_classic", BUILTIN_TEMPLATES);

  assert.equal(MT_TRNA_REFERENCES.length, 22, "the 22 tRNAs of human mitochondrial DNA");

  const pairsOf = (structure) => {
    const open = [];
    const pairs = new Set();
    [...structure].forEach((mark, index) => {
      if (mark === "(") {
        open.push(index);
      } else if (mark === ")") {
        pairs.add(`${open.pop()}-${index}`);
      }
    });
    return pairs;
  };
  const difference = (left, right, labels) =>
    [...left]
      .filter((pair) => !right.has(pair))
      .map((pair) => pair.split("-").map((index) => labels[Number(index)]).join("-"))
      .sort();

  // Pairs that the published sources do not agree on. Everything else must match exactly.
  const versusTrnaDb = {
    // tRNAdb closes the T loop with one more pair; the numbering has 54 and 60 in the loop.
    "mt-tRNA-Pro": { drawnOnly: [], sourceOnly: ["54-60"] },
    // The numbering gives a six-pair anticodon stem (27a-43a) and D-stem pair 13-22;
    // tRNAdb aligns the D stem one base earlier.
    "mt-tRNA-Ser(UCN)": { drawnOnly: ["13-22", "27a-43a"], sourceOnly: ["9-26"] },
  };
  const versusRnacentral = {
    // The Rfam model counts A5·G68, U50·U64 and U51·U63, drawn here as dashed rows.
    "mt-tRNA-Met": { drawnOnly: [], sourceOnly: ["5-68", "50-64", "51-63"] },
    "mt-tRNA-Ser(UCN)": { drawnOnly: ["13-22", "27a-43a"], sourceOnly: ["9-26"] },
  };
  const agreed = { drawnOnly: [], sourceOnly: [] };

  for (const reference of MT_TRNA_REFERENCES) {
    const name = reference.id;
    assert.equal(reference.labels.length, reference.sequence.length, `${name}: one number per base`);
    assert.equal(reference.residues.length, reference.sequence.length, `${name}: one residue per base`);
    assert.equal(new Set(reference.labels).size, reference.labels.length, `${name}: numbers are unique`);
    assert.ok(reference.sequence.endsWith("CCA"), `${name}: mature sequence ends in CCA`);
    assert.equal(reference.tRNAdb.structure.length, reference.sequence.length);

    const plain = parseSequenceInput(mtTrnaSequenceText(reference, false));
    const modified = parseSequenceInput(mtTrnaSequenceText(reference, true));
    assert.equal(plain.join(""), reference.sequence);
    assert.equal(modified.length, reference.sequence.length, `${name}: modified residues parse one per base`);
    assert.equal(
      parseSequenceWithModifications(modified).map((token) => token.base).join(""),
      reference.sequence,
      `${name}: every modified residue has the parent base of the reference`,
    );

    for (const tokens of [plain, modified, plain.slice(0, -3)]) {
      const match = matchMtTrnaReference(tokens);
      assert.equal(match?.reference.id, name, `${name}: recognised`);
      assert.deepEqual(match.differences, []);
      assert.deepEqual(match.labels, reference.labels.slice(0, tokens.length));
    }

    const layout = buildTrnaCloverleafLayout(modified);
    const nodes = layout.mappedPositions;
    assert.equal(layout.mtReference?.id, name);
    assert.equal(layout.renderMode, "published_numbering");
    assert.deepEqual(layout.warnings, [], `${name}: no warnings`);
    assert.deepEqual(layout.unassignedExtraBases, [], `${name}: every base is drawn`);
    assert.equal(nodes.length, reference.sequence.length);
    assert.deepEqual(nodes.map((node) => node.positionLabel), reference.labels, `${name}: 5' to 3' order and numbers`);
    assert.deepEqual(nodes.map((node) => node.sequenceIndex), nodes.map((_, index) => index + 1));
    assert.equal(
      nodes.filter((node) => node.modification).length,
      reference.residues.filter((residue) => !/^[ACGU]$/.test(residue)).length,
      `${name}: published modifications are kept`,
    );

    // One bubble per base needs room: no two bases closer than a bubble, no gap in the backbone.
    nodes.forEach((node, index) => {
      nodes.slice(index + 1).forEach((other) => {
        const distance = Math.hypot(node.x - other.x, node.y - other.y);
        assert.ok(distance >= 36, `${name}: ${node.positionLabel} and ${other.positionLabel} are ${distance.toFixed(1)} apart`);
      });
      const next = nodes[index + 1];
      if (next) {
        const step = Math.hypot(node.x - next.x, node.y - next.y);
        assert.ok(step <= 90, `${name}: backbone step ${node.positionLabel} to ${next.positionLabel} is ${step.toFixed(0)}`);
      }
    });

    // Pair lines against the two published structures.
    const byPos = new Map(nodes.map((node) => [node.pos, node]));
    const drawn = new Set(
      layout.stems
        .filter((stem) => stem.pairStatus !== "mismatch")
        .map((stem) => `${byPos.get(stem.from).sequenceIndex - 1}-${byPos.get(stem.to).sequenceIndex - 1}`),
    );
    layout.stems.forEach((stem) => {
      assert.equal(stem.style === "dashed", stem.pairStatus === "mismatch", `${name}: only facing bases that cannot pair are dashed`);
    });
    const compare = (source, expected, label) => {
      const published = pairsOf(source);
      assert.deepEqual(difference(drawn, published, reference.labels), [...expected.drawnOnly].sort(), `${name}: pairs drawn but not in ${label}`);
      assert.deepEqual(difference(published, drawn, reference.labels), [...expected.sourceOnly].sort(), `${name}: pairs of ${label} not drawn`);
    };
    compare(reference.tRNAdb.structure, versusTrnaDb[name] ?? agreed, "tRNAdb");
    if (reference.rnacentral) {
      compare(reference.rnacentral.structure, versusRnacentral[name] ?? agreed, "RNAcentral");
    } else {
      assert.equal(name, "mt-tRNA-Ser(AGY)", "only mt-tRNA-Ser(AGY) has no RNAcentral diagram");
    }

    // In the editor: the tRNA preset recognises it, and the figure fits its canvas.
    const project = syncProjectToSequence(createDefaultProject(), modified, trnaTemplate);
    assert.equal(project.renderMode, "published_numbering");
    assert.equal(project.nucleotides.length, reference.sequence.length);
    project.nucleotides.forEach((node) => {
      assert.ok(node.x > 40 && node.x < project.settings.canvasWidth - 40, `${name}: inside the canvas`);
      assert.ok(node.y > 40 && node.y < project.settings.canvasHeight - 40, `${name}: inside the canvas`);
    });
  }

  const reference = (name) => MT_TRNA_REFERENCES.find((entry) => entry.id === name);
  const draw = (name) => buildTrnaCloverleafLayout(parseSequenceInput(mtTrnaSequenceText(reference(name), true)));
  const node = (layout, label) => layout.mappedPositions.find((entry) => entry.positionLabel === label);

  // mt-tRNA-Ser(AGY) has no D arm: one strand joins the acceptor stem to the anticodon stem.
  const serAgy = draw("mt-tRNA-Ser(AGY)");
  assert.deepEqual(
    serAgy.mappedPositions.slice(7, 12).map((entry) => entry.positionLabel),
    ["9", "23", "24", "25", "26"],
  );
  ["9", "23", "24", "25", "26"].forEach((label) => {
    assert.equal(node(serAgy, label).x, node(serAgy, "7").x, `Ser(AGY) ${label} continues the acceptor column`);
    assert.ok(!serAgy.stems.some((stem) => stem.from === node(serAgy, label).pos || stem.to === node(serAgy, label).pos));
  });
  // Without a D arm the anticodon stem stands straight under the acceptor stem.
  assert.equal(node(serAgy, "27").x, node(serAgy, "7").x);
  assert.equal(node(serAgy, "43").x, node(serAgy, "66").x);

  // The T stem follows the acceptor stem closely in every one of the 22.
  for (const entry of MT_TRNA_REFERENCES) {
    const layout = draw(entry.id);
    const gap = Math.hypot(node(layout, "66").x - node(layout, "65").x, node(layout, "66").y - node(layout, "65").y);
    assert.ok(gap < 62, `${entry.id}: 65 is ${gap.toFixed(0)} from 66`);
  }

  // mt-tRNA-Ser(UCN): six anticodon-stem pairs, 27a-43a next to the junction.
  const serUcn = draw("mt-tRNA-Ser(UCN)");
  assert.equal(node(serUcn, "27a").y, node(serUcn, "43a").y);
  assert.equal(node(serUcn, "27").y - node(serUcn, "27a").y, 40);
  assert.equal(node(serUcn, "31").y - node(serUcn, "27a").y, 200);
  assert.ok(serUcn.stems.some((stem) => stem.from === node(serUcn, "27a").pos && stem.to === node(serUcn, "43a").pos));
  assert.equal(node(serUcn, "8"), undefined);

  // A stem one pair short (mt-tRNA-Phe has no 53 and 61): the loop closes on 52-62.
  const phe = draw("mt-tRNA-Phe");
  const pheLoop = ["54", "55", "56", "57", "58", "59", "60"].map((label) => node(phe, label));
  assert.ok(pheLoop.every((entry) => entry.x > node(phe, "52").x), "T loop lies beyond its closing pair");
  assert.ok(Math.abs(Math.hypot(pheLoop[0].x - node(phe, "52").x, pheLoop[0].y - node(phe, "52").y) - 40) < 2);

  // Loops of 3 (mt-tRNA-Thr T loop) and 9 bases (mt-tRNA-Lys T loop, with 53i and 60i).
  const lys = draw("mt-tRNA-Lys");
  assert.deepEqual(
    lys.mappedPositions.filter((entry) => entry.x > node(lys, "53").x && entry.y > 300 && entry.y < 520).length,
    9,
  );
  assert.equal(node(lys, "34").modification, "tm5s2U");
  assert.equal(node(draw("mt-tRNA-Met"), "34").modification, "f5C");
  assert.equal(node(draw("mt-tRNA-Leu(UUR)"), "34").modification, "tm5U");

  // mt-tRNA-His: G at -1, above position 1; the gene (no G-1, no CCA) is the same tRNA.
  const his = draw("mt-tRNA-His");
  assert.equal(his.mappedPositions[0].positionLabel, "-1");
  assert.equal(node(his, "-1").x, node(his, "1").x);
  assert.ok(node(his, "-1").y < node(his, "1").y);
  const hisGene = matchMtTrnaReference(reference("mt-tRNA-His").sequence.slice(1, -3).split(""));
  assert.equal(hisGene.reference.id, "mt-tRNA-His");
  assert.equal(hisGene.labels[0], "1");
  assert.equal(hisGene.labels.at(-1), "73");
  assert.deepEqual(buildTrnaCloverleafLayout(reference("mt-tRNA-His").sequence.slice(1, -3).split("")).warnings, [
    "missing CCA tail",
  ]);

  // A variant keeps the frame of its reference (m.3243A>G is A14G of mt-tRNA-Leu(UUR)).
  const leu = reference("mt-tRNA-Leu(UUR)");
  const variant = leu.sequence.split("");
  assert.equal(variant[13], "A");
  variant[13] = "G";
  const variantLayout = buildTrnaCloverleafLayout(variant);
  assert.equal(variantLayout.mtReference.id, "mt-tRNA-Leu(UUR)");
  assert.equal(node(variantLayout, "14").base, "G");
  assert.match(variantLayout.warnings[0], /^Position 14 differs from the mt-tRNA-Leu\(UUR\) reference/);
  assert.deepEqual(
    variantLayout.mappedPositions.map((entry) => [entry.x, entry.y]),
    buildTrnaCloverleafLayout(leu.sequence.split("")).mappedPositions.map((entry) => [entry.x, entry.y]),
  );

  // DNA letters are read as RNA; unrelated tRNAs are left to the general frame.
  assert.equal(matchMtTrnaReference(leu.sequence.replace(/U/g, "T").split("")).reference.id, "mt-tRNA-Leu(UUR)");
  const cytosolic = "GCCGAAAUAGCUCAGUUGGGAGAGCGUUAGACUGAAGAUCUAAAGGUCCCUGGUUCGAUCCCGGGUUUCGGCACCA".split("");
  assert.equal(matchMtTrnaReference(cytosolic), undefined);
  assert.equal(buildTrnaCloverleafLayout(cytosolic).mtReference, undefined);
  assert.deepEqual(
    buildTrnaCloverleafLayout(cytosolic).mappedPositions,
    buildSprinzlTRnaLayout(cytosolic).mappedPositions,
    "a cytosolic tRNA is drawn as before",
  );
}

console.log("structure layout tests passed");
