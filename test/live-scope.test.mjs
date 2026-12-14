/**
 * test/live/scope.mjs: which part of the live suite a change needs.
 *
 * Run: node test/live-scope.test.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { COVERED, SKIPPED } from "./live/live.mjs";
import { scope, TOOL_FILES } from "./live/scope.mjs";

assert.equal(scope(["README.md", "docs/reference.md", "skills/codedroid-phone/SKILL.md", "src/e2e-html.js", "src/setup-cli.js"]).tier, "none");
assert.equal(scope(["package.json", "package-lock.json", "src/version.js"]).tier, "none", "a version bump alone");
assert.deepEqual(scope(["src/adb-tool.js", "src/relay-cast.js", "docs/tools.md"]), {
  tier: "tools",
  tools: ["adb", "screencast"],
  why: ["src/adb-tool.js", "src/relay-cast.js"],
});
assert.equal(scope(["src/adb-tool.js", "src/daemon.js"]).tier, "full");
assert.equal(scope(["src/a-new-file.js"]).tier, "full", "a file not classified yet is tested in full");
assert.equal(scope(["test/live/live.mjs"]).tier, "full");
assert.equal(scope(["test/fixtures/phone-tools.json"]).tier, "full");
assert.equal(scope(["package.json"], { dependenciesChanged: true }).tier, "full");

const known = [...COVERED, ...Object.keys(SKIPPED)];
for (const [file, tools] of Object.entries(TOOL_FILES)) {
  assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), `${file} no longer exists`);
  for (const tool of tools) assert.ok(known.includes(tool), `${file}: the live suite has no ${tool}`);
}

console.log("live-scope: ok");
