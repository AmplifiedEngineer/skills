// @ts-check
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { REPO_ROOT, runCommand } from "./helpers.mjs";

const SCRIPT = path.join(REPO_ROOT, ".github/scripts/sync-release-pr.sh");
const VERSION_SCRIPT_REL = ".github/scripts/sync-version.mjs";
const PLUGIN_FILE = "plugins/ae/plugin.json";
const CLAUDE_FILE = "plugins/ae/.claude-plugin/plugin.json";
const MANIFEST_FILES = [PLUGIN_FILE, CLAUDE_FILE];
const SKILL_FILE = "plugins/ae/skills/plan/SKILL.md";
const DOC_FILE = "README.md";
const MAIN_BRANCH = "main";
const PR_BRANCH = "feature";
const PR_NUMBER = "7";
const REPOSITORY = "owner/repo";
const FORK_REPOSITORY = "someone/fork";
const FORK_URL = `https://github.com/${FORK_REPOSITORY}.git`;
const BASE_VERSION = "0.1.0";
const NEXT_VERSION = "0.2.0";
const BASE_TAG = `v${BASE_VERSION}`;
const FEATURE_TITLE = "feat: add a step";
const STATUS_CONTEXT = "release / verify";
const UNKNOWN_SHA = "0".repeat(40);
const GH_STUB_MODE = 0o755;
const EXIT_OK = 0;
const EXIT_FAILED = 1;
const ENCODING = "utf8";
const NO_STATUS_DESCRIPTION = "No release-worthy files changed";
const UPDATE_FAILED_LINE = `::error::Pull request ${PR_NUMBER} could not merge main. Merge main into the branch by hand.`;

const GH_STUB = String.raw`#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const dir = process.env.GH_STUB_DIR;
const args = process.argv.slice(2);
const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
const behavior = JSON.parse(read("behavior.json"));
const isGraphql = args.includes("graphql");
const stdin = isGraphql ? fs.readFileSync(0, "utf8") : null;
fs.appendFileSync(path.join(dir, "calls.jsonl"), JSON.stringify({ args, stdin }) + "\n");

if (args[0] === "workflow") {
  process.exit(0);
}
if (isGraphql) {
  process.stdout.write(behavior.commitOid + "\n");
} else if (args.includes("PUT")) {
  if (behavior.updateBranchFails) process.exit(1);
} else if (args.includes("POST")) {
  // The status post prints nothing the script reads.
} else if (args.includes("--paginate")) {
  process.stdout.write(read("files.txt"));
} else {
  process.stdout.write(read("pull-request.json"));
}
`;

/**
 * @typedef {object} SceneOptions
 * @property {string} [branchVersion] Version both manifests hold on the pull request branch.
 * @property {string} [changedFile] The file the pull request changes.
 * @property {boolean} [fork] Serve the pull request branch from a fork instead of origin.
 * @property {boolean} [behind] Move main past the branch point after the branch is made.
 * @property {string} [headRepo] The head repository GitHub reports. Null means a deleted fork.
 * @property {string} [reportedSha] The head sha GitHub reports.
 * @property {{ updateBranchFails?: boolean }} [behavior]
 */

const COMMIT_OID = "c".repeat(40);

const manifestText = (version) => `{\n  "name": "ae",\n  "version": "${version}"\n}\n`;

function writeManifests(work, version) {
  for (const file of MANIFEST_FILES) writeFileSync(path.join(work, file), manifestText(version));
}

/**
 * Builds a bare origin, a checkout of main with the version script, a pull request branch and a
 * stand-in gh that records every call. Git reads a private config, so the fork URL resolves to a
 * local bare repository and commits are neither signed nor tied to the user's identity.
 * @param {import("node:test").TestContext} t
 * @param {SceneOptions} [options]
 */
function createScene(t, options = {}) {
  const { branchVersion = BASE_VERSION, changedFile = SKILL_FILE, fork = false, behind = false } = options;
  const root = mkdtempSync(path.join(tmpdir(), "ae-sync-pr-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const origin = path.join(root, "origin.git");
  const forkRepo = path.join(root, "fork.git");
  const work = path.join(root, "work");
  const bin = path.join(root, "bin");
  const stubDir = path.join(root, "gh-state");
  for (const dir of [work, bin, stubDir]) mkdirSync(dir);

  const gitConfig = path.join(root, "gitconfig");
  writeFileSync(
    gitConfig,
    `[user]\n\tname = Test\n\temail = test@example.com\n[commit]\n\tgpgsign = false\n[tag]\n\tgpgsign = false\n` +
      `[init]\n\tdefaultBranch = ${MAIN_BRANCH}\n[url "${forkRepo}"]\n\tinsteadOf = ${FORK_URL}\n`,
  );
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: gitConfig,
    GIT_CONFIG_NOSYSTEM: "1",
    GITHUB_REPOSITORY: REPOSITORY,
    GH_STUB_DIR: stubDir,
    PATH: `${bin}${path.delimiter}${process.env.PATH}`,
  };
  const run = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: ENCODING }).trim();

  run(root, "init", "--bare", origin);
  run(root, "init", "--bare", forkRepo);
  run(work, "init");
  run(work, "remote", "add", "origin", origin);
  mkdirSync(path.join(work, path.dirname(VERSION_SCRIPT_REL)), { recursive: true });
  copyFileSync(path.join(REPO_ROOT, VERSION_SCRIPT_REL), path.join(work, VERSION_SCRIPT_REL));
  for (const file of [SKILL_FILE, DOC_FILE]) {
    mkdirSync(path.join(work, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(work, file), "base\n");
  }
  mkdirSync(path.join(work, path.dirname(CLAUDE_FILE)), { recursive: true });
  writeManifests(work, BASE_VERSION);
  run(work, "add", ".");
  run(work, "commit", "--quiet", "-m", "base");
  run(work, "tag", BASE_TAG);
  run(work, "push", "--quiet", "origin", MAIN_BRANCH, "--tags");

  run(work, "checkout", "--quiet", "-b", PR_BRANCH);
  writeFileSync(path.join(work, changedFile), "changed\n");
  writeManifests(work, branchVersion);
  run(work, "commit", "--quiet", "-a", "-m", "change");
  const headSha = run(work, "rev-parse", "HEAD");
  run(work, "push", "--quiet", fork ? forkRepo : "origin", PR_BRANCH);
  run(work, "checkout", "--quiet", MAIN_BRANCH);
  if (behind) {
    writeFileSync(path.join(work, "main-only.txt"), "main moved\n");
    run(work, "add", ".");
    run(work, "commit", "--quiet", "-m", "main moves on");
    run(work, "push", "--quiet", "origin", MAIN_BRANCH);
  }

  const headRepo = "headRepo" in options ? options.headRepo : fork ? FORK_REPOSITORY : REPOSITORY;
  writeFileSync(
    path.join(stubDir, "pull-request.json"),
    JSON.stringify({
      title: FEATURE_TITLE,
      head: {
        ref: PR_BRANCH,
        sha: options.reportedSha ?? headSha,
        repo: headRepo === null || headRepo === undefined ? null : { full_name: headRepo },
      },
    }),
  );
  writeFileSync(path.join(stubDir, "files.txt"), `${changedFile}\n`);
  writeFileSync(
    path.join(stubDir, "behavior.json"),
    JSON.stringify({ commitOid: COMMIT_OID, ...options.behavior }),
  );
  const ghFile = path.join(bin, "gh");
  writeFileSync(ghFile, GH_STUB);
  chmodSync(ghFile, GH_STUB_MODE);

  const callsFile = path.join(stubDir, "calls.jsonl");
  return {
    headSha,
    run: () => runCommand("bash", [SCRIPT, PR_NUMBER], work, env),
    /** @returns {{ args: string[], stdin: string | null }[]} */
    calls: () =>
      readFileSync(callsFile, ENCODING)
        .split("\n")
        .filter((line) => line !== "")
        .map((line) => JSON.parse(line)),
  };
}

const isStatusPost = (call) => call.args.includes("POST");
const isUpdateBranch = (call) => call.args.includes("PUT");
const isCommit = (call) => call.args.includes("graphql");
const isDispatch = (call) => call.args[0] === "workflow";

describe("sync-release-pr.sh when there is nothing to sync", () => {
  it("exits 0 for a deleted fork after reading only the pull request", (t) => {
    const scene = createScene(t, { headRepo: null });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    assert.match(result.lines.join("\n"), /has no head repository/);
    assert.equal(scene.calls().length, 1);
  });

  it("exits 0 when the head moved after the run started", (t) => {
    const scene = createScene(t, { reportedSha: UNKNOWN_SHA });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    assert.match(result.lines.join("\n"), /moved after this run started/);
    assert.equal(scene.calls().length, 1);
  });
});

describe("sync-release-pr.sh when the branch is behind main", () => {
  it("asks GitHub to merge main with the head sha and stops", (t) => {
    const scene = createScene(t, { behind: true });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    const update = scene.calls().filter(isUpdateBranch);
    assert.equal(update.length, 1);
    assert.ok(update[0].args.includes(`repos/${REPOSITORY}/pulls/${PR_NUMBER}/update-branch`));
    assert.ok(update[0].args.includes(`expected_head_sha=${scene.headSha}`));
    assert.equal(scene.calls().filter(isStatusPost).length, 0);
    assert.equal(scene.calls().filter(isCommit).length, 0);
  });

  it("exits 1 with an error line when GitHub cannot merge main", (t) => {
    const scene = createScene(t, { behind: true, behavior: { updateBranchFails: true } });

    const result = scene.run();

    assert.equal(result.code, EXIT_FAILED);
    assert.ok(result.lines.includes(UPDATE_FAILED_LINE));
    assert.equal(scene.calls().filter(isStatusPost).length, 0);
  });
});

describe("sync-release-pr.sh for a pull request from a fork", () => {
  it("checks the version and posts no status when the manifests are right", (t) => {
    const scene = createScene(t, { fork: true, branchVersion: NEXT_VERSION });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    assert.match(result.lines.join("\n"), /Pull request 7 \(check\)/);
    const writes = scene.calls().filter((call) => isStatusPost(call) || isCommit(call) || isDispatch(call));
    assert.deepEqual(writes, []);
  });

  it("exits 1 and writes nothing when the manifests are stale", (t) => {
    const scene = createScene(t, { fork: true });

    const result = scene.run();

    assert.equal(result.code, EXIT_FAILED);
    const writes = scene.calls().filter((call) => isStatusPost(call) || isCommit(call) || isDispatch(call));
    assert.deepEqual(writes, []);
  });
});

describe("sync-release-pr.sh for a pull request from the same repository", () => {
  it("commits the new version with expectedHeadOid, starts no workflow run, then posts the status on the new sha", (t) => {
    const scene = createScene(t);

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    const calls = scene.calls();
    const commit = calls.find(isCommit);
    assert.ok(commit?.stdin);
    const { variables } = JSON.parse(commit.stdin);
    assert.equal(variables.input.expectedHeadOid, scene.headSha);
    assert.deepEqual(variables.input.branch, { repositoryNameWithOwner: REPOSITORY, branchName: PR_BRANCH });
    assert.equal(variables.input.message.headline, `chore(release): set version ${NEXT_VERSION}`);
    const additions = variables.input.fileChanges.additions;
    assert.deepEqual(additions.map((file) => file.path).sort(), [...MANIFEST_FILES].sort());
    for (const file of additions) {
      const text = Buffer.from(file.contents, "base64").toString(ENCODING);
      assert.equal(JSON.parse(text).version, NEXT_VERSION);
    }

    assert.equal(calls.filter(isDispatch).length, 0);

    const statuses = calls.filter(isStatusPost);
    assert.equal(statuses.length, 1);
    assert.ok(statuses[0].args.includes(`repos/${REPOSITORY}/statuses/${COMMIT_OID}`));
    assert.ok(statuses[0].args.includes("state=success"));
    assert.ok(statuses[0].args.includes(`context=${STATUS_CONTEXT}`));
    assert.ok(statuses[0].args.includes(`description=Version ${NEXT_VERSION} on the pull request title`));
    assert.ok(calls.indexOf(commit) < calls.indexOf(statuses[0]));
    assert.match(result.lines.join("\n"), new RegExp(`on ${COMMIT_OID}\\.$`));
  });

  it("posts the status on the head sha without a commit when the version is right", (t) => {
    const scene = createScene(t, { branchVersion: NEXT_VERSION });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    const calls = scene.calls();
    assert.equal(calls.filter(isCommit).length, 0);
    assert.equal(calls.filter(isDispatch).length, 0);
    const statuses = calls.filter(isStatusPost);
    assert.equal(statuses.length, 1);
    assert.ok(statuses[0].args.includes(`repos/${REPOSITORY}/statuses/${scene.headSha}`));
    assert.ok(statuses[0].args.includes(`description=Version ${NEXT_VERSION} on the pull request title`));
  });

  it("posts a status that says no release-worthy files changed for a docs-only change", (t) => {
    const scene = createScene(t, { changedFile: DOC_FILE });

    const result = scene.run();

    assert.equal(result.code, EXIT_OK);
    const calls = scene.calls();
    assert.equal(calls.filter(isCommit).length, 0);
    const statuses = calls.filter(isStatusPost);
    assert.equal(statuses.length, 1);
    assert.ok(statuses[0].args.includes(`repos/${REPOSITORY}/statuses/${scene.headSha}`));
    assert.ok(statuses[0].args.includes(`description=${NO_STATUS_DESCRIPTION}`));
  });
});
