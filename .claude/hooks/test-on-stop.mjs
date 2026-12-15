// Stop hook: runs `npm test` before Claude finishes a turn whose working tree differs from origin/main
// and from the last tree that passed. Exit 2 hands the failure back to Claude to fix.
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const cwd = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const git = (args, env) => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, ...env } }).trim();
const gitPath = (name) => git(["rev-parse", "--path-format=absolute", "--git-path", name]);

// Hash the whole working tree, untracked files included, through a throwaway index.
const index = join(tmpdir(), `claude-stop-index-${process.pid}`);
let tree;
try {
  copyFileSync(gitPath("index"), index);
  git(["add", "-A"], { GIT_INDEX_FILE: index });
  tree = git(["write-tree"], { GIT_INDEX_FILE: index });
} catch {
  process.exit(0);
} finally {
  rmSync(index, { force: true });
}

let base = null;
try {
  base = git(["rev-parse", "origin/main^{tree}"]);
} catch {}
if (tree === base) process.exit(0);

const marker = gitPath("claude-tests-passed");
if (existsSync(marker) && readFileSync(marker, "utf8") === tree) process.exit(0);

const run = spawnSync("npm", ["test"], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (run.status === 0) {
  writeFileSync(marker, tree);
  process.exit(0);
}
const output = `${run.stdout}${run.stderr}`.trim().split("\n").slice(-40).join("\n");
process.stderr.write(`npm test fails on this change. Fix it before finishing:\n${output}\n`);
process.exit(2);
