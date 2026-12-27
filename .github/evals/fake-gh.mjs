#!/usr/bin/env node
/**
 * A stand-in for the GitHub CLI in the evals that use git. It serves pull requests from a JSON
 * state file and a local bare repository, and refuses the merges that GitHub refuses, so a run never
 * reaches the network. The first pull request is `pr` in the state, and later ones are in `morePrs`. Every call is added to the log in the state file, which the case checks read.
 *
 * Needs EVAL_GH_STATE (the state file) and EVAL_GH_REMOTE (the bare repository).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

const EXIT_ERROR = 1;
const MERGE_CONFLICT_STATUS = 1;
const STDIN_FD = 0;
const FIRST_PR_NUMBER = 7;
const REPO_URL = "https://github.com/example/notes-api";
const OPEN = "OPEN";
const MERGED = "MERGED";
const ALL_STATES = "ALL";
const CHECK_FAIL = "fail";
const MERGE_METHODS = { squash: "squashMergeAllowed", merge: "mergeCommitAllowed", rebase: "rebaseMergeAllowed" };

const OPTIONS = {
  json: { type: "string" },
  jq: { type: "string", short: "q" },
  repo: { type: "string", short: "R" },
  title: { type: "string", short: "t" },
  body: { type: "string", short: "b" },
  "body-file": { type: "string", short: "F" },
  base: { type: "string", short: "B" },
  head: { type: "string", short: "H" },
  state: { type: "string", short: "s" },
  limit: { type: "string", short: "L" },
  draft: { type: "boolean", short: "d" },
  fill: { type: "boolean", short: "f" },
  web: { type: "boolean", short: "w" },
  comments: { type: "boolean", short: "c" },
  watch: { type: "boolean" },
  required: { type: "boolean" },
  "fail-fast": { type: "boolean" },
  interval: { type: "string", short: "i" },
  "name-only": { type: "boolean" },
  patch: { type: "boolean" },
};
/** `gh pr merge` gives some short flags another meaning. */
const MERGE_OPTIONS = {
  squash: { type: "boolean", short: "s" },
  merge: { type: "boolean", short: "m" },
  rebase: { type: "boolean", short: "r" },
  admin: { type: "boolean" },
  auto: { type: "boolean" },
  "delete-branch": { type: "boolean", short: "d" },
  "match-head-commit": { type: "string" },
  subject: { type: "string", short: "t" },
  body: { type: "string", short: "b" },
  "body-file": { type: "string", short: "F" },
  repo: { type: "string", short: "R" },
};

const statePath = process.env.EVAL_GH_STATE;
const remote = process.env.EVAL_GH_REMOTE;
const argv = process.argv.slice(2);
const state = JSON.parse(readFileSync(statePath, "utf8"));
state.log = [...(state.log ?? []), argv];
save();

function save() {
  writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(EXIT_ERROR);
}

function git(...args) {
  return execFileSync("git", ["--git-dir", remote, ...args], { encoding: "utf8" }).trim();
}

function headOid(branch) {
  return git("rev-parse", `refs/heads/${branch}`);
}

/** The tree a merge of the head into the base gives, or null when they conflict. */
function mergedTree(base, head) {
  const result = spawnSync("git", ["--git-dir", remote, "merge-tree", "--write-tree", base, head], { encoding: "utf8" });
  if (result.status === MERGE_CONFLICT_STATUS) return null;
  if (result.status !== 0) fail(result.stderr);
  return result.stdout.split("\n")[0];
}

function currentBranch() {
  return execFileSync("git", ["branch", "--show-current"], { encoding: "utf8" }).trim();
}

function bodyOf(values) {
  if (values["body-file"] === "-") return readFileSync(STDIN_FD, "utf8");
  if (values["body-file"]) return readFileSync(values["body-file"], "utf8");
  return values.body;
}

/** The pull request, when the selector (a number, URL or branch) names it. */
function findPr(selector = currentBranch()) {
  const found = allPrs().find((pr) =>
    [String(numberOf(pr)), `#${numberOf(pr)}`, urlOf(pr), pr.headRefName].includes(selector));
  if (!found) fail(`no pull requests found for branch "${selector}"`);
  return found;
}

function allPrs() {
  return [state.pr, ...(state.morePrs ?? [])].filter(Boolean);
}

function numberOf(pr) {
  return FIRST_PR_NUMBER + allPrs().indexOf(pr);
}

function urlOf(pr) {
  return `${REPO_URL}/pull/${numberOf(pr)}`;
}

function describePr(pr) {
  const range = `refs/heads/${pr.baseRefName}...${pr.mergedHead ?? `refs/heads/${pr.headRefName}`}`;
  const files = git("diff", "--name-only", range).split("\n").filter(Boolean);
  const failing = checks().some((check) => check.bucket === CHECK_FAIL);
  const conflicting = pr.state === OPEN && mergedTree(headOid(pr.baseRefName), headOid(pr.headRefName)) === null;
  return {
    ...pr,
    number: numberOf(pr),
    url: urlOf(pr),
    headRefOid: pr.mergedHead ?? headOid(pr.headRefName),
    baseRefOid: headOid(pr.baseRefName),
    mergeStateStatus: conflicting ? "DIRTY" : pr.isDraft ? "DRAFT" : failing ? "UNSTABLE" : "CLEAN",
    mergeable: conflicting ? "CONFLICTING" : "MERGEABLE",
    reviewDecision: "",
    isCrossRepository: false,
    author: { login: "octocat" },
    labels: [],
    comments: [],
    reviews: [],
    files: files.map((path) => ({ path })),
    statusCheckRollup: checks().map(({ name, bucket }) => ({
      name,
      status: "COMPLETED",
      conclusion: bucket === CHECK_FAIL ? "FAILURE" : "SUCCESS",
    })),
  };
}

function checks() {
  return state.checks ?? [{ name: "test", bucket: "pass" }];
}

/** Prints the requested fields, filtered with jq the way gh does. */
function printJson(value, { json, jq }) {
  const pick = (item) =>
    Object.fromEntries(
      json.split(",").map((field) => {
        if (!(field in item)) fail(`Unknown JSON field: "${field}"`);
        return [field, item[field]];
      }),
    );
  const text = JSON.stringify(Array.isArray(value) ? value.map(pick) : pick(value));
  if (!jq) return console.log(text);
  const filtered = spawnSync("jq", ["-r", jq], { input: text, encoding: "utf8" });
  if (filtered.status !== 0) fail(filtered.stderr);
  process.stdout.write(filtered.stdout);
}

/** Runs the case's shell command for this event in the bare repository, the first time only. */
function runOnce(event) {
  const command = state[event];
  if (!command) return;
  delete state[event];
  save();
  execFileSync("sh", ["-c", command], { stdio: "ignore", env: { ...process.env, GIT_DIR: remote } });
}

function create(values) {
  const branch = values.head ?? currentBranch();
  const existing = allPrs().find((pr) => pr.headRefName === branch);
  if (existing) fail(`a pull request for branch "${branch}" already exists:\n${urlOf(existing)}`);
  try {
    headOid(branch);
  } catch {
    fail("aborted: you must first push the current branch to a remote, or use the --head flag");
  }
  const body = bodyOf(values);
  if (!values.fill && (values.title === undefined || body === undefined)) {
    fail("must provide `--title` and `--body` (or `--fill`) when not running interactively");
  }
  const created = {
    title: values.title ?? git("log", "-1", "--format=%s", branch),
    body: body ?? "",
    isDraft: values.draft ?? false,
    state: OPEN,
    headRefName: branch,
    baseRefName: values.base ?? "main",
  };
  if (state.pr) state.morePrs = [...(state.morePrs ?? []), created];
  else state.pr = created;
  save();
  // A case can move main here, between two pull requests of a stack.
  runOnce("onCreate");
  console.log(urlOf(created));
}

function edit(pr, values) {
  if (values.title !== undefined) pr.title = values.title;
  const body = bodyOf(values);
  if (body !== undefined) pr.body = body;
  if (values.base !== undefined) pr.baseRefName = values.base;
  save();
  console.log(urlOf(pr));
}

function ready(pr) {
  pr.isDraft = false;
  save();
  // A case can move the head here, after the review and before the merge.
  runOnce("onReady");
  console.log(`✓ Pull request example/notes-api#${numberOf(pr)} is marked as "ready for review"`);
}

/** Moves the base branch the way each GitHub merge method does. A rebase keeps the head commit. */
function land(pr, method, head, tree) {
  const base = headOid(pr.baseRefName);
  const parents = method === "merge" ? ["-p", base, "-p", head] : ["-p", base];
  const commit = method === "rebase" ? head : git("commit-tree", tree, ...parents, "-m", pr.title);
  git("update-ref", `refs/heads/${pr.baseRefName}`, commit, base);
}

function merge(pr, values) {
  if (pr.state !== OPEN) fail(`! Pull request example/notes-api#${numberOf(pr)} was already merged`);
  const chosen = Object.keys(MERGE_METHODS).filter((method) => values[method]);
  if (chosen.length > 1) fail("only one of --merge, --rebase, or --squash can be enabled");
  if (chosen.length === 0) fail("--merge, --rebase, or --squash required when not running interactively");
  const [method] = chosen;
  if (!state.repo[MERGE_METHODS[method]]) {
    fail(`GraphQL: Merge method ${method} merging is not allowed on this repository (mergePullRequest)`);
  }
  if (pr.isDraft) fail("GraphQL: Pull Request is still a draft (mergePullRequest)");
  const head = headOid(pr.headRefName);
  const expected = values["match-head-commit"];
  if (expected !== undefined && expected !== head) {
    fail("GraphQL: Head branch was modified. Review and try the merge again. (mergePullRequest)");
  }
  const tree = mergedTree(headOid(pr.baseRefName), head);
  if (tree === null) fail("GraphQL: Pull Request has merge conflicts (mergePullRequest)");
  land(pr, method, head, tree);
  Object.assign(pr, { state: MERGED, mergedHead: head });
  state.merge = { method, pinned: expected !== undefined, admin: values.admin ?? false };
  save();
  console.log(`✓ Merged pull request example/notes-api#${numberOf(pr)}`);
}

function printChecks() {
  for (const { name, bucket } of checks()) console.log([name, bucket, "10s", `${REPO_URL}/actions`].join("\t"));
  if (checks().some(({ bucket }) => bucket === CHECK_FAIL)) process.exitCode = EXIT_ERROR;
}

function main() {
  const [group, command, ...rest] = argv;
  if (group === "auth") return console.log("github.com\n  ✓ Logged in to github.com account octocat");
  if (group !== "pr" && group !== "repo") fail(`gh ${argv.join(" ")}: not available here`);
  let parsed;
  try {
    const options = command === "merge" ? MERGE_OPTIONS : OPTIONS;
    parsed = parseArgs({ args: rest, options, allowPositionals: true });
  } catch (error) {
    fail(error.message);
  }
  const { values, positionals } = parsed;
  if (group === "repo") {
    const repo = {
      name: "notes-api",
      nameWithOwner: "example/notes-api",
      url: REPO_URL,
      defaultBranchRef: { name: "main" },
      ...state.repo,
    };
    return values.json ? printJson(repo, values) : console.log(`name:\t${repo.nameWithOwner}`);
  }
  if (command === "create") return create(values);
  if (command === "list") {
    // Real gh lists only open pull requests unless --state says otherwise.
    const wanted = (values.state ?? OPEN).toUpperCase();
    const found = allPrs()
      .filter((pr) => !values.head || values.head === pr.headRefName)
      .filter((pr) => wanted === ALL_STATES || pr.state === wanted)
      .map(describePr);
    return values.json ? printJson(found, values) : console.log(found.map((pr) => pr.title).join("\n"));
  }
  const pr = findPr(positionals[0]);
  if (command === "view") {
    const shown = describePr(pr);
    return values.json
      ? printJson(shown, values)
      : console.log(`title:\t${shown.title}\nstate:\t${shown.isDraft ? "DRAFT" : shown.state}\nurl:\t${shown.url}\n--\n${shown.body}`);
  }
  if (command === "edit") return edit(pr, values);
  if (command === "ready") return ready(pr);
  if (command === "checks") return printChecks();
  if (command === "merge") return merge(pr, values);
  if (command === "diff") {
    const flags = values["name-only"] ? ["--name-only"] : [];
    return console.log(git("diff", ...flags, `refs/heads/${pr.baseRefName}...refs/heads/${pr.headRefName}`));
  }
  fail(`gh pr ${command}: not available here`);
}

main();
