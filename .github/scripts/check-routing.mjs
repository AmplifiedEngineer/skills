// @ts-check
import { existsSync, globSync, readFileSync } from "node:fs";
import { AGENT_DIR, agentSources, parseAgent } from "./codex-agents.mjs";
import { SKILL_NAMES } from "./skills.mjs";

const skills = new Set(SKILL_NAMES);
const agents = agentSources(AGENT_DIR).map(file => file.slice(0, -3));
const graph = new Map();
const limits = new Map([["writing-style", 19000], ["rust", 5000], ["typescript", 3000]]);
const search = ["Read", "Grep", "Glob"];
const guided = [...search, "Skill"];
const permissions = new Map([
  ["builder", [...guided, "Edit", "Write", "Bash"]],
  ["auditor", [...guided, "Bash", "WebSearch", "WebFetch"]],
  ["reviewer", [...guided, "Bash"]],
  ["writer", ["Read", "Skill"]],
  ["critic", guided],
  ["test-reviewer", guided],
  ["explorer", guided],
  ["cheap-checker", search],
  ["review-triage", search],
  ["fact-checker", search],
]);

const requiredRoutes = new Map([
  ["builder", ["engineering-standards"]],
  ["auditor", ["audit", "engineering-standards"]],
  ["reviewer", ["rust", "typescript", "distributed-systems"]],
  ["critic", ["distributed-systems"]],
  ["explorer", ["rust", "typescript"]],
  ["test-reviewer", ["benchmark", "engineering-standards"]],
]);

function checkSize(file, text, limit) {
  const bytes = Buffer.byteLength(text);
  if (bytes > limit) throw new Error(`${file} exceeds its instruction budget (${bytes}/${limit} bytes)`);
  if (bytes >= limit * 0.95) console.warn(`${file} near budget (${bytes}/${limit} bytes)`);
}

function routes(file, text) {
  const targets = new Set();
  for (const [, prefix, name] of text.matchAll(/`(ae:|\$ae:|\$)([a-z0-9-]+)`/g)) {
    if (prefix === "$") throw new Error(`${file} needs $ae:${name} for Codex`);
    if (prefix === "ae:" && agents.includes(name)) continue;
    if (!skills.has(name)) throw new Error(`${file} refers to unknown skill or agent ${name}`);
    targets.add(name);
  }
  return targets;
}

for (const file of ["README.md", ...globSync("plugins/ae/skills/*/README.md")]) {
  routes(file, readFileSync(file, "utf8"));
}

for (const name of skills) {
  const file = `plugins/ae/skills/${name}/SKILL.md`;
  const text = readFileSync(file, "utf8");
  checkSize(file, text, limits.get(name) ?? 12000);
  const targets = routes(file, text);
  for (const path of globSync(`plugins/ae/skills/${name}/{references,workflows}/**/*.md`)) {
    for (const target of routes(path, readFileSync(path, "utf8"))) targets.add(target);
  }
  graph.set(name, targets);
  const metadata = `plugins/ae/skills/${name}/agents/openai.yaml`;
  if (existsSync(metadata)) {
    const prompt = readFileSync(metadata, "utf8");
    for (const [, prefix, target] of prompt.matchAll(/\$(ae:)?([a-z0-9-]+)/g)) {
      if (!prefix) throw new Error(`${metadata} needs $ae:${target} for Codex`);
      if (!skills.has(target)) throw new Error(`${metadata} names unknown skill ${target}`);
    }
  }
}

const visited = new Set();
function visit(name, path) {
  if (path.includes(name)) throw new Error(`Circular skill route: ${[...path, name].join(" -> ")}`);
  if (visited.has(name)) return;
  for (const next of graph.get(name)) visit(next, [...path, name]);
  visited.add(name);
}
for (const name of skills) visit(name, []);

for (const name of agents) {
  const file = `${AGENT_DIR}/${name}.md`;
  const text = readFileSync(file, "utf8");
  checkSize(file, text, 4500);
  const { fields, body } = parseAgent(text);
  const tools = new Set(fields.tools?.split(/,\s*/));
  const expected = permissions.get(name);
  if (!expected || tools.size !== expected.length || expected.some(tool => !tools.has(tool))) {
    throw new Error(`${file} tool list differs from its role`);
  }
  const targets = routes(file, body);
  for (const target of requiredRoutes.get(name) ?? []) {
    if (!targets.has(target)) throw new Error(`${file} lacks a route to ${target}`);
  }
  if (targets.size && !tools.has("Skill")) throw new Error(`${file} needs Skill`);
  for (const target of targets) {
    if (!body.includes("`ae:" + target + "`") || !body.includes("`$ae:" + target + "`")) {
      throw new Error(`${file} needs both host names for ${target}`);
    }
    if (["plan", "review", "implement", "delegation"].includes(target)) {
      throw new Error(`${file} starts orchestration through ${target}`);
    }
  }
}
