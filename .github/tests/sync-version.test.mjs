// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  bumpFor,
  latestVersion,
  nextVersion,
  planVersion,
  RELEASE_PREFIXES,
  replaceVersion,
} from "../scripts/sync-version.mjs";

const SCRIPT = fileURLToPath(new URL("../scripts/sync-version.mjs", import.meta.url));
const RELEASE_WORKFLOW = fileURLToPath(new URL("../workflows/release.yml", import.meta.url));
const PATHS_KEY = /^(\s*)paths: \|\s*$/;
const SKILL_FILE = "plugins/ae/skills/plan/SKILL.md";
const AGENT_FILE = "plugins/ae/agents/auditor.md";
const PLUGIN_FILE = "plugins/ae/plugin.json";
const CLAUDE_FILE = "plugins/ae/.claude-plugin/plugin.json";
const MANIFEST_TEXT = (version) => `{\n  "name": "ae",\n  "version": "${version}"\n}\n`;
const EXIT_OK = 0;
const EXIT_FAILED = 1;

describe("bumpFor", () => {
  it("bumps the minor for a feature before 1.0.0", () => {
    assert.equal(bumpFor("feat(plan): add a step", "0.7.0"), "minor");
  });

  it("bumps the minor for a breaking change before 1.0.0", () => {
    assert.equal(bumpFor("fix!: drop an option", "0.7.0"), "minor");
  });

  it("bumps the major for a breaking change from 1.0.0", () => {
    assert.equal(bumpFor("feat(plan)!: change the output", "1.2.3"), "major");
  });

  it("bumps the patch for any other title", () => {
    assert.equal(bumpFor("docs: fix a typo", "0.7.0"), "patch");
  });

  it("reads only the first line of the title", () => {
    assert.equal(bumpFor("fix: one\n\nfeat: two", "0.7.0"), "patch");
  });
});

describe("nextVersion", () => {
  it("applies each bump", () => {
    assert.equal(nextVersion("1.2.3", "major"), "2.0.0");
    assert.equal(nextVersion("1.2.3", "minor"), "1.3.0");
    assert.equal(nextVersion("1.2.3", "patch"), "1.2.4");
  });
});

describe("latestVersion", () => {
  it("picks the highest tag by number, not by text", () => {
    const refs = ["refs/tags/v0.9.0", "refs/tags/v0.10.0", "refs/tags/v0.2.0"];
    assert.equal(latestVersion(refs), "0.10.0");
  });

  it("ignores branches and tags that are not strict vX.Y.Z", () => {
    const refs = ["refs/heads/main", "refs/tags/release-1", "refs/tags/v1.0", "refs/tags/v0.7.0"];
    assert.equal(latestVersion(refs), "0.7.0");
  });

  it("returns null when there is no tag", () => {
    assert.equal(latestVersion(["refs/heads/main"]), null);
  });
});

describe("planVersion", () => {
  const entries = [
    { file: PLUGIN_FILE, version: "0.7.0" },
    { file: CLAUDE_FILE, version: "0.7.0" },
  ];

  it("does nothing when no skill file changed", () => {
    const plan = planVersion({
      changedFiles: [".github/workflows/check.yml"],
      title: "ci: pin a tool",
      tagRefs: ["refs/tags/v0.7.0"],
      entries,
    });
    assert.deepEqual(plan, { relevant: false, expected: null, stale: [] });
  });

  it("treats an agent change as release-worthy", () => {
    const plan = planVersion({
      changedFiles: [AGENT_FILE],
      title: "fix(agents): tighten a prompt",
      tagRefs: ["refs/tags/v0.7.0"],
      entries,
    });
    assert.equal(plan.relevant, true);
    assert.equal(plan.expected, "0.7.1");
  });

  it("sets the next version in every stale manifest", () => {
    const plan = planVersion({
      changedFiles: [SKILL_FILE],
      title: "feat(plan): add a step",
      tagRefs: ["refs/tags/v0.7.0"],
      entries,
    });
    assert.equal(plan.expected, "0.8.0");
    assert.deepEqual(plan.stale.map(({ file }) => file), [PLUGIN_FILE, CLAUDE_FILE]);
  });

  it("reports no stale manifest when the version is already right", () => {
    const plan = planVersion({
      changedFiles: [SKILL_FILE],
      title: "fix(plan): correct a step",
      tagRefs: ["refs/tags/v0.7.0"],
      entries: [
        { file: PLUGIN_FILE, version: "0.7.1" },
        { file: CLAUDE_FILE, version: "0.7.1" },
      ],
    });
    assert.equal(plan.expected, "0.7.1");
    assert.deepEqual(plan.stale, []);
  });

  it("keeps the manifest version on the first release", () => {
    const plan = planVersion({
      changedFiles: [SKILL_FILE],
      title: "feat: first skill",
      tagRefs: [],
      entries: [
        { file: PLUGIN_FILE, version: "0.1.0" },
        { file: CLAUDE_FILE, version: "0.1.0" },
      ],
    });
    assert.equal(plan.expected, "0.1.0");
    assert.deepEqual(plan.stale, []);
  });

  it("refuses manifests that disagree on the first release", () => {
    assert.throws(
      () =>
        planVersion({
          changedFiles: [SKILL_FILE],
          title: "feat: first skill",
          tagRefs: [],
          entries: [
            { file: PLUGIN_FILE, version: "0.1.0" },
            { file: CLAUDE_FILE, version: "0.2.0" },
          ],
        }),
      /must agree/,
    );
  });

  it("refuses an empty title for a skill change", () => {
    assert.throws(
      () => planVersion({ changedFiles: [SKILL_FILE], title: " ", tagRefs: ["refs/tags/v0.7.0"], entries }),
      /title missing/,
    );
  });
});

/** Reads the one-prefix-per-line `paths: |` block that release.yml passes to the release job. */
function releaseWorkflowPaths() {
  const lines = readFileSync(RELEASE_WORKFLOW, "utf8").split(/\r?\n/);
  const start = lines.findIndex((line) => PATHS_KEY.test(line));
  assert.notEqual(start, -1, "release.yml has no `paths: |` block");
  const keyIndent = lines[start].match(PATHS_KEY)?.[1].length ?? 0;
  const paths = [];
  for (const line of lines.slice(start + 1)) {
    const indent = line.length - line.trimStart().length;
    if (line.trim() === "" || indent <= keyIndent) break;
    paths.push(line.trim());
  }
  return paths;
}

describe("release prefixes", () => {
  it("match the paths the release job in release.yml checks", () => {
    assert.deepEqual(releaseWorkflowPaths(), RELEASE_PREFIXES);
  });
});

describe("replaceVersion", () => {
  it("refuses text that holds the version more than once", () => {
    const text = '{\n    "version": "0.7.0",\n    "tools": [{"version": "0.7.0"}]\n}\n';
    assert.throws(() => replaceVersion(text, "0.7.0", "0.8.0"), /exactly one/);
  });

  it("keeps the indentation of the file it edits", () => {
    const text = '{\n    "name": "ae",\n    "version": "0.7.0"\n}\n';
    assert.equal(replaceVersion(text, "0.7.0", "0.8.0"), '{\n    "name": "ae",\n    "version": "0.8.0"\n}\n');
  });

  it("replaces a single top-level version", () => {
    const text = MANIFEST_TEXT("0.7.0");
    assert.equal(replaceVersion(text, "0.7.0", "0.8.0"), MANIFEST_TEXT("0.8.0"));
  });
});

describe("command line", () => {
  /**
   * @param {{ mode: string, title: string, version: string, changed: string[], tags: string[] }} input
   * @returns {{ status: number | null, stdout: string, stderr: string, root: string, read: (file: string) => string }}
   */
  function runScript({ mode, title, version, changed, tags }) {
    const root = mkdtempSync(path.join(tmpdir(), "sync-version-"));
    mkdirSync(path.join(root, "plugins/ae/.claude-plugin"), { recursive: true });
    writeFileSync(path.join(root, PLUGIN_FILE), MANIFEST_TEXT(version));
    writeFileSync(path.join(root, CLAUDE_FILE), MANIFEST_TEXT(version));
    const changedFile = path.join(root, "changed.txt");
    const tagsFile = path.join(root, "tags.txt");
    writeFileSync(changedFile, changed.join("\n"));
    writeFileSync(tagsFile, tags.join("\n"));
    const result = spawnSync(
      process.execPath,
      [SCRIPT, "--mode", mode, "--root", root, "--title", title, "--changed", changedFile, "--tags", tagsFile],
      { encoding: "utf8" },
    );
    return {
      status: result.status,
      stdout: result.stdout,
      stderr: result.stderr,
      root,
      read: (file) => readFileSync(path.join(root, file), "utf8"),
    };
  }

  it("writes the expected version in sync mode", () => {
    const run = runScript({
      mode: "sync",
      title: "feat(plan): add a step",
      version: "0.7.0",
      changed: [SKILL_FILE],
      tags: ["refs/tags/v0.7.0"],
    });
    try {
      assert.equal(run.status, EXIT_OK);
      assert.equal(run.read(PLUGIN_FILE), MANIFEST_TEXT("0.8.0"));
      assert.equal(run.read(CLAUDE_FILE), MANIFEST_TEXT("0.8.0"));
      const result = JSON.parse(run.stdout);
      assert.deepEqual(result, {
        relevant: true,
        expected: "0.8.0",
        edited: true,
        files: [PLUGIN_FILE, CLAUDE_FILE],
      });
    } finally {
      rmSync(run.root, { recursive: true, force: true });
    }
  });

  it("writes nothing and fails with one line per stale file in check mode", () => {
    const run = runScript({
      mode: "check",
      title: "feat(plan): add a step",
      version: "0.7.0",
      changed: [SKILL_FILE],
      tags: ["refs/tags/v0.7.0"],
    });
    try {
      assert.equal(run.status, EXIT_FAILED);
      assert.equal(run.read(PLUGIN_FILE), MANIFEST_TEXT("0.7.0"));
      assert.match(run.stderr, /plugins\/ae\/plugin\.json has 0\.7\.0, set it to 0\.8\.0/);
    } finally {
      rmSync(run.root, { recursive: true, force: true });
    }
  });
});
