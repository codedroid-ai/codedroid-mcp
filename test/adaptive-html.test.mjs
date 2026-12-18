/**
 * adaptive report: the adaptive-screen-test result JSON rendered as one HTML page, and its CLI.
 *
 * Run: node test/adaptive-html.test.mjs
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderAdaptive, runAdaptiveReport, tierOf, validate } from "../src/adaptive-html.js";

const row = (tier, mark, id = "T-X", point = "Point") => ({ tier, id, point, mark, evidence: "`A.kt:1`" });
const all = (m3, m2, m1) => [row(3, m3), row(2, m2), row(1, m1), row("layout", "fail")];

// The tier comes from the marks; layout never moves it; a tier nobody scanned is not reached.
assert.equal(tierOf(all("pass", "pass", "pass")), 1);
assert.equal(tierOf(all("pass", "pass", "n/a")), 1);
assert.equal(tierOf(all("pass", "pass", "risk")), 1);
assert.equal(tierOf(all("pass", "pass", "fail")), 2);
assert.equal(tierOf(all("pass", "pass", "not scanned")), 2);
assert.equal(tierOf(all("pass", "fail", "not scanned")), 3);
assert.equal(tierOf(all("pass", "not scanned", "not scanned")), 3);
assert.equal(tierOf(all("fail", "not scanned", "not scanned")), "none");
assert.equal(tierOf([row("layout", "pass")]), "none");

// Shape checks.
assert.deepEqual(validate({ app: "A", rows: all("pass", "pass", "pass") }), []);
assert.match(validate(null)[0], /not a JSON object/);
assert.match(validate([])[0], /not a JSON object/);
assert.ok(validate({ rows: [row(3, "pass")] }).some((p) => p.startsWith("app:")));
assert.ok(validate({ app: "A", rows: [] }).some((p) => p.startsWith("rows:")));
assert.ok(validate({ app: "A", rows: [row(4, "pass")] }).some((p) => p.startsWith("rows[0].tier")));
assert.ok(validate({ app: "A", rows: [row("3", "pass")] }).some((p) => p.startsWith("rows[0].tier")));
assert.ok(validate({ app: "A", rows: [row(3, "ok")] }).some((p) => p.startsWith("rows[0].mark")));
assert.ok(validate({ app: "A", rows: [{ ...row(3, "pass"), id: "" }] }).some((p) => p.startsWith("rows[0].id")));
assert.ok(validate({ app: "A", rows: [{ ...row(3, "pass"), evidence: 1 }] }).some((p) => p.startsWith("rows[0].evidence")));
assert.ok(validate({ app: "A", version: {}, rows: [row(3, "pass")] }).some((p) => p.startsWith("version")));

// Page: hostile text is escaped; code spans render; blockers are the lowest failing tier's fails.
const hostile = {
  app: "<img src=x onerror=alert(1)>",
  version: "1.0", targetSdk: 35, uiStack: "Compose", date: "2026-12-17",
  rows: [
    { tier: 3, id: "T-Config_State", point: "Resize", mark: "fail", evidence: "`<script>x</script>` in Main.kt:3 [x](javascript:alert(1))" },
    { tier: 3, id: "T-Keyboard_Input", point: "Back key", mark: "risk", evidence: "custom view" },
    { tier: 2, id: "T-Touch_Targets", point: "Touch targets", mark: "not scanned" },
    { tier: 1, id: "T-Multitasking_PiP", point: "PiP video", mark: "not scanned" },
    { tier: "layout", id: "Responsive_adaptive_layouts", point: "Bottom navigation", mark: "fail", evidence: "NavigationBar in Home.kt:9" },
  ],
};
const html = renderAdaptive(hostile);
assert.ok(!html.includes("<img src=x") && !html.includes("<script>x") && !html.includes('href="javascript'));
assert.ok(html.includes("<code>&lt;script&gt;x&lt;/script&gt;</code>"));
assert.ok(!/<script/i.test(html), "no script");
assert.match(html, /<h1>Not adaptive ready<\/h1>/);
assert.match(html, /<span class="chip fail">1 Tier 3 failure<\/span>/, "only the Tier 3 fail blocks; the layout fail does not count");
assert.match(html, /<span class="chip warn">1 risk to check on a device<\/span>/);
assert.match(html, /Not scanned: a lower tier fails/);
// Fails come first in a tier, then risks; each row carries its mark's tone.
const t3 = html.match(/<details class="group" id="tier-3" open><summary>(.*?)<\/details>/s)[1];
assert.ok(t3.indexOf("T-Config_State") < t3.indexOf("T-Keyboard_Input"));
assert.match(t3, /<li class="case ad fail">.*T-Config_State/);
assert.match(t3, /<li class="case ad warn">.*T-Keyboard_Input/);
// Split bar counts scanned tier rows only (not layout, not "not scanned").
assert.match(html, /aria-label="0 pass, 1 fail, 1 risk, 0 n\/a of 2 scanned rows"/);
// The shared Auto / Light / Dark switch.
assert.match(html, /<div class="theme" role="radiogroup" aria-label="Theme"><input type="radio" name="theme" id="theme-auto" checked>/);
assert.match(renderAdaptive({ app: "A", version: "2.1", rows: all("pass", "pass", "pass") }), /A · v2\.1/);
assert.match(renderAdaptive({ app: "A", version: "not pinned", rows: all("pass", "pass", "pass") }), /A · version not pinned/);
assert.match(html, /contact CodeDroid about enterprise solutions: <a href="https:\/\/www.codedroid.com">/);
assert.match(renderAdaptive({ app: "A", rows: all("pass", "pass", "pass") }), /class="reached here"><b>Tier 1/);

// CLI: writes beside the JSON, prints the tier, exits 1 on a bad file, 2 on bad usage.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "adaptive-"));
try {
  const file = path.join(dir, "report.json");
  fs.writeFileSync(file, JSON.stringify({ app: "Demo", rows: all("pass", "fail", "not scanned") }));
  const ok = runAdaptiveReport({ file });
  assert.equal(ok.code, 0);
  assert.deepEqual(ok.lines, ["Demo: Tier 3", `Wrote ${path.join(dir, "report.html")}`]);
  assert.match(fs.readFileSync(path.join(dir, "report.html"), "utf8"), /<title>Demo: Tier 3/);
  assert.deepEqual(fs.readdirSync(dir).sort(), ["report.html", "report.json"], "no temp file left");

  assert.equal(runAdaptiveReport({ file: path.join(dir, "missing.json") }).code, 1);
  fs.writeFileSync(file, "{nope");
  assert.equal(runAdaptiveReport({ file }).code, 1);
  fs.writeFileSync(file, JSON.stringify({ app: "Demo", rows: [row(3, "ok")] }));
  const bad = runAdaptiveReport({ file });
  assert.equal(bad.code, 1);
  assert.match(bad.lines[0], /rows\[0\]\.mark/);

  const cli = (...a) => spawnSync(process.execPath, [new URL("../src/index.js", import.meta.url).pathname, ...a], { encoding: "utf8" });
  fs.writeFileSync(file, JSON.stringify({ app: "Demo", rows: all("pass", "pass", "pass") }));
  const out = path.join(dir, "page.html");
  const r = cli("adaptive", "report", file, out);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Demo: Tier 1/);
  assert.ok(fs.existsSync(out));
  assert.equal(cli("adaptive", "report").status, 2);
  assert.equal(cli("adaptive", "render", file).status, 2);
  assert.equal(cli("adaptive", "report", file, "--x").status, 2);
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
console.log("adaptive-html: all passed");


// A skipped tier still lists its own rows under the note, in its own section; it starts closed, scanned tiers open.
const t2 = html.match(/<details class="group" id="tier-2"><summary>(.*?)<\/details>/s)[1];
assert.match(t2, /Its 1 test point:<\/p><ul class="cases off">.*Touch targets.*<span class="chip ">Not scanned<\/span>/s);
assert.doesNotMatch(t2, /PiP video/);
console.log("adaptive-html skipped tiers: passed");

// --- Bug check (PR 82) ---
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "adaptive-bugs-"));
  try {
    // 1. A tier with a row left "not scanned" is not reached: no tier above it may be claimed.
    assert.equal(tierOf([row(3, "pass"), row(2, "pass"), row(2, "not scanned"), row(1, "pass")]), 3, "partly scanned Tier 2 is not reached");
    assert.equal(tierOf([row(3, "pass"), row(3, "not scanned"), row(2, "pass")]), "none", "partly scanned Tier 3 is not reached");

    // 2. No scanned Tier 3 row: there is no verdict to render, so the file is refused (the page said "A Tier 3 row fails").
    assert.ok(validate({ app: "A", rows: [row("layout", "pass")] }).some((p) => /Tier 3/.test(p)));
    assert.ok(validate({ app: "A", rows: [row(3, "not scanned"), row(2, "pass")] }).some((p) => /Tier 3/.test(p)));

    // 2b. Tier 3 only partly scanned and nothing fails: the page does not claim a row fails.
    const part = renderAdaptive({ app: "A", rows: [row(3, "pass"), row(3, "not scanned")] });
    assert.doesNotMatch(part, /A Tier 3 row fails/);
    assert.match(part, /Tier 3 not fully scanned/);
    assert.match(part, /<span class="chip warn">Tier 3 not scanned<\/span>/);

    // 3. Tier 3 reached, Tier 2 never scanned, nothing fails: Tier 2 is not shown as blocked, and the chip says why it stops.
    const stop = renderAdaptive({ app: "A", rows: [row(3, "pass"), row(2, "not scanned")] });
    assert.doesNotMatch(stop, /<li class="blocked"><b>Tier 2/);
    assert.doesNotMatch(stop, /Nothing blocks/);
    assert.match(stop, /<span class="chip warn">Tier 2 not scanned<\/span>/);

    // 4. The blocker chip names the next tier up, not a higher tier that happens to have a fail.
    const high = renderAdaptive({ app: "A", rows: [row(3, "pass"), row(2, "not scanned"), row(1, "fail")] });
    assert.doesNotMatch(high, /Tier 1 failure/);

    // 5. Writing the page over its own input is refused; the JSON survives.
    const same = path.join(tmp, "same.json");
    const body = JSON.stringify({ app: "A", rows: [row(3, "pass")] });
    fs.writeFileSync(same, body);
    assert.equal(runAdaptiveReport({ file: same, out: same }).code, 1);
    assert.equal(runAdaptiveReport({ file: same, out: path.join(tmp, ".", "same.json") }).code, 1);
    assert.equal(fs.readFileSync(same, "utf8"), body);

    // 6. A write that fails reports it (no throw) and leaves no temp file behind.
    const sub = path.join(tmp, "sub");
    fs.mkdirSync(sub);
    const failed = runAdaptiveReport({ file: same, out: sub });
    assert.equal(failed.code, 1);
    assert.match(failed.lines[0], /cannot write/);
    assert.deepEqual(fs.readdirSync(tmp).filter((n) => n.endsWith(".tmp")), []);
    assert.equal(runAdaptiveReport({ file: same, out: path.join(tmp, "nope", "p.html") }).code, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log("adaptive-html bug check: passed");
}
