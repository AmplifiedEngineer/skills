/**
 * Finds the real executable behind a CLI name once, so a run that changes its environment
 * still starts the same program. A mise shim cannot: it looks up the tool version from the
 * environment and fails with "No version is set for shim" when that differs.
 */
import { execFileSync } from "node:child_process";
import { accessSync, constants } from "node:fs";
import { delimiter, dirname, join, sep } from "node:path";

const SHIMS_DIR = `${sep}shims${sep}`;
const cache = new Map();

function findOnPath(name, path) {
  for (const dir of path.split(delimiter).filter(Boolean)) {
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Not in this folder.
    }
  }
  return null;
}

/** The absolute path to run for `name`, or `name` itself when it is not on PATH. */
export function resolveCli(name, { path = process.env.PATH ?? "", env = process.env } = {}) {
  const key = `${name}\0${path}`;
  if (cache.has(key)) return cache.get(key);
  let found = findOnPath(name, path) ?? name;
  if (found.includes(SHIMS_DIR)) {
    try {
      const real = execFileSync("mise", ["which", name], { encoding: "utf8", env: { ...env, PATH: path } }).trim();
      if (real) found = real;
    } catch {
      // mise is missing or has no version: keep the shim and let the CLI report it.
    }
  }
  cache.set(key, found);
  return found;
}

/** The child environment with the CLI's own folder first on PATH, for the tools it starts. */
export function withCliDir(env, cli) {
  if (!cli.includes(sep)) return env;
  return { ...env, PATH: `${dirname(cli)}${delimiter}${env.PATH ?? ""}` };
}
