// @ts-check
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

const SCRIPT = path.resolve(import.meta.dirname, "../../plugins/ae/skills/research/scripts/check-citations.mjs");
const SANDBOX_PREFIX = "ae-citations-";
const NOTE = "note.md";
const FENCE = "```";
const EXIT_OK = 0;
const EXIT_PROBLEMS = 1;
const EXIT_USAGE = 2;
const SOURCE = [
  "export function add(a, b) {",
  "  return a + b;",
  "}",
  "",
  "export function sub(a, b) {",
  "  return a - b;",
  "}",
  "",
].join("\n");

function createRepo(t) {
  const root = mkdtempSync(path.join(tmpdir(), SANDBOX_PREFIX));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (rel, text) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  };
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], {
      cwd: root,
      encoding: "utf8",
    }).trim();
  const check = (note) => {
    write(NOTE, note);
    const result = spawnSync(process.execPath, [SCRIPT, NOTE], { cwd: root, encoding: "utf8" });
    return { code: result.status, lines: result.stdout.trim().split("\n") };
  };
  write("src/math.js", SOURCE);
  write("src/other.js", "export const X = 1;\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "start");
  return { root, write, git, check };
}

const quote = (citation, ...code) => `1. Claim (verified) \`${citation}\`\n   ${FENCE}js\n${code.map((l) => `   ${l}`).join("\n")}\n   ${FENCE}\n`;

const accepted = [
  ["a citation with no quote", "See `src/math.js:2`.", "citations: 1, with quoted code: 0, problems: 0"],
  ["a quote indented inside a list", quote("src/math.js:2", "return a + b;"), "citations: 1, with quoted code: 1, problems: 0"],
  ["a quote that keeps its own indentation", quote("src/math.js:1-3", "export function add(a, b) {", "  return a + b;", "}"), "citations: 1, with quoted code: 1, problems: 0"],
  ["a quote that starts above the cited line", quote("src/math.js:2", "export function add(a, b) {", "  return a + b;"), "citations: 1, with quoted code: 1, problems: 0"],
  ["an address or a time that looks like a citation", "`src/math.js:1` on `localhost:3000`, `127.0.0.1:80`, `http://a.b:80/x` at `12:30:45`.", "citations: 1, with quoted code: 0, problems: 0"],
  ["a citation inside a code block", `\`src/math.js:1\`\n\ntext\n\n${FENCE}\n\`src/none.js:1\`\n${FENCE}`, "citations: 1, with quoted code: 0, problems: 0"],
];

for (const [name, note, summary] of accepted) {
  test(`accepts ${name}`, (t) => {
    const result = createRepo(t).check(note);
    assert.deepEqual(result, { code: EXIT_OK, lines: [summary] });
  });
}

const rejected = [
  ["a file that does not exist", "`src/none.js:1`", "src/none.js:1: the file does not exist"],
  ["a folder", "`src:1`", "src:1: the file is not a file"],
  ["a line past the end", "`src/math.js:8`", "src/math.js:8: the file has 7 lines"],
  ["a range that runs backwards", "`src/math.js:3-1`", "src/math.js:3: the line range is not valid"],
  ["a quote at another line", quote("src/math.js:2", "return a - b;"), "src/math.js:2: the quoted code is at line 6"],
  ["a quote that was changed", quote("src/math.js:2", "return a * b;"), "src/math.js:2: the quoted code is not in the file"],
  ["an empty quote", quote("src/math.js:2", ""), "src/math.js:2: the quoted code is empty"],
  ["a path outside the repository", "`../../../../../../../../etc/hosts:1`", "../../../../../../../../etc/hosts:1: the file is outside the repository"],
];

for (const [name, note, problem] of rejected) {
  test(`reports ${name}`, (t) => {
    const result = createRepo(t).check(note);
    assert.equal(result.code, EXIT_PROBLEMS);
    assert.equal(result.lines[0], `FAIL ${NOTE}:1 ${problem}`);
    assert.equal(result.lines.length, 2);
  });
}

const SKIPPED_SUMMARY = "citations: 1, with quoted code: 0, problems: 0, skipped: ";
const skippedSpans = [
  ["an image tag", "`postgres:16`", 1],
  ["another image tag", "`node:26`", 1],
  ["a host and a port", "`api.github.com:443`", 1],
  ["an internal host", "`db.internal:5432`", 1],
  ["a registry path", "`ghcr.io/foo/bar:16`", 1],
  ["two spans", "`postgres:16` and `node:26`", 2],
];

const skippedLines = (line, ...spans) => spans.map((span) => `SKIPPED ${NOTE}:${line} ${span}: not read as a file`);

for (const [name, span, count] of skippedSpans) {
  test(`skips ${name} and says so`, (t) => {
    const result = createRepo(t).check(`See \`src/math.js:1\` and ${span}.`);
    assert.deepEqual(result, { code: EXIT_OK, lines: [...skippedLines(1, ...span.match(/[^`\s]+:\d+/g)), `${SKIPPED_SUMMARY}${count}`] });
  });
}

test("a skipped span does not take the code block below it", (t) => {
  const note = `\`src/math.js:1\`\n\n\`postgres:16\`\n\n${FENCE}sh\ndocker run postgres\n${FENCE}\n`;
  const result = createRepo(t).check(note);
  assert.deepEqual(result, { code: EXIT_OK, lines: [...skippedLines(3, "postgres:16"), `${SKIPPED_SUMMARY}1`] });
});

test("a note whose only span is skipped is empty", (t) => {
  const result = createRepo(t).check("`postgres:16`");
  assert.equal(result.code, EXIT_PROBLEMS);
  assert.match(result.lines[1], /^EMPTY /);
});

for (const file of ["notes", "postgres", "api.github.com"]) {
  test(`treats ${file} as a citation when the file exists in the root`, (t) => {
    const repo = createRepo(t);
    repo.write(file, "one\n");
    const result = repo.check(`\`${file}:1\``);
    assert.deepEqual(result, { code: EXIT_OK, lines: ["citations: 1, with quoted code: 0, problems: 0"] });
  });
}

for (const [name, span] of [
  ["a bare name with a capital", "Makefile:3"],
  ["another bare name with a capital", "Dockerfile:3"],
  ["a file name with an extension", "none.js:1"],
  ["a test file name", "missing.test.js:3"],
  ["a path with a folder", "src/none.js:1"],
  ["an image path with an owner", "bitnami/postgres:16"],
]) {
  test(`still reports ${name} that does not exist`, (t) => {
    const result = createRepo(t).check(`\`${span}\``);
    assert.equal(result.code, EXIT_PROBLEMS);
    assert.equal(result.lines[0], `FAIL ${NOTE}:1 ${span}: the file does not exist`);
    assert.equal(result.lines.length, 2);
  });
}

for (const span of ["src/math.js:2:5", "src/math.js:1,99", "src/my file.js:3", "src/math.js#L99", "src/math.js:1-2,9-12"]) {
  test(`reports ${span}, a form it cannot check`, (t) => {
    const result = createRepo(t).check(`\`${span}\``);
    assert.equal(result.code, EXIT_PROBLEMS);
    assert.ok(result.lines[0].startsWith(`FAIL ${NOTE}:1 ${span}: write it as`), result.lines[0]);
    assert.equal(result.lines.length, 2);
  });
}

test("a note with no citation does not pass", (t) => {
  const result = createRepo(t).check("It works.");
  assert.equal(result.code, EXIT_PROBLEMS);
  assert.match(result.lines[0], /^EMPTY /);
});

for (const value of ["HEAD", ""]) {
  test(`a Commit line that holds "${value}" asks for a full reread`, (t) => {
    const result = createRepo(t).check(`Commit: ${value}\n\n\`src/math.js:1\`\n`);
    assert.equal(result.code, EXIT_PROBLEMS);
    assert.match(result.lines[0], new RegExp(`^CHANGED unknown: the Commit line holds "${value}", not a commit hash`));
  });
}

test("a text between the citation and the block means the block is not its quote", (t) => {
  const note = `\`src/math.js:2\`\n\nRun this:\n\n${FENCE}sh\nmake\n${FENCE}\n`;
  assert.equal(createRepo(t).check(note).code, EXIT_OK);
});

test("a cited file that changed since the recorded commit is named, committed or not", (t) => {
  const repo = createRepo(t);
  const note = `Commit: ${repo.git("rev-parse", "HEAD")}\n\n\`src/math.js:1\` and \`src/other.js:1\`\n`;
  assert.equal(repo.check(note).code, EXIT_OK);
  repo.write("src/math.js", `${SOURCE}// edited\n`);
  const edited = repo.check(note);
  assert.equal(edited.code, EXIT_PROBLEMS);
  assert.match(edited.lines[0], /^CHANGED src\/math\.js: /);
  assert.equal(edited.lines.length, 2);
  repo.git("commit", "-q", "-am", "edit");
  assert.match(repo.check(note).lines[0], /^CHANGED src\/math\.js: /);
});

test("a commit that git does not know asks for a full reread", (t) => {
  const result = createRepo(t).check(`Commit: ${"0".repeat(40)}\n\n\`src/math.js:1\`\n`);
  assert.equal(result.code, EXIT_PROBLEMS);
  assert.match(result.lines[0], /^CHANGED unknown: .*Read every cited file again$/);
});

test("a missing note is a usage error", (t) => {
  const { root } = createRepo(t);
  assert.equal(spawnSync(process.execPath, [SCRIPT, "none.md"], { cwd: root }).status, EXIT_USAGE);
});

for (const span of [".env.local:3", "Dockerfile.dev:3", "README.org:3", ".dev/setup.sh:3", "socket.io/lib/index.js:3"]) {
  test(`reports ${span} when the file is missing`, (t) => {
    const result = createRepo(t).check(`\`${span}\``);
    assert.equal(result.code, EXIT_PROBLEMS);
    assert.ok(result.lines[0].endsWith("the file does not exist"), result.lines[0]);
  });
}

test("a file that the note's commit holds is not skipped after its removal", (t) => {
  const repo = createRepo(t);
  writeFileSync(path.join(repo.root, "justfile"), "build:\n");
  repo.git("add", "-A");
  repo.git("commit", "-q", "-m", "add justfile");
  const note = `Commit: ${repo.git("rev-parse", "HEAD")}\n\n\`justfile:1\`\n`;
  rmSync(path.join(repo.root, "justfile"));
  const result = repo.check(note);
  assert.equal(result.code, EXIT_PROBLEMS);
  assert.ok(result.lines[0].endsWith("justfile:1: the file does not exist"), result.lines[0]);
});

test("the block under a skipped span is not the quote of the citation before it", (t) => {
  const result = createRepo(t).check(`\`src/math.js:2\` uses \`postgres:16\`\n\n${FENCE}\nimage: other\n${FENCE}`);
  assert.equal(result.code, EXIT_OK);
  assert.equal(result.lines.at(-1), "citations: 1, with quoted code: 0, problems: 0, skipped: 1");
});
