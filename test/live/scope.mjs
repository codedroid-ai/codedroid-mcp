/**
 * How much of the live suite a change needs, from the files it changes:
 *   none   nothing the phone runs changed (docs, skills, the e2e and setup commands)
 *   tools  only files behind particular tools: run those with --only
 *   full   anything else in src/, the suite itself, the phone's tools or the dependencies
 *
 * `node test/live/scope.mjs [<base>]` prints it as JSON for this checkout against <base> (default:
 * where it left origin/main; on origin/main itself, the last merge).
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** src/ files that no tool runs on the phone: offline tests cover them. */
const OFFLINE = [
  /^src\/e2e-[a-z-]+\.js$/,
  /^src\/(doctor|setup|setup-cli|skill|terminal|update-check|version|viewer)\.js$/,
];
/** src/ files behind particular tools, with the tools that exercise them. */
export const TOOL_FILES = {
  "src/adb-tool.js": ["adb"],
  "src/instrumentation.js": ["adb"],
  "src/install-tool.js": ["install_apk"],
  "src/flow.js": ["run_flow"],
  "src/screen-text.js": ["get_screen"],
  "src/status-tool.js": ["codedroid_devices", "codedroid_status"],
  "src/cast-source.js": ["screencast"],
  "src/relay-cast.js": ["screencast"],
  "src/scrcpy-stream.js": ["screencast"],
  "src/screencast.js": ["screencast"],
};
/** Outside src/, what changes the phone's side of a run. */
const FULL = [/^test\/live\/(live|evidence)\.mjs$/, /^test\/fixtures\/phone-tools\.json$/];

/**
 * The scope of a change to [files]. [dependenciesChanged]: package.json or package-lock.json
 * changed more than their version.
 */
export function scope(files, { dependenciesChanged = false } = {}) {
  const full = [];
  const tools = new Set();
  for (const file of files) {
    if (FULL.some((re) => re.test(file))) full.push(file);
    else if (TOOL_FILES[file]) TOOL_FILES[file].forEach((t) => tools.add(t));
    else if (file.startsWith("src/") && !OFFLINE.some((re) => re.test(file))) full.push(file);
  }
  if (dependenciesChanged) full.push("package.json or package-lock.json beyond the version");
  if (full.length) return { tier: "full", tools: [], why: full };
  if (tools.size) return { tier: "tools", tools: [...tools].sort(), why: files.filter((f) => TOOL_FILES[f]) };
  return { tier: "none", tools: [], why: [] };
}

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

/** [file] at [ref] as JSON without its own version, so a release's version bump is no change. */
function withoutVersion(ref, file) {
  let json;
  try {
    json = JSON.parse(git("show", `${ref}:${file}`));
  } catch {
    return null;
  }
  delete json.version;
  if (json.packages?.[""]) delete json.packages[""].version;
  return JSON.stringify(json);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."));
  let base = process.argv[2];
  if (!base) {
    base = git("merge-base", "origin/main", "HEAD");
    if (base === git("rev-parse", "HEAD")) base = "HEAD^1";
  }
  const files = git("diff", "--name-only", base, "HEAD").split("\n").filter(Boolean);
  const dependenciesChanged = ["package.json", "package-lock.json"].some(
    (f) => files.includes(f) && withoutVersion(base, f) !== withoutVersion("HEAD", f),
  );
  console.log(JSON.stringify({ base: git("rev-parse", "--short", base), ...scope(files, { dependenciesChanged }) }));
}
