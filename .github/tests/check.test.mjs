// @ts-check
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { createCopy, runCheck } from "./helpers.mjs";

const ROOT_PLUGIN = "plugins/ae/plugin.json";
const PACKAGE_JSON = "package.json";
const CHANGELOG = "CHANGELOG.md";
const README = "README.md";
const AGENTS = "AGENTS.md";
const CLAUDE_PLUGIN = "plugins/ae/.claude-plugin/plugin.json";
const CLAUDE_MARKET = ".claude-plugin/marketplace.json";
const CODEX_MARKET = ".agents/plugins/marketplace.json";
const SKILLS_DIR = "plugins/ae/skills";
const SKILLS_GLOB = "plugins/ae/skills/**/*.md";
const PLAN_DIR = "plugins/ae/skills/plan";
const IMPLEMENT_DIR = "plugins/ae/skills/implement";
const RESEARCH_DIR = "plugins/ae/skills/research";
const REVIEW_DIR = "plugins/ae/skills/review";
const COMMIT_DIR = "plugins/ae/skills/commit";
const PR_DIR = "plugins/ae/skills/pr";
const ATLASSIAN_DIR = "plugins/ae/skills/atlassian";
const AUDIT_DIR = "plugins/ae/skills/audit";
const PR_COMMENTS_DIR = "plugins/ae/skills/pr-comments";
const DEBUG_DIR = "plugins/ae/skills/debug";
const FIX_DIR = "plugins/ae/skills/fix";
const HANDOFF_DIR = "plugins/ae/skills/handoff";
const DELEGATION_DIR = "plugins/ae/skills/delegation";
const STYLE_DIR = "plugins/ae/skills/writing-style";
const STANDARDS_DIR = "plugins/ae/skills/engineering-standards";
const SCRATCH_DIR = "plugins/ae/skills/scratch";
const PLAN_SKILL = "plugins/ae/skills/plan/SKILL.md";
const IMPLEMENT_SKILL = "plugins/ae/skills/implement/SKILL.md";
const RESEARCH_SKILL = "plugins/ae/skills/research/SKILL.md";
const REVIEW_SKILL = "plugins/ae/skills/review/SKILL.md";
const COMMIT_SKILL = "plugins/ae/skills/commit/SKILL.md";
const PR_SKILL = "plugins/ae/skills/pr/SKILL.md";
const ATLASSIAN_SKILL = "plugins/ae/skills/atlassian/SKILL.md";
const AUDIT_SKILL = "plugins/ae/skills/audit/SKILL.md";
const PR_COMMENTS_SKILL = "plugins/ae/skills/pr-comments/SKILL.md";
const DEBUG_SKILL = "plugins/ae/skills/debug/SKILL.md";
const FIX_SKILL = "plugins/ae/skills/fix/SKILL.md";
const HANDOFF_SKILL = "plugins/ae/skills/handoff/SKILL.md";
const INSTALL_DIR = "plugins/ae/skills/install-agents";
const INSTALL_SKILL = "plugins/ae/skills/install-agents/SKILL.md";
const INSTALL_SH = "plugins/ae/skills/install-agents/scripts/install.sh";
const INSTALL_PS1 = "plugins/ae/skills/install-agents/scripts/install.ps1";
const DELEGATION_SKILL = "plugins/ae/skills/delegation/SKILL.md";
const STYLE_SKILL = "plugins/ae/skills/writing-style/SKILL.md";
const STANDARDS_SKILL = "plugins/ae/skills/engineering-standards/SKILL.md";
const SCRATCH_SKILL = "plugins/ae/skills/scratch/SKILL.md";
const PLAN_README = "plugins/ae/skills/plan/README.md";
const IMPLEMENT_README = "plugins/ae/skills/implement/README.md";
const PLAN_DOC = "plugins/ae/skills/plan/workflows/documentation.md";
const HANDOVER_DOC = "plugins/ae/skills/plan/workflows/implementation-handover.md";
const STACKS_DOC = "plugins/ae/skills/review/references/stacks.md";
const EXEC_DOC = "plugins/ae/skills/implement/workflows/implementation-execution.md";
const STORAGE_PLAN = "plugins/ae/skills/plan/references/document-storage.md";
const STORAGE_IMPLEMENT = "plugins/ae/skills/implement/references/document-storage.md";
const LEDGER_PLAN = "plugins/ae/skills/plan/references/ledger.md";
const LEDGER_IMPLEMENT = "plugins/ae/skills/implement/references/ledger.md";
const TEMPLATES_DIR = "plugins/ae/skills/plan/templates";
const PLAN_TEMPLATE = "plugins/ae/skills/plan/templates/implementation-plan.md";
const ADR_TEMPLATE = "plugins/ae/skills/plan/templates/adr.md";
const EXTRA_TEMPLATE = "plugins/ae/skills/plan/templates/extra.md";
const RESEARCH_BRIEF = "plugins/ae/skills/research/templates/context-brief.md";
const EXTRA_JSON = "plugins/ae/skills/plan/extra.json";
const IGNORED_JSON = "node_modules/x.json";
const TEST_NOTE = ".github/tests/x.md";
const AE_JSON = ".ae/x.json";
const AE_NOTE = ".ae/x.md";
const AGENT_DIR = "plugins/ae/agents";
const CLAUDE_AGENT_EXPLORER = "plugins/ae/agents/explorer.md";
const CLAUDE_AGENT_REVIEWER = "plugins/ae/agents/reviewer.md";
const GHOST_ROSTER_ROW = "| `ae:ghost2` | Nothing | No |";
const PHANTOM_ROSTER_ROW = "| `ae:phantom` | Nothing | No |";
const EXPLORER_ROSTER_ROW_START = "| `ae:explorer` |";
const CODEX_AGENT_EXPLORER = "plugins/ae/agents/explorer.toml";
const CODEX_AGENT_REVIEWER = "plugins/ae/agents/reviewer.toml";
const CODEX_AGENT_ORPHAN = "plugins/ae/agents/scout.toml";
const REASON_NO_CLAUDE_AGENTS = "no Claude agent files found";
const MISSING_CLAUDE_AGENT_DESCRIPTION = "is missing a required key: description";
const CLAUDE_AGENT_NAME_MISMATCH = "name does not match the file name";
const CODEX_AGENT_STALE = "differs from its Markdown source, run node .github/scripts/build-agents.mjs";
const CODEX_AGENT_ORPHANED = "has no Markdown source of the same name";
const UNKNOWN_EFFORT = "has an effort Codex cannot map: huge";
const LITERAL_DELIMITER = "body contains ''', which a TOML literal string cannot hold";

const TEMPLATE_FILES = [
  PLAN_TEMPLATE,
  ADR_TEMPLATE,
  `${TEMPLATES_DIR}/architecture-assessment.md`,
  `${TEMPLATES_DIR}/architecture-findings.md`,
  `${TEMPLATES_DIR}/drift-report.md`,
  `${TEMPLATES_DIR}/impact-report.md`,
  `${TEMPLATES_DIR}/discovery-state.md`,
];
const STORAGE_LINK_FILES = [PLAN_DOC, HANDOVER_DOC, EXEC_DOC];
const WRONG_STATUS_TEMPLATES = [
  [62, "architecture-assessment.md"],
  [63, "architecture-findings.md"],
  [64, "drift-report.md"],
  [65, "impact-report.md"],
  [66, "discovery-state.md"],
];

const BAD_JSON = "{\n";
const WRONG_VERSION = "9.9.9";
const WRONG_NAME = "other";
const MARKETPLACE_NAME = "amplifiedengineer";
const OLD_NAME_TEXT = "Engineering Architect";
const STATUS_DRAFT = "Status: draft";
const STATUS_WRONG = "Status: wrong";
const ANSWER_HEADING = "## Answer";
const STORAGE_LINK_TEXT = "document-storage.md";
const STORAGE_LINK_TARGET = "references/document-storage.md";
const STOP_RULE_TEXT = "stop and return the question to the plan skill";
const STATUS_GATE_TEXT = "run only documents whose Status is approved";
const FENCE = "```";

const INVALID_JSON = "invalid JSON";
const MISSING_FILE = "missing file";
const MISSING_NAME = "missing name";
const NAME_MISMATCH = "name mismatch with";
const VERSION_MISMATCH = "version mismatch with";
const BROKEN_LINK = "broken link";
const OLD_NAME = "old skill name";
const NO_FILES = "no files match";
const UNEXPECTED_STATUS = "unexpected Status line";
const UNKNOWN_TEMPLATE = "unknown template";
const DESCRIPTION_MISMATCH = `description differs from ${ROOT_PLUGIN}`;
const WRONG_DESCRIPTION = "Something else.";
const UNEXPECTED_FOLDER = "unexpected skill folder";
const NOT_FIRST_ANSWER = `first section is not ${ANSWER_HEADING}`;
const MISSING_STORAGE_LINK = `missing link to ${STORAGE_LINK_TARGET}`;
const MISSING_STOP_RULE = "missing stop rule";
const MISSING_STACKS_LINK = "missing link to references/stacks.md";
const MISSING_STACK_OFFER = "missing the offer to review the whole stack";
const MISSING_STATUS_GATE = "missing status gate";
const README_MISSING = "README missing";
const DIFFERS = "differs from";
const NAME_MISMATCH_ROOT = `${NAME_MISMATCH} ${ROOT_PLUGIN}`;
const VERSION_MISMATCH_ROOT = `${VERSION_MISMATCH} ${ROOT_PLUGIN}`;
const NAME_MISMATCH_CLAUDE_MARKET = `${NAME_MISMATCH} ${CLAUDE_MARKET}`;
const README_MISSING_INSTALL = `${README_MISSING} ae@${MARKETPLACE_NAME}`;

const CHECK_TYPOGRAPHY = 18;
const FORBIDDEN_CHARACTER_REASON =
  "dash or curly quote, use a comma, colon, parentheses or a straight quote";
const TYPOGRAPHY_ROWS = [
  [146, "em dash", "\u2014", "notes/x.md"],
  [147, "en dash", "\u2013", "notes/x.mjs"],
  [148, "left single quote", "\u2018", "notes/x.yml"],
  [149, "right single quote", "\u2019", "notes/x.sh"],
  [150, "left double quote", "\u201C", "notes/x.toml"],
  [151, "right double quote", "\u201D", "notes/x.ps1"],
];
const UNSCANNED_NOTE = "notes/x.txt";
const SECOND_LINE_NOTE = "notes/second.md";
// Editing an agent Markdown file also leaves its generated TOML file stale.
const LINKED_FILES_WITH_BROKEN_LINK = [
  [153, README, []],
  [154, AGENTS, []],
  [155, CLAUDE_AGENT_EXPLORER, [fail(12, CODEX_AGENT_EXPLORER, CODEX_AGENT_STALE)]],
];
const MISSING_LINK_TEXT = "[x](references/missing.md)";
const MISSING_LINK_TARGET = "references/missing.md";

const EXIT_CLEAN = 0;
const EXIT_FAILED = 1;

const EXPECTED_CASE_IDS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 22, 23, 24, 25, 26,
  28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
  50, 51, 52, 53, 54, 55, 56, 57, 60, 61, 62, 63, 64, 65, 66, 67, 69, 70, 71, 73, 75, 76,
  86, 87, 94, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 112, 113, 114, 115, 116,
  117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 129, 130, 131, 132, 133, 134, 135, 136, 137, 138,
  139,
  140,
  141,
  142,
  143,
  144,
  145,
  146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156,
];

const registeredIds = [];

function fail(check, file, reason) {
  return `FAIL check=${check} file=${file}: ${reason}`;
}

function missing(check, files) {
  return files.map((file) => fail(check, file, MISSING_FILE));
}

function defineCase(spec) {
  registeredIds.push(spec.id);
  test(`case ${spec.id}: ${spec.fault}`, (t) => {
    // Arrange
    const copy = createCopy(t);
    spec.apply(copy);

    // Act
    const result = runCheck(copy.root);

    // Assert
    assert.deepEqual(result.lines, spec.lines);
    assert.equal(result.code, spec.lines.length === 0 ? EXIT_CLEAN : EXIT_FAILED);
  });
}

const invalidJsonRows = [
  {
    id: 2,
    file: ROOT_PLUGIN,
    lines: [
      fail(1, ROOT_PLUGIN, INVALID_JSON),
      fail(2, ROOT_PLUGIN, MISSING_NAME),
      fail(7, README, MISSING_NAME),
    ],
  },
  {
    id: 45,
    file: CLAUDE_MARKET,
    lines: [
      fail(1, CLAUDE_MARKET, INVALID_JSON),
      fail(2, CLAUDE_MARKET, NAME_MISMATCH_ROOT),
      fail(2, CODEX_MARKET, NAME_MISMATCH_CLAUDE_MARKET),
      fail(7, README, MISSING_NAME),
    ],
  },
  {
    id: 54,
    file: CLAUDE_PLUGIN,
    lines: [
      fail(1, CLAUDE_PLUGIN, INVALID_JSON),
      fail(2, CLAUDE_PLUGIN, NAME_MISMATCH_ROOT),
      fail(2, CLAUDE_PLUGIN, VERSION_MISMATCH_ROOT),
    ],
  },
  {
    id: 55,
    file: CODEX_MARKET,
    lines: [
      fail(1, CODEX_MARKET, INVALID_JSON),
      fail(2, CODEX_MARKET, NAME_MISMATCH_ROOT),
      fail(2, CODEX_MARKET, NAME_MISMATCH_CLAUDE_MARKET),
    ],
  },
  { id: 56, file: EXTRA_JSON, lines: [fail(1, EXTRA_JSON, INVALID_JSON)] },
];

for (const row of invalidJsonRows) {
  defineCase({
    id: row.id,
    fault: `${row.file} content is {`,
    apply: (copy) => copy.write(row.file, BAD_JSON),
    lines: row.lines,
  });
}

const nameMismatchCases = [
  {
    id: 5,
    fault: "claude plugin.json name -> other",
    apply: (copy) => copy.editJson(CLAUDE_PLUGIN, (json) => (json.name = WRONG_NAME)),
    lines: [fail(2, CLAUDE_PLUGIN, NAME_MISMATCH_ROOT)],
  },
  {
    id: 6,
    fault: "claude marketplace.json plugin entry name -> other",
    apply: (copy) => copy.editJson(CLAUDE_MARKET, (json) => (json.plugins[0].name = WRONG_NAME)),
    lines: [fail(2, CLAUDE_MARKET, NAME_MISMATCH_ROOT)],
  },
  {
    id: 7,
    fault: "codex marketplace.json plugin entry name -> other",
    apply: (copy) => copy.editJson(CODEX_MARKET, (json) => (json.plugins[0].name = WRONG_NAME)),
    lines: [fail(2, CODEX_MARKET, NAME_MISMATCH_ROOT)],
  },
  {
    id: 8,
    fault: "root plugin.json name -> other",
    apply: (copy) => copy.editJson(ROOT_PLUGIN, (json) => (json.name = WRONG_NAME)),
    lines: [
      fail(2, CLAUDE_PLUGIN, NAME_MISMATCH_ROOT),
      fail(2, CLAUDE_MARKET, NAME_MISMATCH_ROOT),
      fail(2, CODEX_MARKET, NAME_MISMATCH_ROOT),
      fail(7, README, `${README_MISSING} ${WRONG_NAME}@${MARKETPLACE_NAME}`),
    ],
  },
  {
    id: 87,
    fault: "codex marketplace.json marketplace name -> other",
    apply: (copy) => copy.editJson(CODEX_MARKET, (json) => (json.name = WRONG_NAME)),
    lines: [fail(2, CODEX_MARKET, NAME_MISMATCH_CLAUDE_MARKET)],
  },
];

for (const spec of nameMismatchCases) defineCase(spec);

const descriptionRows = [
  { id: 142, file: CLAUDE_PLUGIN, place: "description", edit: (json) => (json.description = WRONG_DESCRIPTION) },
  {
    id: 143,
    file: CLAUDE_MARKET,
    place: "metadata.description",
    edit: (json) => (json.metadata.description = WRONG_DESCRIPTION),
  },
  { id: 144, file: CLAUDE_MARKET, place: "plugin entry without a description", edit: (json) => delete json.plugins[0].description },
];

for (const row of descriptionRows) {
  defineCase({
    id: row.id,
    fault: `${row.file} ${row.place} differs from the root manifest`,
    apply: (copy) => copy.editJson(row.file, row.edit),
    lines: [fail(17, row.file, DESCRIPTION_MISMATCH)],
  });
}

const dropStatusLines = (copy, file) =>
  copy.dropLines(file, (line) => line.startsWith("Status: "));

const statusRows = [
  {
    id: 32,
    fault: "implementation-plan.md Status: draft -> approved",
    file: PLAN_TEMPLATE,
    apply: (copy) => copy.replace(PLAN_TEMPLATE, /^Status: draft$/m, "Status: approved"),
  },
  {
    id: 33,
    fault: "add templates/extra.md containing Status: draft",
    file: EXTRA_TEMPLATE,
    reason: UNKNOWN_TEMPLATE,
    apply: (copy) => copy.write(EXTRA_TEMPLATE, `${STATUS_DRAFT}\n`),
  },
  {
    id: 47,
    fault: "delete the Status line from templates/adr.md",
    file: ADR_TEMPLATE,
    apply: (copy) => dropStatusLines(copy, ADR_TEMPLATE),
  },
  ...WRONG_STATUS_TEMPLATES.map(([id, name]) => ({
    id,
    fault: `${name} Status line -> ${STATUS_WRONG}`,
    file: `${TEMPLATES_DIR}/${name}`,
    apply: (copy) =>
      copy.replace(`${TEMPLATES_DIR}/${name}`, /^Status: .*$/m, STATUS_WRONG),
  })),
  {
    id: 71,
    fault: "append an extra Status: draft line to implementation-plan.md",
    file: PLAN_TEMPLATE,
    apply: (copy) => copy.append(PLAN_TEMPLATE, STATUS_DRAFT),
  },
  {
    id: 76,
    fault: "move the Status line of implementation-plan.md to the end",
    file: PLAN_TEMPLATE,
    apply: (copy) => {
      dropStatusLines(copy, PLAN_TEMPLATE);
      copy.append(PLAN_TEMPLATE, STATUS_DRAFT);
    },
  },
];

for (const row of statusRows) {
  defineCase({
    id: row.id,
    fault: row.fault,
    apply: row.apply,
    lines: [fail(9, row.file, row.reason ?? UNEXPECTED_STATUS)],
  });
}

const brokenLinkRows = [
  {
    id: 9,
    file: PLAN_DOC,
    text: "[x](../references/missing.md)",
    reportedAs: "../references/missing.md",
  },
  {
    id: 10,
    file: PLAN_SKILL,
    text: "`references/missing.md`",
    reportedAs: "references/missing.md",
  },
  { id: 11, file: PLAN_DOC, text: "[licence](LICENSE)", reportedAs: "LICENSE" },
  {
    id: 46,
    file: PLAN_SKILL,
    text: "`templates/missing.md`",
    reportedAs: "templates/missing.md",
  },
  {
    id: 50,
    file: PLAN_SKILL,
    text: "`workflows/missing.md`",
    reportedAs: "workflows/missing.md",
  },
  { id: 51, file: PLAN_SKILL, text: "`examples/missing.md`", reportedAs: "examples/missing.md" },
  { id: 52, file: PLAN_SKILL, text: "`agents/missing.yaml`", reportedAs: "agents/missing.yaml" },
  { id: 53, file: PLAN_DOC, text: "`../missing.md`", reportedAs: "../missing.md" },
  {
    id: 67,
    file: PLAN_SKILL,
    text: "[x](references/missing.md#section)",
    reportedAs: "references/missing.md",
  },
];

for (const row of brokenLinkRows) {
  defineCase({
    id: row.id,
    fault: `append ${row.text.replaceAll("\n", " ")} to ${row.file}`,
    apply: (copy) => copy.append(row.file, row.text),
    lines: [fail(3, row.file, `${BROKEN_LINK} ${row.reportedAs}`)],
  });
}

defineCase({
  id: 69,
  fault: "a broken link inside a fenced code block in plan SKILL.md is not flagged",
  apply: (copy) => copy.append(PLAN_SKILL, `${FENCE}\n[x](references/missing.md)\n${FENCE}`),
  lines: [],
});

const oldNameRows = [
  { id: 13, file: IMPLEMENT_README, text: OLD_NAME_TEXT, reportedAs: OLD_NAME_TEXT },
  {
    id: 42,
    file: IMPLEMENT_README,
    text: "engineering-architect",
    reportedAs: "engineering-architect",
  },
  {
    id: 43,
    file: PLAN_README,
    text: "ENGINEERING-IMPLEMENTATION",
    reportedAs: "ENGINEERING-IMPLEMENTATION",
  },
  { id: 44, file: README, text: "engineering context", reportedAs: "engineering context" },
  { id: 73, file: AGENTS, text: "engineering-context", reportedAs: "engineering-context" },
  { id: 100, file: README, text: "the planner", reportedAs: "planner" },
  { id: 101, file: README, text: "the Implementer", reportedAs: "Implementer" },
  { id: 102, file: README, text: "$researcher", reportedAs: "researcher" },
  { id: 141, file: README, text: "the pull-request skill", reportedAs: "pull-request" },
];

for (const row of oldNameRows) {
  defineCase({
    id: row.id,
    fault: `append '${row.text}' to ${row.file}`,
    apply: (copy) => copy.append(row.file, row.text),
    lines: [fail(4, row.file, `${OLD_NAME} ${row.reportedAs}`)],
  });
}

const removeRows = [
  { id: 4, path: CODEX_MARKET, lines: missing(2, [CODEX_MARKET]) },
  {
    id: 22,
    path: ROOT_PLUGIN,
    lines: [...missing(2, [ROOT_PLUGIN]), fail(7, README, MISSING_NAME)],
  },
  { id: 23, path: CLAUDE_PLUGIN, lines: missing(2, [CLAUDE_PLUGIN]) },
  {
    id: 24,
    path: CLAUDE_MARKET,
    lines: [...missing(2, [CLAUDE_MARKET]), fail(7, README, MISSING_NAME)],
  },
  { id: 25, path: README, lines: missing(7, [README]) },
  {
    id: 29,
    path: STORAGE_IMPLEMENT,
    lines: [
      fail(3, EXEC_DOC, `${BROKEN_LINK} ../${STORAGE_LINK_TARGET}`),
      ...missing(8, [STORAGE_IMPLEMENT]),
    ],
  },
  {
    id: 30,
    path: STORAGE_PLAN,
    lines: [
      fail(3, PLAN_SKILL, `${BROKEN_LINK} ${STORAGE_LINK_TARGET}`),
      fail(3, PLAN_DOC, `${BROKEN_LINK} ../${STORAGE_LINK_TARGET}`),
      fail(3, HANDOVER_DOC, `${BROKEN_LINK} ../${STORAGE_LINK_TARGET}`),
      fail(3, AGENTS, `${BROKEN_LINK} ${STORAGE_PLAN}`),
      ...missing(8, [STORAGE_PLAN]),
    ],
  },
  { id: 39, path: EXEC_DOC, lines: [...missing(16, [EXEC_DOC]), ...missing(10, [EXEC_DOC])] },
  {
    id: 41,
    path: RESEARCH_BRIEF,
    lines: [
      fail(3, RESEARCH_SKILL, `${BROKEN_LINK} templates/context-brief.md`),
      ...missing(6, [RESEARCH_BRIEF]),
    ],
  },
  { id: 57, path: PLAN_SKILL, lines: missing(5, [PLAN_SKILL]) },
  {
    id: 60,
    path: PLAN_DOC,
    lines: [
      fail(3, PLAN_SKILL, `${BROKEN_LINK} workflows/documentation.md`),
      ...missing(16, [PLAN_DOC]),
    ],
  },
  {
    id: 61,
    path: HANDOVER_DOC,
    lines: [
      fail(3, PLAN_SKILL, `${BROKEN_LINK} workflows/implementation-handover.md`),
      ...missing(16, [HANDOVER_DOC]),
    ],
  },
];

for (const row of removeRows) {
  defineCase({
    id: row.id,
    fault: `remove ${row.path}`,
    apply: (copy) => copy.remove(row.path),
    lines: row.lines,
  });
}

const dropRows = [
  {
    id: 34,
    file: PLAN_DOC,
    text: STORAGE_LINK_TEXT,
    line: fail(16, PLAN_DOC, MISSING_STORAGE_LINK),
  },
  {
    id: 35,
    file: HANDOVER_DOC,
    text: STORAGE_LINK_TEXT,
    line: fail(16, HANDOVER_DOC, MISSING_STORAGE_LINK),
  },
  {
    id: 36,
    file: EXEC_DOC,
    text: STORAGE_LINK_TEXT,
    line: fail(16, EXEC_DOC, MISSING_STORAGE_LINK),
  },
  { id: 37, file: EXEC_DOC, text: STOP_RULE_TEXT, line: fail(10, EXEC_DOC, MISSING_STOP_RULE) },
  { id: 38, file: EXEC_DOC, text: STATUS_GATE_TEXT, line: fail(10, EXEC_DOC, MISSING_STATUS_GATE) },
];

for (const row of dropRows) {
  defineCase({
    id: row.id,
    fault: `delete lines containing '${row.text}' from ${row.file}`,
    apply: (copy) => copy.dropLines(row.file, (line) => line.includes(row.text)),
    lines: [row.line],
  });
}

defineCase({ id: 1, fault: "no fault, clean tree baseline", apply: () => {}, lines: [] });

defineCase({
  id: 116,
  fault: "a link pattern inside inline code in review SKILL.md",
  apply: (copy) => copy.append(REVIEW_SKILL, "\n`def first[T](items: list[T]) -> T:`\n"),
  lines: [],
});

defineCase({
  id: 117,
  fault: "a link and a backticked path inside a fenced code block in review SKILL.md",
  apply: (copy) =>
    copy.append(REVIEW_SKILL, "\n```md\n[x](references/missing.md)\n`references/missing.md`\n```\n"),
  lines: [],
});

defineCase({
  id: 118,
  fault: "a fenced block with a broken link, then a broken link outside it in review SKILL.md",
  apply: (copy) =>
    copy.append(
      REVIEW_SKILL,
      "\n```md\n[x](references/fenced.md)\n```\n[x](references/missing.md)\n",
    ),
  lines: [fail(3, REVIEW_SKILL, `${BROKEN_LINK} references/missing.md`)],
});

defineCase({
  id: 3,
  fault: "claude plugin.json version -> 9.9.9",
  apply: (copy) => copy.editJson(CLAUDE_PLUGIN, (json) => (json.version = WRONG_VERSION)),
  lines: [fail(2, CLAUDE_PLUGIN, VERSION_MISMATCH_ROOT)],
});

defineCase({
  id: 12,
  fault: "append ignorable links to documentation.md",
  apply: (copy) => {
    for (const text of [
      "[x](docs/ae/plans/x.md)",
      "[x](.ae/plans/x.md)",
      "`docs/ae/plans/x.md`",
      "`.ae/plans/x.md`",
      "[x](../SKILL.md#section)",
      "`references/<name>.md`",
      "[x](#anchor)",
      "[x](https://example.com)",
    ]) {
      copy.append(PLAN_DOC, text);
    }
  },
  lines: [],
});

defineCase({
  id: 14,
  fault: "plan SKILL.md name: plan -> name: planner",
  apply: (copy) => copy.replace(PLAN_SKILL, /^name: plan$/m, "name: planner"),
  lines: [
    fail(4, PLAN_SKILL, `${OLD_NAME} planner`),
    fail(5, PLAN_SKILL, "name planner does not match folder"),
  ],
});

defineCase({
  id: 15,
  fault: "add skills/scratch/SKILL.md",
  apply: (copy) => copy.write(SCRATCH_SKILL, "---\nname: scratch\n---\n"),
  lines: [fail(5, SCRATCH_DIR, UNEXPECTED_FOLDER)],
});

defineCase({
  id: 16,
  fault: "remove skills/research",
  apply: (copy) => copy.remove(RESEARCH_DIR),
  lines: [...missing(5, [RESEARCH_DIR]), ...missing(6, [RESEARCH_BRIEF])],
});

defineCase({
  id: 103,
  fault: "remove skills/review",
  apply: (copy) => copy.remove(REVIEW_DIR),
  lines: [...missing(5, [REVIEW_DIR]), ...missing(14, [STACKS_DOC])],
});

defineCase({
  id: 104,
  fault: "delete the name: line from review SKILL.md",
  apply: (copy) => copy.dropLines(REVIEW_SKILL, (line) => line.startsWith("name:")),
  lines: [fail(5, REVIEW_SKILL, MISSING_NAME)],
});

defineCase({
  id: 105,
  fault: "review SKILL.md name review -> reviewer",
  apply: (copy) => copy.replace(REVIEW_SKILL, /^name: review$/m, "name: reviewer"),
  lines: [fail(5, REVIEW_SKILL, "name reviewer does not match folder")],
});

defineCase({
  id: 112,
  fault: "remove skills/writing-style",
  apply: (copy) => copy.remove(STYLE_DIR),
  lines: missing(5, [STYLE_DIR]),
});

defineCase({
  id: 113,
  fault: "remove skills/engineering-standards",
  apply: (copy) => copy.remove(STANDARDS_DIR),
  lines: missing(5, [STANDARDS_DIR]),
});

defineCase({
  id: 114,
  fault: "writing-style SKILL.md name writing-style -> style",
  apply: (copy) => copy.replace(STYLE_SKILL, /^name: writing-style$/m, "name: style"),
  lines: [fail(5, STYLE_SKILL, "name style does not match folder")],
});

defineCase({
  id: 115,
  fault: "engineering-standards SKILL.md name engineering-standards -> standards",
  apply: (copy) => copy.replace(STANDARDS_SKILL, /^name: engineering-standards$/m, "name: standards"),
  lines: [fail(5, STANDARDS_SKILL, "name standards does not match folder")],
});

defineCase({
  id: 17,
  fault: "remove the whole skills dir",
  apply: (copy) => copy.remove(SKILLS_DIR),
  lines: [
    fail(3, SKILLS_GLOB, NO_FILES),
    ...missing(5, [PLAN_DIR, IMPLEMENT_DIR, RESEARCH_DIR, REVIEW_DIR, COMMIT_DIR, PR_DIR, ATLASSIAN_DIR, AUDIT_DIR, PR_COMMENTS_DIR, DEBUG_DIR, FIX_DIR, HANDOFF_DIR, INSTALL_DIR, DELEGATION_DIR, STYLE_DIR, STANDARDS_DIR, `${SKILLS_DIR}/distributed-systems`, `${SKILLS_DIR}/performance-benchmark`, `${SKILLS_DIR}/rust-concurrency`, `${SKILLS_DIR}/rust-engineering`, `${SKILLS_DIR}/rust-performance`, `${SKILLS_DIR}/rust-unsafe-review`, `${SKILLS_DIR}/typescript-engineering`]),
    ...missing(6, [RESEARCH_BRIEF]),
    ...missing(8, [STORAGE_PLAN, STORAGE_IMPLEMENT, LEDGER_PLAN, LEDGER_IMPLEMENT]),
    ...missing(9, TEMPLATE_FILES),
    ...missing(16, STORAGE_LINK_FILES),
    ...missing(10, [EXEC_DOC]),
    ...missing(12, [INSTALL_SH, INSTALL_PS1]),
    ...missing(14, [STACKS_DOC]),
    ...missing(15, [DELEGATION_SKILL]),
  ],
});

defineCase({
  id: 18,
  fault: "README ae@amplifiedengineer -> x@amplifiedengineer",
  apply: (copy) => copy.replace(README, `ae@${MARKETPLACE_NAME}`, `x@${MARKETPLACE_NAME}`),
  lines: [fail(7, README, README_MISSING_INSTALL)],
});

defineCase({
  id: 19,
  fault: "README every @amplifiedengineer -> @x",
  apply: (copy) => copy.replace(README, `@${MARKETPLACE_NAME}`, "@x"),
  lines: [fail(7, README, README_MISSING_INSTALL)],
});

defineCase({
  id: 26,
  fault: "delete every markdown file under skills, folders remain",
  apply: (copy) => copy.removeMarkdownUnder(SKILLS_DIR),
  lines: [
    fail(3, SKILLS_GLOB, NO_FILES),
    ...missing(5, [PLAN_SKILL, IMPLEMENT_SKILL, RESEARCH_SKILL, REVIEW_SKILL, COMMIT_SKILL, PR_SKILL, ATLASSIAN_SKILL, AUDIT_SKILL, PR_COMMENTS_SKILL, DEBUG_SKILL, FIX_SKILL, HANDOFF_SKILL, INSTALL_SKILL, DELEGATION_SKILL, STYLE_SKILL, STANDARDS_SKILL, `${SKILLS_DIR}/distributed-systems/SKILL.md`, `${SKILLS_DIR}/performance-benchmark/SKILL.md`, `${SKILLS_DIR}/rust-concurrency/SKILL.md`, `${SKILLS_DIR}/rust-engineering/SKILL.md`, `${SKILLS_DIR}/rust-performance/SKILL.md`, `${SKILLS_DIR}/rust-unsafe-review/SKILL.md`, `${SKILLS_DIR}/typescript-engineering/SKILL.md`]),
    ...missing(6, [RESEARCH_BRIEF]),
    ...missing(8, [STORAGE_PLAN, STORAGE_IMPLEMENT, LEDGER_PLAN, LEDGER_IMPLEMENT]),
    ...missing(9, TEMPLATE_FILES),
    ...missing(16, STORAGE_LINK_FILES),
    ...missing(10, [EXEC_DOC]),
    ...missing(14, [STACKS_DOC]),
    ...missing(15, [DELEGATION_SKILL]),
  ],
});

defineCase({
  id: 28,
  fault: "append x to the implement document-storage.md",
  apply: (copy) => copy.append(STORAGE_IMPLEMENT, "x"),
  lines: [fail(8, STORAGE_IMPLEMENT, `${DIFFERS} ${STORAGE_PLAN}`)],
});

defineCase({
  id: 145,
  fault: "append x to the implement ledger.md",
  apply: (copy) => copy.append(LEDGER_IMPLEMENT, "x"),
  lines: [fail(8, LEDGER_IMPLEMENT, `${DIFFERS} ${LEDGER_PLAN}`)],
});

defineCase({
  id: 31,
  fault: `remove ${PLAN_TEMPLATE}`,
  apply: (copy) => copy.remove(PLAN_TEMPLATE),
  lines: missing(9, [PLAN_TEMPLATE]),
});

defineCase({
  id: 40,
  fault: "delete the ## Answer heading in the research brief",
  apply: (copy) => copy.dropLines(RESEARCH_BRIEF, (line) => line === ANSWER_HEADING),
  lines: [fail(6, RESEARCH_BRIEF, NOT_FIRST_ANSWER)],
});

defineCase({
  id: 48,
  fault: "research brief ## Answer -> ## Summary",
  apply: (copy) => copy.replace(RESEARCH_BRIEF, /^## Answer$/m, "## Summary"),
  lines: [fail(6, RESEARCH_BRIEF, NOT_FIRST_ANSWER)],
});

defineCase({
  id: 49,
  fault: "move ## Answer to the end of the research brief",
  apply: (copy) => {
    copy.dropLines(RESEARCH_BRIEF, (line) => line === ANSWER_HEADING);
    copy.append(RESEARCH_BRIEF, ANSWER_HEADING);
  },
  lines: [fail(6, RESEARCH_BRIEF, NOT_FIRST_ANSWER)],
});

defineCase({
  id: 70,
  fault: "delete the name: line from plan SKILL.md",
  apply: (copy) => copy.dropLines(PLAN_SKILL, (line) => line.startsWith("name:")),
  lines: [fail(5, PLAN_SKILL, MISSING_NAME)],
});

defineCase({
  id: 75,
  fault: "untracked .ae/ with invalid JSON and an old skill name is skipped",
  apply: (copy) => {
    copy.write(AE_JSON, BAD_JSON);
    copy.write(AE_NOTE, `${OLD_NAME_TEXT}\n`);
  },
  lines: [],
});

defineCase({
  id: 86,
  fault: "delete the name key from root plugin.json",
  apply: (copy) => copy.editJson(ROOT_PLUGIN, (json) => delete json.name),
  lines: [fail(2, ROOT_PLUGIN, MISSING_NAME), fail(7, README, MISSING_NAME)],
});

defineCase({
  id: 94,
  fault: ".github/tests/ holding an old skill name is skipped",
  apply: (copy) => {
    copy.write(TEST_NOTE, `${OLD_NAME_TEXT}\n`);
    assert.ok(copy.exists(TEST_NOTE));
  },
  lines: [],
});

defineCase({
  id: 97,
  fault: "CHANGELOG.md quoting an old skill name fails",
  apply: (copy) => copy.write(CHANGELOG, `${OLD_NAME_TEXT}\n`),
  lines: [fail(4, CHANGELOG, `${OLD_NAME} ${OLD_NAME_TEXT}`)],
});

defineCase({
  id: 98,
  fault: "node_modules with invalid JSON fails the JSON check",
  apply: (copy) => copy.write(IGNORED_JSON, BAD_JSON),
  lines: [fail(1, IGNORED_JSON, INVALID_JSON)],
});

defineCase({
  id: 99,
  fault: "a package.json with version 9.9.9 gives no failure",
  apply: (copy) =>
    copy.write(PACKAGE_JSON, `${JSON.stringify({ name: WRONG_NAME, version: WRONG_VERSION })}\n`),
  lines: [],
});

const CODEX_MARKET_FILE = ".agents/plugins/marketplace.json";
const PLUGIN_LICENSE = "plugins/ae/LICENSE";
const ROOT_LICENSE = "LICENSE";

defineCase({
  id: 106,
  fault: "claude marketplace source -> ./",
  apply: (copy) =>
    copy.editJson(CLAUDE_MARKET, (json) => {
      json.plugins[0].source = "./";
    }),
  lines: [fail(11, CLAUDE_MARKET, "plugin source is not ./plugins/ae")],
});

defineCase({
  id: 107,
  fault: "codex marketplace path -> ./",
  apply: (copy) =>
    copy.editJson(CODEX_MARKET_FILE, (json) => {
      json.plugins[0].source.path = "./";
    }),
  lines: [fail(11, CODEX_MARKET_FILE, "plugin source is not ./plugins/ae")],
});

defineCase({
  id: 108,
  fault: "delete the plugin LICENSE copy",
  apply: (copy) => copy.remove(PLUGIN_LICENSE),
  lines: [fail(11, PLUGIN_LICENSE, MISSING_FILE)],
});

defineCase({
  id: 109,
  fault: "plugin LICENSE copy differs from the root LICENSE",
  apply: (copy) => copy.append(PLUGIN_LICENSE, "extra line"),
  lines: [fail(11, PLUGIN_LICENSE, `differs from ${ROOT_LICENSE}`)],
});

defineCase({
  id: 119,
  fault: "a Codex agent TOML edited by hand so it differs from its Markdown source",
  apply: (copy) => copy.append(CODEX_AGENT_REVIEWER, "x"),
  lines: [fail(12, CODEX_AGENT_REVIEWER, CODEX_AGENT_STALE)],
});

defineCase({
  id: 120,
  fault: "the PowerShell installer is missing from the install skill",
  apply: (copy) => copy.remove(INSTALL_PS1),
  lines: [fail(12, INSTALL_PS1, MISSING_FILE)],
});

defineCase({
  id: 121,
  fault: "a Claude agent file without a description key",
  apply: (copy) => copy.write(CLAUDE_AGENT_REVIEWER, "---\nname: reviewer\n---\n\nBody.\n"),
  lines: [
    fail(12, CLAUDE_AGENT_REVIEWER, MISSING_CLAUDE_AGENT_DESCRIPTION),
    fail(13, CLAUDE_AGENT_REVIEWER, MISSING_CLAUDE_AGENT_DESCRIPTION),
  ],
});

defineCase({
  id: 122,
  fault: "a Claude agent whose frontmatter name differs from the file name",
  apply: (copy) => copy.write(CLAUDE_AGENT_EXPLORER, "---\nname: scout\ndescription: x\n---\n\nBody.\n"),
  lines: [
    fail(12, CODEX_AGENT_EXPLORER, CODEX_AGENT_STALE),
    fail(13, CLAUDE_AGENT_EXPLORER, CLAUDE_AGENT_NAME_MISMATCH),
  ],
});

defineCase({
  id: 123,
  fault: "the agents folder removed from the plugin",
  apply: (copy) => copy.remove(AGENT_DIR),
  lines: [fail(13, AGENT_DIR, REASON_NO_CLAUDE_AGENTS)],
});

defineCase({
  id: 124,
  fault: "a Codex agent TOML with no Markdown source",
  apply: (copy) => copy.write(CODEX_AGENT_ORPHAN, "name = \"ae-scout\"\n"),
  lines: [fail(12, CODEX_AGENT_ORPHAN, CODEX_AGENT_ORPHANED)],
});

defineCase({
  id: 125,
  fault: "an agent effort that Codex cannot map",
  apply: (copy) => copy.replace(CLAUDE_AGENT_EXPLORER, /^effort: medium$/m, "effort: huge"),
  lines: [fail(12, CLAUDE_AGENT_EXPLORER, UNKNOWN_EFFORT)],
});

defineCase({
  id: 126,
  fault: "an agent Markdown file with no Codex TOML beside it",
  apply: (copy) => copy.remove(CODEX_AGENT_EXPLORER),
  lines: [fail(12, CODEX_AGENT_EXPLORER, MISSING_FILE)],
});

defineCase({
  id: 129,
  fault: "the shell installer uses a prefix that differs from the generated agent names",
  apply: (copy) => copy.replace(INSTALL_SH, 'prefix="ae-"', 'prefix="xx-"'),
  lines: [fail(12, INSTALL_SH, "does not set the agent prefix with prefix=\"ae-\"")],
});

defineCase({
  id: 130,
  fault: "remove the review stacks reference",
  apply: (copy) => copy.remove(STACKS_DOC),
  lines: [
    fail(3, REVIEW_SKILL, `${BROKEN_LINK} references/stacks.md`),
    fail(3, REVIEW_SKILL, `${BROKEN_LINK} references/stacks.md`),
    fail(3, REVIEW_SKILL, `${BROKEN_LINK} references/stacks.md`),
    ...missing(14, [STACKS_DOC]),
  ],
});

defineCase({
  id: 131,
  fault: "the review skill drops its link to the stacks reference",
  apply: (copy) => copy.replace(REVIEW_SKILL, /\[references\/stacks\.md\]\(references\/stacks\.md\)/g, "the stacks reference"),
  lines: [fail(14, REVIEW_SKILL, MISSING_STACKS_LINK)],
});

defineCase({
  id: 132,
  fault: "the review skill drops the offer to review the whole stack",
  apply: (copy) => copy.replace(REVIEW_SKILL, /offer to review the whole stack/, "say nothing"),
  lines: [fail(14, REVIEW_SKILL, MISSING_STACK_OFFER)],
});

defineCase({
  id: 127,
  fault: "an agent body holding the TOML literal string delimiter",
  apply: (copy) => copy.append(CLAUDE_AGENT_REVIEWER, "'''"),
  lines: [fail(12, CLAUDE_AGENT_REVIEWER, LITERAL_DELIMITER)],
});

defineCase({
  id: 133,
  fault: "remove skills/delegation",
  apply: (copy) => copy.remove(DELEGATION_DIR),
  lines: [...missing(5, [DELEGATION_DIR]), ...missing(15, [DELEGATION_SKILL])],
});

defineCase({
  id: 134,
  fault: "delegation SKILL.md name delegation -> delegate",
  apply: (copy) => copy.replace(DELEGATION_SKILL, /^name: delegation$/m, "name: delegate"),
  lines: [fail(5, DELEGATION_SKILL, "name delegate does not match folder")],
});

defineCase({
  id: 135,
  fault: "delete the ae:explorer row from the delegation roster",
  apply: (copy) => copy.dropLines(DELEGATION_SKILL, (line) => line.startsWith(EXPLORER_ROSTER_ROW_START)),
  lines: [fail(15, DELEGATION_SKILL, "has no row for ae:explorer")],
});

defineCase({
  id: 136,
  fault: "add a roster row for an agent that does not exist",
  apply: (copy) => copy.append(DELEGATION_SKILL, GHOST_ROSTER_ROW),
  lines: [fail(15, DELEGATION_SKILL, "names an unknown agent ae:ghost2")],
});

defineCase({
  id: 137,
  fault: "remove the explorer agent Markdown and TOML",
  apply: (copy) => {
    copy.remove(CLAUDE_AGENT_EXPLORER);
    copy.remove(CODEX_AGENT_EXPLORER);
  },
  lines: [fail(15, DELEGATION_SKILL, "names an unknown agent ae:explorer")],
});

defineCase({
  id: 138,
  fault: "remove every agent Markdown and TOML file, keep the folder",
  apply: (copy) => {
    for (const name of readdirSync(path.join(copy.root, AGENT_DIR))) copy.remove(`${AGENT_DIR}/${name}`);
  },
  lines: [fail(13, AGENT_DIR, REASON_NO_CLAUDE_AGENTS)],
});

defineCase({
  id: 139,
  fault: "rename an agent in the roster and add a second unknown row",
  apply: (copy) => {
    copy.dropLines(DELEGATION_SKILL, (line) => line.startsWith(EXPLORER_ROSTER_ROW_START));
    copy.append(DELEGATION_SKILL, `${PHANTOM_ROSTER_ROW}\n${GHOST_ROSTER_ROW}`);
  },
  lines: [
    fail(15, DELEGATION_SKILL, "has no row for ae:explorer"),
    fail(15, DELEGATION_SKILL, "names an unknown agent ae:ghost2"),
    fail(15, DELEGATION_SKILL, "names an unknown agent ae:phantom"),
  ],
});

defineCase({
  id: 140,
  fault: "put an unquoted ' #' into the fix skill description",
  apply: (copy) => copy.replace(FIX_SKILL, /"fix issue 123"/, '"fix #123"'),
  lines: [fail(5, FIX_SKILL, "description needs quotes or no ' #' and ': '")],
});

for (const [id, name, character, file] of TYPOGRAPHY_ROWS) {
  defineCase({
    id,
    fault: `a ${name} in ${file}`,
    apply: (copy) => copy.write(file, `a${character}b\n`),
    lines: [fail(CHECK_TYPOGRAPHY, `${file}:1`, FORBIDDEN_CHARACTER_REASON)],
  });
}

defineCase({
  id: 152,
  fault: "a dash on the second line is reported with its line number",
  apply: (copy) => copy.write(SECOND_LINE_NOTE, "clean\na\u2014b\n"),
  lines: [fail(CHECK_TYPOGRAPHY, `${SECOND_LINE_NOTE}:2`, FORBIDDEN_CHARACTER_REASON)],
});

defineCase({
  id: 156,
  fault: "a dash in a file type the check does not scan is not flagged",
  apply: (copy) => copy.write(UNSCANNED_NOTE, "a\u2014b\n"),
  lines: [],
});

for (const [id, file, alsoReported] of LINKED_FILES_WITH_BROKEN_LINK) {
  defineCase({
    id,
    fault: `append a broken link to ${file}`,
    apply: (copy) => copy.append(file, MISSING_LINK_TEXT),
    lines: [fail(3, file, `${BROKEN_LINK} ${MISSING_LINK_TARGET}`), ...alsoReported],
  });
}

test("every expected check case is defined exactly once", () => {
  // Arrange
  const names = registeredIds.map((id) => `case ${id}`);

  // Act
  const expected = EXPECTED_CASE_IDS.map((id) => `case ${id}`);

  // Assert
  assert.deepEqual([...names].sort(), [...expected].sort());
  assert.equal(new Set(names).size, names.length);
});
