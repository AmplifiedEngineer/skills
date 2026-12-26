#!/usr/bin/env node
// @ts-check
/**
 * Checks the `file:line` citations in a research note against the repository: the file exists, the
 * line exists, and the code block under a citation matches the file at that line. It also names the
 * cited files that changed since the commit the note records.
 *
 * Usage: node check-citations.mjs <note.md> [repo-root]
 * Prints one FAIL, CHANGED or EMPTY line per problem, then a count. Exit 0 when every citation holds
 * and no cited file changed, 1 when something needs a look, 2 when the note cannot be read. It writes nothing.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

const EXIT_OK = 0;
const EXIT_PROBLEMS = 1;
const EXIT_USAGE = 2;
const ENCODING = "utf8";
const LINE_BREAK = /\r?\n/;
/** A path in backticks, then a line or a line range. */
const CITATION = /`([^`\s:]+):(\d+)(?:-(\d+))?`/g;
const CODE_SPAN = /`([^`]+)`/g;
/** Forms that point at a line but that CITATION cannot read: `a.js:3:5`, `a.js:1,9`, `a b.js:3`, `a.js#L3`. */
const UNREADABLE = [
  /^[^:]*[./][^:]*:\d+(?:-\d+)?[:,][\d:,\s-]+$/,
  /^[^:]*\s[^:]*\.\w+:\d+(?:-\d+)?$/,
  /^[^:]*[./][^:]*#L\d+(?:-L?\d+)?$/,
];
/** An address such as `127.0.0.1:80` or `localhost:3000` has the same shape as a citation. */
const ADDRESS = /^(?:localhost|\d{1,3}(?:\.\d{1,3}){3})$/;
/** Top-level domains that are not file extensions, so `api.github.com:443` is a host and `a.js:1` is not. */
const HOST_TLDS = new Set(["com", "org", "net", "io", "dev", "internal", "local"]);
const FENCE = /^\s*(`{3,}|~{3,})/;
const COMMIT_LINE = /^(?:- )?Commit:[ \t]*(.*?)[ \t]*$/m;
const COMMIT_HASH = /^`?([0-9a-f]{7,64})`?$/;

/** Whether a path that does not exist reads as an image tag (`postgres:16`) or a host name (`ghcr.io/foo:16`). */
function looksLikeNonFile(file) {
  if (!/[./]/.test(file) && file === file.toLowerCase()) return true;
  const labels = file.split("/")[0].split(".");
  return labels.length > 1 && HOST_TLDS.has(labels.at(-1));
}

/**
 * Reads the note into citations, each with its line in the note and the code block under it.
 * A span that names no file in `root` and looks like an image tag or a host is counted in `skipped`.
 */
export function parseNote(text, root = process.cwd()) {
  const lines = text.split(LINE_BREAK);
  const citations = [];
  const unreadable = [];
  let skipped = 0;
  let index = 0;
  while (index < lines.length) {
    const fence = FENCE.exec(lines[index]);
    if (!fence) {
      const found = [...lines[index].matchAll(CITATION)]
        .filter(([, file]) => {
          if (ADDRESS.test(file)) return false;
          // The repository wins: a file that exists is a citation whatever its name looks like.
          if (!looksLikeNonFile(file) || existsSync(path.resolve(root, file))) return true;
          skipped += 1;
          return false;
        })
        .map(([, file, start, end]) => ({
          file,
          start: Number(start),
          end: Number(end ?? start),
          noteLine: index + 1,
          code: /** @type {string[] | undefined} */ (undefined),
        }));
      citations.push(...found);
      for (const [, span] of lines[index].matchAll(CODE_SPAN)) {
        if (UNREADABLE.some((form) => form.test(span))) unreadable.push({ span, noteLine: index + 1 });
      }
      index += 1;
      continue;
    }
    const block = [];
    index += 1;
    while (index < lines.length && !closes(lines[index], fence[1])) block.push(lines[index++]);
    index += 1;
    const last = citations.at(-1);
    // Only the block right under a citation quotes it, and blank lines may sit between the two.
    const opening = index - block.length - 2;
    if (last && last.code === undefined && lines.slice(last.noteLine, opening).every(isBlank)) last.code = block;
  }
  return { commit: COMMIT_LINE.exec(text)?.[1], citations, unreadable, skipped };
}

function closes(line, marker) {
  const text = line.trim();
  return text.length >= marker.length && text === marker[0].repeat(text.length);
}

function isBlank(line) {
  return line.trim() === "";
}

/** Drops the shared indentation, because a block inside a list is indented as a whole. */
function normalize(lines) {
  const kept = lines.map((line) => line.trimEnd());
  while (kept.length > 0 && kept[0] === "") kept.shift();
  while (kept.at(-1) === "") kept.pop();
  const widths = kept.filter((line) => line !== "").map((line) => line.length - line.trimStart().length);
  const shared = widths.length > 0 ? Math.min(...widths) : 0;
  return kept.map((line) => line.slice(shared));
}

/** The first lines (counted from 1) where `code` appears in `source`. */
function matchesOf(code, source) {
  const wanted = normalize(code).join("\n");
  const size = normalize(code).length;
  const found = [];
  for (let start = 0; start + size <= source.length; start += 1) {
    const window = source.slice(start, start + size);
    if (window[0].trim() !== "" && normalize(window).join("\n") === wanted) found.push(start + 1);
  }
  return { found, size };
}

/** The file's lines, or the reason it cannot be read. A citation must not reach outside the repository. */
function readSource(root, file) {
  try {
    const full = realpathSync(path.resolve(root, file));
    const relative = path.relative(realpathSync(root), full);
    if (relative.startsWith("..") || path.isAbsolute(relative)) return { reason: "is outside the repository" };
    if (!statSync(full).isFile()) return { reason: "is not a file" };
    const lines = readFileSync(full, ENCODING).split(LINE_BREAK);
    if (lines.at(-1) === "") lines.pop();
    return { lines };
  } catch {
    return { reason: "does not exist" };
  }
}

/** The reason a citation does not hold, or undefined when it does. */
export function problemWith({ file, start, end, code }, root) {
  const { lines, reason } = readSource(root, file);
  if (!lines) return `the file ${reason}`;
  if (start < 1 || end < start) return "the line range is not valid";
  if (end > lines.length) return `the file has ${lines.length} lines`;
  if (code === undefined) return undefined;
  if (code.every(isBlank)) return "the quoted code is empty";
  const { found, size } = matchesOf(code, lines);
  if (found.length === 0) return "the quoted code is not in the file";
  const overlaps = found.some((line) => line <= end && line + size - 1 >= start);
  return overlaps ? undefined : `the quoted code is at line ${found.join(", ")}`;
}

/** The cited files that differ from `commit`, committed or not, or the reason git cannot tell. */
function changedSince(value, files, root) {
  const commit = COMMIT_HASH.exec(value)?.[1];
  if (!commit) return { reason: `the Commit line holds "${value}", not a commit hash` };
  const known = spawnSync("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: root });
  if (known.status !== 0) return { reason: `commit ${commit} is not in this repository` };
  const paths = files.map((file) => `:(literal)${path.posix.normalize(file)}`);
  const diff = spawnSync("git", ["diff", "--name-only", "-z", commit, "--", ...paths], { cwd: root, encoding: ENCODING });
  if (diff.status !== 0) return { reason: "git diff failed" };
  return { files: diff.stdout.split("\0").filter(Boolean) };
}

function main([note, root = process.cwd()]) {
  let text;
  try {
    text = readFileSync(note, ENCODING);
  } catch {
    console.error("usage: check-citations.mjs <note.md> [repo-root]");
    return EXIT_USAGE;
  }
  const { commit, citations, unreadable, skipped } = parseNote(text, root);
  const problems = unreadable.map(({ span, noteLine }) =>
    `FAIL ${note}:${noteLine} ${span}: write it as \`path:line\` or \`path:start-end\`. A path with a space needs a hand check`);
  if (citations.length === 0 && unreadable.length === 0) {
    problems.push("EMPTY no citation found, so nothing was checked");
  }
  const good = new Set();
  for (const citation of citations) {
    const reason = problemWith(citation, root);
    if (reason) problems.push(`FAIL ${note}:${citation.noteLine} ${citation.file}:${citation.start}: ${reason}`);
    else good.add(citation.file);
  }
  if (commit !== undefined && good.size > 0) {
    const { files, reason } = changedSince(commit, [...good], root);
    if (reason) problems.push(`CHANGED unknown: ${reason}. Read every cited file again`);
    else problems.push(...files.map((file) => `CHANGED ${file}: differs from commit ${commit}. Read it again`));
  }
  for (const problem of problems) console.log(problem);
  const quoted = citations.filter(({ code }) => code !== undefined).length;
  const skipNote = skipped > 0 ? `, skipped: ${skipped}` : "";
  console.log(`citations: ${citations.length}, with quoted code: ${quoted}, problems: ${problems.length}${skipNote}`);
  return problems.length === 0 ? EXIT_OK : EXIT_PROBLEMS;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(import.meta.filename)) {
  process.exitCode = main(process.argv.slice(2));
}
