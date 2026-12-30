import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { resolveCli, withCliDir } from "../evals/cli-path.mjs";

const EXECUTABLE = 0o755;

function script(path, body) {
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, EXECUTABLE);
}

/** A shims folder whose codex always fails, and a mise that points at the real one. */
function miseLayout() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "cli-path-")));
  const shims = join(root, "mise", "shims");
  const real = join(root, "installs", "bin");
  const tools = join(root, "tools");
  for (const dir of [shims, real, tools]) mkdirSync(dir, { recursive: true });
  script(join(shims, "codex"), 'echo "mise ERROR No version is set for shim: codex" >&2; exit 1');
  script(join(real, "codex"), "exit 0");
  script(join(tools, "mise"), `[ "$1 $2" = "which codex" ] && echo "${join(real, "codex")}"`);
  return { shims, real, tools };
}

test("a mise shim resolves to the real binary", () => {
  const { shims, real, tools } = miseLayout();

  const found = resolveCli("codex", { path: [shims, tools].join(delimiter) });

  assert.equal(found, join(real, "codex"));
});

test("a plain binary resolves to its path on PATH", () => {
  const { real } = miseLayout();

  const found = resolveCli("codex", { path: real });

  assert.equal(found, join(real, "codex"));
});

test("a missing CLI keeps its bare name", () => {
  const { tools } = miseLayout();

  assert.equal(resolveCli("nope-cli", { path: tools }), "nope-cli");
});

test("the CLI folder goes first on the child PATH", () => {
  const env = withCliDir({ PATH: "/usr/bin" }, "/opt/real/codex");

  assert.equal(env.PATH, ["/opt/real", "/usr/bin"].join(delimiter));
});
