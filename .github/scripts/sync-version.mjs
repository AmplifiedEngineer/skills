// @ts-check
/**
 * Sets the release version on a pull request. The version is the next one after the latest
 * `vX.Y.Z` tag, sized by the pull request title, and it goes into both plugin manifests. The
 * rules copy the shared release action in AmplifiedEngineer/workflows (pinned in release.yml),
 * so a manifest this script writes passes that action's version check.
 *
 * Usage: node .github/scripts/sync-version.mjs --mode check|sync --root <dir> --title <text>
 *   --changed <file> --tags <file>
 * `--changed` lists the changed files of the pull request, `--tags` lists the tag refs. Both
 * hold one entry per line. Prints one JSON line with `relevant`, `expected`, `edited` and the
 * `files` it changed. In check mode it writes nothing and exits 1 with one
 * `<file> has X, set it to Y` line per stale manifest.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const MANIFESTS = ["plugins/ae/plugin.json", "plugins/ae/.claude-plugin/plugin.json"];

// A test checks that these match the `paths` input of the release job in release.yml.
export const RELEASE_PREFIXES = ["plugins/ae/skills/", "plugins/ae/agents/"];
const VERSION_KEY = "version";
const TAG_REF_PREFIX = "refs/tags/";
const TAG_PREFIX = "v";
const SEMVER_SOURCE = String.raw`(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)`;
const SEMVER_REGEX = new RegExp(`^${SEMVER_SOURCE}$`);
const TAG_REGEX = new RegExp(`^${TAG_PREFIX}${SEMVER_SOURCE}$`);
const BREAKING_REGEX = /^[a-z]+(\([^)]*\))?!:/;
const FEATURE_REGEX = /^feat(\([^)]*\))?!?:/;
const LINE_BREAK = /\r?\n/;
const ENCODING = "utf8";
const MAJOR = "major";
const MINOR = "minor";
const PATCH = "patch";
const MODE_CHECK = "check";
const MODE_SYNC = "sync";
const MODES = [MODE_CHECK, MODE_SYNC];
const REQUIRED_ARGS = ["mode", "root", "title", "changed", "tags"];
const ARG_STRIDE = 2;
const ARG_PREFIX = "--";
const FAILURE_EXIT_CODE = 1;
const NO_VERSION = "no version";

/** @typedef {{ file: string, version: string | null }} ManifestEntry */

/**
 * @param {string} text
 * @returns {{ major: number, minor: number, patch: number } | null}
 */
export function parseVersion(text) {
  const match = SEMVER_REGEX.exec(text);
  if (match === null) return null;
  const [major, minor, patch] = match.slice(1).map(Number);
  return { major, minor, patch };
}

/**
 * @param {string} text
 * @returns {{ major: number, minor: number, patch: number }}
 */
function requireVersion(text) {
  const version = parseVersion(text);
  if (version === null) throw new Error(`${JSON.stringify(text)} is not an X.Y.Z version`);
  return version;
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number} Negative when `a` is lower, zero when equal, positive when higher.
 */
function compareVersions(a, b) {
  const left = requireVersion(a);
  const right = requireVersion(b);
  return left.major - right.major || left.minor - right.minor || left.patch - right.patch;
}

/**
 * @param {string[]} refNames Full ref names such as `refs/tags/v0.9.0`.
 * @returns {string | null} The highest strict `vX.Y.Z` tag as a version, or null when there is none.
 */
export function latestVersion(refNames) {
  const versions = refNames
    .filter((ref) => ref.startsWith(TAG_REF_PREFIX))
    .map((ref) => ref.slice(TAG_REF_PREFIX.length))
    .filter((tag) => TAG_REGEX.test(tag))
    .map((tag) => tag.slice(TAG_PREFIX.length))
    .sort(compareVersions);
  return versions.length > 0 ? versions[versions.length - 1] : null;
}

/**
 * @param {string} title Only the first line counts.
 * @param {string} current The latest version.
 * @returns {"major" | "minor" | "patch"}
 */
export function bumpFor(title, current) {
  const { major } = requireVersion(current);
  const firstLine = title.trim().split(LINE_BREAK)[0];
  const breaking = BREAKING_REGEX.test(firstLine);
  if (breaking && major > 0) return MAJOR;
  if (breaking || FEATURE_REGEX.test(firstLine)) return MINOR;
  return PATCH;
}

/**
 * @param {string} current
 * @param {"major" | "minor" | "patch"} bump
 * @returns {string}
 */
export function nextVersion(current, bump) {
  const { major, minor, patch } = requireVersion(current);
  if (bump === MAJOR) return `${major + 1}.0.0`;
  if (bump === MINOR) return `${major}.${minor + 1}.0`;
  if (bump === PATCH) return `${major}.${minor}.${patch + 1}`;
  throw new Error(`unknown bump: ${bump}`);
}

/**
 * @param {string | null} version
 * @returns {string}
 */
function describeVersion(version) {
  if (version === null) return NO_VERSION;
  return parseVersion(version) === null ? JSON.stringify(version) : version;
}

/**
 * @param {ManifestEntry} entry
 * @returns {string}
 */
function describeEntry({ file, version }) {
  return `${file} has ${describeVersion(version)}`;
}

/**
 * The manifests must agree before any tag exists, because they then define the first version.
 * @param {ManifestEntry[]} entries
 * @returns {string}
 */
function firstVersion(entries) {
  const versions = new Set(entries.map(({ version }) => version));
  const [shared] = versions;
  if (versions.size !== 1 || shared === null || parseVersion(shared) === null) {
    throw new Error(`manifests must agree on the first version\n${entries.map(describeEntry).join("\n")}`);
  }
  return shared;
}

/**
 * @param {{ changedFiles: string[], title: string, tagRefs: string[], entries: ManifestEntry[] }} input
 * @returns {{ relevant: boolean, expected: string | null, stale: ManifestEntry[] }}
 */
export function planVersion({ changedFiles, title, tagRefs, entries }) {
  if (!changedFiles.some((file) => RELEASE_PREFIXES.some((prefix) => file.startsWith(prefix)))) {
    return { relevant: false, expected: null, stale: [] };
  }
  if (title.trim() === "") throw new Error("pull request title missing");
  const latest = latestVersion(tagRefs);
  const expected = latest === null ? firstVersion(entries) : nextVersion(latest, bumpFor(title, latest));
  const stale = entries.filter(({ version }) => version !== expected);
  return { relevant: true, expected, stale };
}

/**
 * Edits the text instead of re-serialising, so indentation and key order stay as they are.
 * @param {string} text
 * @param {string} from The current top-level version.
 * @param {string} to
 * @returns {string}
 */
export function replaceVersion(text, from, to) {
  const pattern = new RegExp(`("${VERSION_KEY}"\\s*:\\s*")${escapeRegex(from)}(")`, "g");
  const matches = text.match(pattern) ?? [];
  if (matches.length !== 1) {
    throw new Error(`expected exactly one "${VERSION_KEY}": "${from}" but found ${matches.length}`);
  }
  const result = text.replace(pattern, (_match, open, close) => `${open}${to}${close}`);
  if (topLevelVersion(result) !== to) {
    throw new Error(`the "${from}" match is not the top-level "${VERSION_KEY}"`);
  }
  return result;
}

/**
 * @param {string} text
 * @returns {string | null} The top-level version when it is a string, otherwise null.
 */
function topLevelVersion(text) {
  try {
    const value = JSON.parse(text)?.[VERSION_KEY];
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

/** @param {string} text */
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @param {string} root
 * @returns {ManifestEntry[]}
 */
function readEntries(root) {
  return MANIFESTS.map((file) => ({
    file,
    version: topLevelVersion(readFileSync(path.join(root, file), ENCODING)),
  }));
}

/**
 * @param {string} root
 * @param {ManifestEntry} entry
 * @param {string} expected
 */
function writeVersion(root, { file, version }, expected) {
  if (version === null) throw new Error(`${file} has no top-level "${VERSION_KEY}" to replace`);
  const filePath = path.join(root, file);
  const text = readFileSync(filePath, ENCODING);
  writeFileSync(filePath, replaceVersion(text, version, expected), ENCODING);
}

/**
 * @param {string} file
 * @returns {string[]} The non-empty lines of a file.
 */
function readLines(file) {
  return readFileSync(file, ENCODING)
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * @param {string[]} argv
 * @returns {Record<string, string>}
 */
function parseArgs(argv) {
  /** @type {Record<string, string>} */
  const args = {};
  for (let index = 0; index < argv.length; index += ARG_STRIDE) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith(ARG_PREFIX) || value === undefined) {
      throw new Error(`expected ${ARG_PREFIX}name value pairs, got ${key ?? "nothing"}`);
    }
    args[key.slice(ARG_PREFIX.length)] = value;
  }
  for (const name of REQUIRED_ARGS) {
    if (args[name] === undefined) throw new Error(`missing --${name}`);
  }
  if (!MODES.includes(args.mode)) throw new Error(`--mode must be ${MODES.join(" or ")}`);
  return args;
}

/**
 * @param {string[]} argv
 * @returns {number} The exit code.
 */
function run(argv) {
  const args = parseArgs(argv);
  const root = path.resolve(args.root);
  const plan = planVersion({
    changedFiles: readLines(args.changed),
    title: args.title,
    tagRefs: readLines(args.tags),
    entries: readEntries(root),
  });
  if (plan.stale.length > 0 && args.mode === MODE_CHECK) {
    for (const { file, version } of plan.stale) {
      process.stderr.write(`${file} has ${describeVersion(version)}, set it to ${plan.expected}\n`);
    }
    return FAILURE_EXIT_CODE;
  }
  if (plan.expected !== null) {
    for (const entry of plan.stale) writeVersion(root, entry, plan.expected);
  }
  const result = {
    relevant: plan.relevant,
    expected: plan.expected,
    edited: plan.stale.length > 0,
    files: plan.stale.map(({ file }) => file),
  };
  process.stdout.write(`${JSON.stringify(result)}\n`);
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = run(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = FAILURE_EXIT_CODE;
  }
}
