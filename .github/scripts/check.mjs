// @ts-check
/**
 * Static checks for the plugin tree. The CHECKS list near the end of this file is the full list.
 *
 * Usage: node .github/scripts/check.mjs [repo-root]. Prints one FAIL line per problem, exit 1 if any.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import {
  AGENT_DIR,
  AGENT_SOURCE_SUFFIX,
  AGENT_TARGET_SUFFIX,
  CODEX_NAME_PREFIX,
  INSTALL_FILE_PREFIX,
  REQUIRED_FIELDS,
  agentSources,
  codexFileFor,
  renderCodexAgent,
  splitFrontmatter,
  visibleEntries,
} from "./codex-agents.mjs";
import { SKILL_NAMES } from "./skills.mjs";

const ROOT_PLUGIN = "plugins/ae/plugin.json";
const CLAUDE_PLUGIN = "plugins/ae/.claude-plugin/plugin.json";
const CLAUDE_MARKET = ".claude-plugin/marketplace.json";
const CODEX_MARKET = ".agents/plugins/marketplace.json";
const README = "README.md";
const PLUGIN_DIR = "plugins/ae";
const PLUGIN_SOURCE = "./plugins/ae";
const ROOT_LICENSE = "LICENSE";
const PLUGIN_LICENSE = "plugins/ae/LICENSE";
const SKILLS_DIR = "plugins/ae/skills";
const AGENTS_FILE = "AGENTS.md";
const SKILLS_GLOB = "plugins/ae/skills/**/*.md";
const INSTALL_SKILL_DIR = `${SKILLS_DIR}/install-agents`;
// Each installer and the exact line that sets its prefix, which must match the generated names.
const INSTALL_PREFIX_ASSIGNMENTS = [
  [`${INSTALL_SKILL_DIR}/scripts/install.sh`, `prefix="${INSTALL_FILE_PREFIX}"`],
  [`${INSTALL_SKILL_DIR}/scripts/install.ps1`, `$prefix = '${INSTALL_FILE_PREFIX}'`],
];
const BUILD_AGENTS_COMMAND = "node .github/scripts/build-agents.mjs";
const SKILL_FILE = "SKILL.md";
const OLD_NAME_PATTERN =
  /engineering[ -](architect|implementation|context)|\b(planner|implementer|researcher)\b|(?<![\w-])pull-request(?![\w-])/gi;
const LINK_PREFIXES = ["../", "references/", "workflows/", "templates/", "examples/", "agents/"];
const SKIP_PREFIXES = ["docs/", ".ae/", "#"];
const STORAGE_PLAN = "plugins/ae/skills/plan/references/document-storage.md";
const STORAGE_IMPLEMENT = "plugins/ae/skills/implement/references/document-storage.md";
const LEDGER_PLAN = "plugins/ae/skills/plan/references/ledger.md";
const LEDGER_IMPLEMENT = "plugins/ae/skills/implement/references/ledger.md";
// Each skill can be installed alone, so both carry the contracts they share.
const SHARED_COPIES = [
  [STORAGE_PLAN, STORAGE_IMPLEMENT],
  [LEDGER_PLAN, LEDGER_IMPLEMENT],
];
const TEMPLATES_DIR = "plugins/ae/skills/plan/templates";
const STORAGE_LINK = "references/document-storage.md";
const STORAGE_LINK_FILES = [
  "plugins/ae/skills/plan/workflows/documentation.md",
  "plugins/ae/skills/plan/workflows/implementation-handover.md",
  "plugins/ae/skills/implement/workflows/implementation-execution.md",
];
const EXECUTION_WORKFLOW = "plugins/ae/skills/implement/workflows/implementation-execution.md";
const STOP_RULE_PHRASE = "stop and return the question to the plan skill";
const STATUS_GATE_PHRASE = "run only documents whose Status is approved";
const REVIEW_SKILL = "plugins/ae/skills/review/SKILL.md";
const REVIEW_STACKS = "plugins/ae/skills/review/references/stacks.md";
const REVIEW_STACKS_LINK = "references/stacks.md";
const STACK_OFFER_PHRASE = "offer to review the whole stack";
const DELEGATION_SKILL = "plugins/ae/skills/delegation/SKILL.md";
const ROSTER_ROW_PATTERN = /^\| `ae:([^`]+)` \|/gm;
const ROSTER_ROW_NAME_GROUP = 1;
const RESEARCH_BRIEF = "plugins/ae/skills/research/templates/context-brief.md";
const ANSWER_HEADING = "## Answer";
// One row per template: file name, then the exact Status line it must carry.
const TEMPLATE_STATUS_TABLE = [
  ["implementation-plan.md", "Status: draft"],
  ["adr.md", "Status: Proposed"],
  ["architecture-assessment.md", "Status: draft"],
  ["architecture-findings.md", "Status: draft"],
  ["drift-report.md", "Status: draft"],
  ["impact-report.md", "Status: draft"],
  ["discovery-state.md", "Status: Draft"],
];

const CHECK_JSON = 1;
const CHECK_MANIFESTS = 2;
const CHECK_LINKS = 3;
const CHECK_OLD_NAMES = 4;
const CHECK_SKILLS = 5;
const CHECK_RESEARCH = 6;
const CHECK_README = 7;
const CHECK_SHARED_COPIES = 8;
const CHECK_TEMPLATES = 9;
const CHECK_EXECUTION = 10;
const CHECK_PLUGIN_FOLDER = 11;
const CHECK_CODEX_AGENTS = 12;
const CHECK_CLAUDE_AGENTS = 13;
const CHECK_REVIEW_STACKS = 14;
const CHECK_DELEGATION_ROSTER = 15;
const CHECK_STORAGE_LINKS = 16;
const CHECK_DESCRIPTIONS = 17;
const CHECK_TYPOGRAPHY = 18;

const REASON_INVALID_JSON = "invalid JSON";
const REASON_MISSING_FILE = "missing file";
const REASON_AGENT_KEY = "is missing a required key:";
const REASON_AGENT_NAME = "name does not match the file name";
const REASON_AGENT_STALE = `differs from its Markdown source, run ${BUILD_AGENTS_COMMAND}`;
const REASON_AGENT_ORPHAN = "has no Markdown source of the same name";
const REASON_PREFIX_MISSING = "does not set the agent prefix with";
const REASON_NO_CLAUDE_AGENTS = "no Claude agent files found";
const REASON_NAME_MISMATCH = "name mismatch with";
const REASON_VERSION_MISMATCH = "version mismatch with";
const REASON_BROKEN_LINK = "broken link";
const REASON_OLD_NAME = "old skill name";
const REASON_NAME_FOLDER = "does not match folder";
const REASON_UNEXPECTED_FOLDER = "unexpected skill folder";
const REASON_README_MISSING = "README missing";
const REASON_NO_ROOT = "cannot change into repo root";
const REASON_NO_FILES = "no files match";
const REASON_MISSING_NAME = "missing name";
const REASON_BAD_DESCRIPTION = "description needs quotes or no ' #' and ': '";
const REASON_DIFFERS = "differs from";
const REASON_WRONG_SOURCE = `plugin source is not ${PLUGIN_SOURCE}`;
const REASON_UNEXPECTED_STATUS = "unexpected Status line";
const REASON_UNKNOWN_TEMPLATE = "unknown template";
const REASON_DESCRIPTION_MISMATCH = "description differs from";
const REASON_MISSING_STORAGE_LINK = "missing link to references/document-storage.md";
const REASON_MISSING_STOP_RULE = "missing stop rule";
const REASON_MISSING_STATUS_GATE = "missing status gate";
const REASON_MISSING_STACKS_LINK = `missing link to ${REVIEW_STACKS_LINK}`;
const REASON_MISSING_STACK_OFFER = "missing the offer to review the whole stack";
const REASON_NO_ROSTER_ROW = "has no row for";
const REASON_UNKNOWN_ROSTER_AGENT = "names an unknown agent";
const REASON_FORBIDDEN_CHARACTER = "dash or curly quote, use a comma, colon, parentheses or a straight quote";
const REASON_ANSWER_NOT_FIRST = `first section is not ${ANSWER_HEADING}`;

const PARENT_DIR = "../..";
const WALK_SKIP_COMMON = [".git", ".ae"];
const NODE_MODULES_SEGMENT = "node_modules/";
// Em dash, en dash and the four curly quotes. The writing rule in AGENTS.md bans them in every text file.
const FORBIDDEN_CHARACTERS = /[\u2013\u2014\u2018\u2019\u201C\u201D]/;
const TYPOGRAPHY_SUFFIXES = [".md", ".mjs", ".json", ".toml", ".yml", ".sh", ".ps1"];
const LINE_BREAK = "\n";
const FIRST_LINE_NUMBER = 1;
const WALK_SKIP_OLD_NAMES = [...WALK_SKIP_COMMON, ".github"];
const JSON_SUFFIX = ".json";
const MARKDOWN_SUFFIX = ".md";
const ENCODING = "utf8";
const NUL_BYTE = 0;
const NOT_BLANK = /\S/;
const STATUS_LINE_PREFIX = "Status: ";
const TITLE_PREFIX = "# ";
const SECTION_PREFIX = "## ";
const NAME_KEY_PREFIX = "name:";
const DESCRIPTION_KEY_PREFIX = "description:";
// In an unquoted YAML value, " #" starts a comment and ": " starts a mapping, which cuts the text short.
const YAML_UNSAFE_PLAIN = /( #|: )/;
const FRONTMATTER_FENCE = "---";
const MD_LINK_PATTERN = /\]\([^)]*\)/g;
const MD_LINK_OPEN = "](";
const BACKTICK_PATTERN = /`[^`]*`/g;
const BACKTICK = "`";
// A fence opens or closes a fenced code block, with or without indentation (for example inside a list).
const FENCE_PATTERN = /^\s*(```|~~~)/;
const MAILTO_PREFIX = "mailto:";
const URL_MARKER = "://";
const ANGLE_OPEN = "<";
const FRAGMENT_MARK = "#";
const TRAILING_BLANKS = /[ \t]+$/;
const LEADING_SPACES = /^ */;

function fail(check, file, reason) {
  return `FAIL check=${check} file=${file}: ${reason}`;
}

function isFile(file) {
  return statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
}

function isDir(dir) {
  return statSync(dir, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

function readText(file) {
  try {
    return readFileSync(file, ENCODING);
  } catch {
    return undefined;
  }
}

function parseJson(file) {
  const text = readText(file);
  if (text === undefined) return { ok: false };
  // An empty or blank file counts as a valid, empty document.
  if (!NOT_BLANK.test(text)) return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Reads a top-level key as text: a missing, null or false value reads as "".
function jsonField(file, key) {
  const parsed = parseJson(file);
  if (!parsed.ok || !isObject(parsed.value)) return "";
  const value = parsed.value[key];
  if (value === undefined || value === null || value === false) return "";
  return typeof value === "string" ? value : JSON.stringify(value);
}

// True when `plugins` (an array or an object of entries) lists an entry with this name;
// any other shape is false.
function hasPluginEntry(file, name) {
  const parsed = parseJson(file);
  if (!parsed.ok || !isObject(parsed.value)) return false;
  const plugins = parsed.value.plugins;
  let entries;
  if (Array.isArray(plugins)) entries = plugins;
  else if (isObject(plugins)) entries = Object.values(plugins);
  else return false;
  const names = [];
  for (const entry of entries) {
    if (entry === null) names.push(null);
    else if (isObject(entry)) names.push(entry.name ?? null);
    else return false;
  }
  return names.includes(name);
}

// Lists files under `dir` in sorted order, skipping `skip` names at the top level only.
function walk(dir, keep, skip = []) {
  const found = [];
  const visit = (current, prefix, skipNames) => {
    let entries;
    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      if (skipNames.includes(entry.name)) continue;
      const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      const full = current === "." ? entry.name : `${current}/${entry.name}`;
      if (entry.isDirectory()) visit(full, rel, []);
      else if (keep(entry)) found.push(rel);
    }
  };
  visit(dir, dir === "." ? "" : dir, skip);
  return found;
}

const isRegularFile = (entry) => entry.isFile();
const isNotDirectory = (entry) => !entry.isDirectory();

function checkJsonParses() {
  return walk(".", (entry) => entry.isFile() && entry.name.endsWith(JSON_SUFFIX), WALK_SKIP_COMMON)
    .filter((file) => !parseJson(file).ok)
    .map((file) => fail(CHECK_JSON, file, REASON_INVALID_JSON));
}

function checkManifests() {
  const out = [];
  const add = (file, reason) => {
    out.push(fail(CHECK_MANIFESTS, file, reason));
  };
  for (const file of [ROOT_PLUGIN, CLAUDE_PLUGIN, CLAUDE_MARKET, CODEX_MARKET]) {
    if (!isFile(file)) add(file, REASON_MISSING_FILE);
  }
  if (!isFile(ROOT_PLUGIN)) return out;
  const refName = jsonField(ROOT_PLUGIN, "name");
  if (refName === "") {
    add(ROOT_PLUGIN, REASON_MISSING_NAME);
    return out;
  }
  const refVersion = jsonField(ROOT_PLUGIN, "version");
  if (isFile(CLAUDE_PLUGIN)) {
    if (jsonField(CLAUDE_PLUGIN, "name") !== refName) {
      add(CLAUDE_PLUGIN, `${REASON_NAME_MISMATCH} ${ROOT_PLUGIN}`);
    }
    if (jsonField(CLAUDE_PLUGIN, "version") !== refVersion) {
      add(CLAUDE_PLUGIN, `${REASON_VERSION_MISMATCH} ${ROOT_PLUGIN}`);
    }
  }
  for (const file of [CLAUDE_MARKET, CODEX_MARKET]) {
    if (!isFile(file)) continue;
    if (!hasPluginEntry(file, refName)) add(file, `${REASON_NAME_MISMATCH} ${ROOT_PLUGIN}`);
  }
  if (!isFile(CLAUDE_MARKET) || !isFile(CODEX_MARKET)) return out;
  if (jsonField(CODEX_MARKET, "name") !== jsonField(CLAUDE_MARKET, "name")) {
    add(CODEX_MARKET, `${REASON_NAME_MISMATCH} ${CLAUDE_MARKET}`);
  }
  return out;
}

// Blanks the lines inside fenced code blocks, which are code and not links.
function outsideFences(lines) {
  let inFence = false;
  return lines.map((line) => {
    if (FENCE_PATTERN.test(line)) {
      inFence = !inFence;
      return "";
    }
    return inFence ? "" : line;
  });
}

// Link targets of a Markdown file, then backticked paths, each cut at the first fragment mark.
function linkTargets(text) {
  const lines = outsideFences(text.split("\n"));
  const collect = (kind, pattern, strip, source = lines) =>
    source.flatMap((line) =>
      (line.match(pattern) ?? []).map((match) => {
        const target = strip(match).split(FRAGMENT_MARK)[0] ?? "";
        // Trailing blanks are not part of the target.
        return { kind, target: target.replace(TRAILING_BLANKS, "") };
      }),
    );
  // A link pattern inside inline code is code, not a link.
  const outsideCode = lines.map((line) => line.replace(BACKTICK_PATTERN, ""));
  return [
    ...collect("link", MD_LINK_PATTERN, (m) => m.slice(MD_LINK_OPEN.length, -1), outsideCode),
    ...collect("backtick", BACKTICK_PATTERN, (m) => m.slice(BACKTICK.length, -BACKTICK.length)),
  ];
}

function startsWithAny(value, prefixes) {
  return prefixes.some((prefix) => value.startsWith(prefix));
}

function linkIsSkipped(target) {
  return (
    target === "" ||
    target.includes(URL_MARKER) ||
    target.startsWith(MAILTO_PREFIX) ||
    target.includes(ANGLE_OPEN) ||
    startsWithAny(target, SKIP_PREFIXES)
  );
}

function checkLinks() {
  const isMarkdown = (entry) => isNotDirectory(entry) && entry.name.endsWith(MARKDOWN_SUFFIX);
  const skillFiles = walk(SKILLS_DIR, isMarkdown);
  if (skillFiles.length === 0) return [fail(CHECK_LINKS, SKILLS_GLOB, REASON_NO_FILES)];
  const files = [...skillFiles, README, AGENTS_FILE, ...walk(AGENT_DIR, isMarkdown)];
  const out = [];
  for (const file of files) {
    const text = readText(file);
    if (text === undefined) continue;
    const dir = path.posix.dirname(file);
    for (const { kind, target } of linkTargets(text)) {
      if (linkIsSkipped(target)) continue;
      if (kind === "backtick" && !startsWithAny(target, LINK_PREFIXES)) continue;
      if (!existsSync(`${dir}/${target}`)) {
        out.push(fail(CHECK_LINKS, file, `${REASON_BROKEN_LINK} ${target}`));
      }
    }
  }
  return out;
}

function checkTypography() {
  const isTextFile = (entry) => TYPOGRAPHY_SUFFIXES.some((suffix) => entry.name.endsWith(suffix));
  const out = [];
  for (const file of walk(".", isTextFile, WALK_SKIP_COMMON)) {
    if (file.includes(NODE_MODULES_SEGMENT)) continue;
    const text = readText(file);
    if (text === undefined) continue;
    text.split(LINE_BREAK).forEach((line, index) => {
      if (FORBIDDEN_CHARACTERS.test(line)) {
        out.push(fail(CHECK_TYPOGRAPHY, `${file}:${index + FIRST_LINE_NUMBER}`, REASON_FORBIDDEN_CHARACTER));
      }
    });
  }
  return out;
}

function checkOldNames() {
  const out = [];
  for (const file of walk(".", isRegularFile, WALK_SKIP_OLD_NAMES)) {
    let content;
    try {
      content = readFileSync(file);
    } catch {
      continue;
    }
    // A file with a NUL byte is binary and is skipped.
    if (content.includes(NUL_BYTE)) continue;
    for (const match of content.toString(ENCODING).matchAll(OLD_NAME_PATTERN)) {
      out.push(fail(CHECK_OLD_NAMES, file, `${REASON_OLD_NAME} ${match[0]}`));
    }
  }
  return out;
}

// The `name:` value from a leading `---` frontmatter block, or "" when there is none.
function skillFrontmatterName(file) {
  const lines = (readText(file) ?? "").split("\n");
  for (const [index, line] of lines.entries()) {
    if (index === 0 && line !== FRONTMATTER_FENCE) return "";
    if (index > 0 && line === FRONTMATTER_FENCE) return "";
    if (line.startsWith(NAME_KEY_PREFIX)) {
      return line.slice(NAME_KEY_PREFIX.length).replace(LEADING_SPACES, "");
    }
  }
  return "";
}

// The raw `description:` value from the frontmatter, or "" when there is none.
function skillFrontmatterDescription(file) {
  const block = splitFrontmatter(readText(file) ?? "")?.block ?? [];
  const line = block.find((l) => l.startsWith(DESCRIPTION_KEY_PREFIX));
  return line === undefined ? "" : line.slice(DESCRIPTION_KEY_PREFIX.length).trim();
}

function descriptionIsSafe(value) {
  return value.startsWith('"') || !YAML_UNSAFE_PLAIN.test(value);
}

function checkSkills() {
  const out = [];
  for (const name of SKILL_NAMES) {
    const dir = `${SKILLS_DIR}/${name}`;
    const skillFile = `${dir}/${SKILL_FILE}`;
    if (!isDir(dir)) {
      out.push(fail(CHECK_SKILLS, dir, REASON_MISSING_FILE));
    } else if (!isFile(skillFile)) {
      out.push(fail(CHECK_SKILLS, skillFile, REASON_MISSING_FILE));
    } else {
      const found = skillFrontmatterName(skillFile);
      if (found === "") {
        out.push(fail(CHECK_SKILLS, skillFile, REASON_MISSING_NAME));
      } else if (found !== name) {
        out.push(fail(CHECK_SKILLS, skillFile, `name ${found} ${REASON_NAME_FOLDER}`));
      }
      if (!descriptionIsSafe(skillFrontmatterDescription(skillFile))) {
        out.push(fail(CHECK_SKILLS, skillFile, REASON_BAD_DESCRIPTION));
      }
    }
  }
  for (const name of visibleEntries(SKILLS_DIR)) {
    const dir = `${SKILLS_DIR}/${name}`;
    if (isDir(dir) && !SKILL_NAMES.includes(name)) {
      out.push(fail(CHECK_SKILLS, dir, REASON_UNEXPECTED_FOLDER));
    }
  }
  return out;
}

function checkResearchBrief() {
  const file = RESEARCH_BRIEF;
  if (!isFile(file)) return [fail(CHECK_RESEARCH, file, REASON_MISSING_FILE)];
  const firstSection = (readText(file) ?? "").split("\n").find((l) => l.startsWith(SECTION_PREFIX));
  return firstSection === ANSWER_HEADING
    ? []
    : [fail(CHECK_RESEARCH, file, REASON_ANSWER_NOT_FIRST)];
}

function checkReadme() {
  if (!isFile(README)) return [fail(CHECK_README, README, REASON_MISSING_FILE)];
  const pluginName = jsonField(ROOT_PLUGIN, "name");
  const marketName = jsonField(CLAUDE_MARKET, "name");
  if (pluginName === "" || marketName === "") {
    return [fail(CHECK_README, README, REASON_MISSING_NAME)];
  }
  const installRef = `${pluginName}@${marketName}`;
  return (readText(README) ?? "").includes(installRef)
    ? []
    : [fail(CHECK_README, README, `${REASON_README_MISSING} ${installRef}`)];
}

function checkSharedCopies() {
  return SHARED_COPIES.flatMap(([source, copy]) => {
    const missing = [source, copy].filter((file) => !isFile(file));
    if (missing.length > 0) {
      return missing.map((file) => fail(CHECK_SHARED_COPIES, file, REASON_MISSING_FILE));
    }
    const same = readFileSync(source).equals(readFileSync(copy));
    return same ? [] : [fail(CHECK_SHARED_COPIES, copy, `${REASON_DIFFERS} ${source}`)];
  });
}

// The first non-blank line after the first H1, or "" when there is none.
function lineAfterTitle(text) {
  let seenTitle = false;
  for (const line of text.split("\n")) {
    if (!seenTitle) {
      seenTitle = line.startsWith(TITLE_PREFIX);
    } else if (NOT_BLANK.test(line)) {
      return line;
    }
  }
  return "";
}

function templateStatusOk(file, expected) {
  const text = readText(file) ?? "";
  const statusLines = text.split("\n").filter((line) => line.startsWith(STATUS_LINE_PREFIX));
  return statusLines.length === 1 && lineAfterTitle(text) === expected;
}

function checkTemplateStatuses() {
  const out = [];
  for (const [name, expected] of TEMPLATE_STATUS_TABLE) {
    const file = `${TEMPLATES_DIR}/${name}`;
    if (!isFile(file)) out.push(fail(CHECK_TEMPLATES, file, REASON_MISSING_FILE));
    else if (!templateStatusOk(file, expected)) {
      out.push(fail(CHECK_TEMPLATES, file, REASON_UNEXPECTED_STATUS));
    }
  }
  const known = TEMPLATE_STATUS_TABLE.map(([name]) => name);
  for (const name of visibleEntries(TEMPLATES_DIR)) {
    const file = `${TEMPLATES_DIR}/${name}`;
    if (isFile(file) && !known.includes(name)) {
      out.push(fail(CHECK_TEMPLATES, file, REASON_UNKNOWN_TEMPLATE));
    }
  }
  return out;
}

function checkStorageLinks() {
  const out = [];
  for (const file of STORAGE_LINK_FILES) {
    if (!isFile(file)) out.push(fail(CHECK_STORAGE_LINKS, file, REASON_MISSING_FILE));
    else if (!(readText(file) ?? "").includes(STORAGE_LINK)) {
      out.push(fail(CHECK_STORAGE_LINKS, file, REASON_MISSING_STORAGE_LINK));
    }
  }
  return out;
}

const REQUIRED_PHRASES = [
  { check: CHECK_EXECUTION, file: EXECUTION_WORKFLOW, phrase: STOP_RULE_PHRASE, reason: REASON_MISSING_STOP_RULE, mustExist: true },
  { check: CHECK_EXECUTION, file: EXECUTION_WORKFLOW, phrase: STATUS_GATE_PHRASE, reason: REASON_MISSING_STATUS_GATE, mustExist: true },
  { check: CHECK_REVIEW_STACKS, file: REVIEW_STACKS, mustExist: true },
  { check: CHECK_REVIEW_STACKS, file: REVIEW_SKILL, phrase: `(${REVIEW_STACKS_LINK})`, reason: REASON_MISSING_STACKS_LINK },
  { check: CHECK_REVIEW_STACKS, file: REVIEW_SKILL, phrase: STACK_OFFER_PHRASE, reason: REASON_MISSING_STACK_OFFER },
];

function checkRequiredPhrases(check) {
  const out = [];
  const reported = new Set();
  for (const { file, phrase, reason, mustExist } of REQUIRED_PHRASES.filter((row) => row.check === check)) {
    if (!isFile(file)) {
      if (mustExist && !reported.has(file)) out.push(fail(check, file, REASON_MISSING_FILE));
      reported.add(file);
    } else if (phrase !== undefined && !(readText(file) ?? "").includes(phrase)) {
      out.push(fail(check, file, reason));
    }
  }
  return out;
}

const checkExecutionPhrases = () => checkRequiredPhrases(CHECK_EXECUTION);
const checkReviewStacks = () => checkRequiredPhrases(CHECK_REVIEW_STACKS);

// The marketplaces must point at the plugin folder, and that folder must carry its own
// byte-identical copy of the licence, because only that folder reaches an installed user.
function sourcesOf(file) {
  const parsed = parseJson(file);
  if (!parsed.ok || !isObject(parsed.value) || !Array.isArray(parsed.value.plugins)) return undefined;
  return parsed.value.plugins
    .filter(isObject)
    .map((entry) => (isObject(entry.source) ? entry.source.path : entry.source));
}

function checkPluginFolder() {
  const out = [];
  for (const file of [CLAUDE_MARKET, CODEX_MARKET]) {
    if (!isFile(file)) continue;
    const sources = sourcesOf(file);
    // An unreadable marketplace is already reported by the JSON and manifest checks.
    if (sources !== undefined && !sources.includes(PLUGIN_SOURCE)) {
      out.push(fail(CHECK_PLUGIN_FOLDER, file, REASON_WRONG_SOURCE));
    }
  }
  if (!isDir(PLUGIN_DIR)) return out;
  if (!isFile(PLUGIN_LICENSE)) {
    out.push(fail(CHECK_PLUGIN_FOLDER, PLUGIN_LICENSE, REASON_MISSING_FILE));
  } else if (
    !isFile(ROOT_LICENSE) ||
    !readFileSync(PLUGIN_LICENSE).equals(readFileSync(ROOT_LICENSE))
  ) {
    out.push(fail(CHECK_PLUGIN_FOLDER, PLUGIN_LICENSE, `${REASON_DIFFERS} ${ROOT_LICENSE}`));
  }
  return out;
}

// Each agent's Codex TOML must match what build-agents.mjs generates from its Markdown file, so
// both hosts run the same instructions. A TOML file with no Markdown source is a leftover.
function checkCodexAgents() {
  const out = [];
  for (const [file, assignment] of INSTALL_PREFIX_ASSIGNMENTS) {
    if (!isFile(file)) out.push(fail(CHECK_CODEX_AGENTS, file, REASON_MISSING_FILE));
    else if (!(readText(file) ?? "").includes(assignment)) {
      out.push(fail(CHECK_CODEX_AGENTS, file, `${REASON_PREFIX_MISSING} ${assignment}`));
    }
  }
  const entries = visibleEntries(AGENT_DIR);
  for (const entry of agentSources(AGENT_DIR)) {
    const source = `${AGENT_DIR}/${entry}`;
    const target = `${AGENT_DIR}/${codexFileFor(entry)}`;
    let expected;
    try {
      expected = renderCodexAgent(readText(source) ?? "");
    } catch (error) {
      out.push(fail(CHECK_CODEX_AGENTS, source, error instanceof Error ? error.message : String(error)));
      continue;
    }
    if (!isFile(target)) out.push(fail(CHECK_CODEX_AGENTS, target, REASON_MISSING_FILE));
    else if (readText(target) !== expected) out.push(fail(CHECK_CODEX_AGENTS, target, REASON_AGENT_STALE));
  }
  for (const entry of entries.filter((name) => name.endsWith(AGENT_TARGET_SUFFIX))) {
    const source = `${entry.slice(0, -AGENT_TARGET_SUFFIX.length)}${AGENT_SOURCE_SUFFIX}`;
    if (!entries.includes(source)) out.push(fail(CHECK_CODEX_AGENTS, `${AGENT_DIR}/${entry}`, REASON_AGENT_ORPHAN));
  }
  return out;
}

// Each Claude agent file must open with frontmatter that has the required keys,
// and its name must match the file name.
function checkClaudeAgents() {
  const files = agentSources(AGENT_DIR);
  if (files.length === 0) {
    return [fail(CHECK_CLAUDE_AGENTS, AGENT_DIR, REASON_NO_CLAUDE_AGENTS)];
  }
  const out = [];
  for (const entry of files) {
    const file = `${AGENT_DIR}/${entry}`;
    const block = splitFrontmatter(readText(file) ?? "")?.block ?? [];
    for (const key of REQUIRED_FIELDS) {
      if (!block.some((line) => line.startsWith(`${key}:`))) {
        out.push(fail(CHECK_CLAUDE_AGENTS, file, `${REASON_AGENT_KEY} ${key}`));
      }
    }
    const name = block.find((line) => line.startsWith(NAME_KEY_PREFIX))?.slice(NAME_KEY_PREFIX.length).trim();
    if (name !== undefined && `${name}${AGENT_SOURCE_SUFFIX}` !== entry) {
      out.push(fail(CHECK_CLAUDE_AGENTS, file, REASON_AGENT_NAME));
    }
  }
  return out;
}

// The delegation roster must list exactly the agents in the agents folder. Names come from the
// file names, because check 13 already ties each frontmatter name to its file.
function checkDelegationRoster() {
  if (!isFile(DELEGATION_SKILL)) return [fail(CHECK_DELEGATION_ROSTER, DELEGATION_SKILL, REASON_MISSING_FILE)];
  const agents = agentSources(AGENT_DIR).map((entry) => entry.slice(0, -AGENT_SOURCE_SUFFIX.length));
  if (agents.length === 0) return [];
  const text = readText(DELEGATION_SKILL) ?? "";
  const rows = [...text.matchAll(ROSTER_ROW_PATTERN)].map((match) => match[ROSTER_ROW_NAME_GROUP]);
  const report = (reason, names) =>
    names.map((name) => fail(CHECK_DELEGATION_ROSTER, DELEGATION_SKILL, `${reason} ${CODEX_NAME_PREFIX}${name}`));
  return [
    ...report(REASON_NO_ROSTER_ROW, agents.filter((name) => !rows.includes(name))),
    ...report(REASON_UNKNOWN_ROSTER_AGENT, [...new Set(rows)].filter((name) => !agents.includes(name)).sort()),
  ];
}

// Every description a manifest or marketplace file shows for the plugin; a missing one reads as "".
function shownDescriptions(file) {
  const parsed = parseJson(file);
  if (!parsed.ok || !isObject(parsed.value)) return [];
  const { description, metadata, plugins } = parsed.value;
  if (!Array.isArray(plugins)) return [description ?? ""];
  const name = jsonField(ROOT_PLUGIN, "name");
  const entries = plugins.filter((entry) => isObject(entry) && entry.name === name);
  return [metadata?.description ?? "", ...entries.map((entry) => entry.description ?? "")];
}

// The Codex marketplace format has no description, so only the Claude files are compared.
function checkDescriptions() {
  const expected = jsonField(ROOT_PLUGIN, "description");
  if (expected === "") return [];
  return [CLAUDE_PLUGIN, CLAUDE_MARKET]
    .filter((file) => shownDescriptions(file).some((text) => text !== expected))
    .map((file) => fail(CHECK_DESCRIPTIONS, file, `${REASON_DESCRIPTION_MISMATCH} ${ROOT_PLUGIN}`));
}

const CHECKS = [
  checkJsonParses,
  checkManifests,
  checkLinks,
  checkOldNames,
  checkSkills,
  checkResearchBrief,
  checkReadme,
  checkSharedCopies,
  checkTemplateStatuses,
  checkStorageLinks,
  checkExecutionPhrases,
  checkPluginFolder,
  checkCodexAgents,
  checkClaudeAgents,
  checkReviewStacks,
  checkDelegationRoster,
  checkDescriptions,
  checkTypography,
];

function main() {
  const root = process.argv[2] || path.resolve(import.meta.dirname, PARENT_DIR);
  try {
    process.chdir(root);
  } catch {
    console.error(`${REASON_NO_ROOT} ${root}`);
    return 1;
  }
  const failures = CHECKS.flatMap((check) => check());
  if (failures.length === 0) return 0;
  console.log(failures.join("\n"));
  return 1;
}

process.exitCode = main();
