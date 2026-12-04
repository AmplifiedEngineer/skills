// @ts-check
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  REASON_BAD_LINE,
  REASON_CONTROL_CHARACTER,
  REASON_UNSUPPORTED_VALUE,
  renderCodexAgent,
} from "../scripts/codex-agents.mjs";

const AGENT = [
  "---",
  "name: scout",
  'description: Finds "things" fast.',
  "model: haiku",
  "effort: max",
  "tools: Read, Grep",
  "---",
  "",
  "    Indented first line.",
  "Second line with a \\ backslash.",
  "",
].join("\n");

const EXPECTED_TOML = [
  'name = "ae-scout"',
  'description = "Finds \\"things\\" fast."',
  'model_reasoning_effort = "xhigh"',
  "developer_instructions = '''",
  "    Indented first line.",
  "Second line with a \\ backslash.",
  "'''",
  "",
].join("\n");

test("renders the prefixed name, escaped description, mapped effort and verbatim body", () => {
  // Arrange
  const source = AGENT;

  // Act
  const toml = renderCodexAgent(source);

  // Assert
  assert.equal(toml, EXPECTED_TOML);
});

test("a file with CRLF line endings renders the same TOML", () => {
  // Arrange
  const source = AGENT.replaceAll("\n", "\r\n");

  // Act
  const toml = renderCodexAgent(source);

  // Assert
  assert.equal(toml, EXPECTED_TOML);
});

test("leaves out the effort when the agent sets none", () => {
  // Arrange
  const source = AGENT.replace("effort: max\n", "");

  // Act
  const toml = renderCodexAgent(source);

  // Assert
  assert.doesNotMatch(toml, /model_reasoning_effort/);
});

const REJECTED = [
  ["a single-quoted value", AGENT.replace('description: Finds "things" fast.', "description: 'x'"), REASON_UNSUPPORTED_VALUE],
  ["a folded block value", AGENT.replace('description: Finds "things" fast.', "description: >\n  x"), REASON_UNSUPPORTED_VALUE],
  ["a line that is not key: value", AGENT.replace("tools: Read, Grep", "- Read"), REASON_BAD_LINE],
  ["a control character in the body", AGENT.replace("Second line", "Second\u007f line"), REASON_CONTROL_CHARACTER],
];

for (const [label, source, reason] of REJECTED) {
  test(`rejects ${label}`, () => {
    // Arrange
    const render = () => renderCodexAgent(source);

    // Act and Assert
    assert.throws(render, (error) => error instanceof Error && error.message.startsWith(reason));
  });
}
