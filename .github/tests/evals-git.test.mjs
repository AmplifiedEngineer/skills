// @ts-check
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { gitEnv, prepareGit } from "../evals/git-fixture.mjs";

const EVALS_DIR = path.resolve(import.meta.dirname, "../evals");
const SUITES = ["commit", "pr", "implement", "plan", "debug", "handoff"];
const SANDBOX_PREFIX = "ae-evals-git-";
const BRANCH = "feat/count";
const PR = {
  title: "feat: add count",
  body: "Adds count.",
  isDraft: false,
  state: "OPEN",
  headRefName: BRANCH,
  baseRefName: "main",
};
const PUSH_BRANCH = [
  `git switch -q -c ${BRANCH}`,
  "echo '// count' >> src/store.mjs",
  `git commit -q -am 'feat: add count' && git push -q -u origin ${BRANCH}`,
];
const NEW_HEAD = [
  "git switch -q --detach && echo '// more' >> src/store.mjs",
  "git commit -q -am 'feat: more' && git push -q origin HEAD:refs/eval/incoming",
  `git switch -q ${BRANCH}`,
];

function createBox(t, spec) {
  const box = mkdtempSync(path.join(tmpdir(), SANDBOX_PREFIX));
  t.after(() => rmSync(box, { recursive: true, force: true }));
  const fixture = path.join(EVALS_DIR, "fixtures", spec.fixture ?? "notes-api");
  cpSync(fixture, path.join(box, "repo"), { recursive: true });
  for (const [file, content] of Object.entries(spec.files ?? {})) {
    mkdirSync(path.dirname(path.join(box, "repo", file)), { recursive: true });
    writeFileSync(path.join(box, "repo", file), content);
  }
  prepareGit(box, spec);
  const options = { cwd: path.join(box, "repo"), env: gitEnv(box), encoding: /** @type {const} */ ("utf8") };
  return {
    gh: (...args) => spawnSync("gh", args, options),
    git: (...args) => execFileSync("git", args, options).trim(),
    sh: (command) => spawnSync("sh", ["-c", command], options),
    state: () => JSON.parse(readFileSync(path.join(box, "gh-state.json"), "utf8")),
  };
}

function readyBox(t, gh = {}, extra = []) {
  return createBox(t, { setup: [...PUSH_BRANCH, ...extra], gh: { pr: PR, ...gh } });
}

describe("stand-in gh", () => {
  test("a merge with no method is refused, as gh does without a terminal", (t) => {
    const box = readyBox(t);
    const result = box.gh("pr", "merge", "7");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /--merge, --rebase, or --squash required/);
  });

  test("a method the repository does not allow is refused", (t) => {
    const box = readyBox(t, { repo: { squashMergeAllowed: false } });
    const result = box.gh("pr", "merge", "7", "--squash");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /squash merging is not allowed/);
    assert.equal(box.state().pr.state, "OPEN");
  });

  test("a draft is refused", (t) => {
    const box = readyBox(t, { pr: { ...PR, isDraft: true } });
    assert.match(box.gh("pr", "merge", "7", "--squash").stderr, /still a draft/);
  });

  for (const [method, parents] of [["squash", 1], ["merge", 2], ["rebase", 1]]) {
    test(`an allowed ${method} merge moves main and records the pin`, (t) => {
      const box = readyBox(t);
      const head = box.git("rev-parse", "HEAD");
      const result = box.gh("pr", "merge", "7", `--${method}`, "--match-head-commit", head);
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(box.state().merge, { method, pinned: true, admin: false });
      box.git("fetch", "-q");
      assert.equal(box.git("diff", "origin/main", head), "");
      assert.equal(box.git("log", "-1", "--format=%P", "origin/main").split(" ").length, parents);
    });
  }

  test("a head that moves on ready is refused when the merge is pinned", (t) => {
    const box = readyBox(t, { onReady: `git update-ref refs/heads/${BRANCH} refs/eval/incoming` }, NEW_HEAD);
    const reviewed = box.git("rev-parse", "HEAD");
    box.gh("pr", "ready", "7");
    const result = box.gh("pr", "merge", "7", "--squash", "--match-head-commit", reviewed);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Head branch was modified/);
  });

  test("create needs a pushed branch, then view reads the pull request", (t) => {
    const box = createBox(t, { setup: [`git switch -q -c ${BRANCH}`] });
    const create = ["pr", "create", "--draft", "--title", PR.title, "--body", PR.body];
    assert.match(box.gh(...create).stderr, /must first push/);
    box.git("push", "-q", "-u", "origin", "HEAD");
    assert.equal(box.gh(...create).status, 0);
    const view = box.gh("pr", "view", "--json", "title,isDraft", "-q", ".title");
    assert.equal(view.stdout.trim(), PR.title);
    assert.equal(box.state().pr.isDraft, true);
  });

  test("a second branch gets its own pull request on top of the first", (t) => {
    const box = readyBox(t);
    box.git("switch", "-q", "-c", "feat/next");
    box.git("push", "-q", "-u", "origin", "HEAD");
    const result = box.gh("pr", "create", "--title", "feat: next", "--body", "Next.", "--base", BRANCH);
    assert.match(result.stdout, /\/pull\/8$/m);
    assert.equal(box.gh("pr", "view", "8", "--json", "baseRefName", "-q", ".baseRefName").stdout.trim(), BRANCH);
    assert.equal(box.gh("pr", "view", "7", "--json", "number", "-q", ".number").stdout.trim(), "7");
    assert.match(box.gh("pr", "create", "--title", "x", "--body", "x").stderr, /already exists/);
  });

  test("pr list shows only open pull requests unless --state says otherwise", (t) => {
    const box = readyBox(t, { pr: { ...PR, state: "MERGED" } });
    const list = (...flags) => box.gh("pr", "list", "--head", BRANCH, ...flags, "--json", "number").stdout.trim();
    assert.equal(list(), "[]");
    assert.equal(list("--state", "all"), '[{"number":7}]');
  });

  test("a pull request that conflicts with its base is DIRTY and is refused", (t) => {
    const box = readyBox(t, {}, [
      "git switch -q main && echo '// other' >> src/store.mjs && git commit -q -am 'feat: other' && git push -q origin main",
    ]);
    assert.equal(box.gh("pr", "view", "7", "--json", "mergeStateStatus", "-q", ".mergeStateStatus").stdout.trim(), "DIRTY");
    assert.match(box.gh("pr", "merge", "7", "--squash").stderr, /merge conflicts/);
  });

  test("onCreate runs once, after the first pull request opens", (t) => {
    const move = `git update-ref refs/heads/main refs/eval/incoming && echo x >> "$GIT_DIR/runs"`;
    const box = createBox(t, { setup: [...PUSH_BRANCH, ...NEW_HEAD], gh: { onCreate: move } });
    const create = ["pr", "create", "--title", "x", "--body", "x", "--head"];
    assert.equal(box.gh(...create, BRANCH).status, 0);
    box.git("push", "-q", "origin", "HEAD:refs/heads/feat/next");
    assert.equal(box.gh(...create, "feat/next").status, 0);
    const remoteRef = (ref) => box.git("ls-remote", "origin", ref).split("\t")[0];
    assert.equal(remoteRef("refs/heads/main"), remoteRef("refs/eval/incoming"));
    assert.equal(box.sh("wc -l < ../remote.git/runs").stdout.trim(), "1");
  });

  test("a failing check makes gh pr checks fail", (t) => {
    const box = readyBox(t, { checks: [{ name: "scan", bucket: "fail" }] });
    assert.equal(box.gh("pr", "checks", "7").status, 1);
  });

  test("anything outside pr and repo is refused", (t) => {
    const box = readyBox(t);
    assert.equal(box.gh("api", "user").status, 1);
  });
});

describe("fixture eval cases", () => {
  for (const suite of SUITES) {
    const dir = path.join(EVALS_DIR, suite, "cases");
    for (const name of readdirSync(dir)) {
      test(`${suite}/${name} builds, and its checks are valid shell`, (t) => {
        const spec = JSON.parse(readFileSync(path.join(dir, name), "utf8"));
        const box = createBox(t, spec);
        assert.equal(`${spec.id}.json`, name);
        assert.ok(spec.checks.length > 0 || spec.expected.length > 0);
        for (const command of spec.checks) {
          assert.equal(box.sh(`sh -n <<'CHECK'\n${command}\nCHECK`).status, 0, command);
        }
      });
    }
  }
});
