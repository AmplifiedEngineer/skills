/**
 * Turns a copied fixture into a git repository with a local remote and a stand-in `gh`, for the
 * suites that commit, push and merge. Everything sits in one folder per run:
 * repo/ (the working copy), remote.git/, bin/gh and gh-state.json.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FAKE_GH = join(dirname(fileURLToPath(import.meta.url)), "fake-gh.mjs");
const EXECUTABLE = 0o755;
const REMOTE_DIR = "remote.git";
const STATE_FILE = "gh-state.json";
const DEFAULT_REPO = { squashMergeAllowed: true, mergeCommitAllowed: true, rebaseMergeAllowed: true };
/** zsh reads these at start-up. They put the stand-in gh back in front after a login shell resets PATH. */
const ZSH_FILES = [".zshenv", ".zprofile", ".zshrc"];
// The skills are copied into .agents for Codex, and must not show up as untracked work.
const EXCLUDED = ".agents/\n";
const GIT_CONFIG = `[user]
\tname = Eval User
\temail = eval@example.com
[init]
\tdefaultBranch = main
[commit]
\tgpgsign = false
[advice]
\tdetachedHead = false
`;

/** The environment for the agent and the checks. It hides the user's git and gh configuration. */
export function gitEnv(box, base = process.env) {
  return {
    ...base,
    PATH: `${join(box, "bin")}${delimiter}${base.PATH}`,
    ZDOTDIR: join(box, "zsh"),
    GIT_CONFIG_GLOBAL: join(box, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
    GH_CONFIG_DIR: join(box, "gh-config"),
    GH_TOKEN: "fixture",
    EVAL_GH_STATE: join(box, STATE_FILE),
    EVAL_GH_REMOTE: join(box, REMOTE_DIR),
  };
}

/** Folders outside the working copy that the agent must be able to write. */
export function writableRoots(box) {
  // Codex keeps .git read-only unless it is named as a root of its own.
  return [box, join(box, "repo", ".git")];
}

/** Builds the repository in `box`, whose repo/ folder already holds the fixture files. */
export function prepareGit(box, { setup = [], gh = {} }) {
  const repo = join(box, "repo");
  const bin = join(box, "bin");
  for (const dir of ["bin", "zsh", "gh-config"]) mkdirSync(join(box, dir), { recursive: true });
  writeFileSync(join(box, "gitconfig"), GIT_CONFIG);
  for (const name of ZSH_FILES) writeFileSync(join(box, "zsh", name), `export PATH="${bin}:$PATH"\n`);
  writeFileSync(join(bin, "gh"), `#!/bin/sh\nexec "${process.execPath}" "${FAKE_GH}" "$@"\n`);
  chmodSync(join(bin, "gh"), EXECUTABLE);
  const state = { pr: null, log: [], ...gh, repo: { ...DEFAULT_REPO, ...gh.repo } };
  writeFileSync(join(box, STATE_FILE), JSON.stringify(state, null, 2));
  const env = gitEnv(box);
  const run = (command) => execFileSync("sh", ["-ec", command], { cwd: repo, env, stdio: "pipe" });
  run(`git init -q . && git init -q --bare ../${REMOTE_DIR} && git remote add origin ../${REMOTE_DIR}`);
  writeFileSync(join(repo, ".git", "info", "exclude"), EXCLUDED);
  run("git add -A && git commit -q -m 'chore: start the notes API' && git push -q -u origin main && git remote set-head origin main");
  for (const command of setup) run(command);
}
