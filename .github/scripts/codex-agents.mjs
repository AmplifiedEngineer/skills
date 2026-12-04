// @ts-check
/**
 * Turns a Claude Code agent file (Markdown with frontmatter) into its Codex custom agent (TOML),
 * so one set of instructions serves both hosts. Shared by build-agents.mjs and check.mjs.
 */

export const AGENT_DIR = "plugins/ae/agents";
export const AGENT_SOURCE_SUFFIX = ".md";
export const AGENT_TARGET_SUFFIX = ".toml";
// Codex reads every agent from one shared folder, so the prefix keeps ours apart from the user's.
export const CODEX_NAME_PREFIX = "ae-";

const FRONTMATTER_FENCE = "---";
const FIELD_SEPARATOR = ":";
const QUOTE = '"';
const TOML_LITERAL_DELIMITER = "'''";
const REQUIRED_FIELDS = ["name", "description"];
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
export const REASON_UNKNOWN_EFFORT = "has an effort Codex cannot map:";
export const REASON_LITERAL_DELIMITER = `body contains ${TOML_LITERAL_DELIMITER}, which a TOML literal string cannot hold`;

/** The TOML file name that sits beside a given agent Markdown file name. */
export function codexFileFor(markdownName) {
  return `${markdownName.slice(0, -AGENT_SOURCE_SUFFIX.length)}${AGENT_TARGET_SUFFIX}`;
}

function parseValue(raw) {
  const value = raw.trim();
  return value.startsWith(QUOTE) && value.endsWith(QUOTE) ? JSON.parse(value) : value;
}

/**
 * Splits an agent file into its frontmatter fields and its body. Throws an Error whose message is
 * a reason ready for a FAIL line when the file cannot become a Codex agent.
 */
export function parseAgent(text) {
  const lines = text.split("\n");
  const end = lines[0] === FRONTMATTER_FENCE ? lines.indexOf(FRONTMATTER_FENCE, 1) : -1;
  if (end === -1) throw new Error(REASON_NO_FRONTMATTER);
  const fields = Object.create(null);
  for (const line of lines.slice(1, end)) {
    const at = line.indexOf(FIELD_SEPARATOR);
    if (at > 0) fields[line.slice(0, at).trim()] = parseValue(line.slice(at + 1));
  }
  for (const key of REQUIRED_FIELDS) {
    if (!fields[key]) throw new Error(`${REASON_MISSING_FIELD} ${key}`);
  }
  const body = `${lines.slice(end + 1).join("\n").trim()}\n`;
  if (body.includes(TOML_LITERAL_DELIMITER)) throw new Error(REASON_LITERAL_DELIMITER);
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
