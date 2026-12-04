// @ts-check
/**
 * Turns a Claude Code agent file (Markdown with frontmatter) into its Codex custom agent (TOML),
 * so one set of instructions serves both hosts. Shared by build-agents.mjs, check.mjs and
 * smoke-install.mjs.
 */
import { readdirSync } from "node:fs";

export const AGENT_DIR = "plugins/ae/agents";
export const AGENT_SOURCE_SUFFIX = ".md";
export const AGENT_TARGET_SUFFIX = ".toml";
// Codex reads every agent from one shared folder, so the prefix keeps ours apart from the user's.
// The installers repeat it, and check.mjs fails when they disagree with this value.
export const CODEX_NAME_PREFIX = "ae-";
export const REQUIRED_FIELDS = ["name", "description"];

const FRONTMATTER_FENCE = "---";
const LINE_BREAK = /\r?\n/;
const FIELD_LINE = /^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/;
const DOUBLE_QUOTE = '"';
const UNSUPPORTED_VALUE_START = ["'", ">", "|"];
const LEADING_BLANK_LINES = /^(?:[ \t]*\n)+/;
// TOML forbids these control characters in strings; tab and newline are allowed.
const TOML_FORBIDDEN_CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/;
const TOML_LITERAL_DELIMITER = "'''";
// Codex has no "max" effort, so it takes the highest level Codex accepts.
const EFFORT_TO_CODEX = new Map([
  ["low", "low"],
  ["medium", "medium"],
  ["high", "high"],
  ["xhigh", "xhigh"],
  ["max", "xhigh"],
]);

export const REASON_NO_FRONTMATTER = "has no frontmatter block";
export const REASON_MISSING_FIELD = "is missing a required key:";
export const REASON_BAD_LINE = "has a frontmatter line that is not key: value:";
export const REASON_UNSUPPORTED_VALUE = "uses a quoted or multi-line value Codex rendering does not support:";
export const REASON_UNKNOWN_EFFORT = "has an effort Codex cannot map:";
export const REASON_CONTROL_CHARACTER = "contains a control character TOML cannot hold";
export const REASON_LITERAL_DELIMITER = `body contains ${TOML_LITERAL_DELIMITER}, which a TOML literal string cannot hold`;

/** Sorted names in a folder, without hidden files. */
export function visibleEntries(dir) {
  try {
    return readdirSync(dir)
      .filter((name) => !name.startsWith("."))
      .sort();
  } catch {
    return [];
  }
}

/** The agent Markdown file names in a folder, sorted. */
export function agentSources(dir) {
  return visibleEntries(dir).filter((name) => name.endsWith(AGENT_SOURCE_SUFFIX));
}

/** The TOML file name that sits beside a given agent Markdown file name. */
export function codexFileFor(markdownName) {
  return `${markdownName.slice(0, -AGENT_SOURCE_SUFFIX.length)}${AGENT_TARGET_SUFFIX}`;
}

/** The frontmatter lines and the body lines, or undefined when there is no frontmatter block. */
export function splitFrontmatter(text) {
  const lines = text.split(LINE_BREAK);
  if (lines[0] !== FRONTMATTER_FENCE) return undefined;
  const end = lines.indexOf(FRONTMATTER_FENCE, 1);
  return end === -1 ? undefined : { block: lines.slice(1, end), body: lines.slice(end + 1) };
}

// Only plain and double-quoted single-line values are supported, so nothing is lost silently.
function parseValue(raw, line) {
  const value = raw.trim();
  if (UNSUPPORTED_VALUE_START.some((start) => value.startsWith(start))) {
    throw new Error(`${REASON_UNSUPPORTED_VALUE} ${line}`);
  }
  if (!value.startsWith(DOUBLE_QUOTE)) return value;
  try {
    return JSON.parse(value);
  } catch {
    throw new Error(`${REASON_UNSUPPORTED_VALUE} ${line}`);
  }
}

/**
 * Splits an agent file into its frontmatter fields and its body. Throws an Error whose message is
 * a reason ready for a FAIL line when the file cannot become a Codex agent.
 */
export function parseAgent(text) {
  const parts = splitFrontmatter(text);
  if (parts === undefined) throw new Error(REASON_NO_FRONTMATTER);
  const fields = Object.create(null);
  for (const line of parts.block) {
    if (line.trim() === "") continue;
    const match = line.match(FIELD_LINE);
    if (match === null) throw new Error(`${REASON_BAD_LINE} ${line}`);
    fields[match[1]] = parseValue(match[2], line);
  }
  for (const key of REQUIRED_FIELDS) {
    if (!fields[key]) throw new Error(`${REASON_MISSING_FIELD} ${key}`);
  }
  const body = `${parts.body.join("\n").replace(LEADING_BLANK_LINES, "").trimEnd()}\n`;
  if (body.includes(TOML_LITERAL_DELIMITER)) throw new Error(REASON_LITERAL_DELIMITER);
  const values = [body, ...Object.values(fields)];
  if (values.some((value) => TOML_FORBIDDEN_CONTROL.test(value))) {
    throw new Error(REASON_CONTROL_CHARACTER);
  }
  return { fields, body };
}

// JSON string escapes are a subset of TOML basic string escapes.
function tomlString(value) {
  return JSON.stringify(value);
}

/**
 * The Codex TOML for an agent Markdown file. The model stays unset because Claude model names
 * mean nothing to Codex; the effort carries over as model_reasoning_effort.
 */
export function renderCodexAgent(text) {
  const { fields, body } = parseAgent(text);
  const lines = [
    `name = ${tomlString(`${CODEX_NAME_PREFIX}${fields.name}`)}`,
    `description = ${tomlString(fields.description)}`,
  ];
  if (fields.effort !== undefined) {
    const effort = EFFORT_TO_CODEX.get(fields.effort);
    if (effort === undefined) throw new Error(`${REASON_UNKNOWN_EFFORT} ${fields.effort}`);
    lines.push(`model_reasoning_effort = ${tomlString(effort)}`);
  }
  lines.push(`developer_instructions = ${TOML_LITERAL_DELIMITER}`, `${body}${TOML_LITERAL_DELIMITER}`);
  return `${lines.join("\n")}\n`;
}
