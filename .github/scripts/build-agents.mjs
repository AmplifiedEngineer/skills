// @ts-check
/**
 * Writes the Codex TOML twin of every agent Markdown file in plugins/ae/agents. Run it after
 * editing an agent; check.mjs fails while a committed TOML file differs from this output.
 *
 * Usage: node .github/scripts/build-agents.mjs [repo-root]. Prints each file it changed.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AGENT_DIR, agentSources, codexFileFor, renderCodexAgent } from "./codex-agents.mjs";

const PARENT_DIR = "../..";
const ENCODING = "utf8";
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const REASON_NO_SOURCES = "no agent Markdown files found";

function readOrEmpty(file) {
  try {
    return readFileSync(file, ENCODING);
  } catch {
    return "";
  }
}

function main() {
  const root = process.argv[2] || path.resolve(import.meta.dirname, PARENT_DIR);
  const dir = path.join(root, AGENT_DIR);
  const sources = agentSources(dir);
  if (sources.length === 0) {
    console.error(`FAIL file=${AGENT_DIR}: ${REASON_NO_SOURCES}`);
    return EXIT_FAILED;
  }
  let status = EXIT_OK;
  for (const name of sources) {
    const target = path.join(dir, codexFileFor(name));
    let toml;
    try {
      toml = renderCodexAgent(readFileSync(path.join(dir, name), ENCODING));
    } catch (error) {
      console.error(`FAIL file=${AGENT_DIR}/${name}: ${error instanceof Error ? error.message : error}`);
      status = EXIT_FAILED;
      continue;
    }
    if (readOrEmpty(target) === toml) continue;
    writeFileSync(target, toml);
    console.log(`wrote ${path.relative(root, target)}`);
  }
  return status;
}

process.exitCode = main();
