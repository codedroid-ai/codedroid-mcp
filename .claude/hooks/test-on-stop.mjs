// Stop hook: runs `npm test` before Claude finishes a turn whose code differs from origin/main and
// from the last state that passed. Exit 2 hands the failure back to Claude to fix.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PATHS = ["src", "test", "skills", "scripts", "package.json", "package-lock.json"];

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const git = (args, env) => execFileSync("git", args, { encoding: "utf8", env: { ...process.env, ...env } }).trim();

// Hash the working tree, untracked files included, through a throwaway index.
const index = join(tmpdir(), `claude-stop-index-${process.pid}`);
let tree;
try {
  copyFileSync(git(["rev-parse", "--git-path", "index"]), index);
  git(["add", "-A", "--", ...PATHS], { GIT_INDEX_FILE: index });
  tree = git(["write-tree"], { GIT_INDEX_FILE: index });
} catch {
  process.exit(0);
} finally {
  rmSync(index, { force: true });
}

const key = (rev) => {
  try {
    return git(["ls-tree", rev, "--", ...PATHS]);
  } catch {
    return null;
  }
};
const current = key(tree);
if (current === key("origin/main")) process.exit(0);

const marker = git(["rev-parse", "--git-path", "claude-tests-passed"]);
if (existsSync(marker) && readFileSync(marker, "utf8") === current) process.exit(0);

const run = spawnSync("npm", ["test"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (run.status === 0) {
  writeFileSync(marker, current);
  process.exit(0);
}
const output = `${run.stdout}${run.stderr}`.trim().split("\n").slice(-40).join("\n");
process.stderr.write(`npm test fails on this change. Fix it before finishing:\n${output}\n`);
process.exit(2);
