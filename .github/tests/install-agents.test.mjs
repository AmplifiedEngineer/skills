// @ts-check
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { AGENT_DIR, AGENT_TARGET_SUFFIX, INSTALL_FILE_PREFIX } from "../scripts/codex-agents.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "../..");
const SCRIPTS_DIR = "plugins/ae/skills/install-agents/scripts";
const SANDBOX_PREFIX = "ae-install-test-";
const ENCODING = "utf8";
const EXIT_OK = 0;
const EXIT_REFUSED = 1;
const EXIT_USAGE = 2;
const EDIT_TEXT = "# my edit\n";
const UPDATE_TEXT = "# new shipped line\n";
const STALE_AGENT = "explorer.toml";
const CHANGED_AGENT = "critic.toml";

const POWERSHELL_ARGS = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"];
const SHELLS = [
  { label: "install.sh", command: "sh", script: "install.sh", force: "--force", flagArgs: [] },
  {
    label: "install.ps1 on PowerShell 7",
    command: "pwsh",
    script: "install.ps1",
    force: "-Force",
    flagArgs: POWERSHELL_ARGS,
  },
  {
    label: "install.ps1 on Windows PowerShell 5.1",
    command: "powershell",
    script: "install.ps1",
    force: "-Force",
    flagArgs: POWERSHELL_ARGS,
  },
];

// sh and both PowerShell versions accept -c, so one probe tells whether the shell can run here.
function hasCommand(command) {
  return spawnSync(command, ["-c", "exit 0"], { stdio: "ignore" }).status === EXIT_OK;
}

// A plugin copy with the real layout, so the script finds the agents folder three levels up.
function createSandbox(t) {
  const root = mkdtempSync(path.join(tmpdir(), SANDBOX_PREFIX));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const plugin = path.join(root, "plugin");
  const agents = path.join(plugin, "agents");
  cpSync(path.join(REPO_ROOT, AGENT_DIR), agents, { recursive: true });
  cpSync(path.join(REPO_ROOT, SCRIPTS_DIR), path.join(plugin, "skills/install-agents/scripts"), {
    recursive: true,
  });
  const codexHome = path.join(root, "codex");
  return { plugin, agents, codexHome, installed: path.join(codexHome, "agents") };
}

function run(shell, box, args = []) {
  const script = path.join(box.plugin, "skills/install-agents/scripts", shell.script);
  return spawnSync(shell.command, [...shell.flagArgs, script, ...args], {
    encoding: ENCODING,
    env: { ...process.env, CODEX_HOME: box.codexHome },
  });
}

function shippedNames(box) {
  return readdirSync(box.agents).filter((name) => name.endsWith(AGENT_TARGET_SUFFIX)).sort();
}

function installedFile(box, name) {
  return path.join(box.installed, `${INSTALL_FILE_PREFIX}${name}`);
}

for (const shell of SHELLS) {
  describe(shell.label, { skip: hasCommand(shell.command) ? false : `${shell.command} not found` }, () => {
    test("a fresh install copies every agent under the ae- prefix", (t) => {
      // Arrange
      const box = createSandbox(t);

      // Act
      const result = run(shell, box);

      // Assert
      assert.equal(result.status, EXIT_OK, result.stderr);
      const expected = shippedNames(box).map((name) => `${INSTALL_FILE_PREFIX}${name}`);
      assert.deepEqual(readdirSync(box.installed).sort(), expected);
    });

    test("a plugin update replaces an agent the user did not edit", (t) => {
      // Arrange
      const box = createSandbox(t);
      run(shell, box);
      appendFileSync(path.join(box.agents, CHANGED_AGENT), UPDATE_TEXT);

      // Act
      const result = run(shell, box);

      // Assert
      assert.equal(result.status, EXIT_OK, result.stderr);
      assert.equal(
        readFileSync(installedFile(box, CHANGED_AGENT), ENCODING),
        readFileSync(path.join(box.agents, CHANGED_AGENT), ENCODING),
      );
    });

    test("an edited agent is refused and kept", (t) => {
      // Arrange
      const box = createSandbox(t);
      run(shell, box);
      appendFileSync(path.join(box.agents, CHANGED_AGENT), UPDATE_TEXT);
      appendFileSync(installedFile(box, CHANGED_AGENT), EDIT_TEXT);

      // Act
      const result = run(shell, box);

      // Assert
      assert.equal(result.status, EXIT_REFUSED);
      assert.match(result.stderr, /refused: .*ae-critic\.toml/);
      assert.ok(readFileSync(installedFile(box, CHANGED_AGENT), ENCODING).endsWith(EDIT_TEXT));
    });

    test("the force flag replaces an edited agent", (t) => {
      // Arrange
      const box = createSandbox(t);
      run(shell, box);
      appendFileSync(installedFile(box, CHANGED_AGENT), EDIT_TEXT);

      // Act
      const result = run(shell, box, [shell.force]);

      // Assert
      assert.equal(result.status, EXIT_OK, result.stderr);
      assert.equal(
        readFileSync(installedFile(box, CHANGED_AGENT), ENCODING),
        readFileSync(path.join(box.agents, CHANGED_AGENT), ENCODING),
      );
    });

    test("an agent that no longer ships is removed when unedited and kept when edited", (t) => {
      // Arrange
      const box = createSandbox(t);
      run(shell, box);
      rmSync(path.join(box.agents, STALE_AGENT));
      rmSync(path.join(box.agents, CHANGED_AGENT));
      appendFileSync(installedFile(box, CHANGED_AGENT), EDIT_TEXT);

      // Act
      const result = run(shell, box);

      // Assert
      assert.equal(result.status, EXIT_OK, result.stderr);
      assert.equal(existsSync(installedFile(box, STALE_AGENT)), false);
      assert.equal(existsSync(installedFile(box, CHANGED_AGENT)), true);
      assert.match(result.stderr, /kept: .*ae-critic\.toml/);
    });
  });
}

test("install.sh rejects an unknown argument", { skip: !hasCommand("sh") }, (t) => {
  // Arrange
  const box = createSandbox(t);

  // Act
  const result = run(SHELLS[0], box, ["--bogus"]);

  // Assert
  assert.equal(result.status, EXIT_USAGE);
  assert.equal(existsSync(box.installed), false);
});
