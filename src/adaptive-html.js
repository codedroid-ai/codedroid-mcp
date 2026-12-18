// Renders an adaptive-screen-test result (JSON the skill writes) as one self-contained HTML page: no script, no
// remote asset. The tier comes from the marks, never from the input, so the page cannot claim more than its rows.
// Every value from the file goes through esc() or inline(); links in evidence are shown as text.
import fs from "node:fs";
import path from "node:path";
import { CSS } from "./e2e-html-style.js";
import { THEME } from "./e2e-html.js";
import { esc, inline } from "./e2e-markdown.js";

const MARKS = ["pass", "fail", "risk", "n/a", "not scanned"];
const TIERS = [3, 2, 1, "layout"];
const TONE = { pass: "pass", fail: "fail", risk: "warn", "n/a": "", "not scanned": "" };
const NAME = { 3: "Tier 3 · Adaptive ready", 2: "Tier 2 · Adaptive optimized", 1: "Tier 1 · Adaptive differentiated", layout: "Layout · T-Layout_Flow" };
const LADDER = [["none", "Not ready"], [3, "Adaptive ready"], [2, "Adaptive optimized"], [1, "Adaptive differentiated"]];
const FOOTER = "This is a code-only smoke check. For comprehensive large-screen testing on real tablets, foldables and desktop mode, contact CodeDroid about enterprise solutions:";
const SITE = "https://www.codedroid.com";

/** Checks the result's shape; returns a list of problems, empty when it is usable. */
export function validate(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return ["the result is not a JSON object"];
  const out = [];
  if (typeof r.app !== "string" || !r.app.trim()) out.push("app: a non-empty string is required");
  for (const k of ["version", "targetSdk", "uiStack", "date"]) if (r[k] !== undefined && typeof r[k] !== "string" && typeof r[k] !== "number") out.push(`${k}: a string or number`);
  if (!Array.isArray(r.rows) || !r.rows.length) return [...out, "rows: a non-empty list is required"];
  r.rows.forEach((row, i) => {
    if (!row || typeof row !== "object") return void out.push(`rows[${i}]: not an object`);
    if (!TIERS.includes(row.tier)) out.push(`rows[${i}].tier: one of 3, 2, 1, "layout"`);
    if (!MARKS.includes(row.mark)) out.push(`rows[${i}].mark: one of ${MARKS.join(", ")}`);
    for (const k of ["id", "point"]) if (typeof row[k] !== "string" || !row[k].trim()) out.push(`rows[${i}].${k}: a non-empty string is required`);
    if (row.evidence !== undefined && typeof row.evidence !== "string") out.push(`rows[${i}].evidence: a string`);
  });
  // Without a scanned Tier 3 row there is no verdict: the scan starts at Tier 3.
  if (!out.length && !r.rows.some((row) => row.tier === 3 && row.mark !== "not scanned")) out.push("rows: no Tier 3 row was scanned, so there is no tier to report");
  return out;
}

/** The tier the marks reach: 1, 2, 3, or "none" (a Tier 3 row fails). Layout rows never move it; a tier is reached
 * only when it has rows and every one of them was scanned. */
export function tierOf(rows) {
  const fails = (t) => rows.some((r) => r.tier === t && r.mark === "fail");
  const scanned = (t) => rows.some((r) => r.tier === t) && !rows.some((r) => r.tier === t && r.mark === "not scanned");
  if (fails(3) || !scanned(3)) return "none";
  if (fails(2) || !scanned(2)) return 3;
  if (fails(1) || !scanned(1)) return 2;
  return 1;
}

const LABEL = { pass: "Pass", fail: "Fail", risk: "Risk", "n/a": "N/A", "not scanned": "Not scanned" };
const ORDER = { fail: 0, risk: 1, pass: 2, "n/a": 3, "not scanned": 4 };
const chip = (t, kind = "") => `<span class="chip ${kind}">${esc(t)}</span>`;
const evid = (r) => (r.evidence ? inline(r.evidence) : '<span class="muted">No evidence given.</span>');

// On top of the shared e2e stylesheet (summary card, split bar, case rows, theme switch): the tier ladder, and
// case rows that carry the test ID under the title instead of in a narrow first column.
const PAGE_CSS = `
.ladder{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:1rem 0 0;padding:0;list-style:none;counter-reset:none}
.ladder li{margin:0;padding:.55rem .7rem;border-radius:10px;background:var(--info-bg);color:var(--muted);font-size:.78rem;line-height:1.35}
.ladder li b{display:block;color:var(--fg);font-size:.9rem;font-weight:600}
.ladder li.reached{background:var(--pass-bg);color:var(--pass-fg)}
.ladder li.blocked{background:var(--fail-bg);color:var(--fail-fg)}
.ladder li.reached b,.ladder li.blocked b{color:inherit}
.ladder li.here{outline:2px solid currentColor;outline-offset:-2px}
.split .r{background:var(--warn-fg)}
.legend{display:flex;flex-wrap:wrap;gap:.2rem 1rem;margin:.5rem 0 0;color:var(--muted);font-size:.8rem}
.legend i{display:inline-block;width:.6rem;height:.6rem;border-radius:2px;margin-right:.35rem;vertical-align:baseline}
.legend .p{background:var(--accent)}.legend .f{background:var(--fail-fg)}.legend .r{background:var(--warn-fg)}.legend .o{background:var(--line)}
li.case.ad{grid-template-columns:1fr auto}
li.case.ad .tid{margin:.1rem 0 0;font:.78rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);overflow-wrap:anywhere}
.group .skipped{margin:0 0 .6rem;color:var(--muted)}
ul.cases.off{border-style:dashed;background:transparent}
ul.cases.off .ctitle{color:var(--muted);font-weight:400}
li.case.ad .cnote:empty{display:none}
.group{margin-top:2.6rem;padding-top:.4rem;border-top:1px solid var(--line)}
.group summary{display:flex;align-items:center;gap:.6rem;margin:1.2rem 0 .7rem;cursor:pointer;list-style:none;border-radius:8px}
.group summary::-webkit-details-marker{display:none}
.group summary::before{content:"";flex:none;width:.55rem;height:.55rem;margin:0 .15rem .2rem;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(-45deg);transition:transform .15s}
.group[open]>summary::before{transform:rotate(45deg)}
.group summary:hover::before{border-color:var(--fg)}
.group summary h2{margin:0}
.group:not([open])>summary{margin-bottom:0}
@media print{.group summary::before{display:none}}
.cta{margin:2.4rem 0 0;padding:1rem 1.2rem;border-radius:16px;background:var(--info-bg);color:var(--info-fg)}
.cta a{font-weight:600}
@media (max-width:36rem){.ladder{grid-template-columns:1fr 1fr}}
`;

/** The page's HTML for a result that passed validate(). */
export function renderAdaptive(r) {
  const tier = tierOf(r.rows);
  const scanned = r.rows.filter((x) => x.tier !== "layout" && x.mark !== "not scanned");
  const n = (rows, m) => rows.filter((x) => x.mark === m).length;
  const headline = tier === "none" ? "Not adaptive ready" : `Tier ${tier} · ${LADDER.find(([t]) => t === tier)[1]}`;
  const has = (v) => v !== undefined && v !== "";
  const eyebrow = ["Adaptive screen test", r.app, has(r.version) ? (/^\d/.test(String(r.version)) ? `v${r.version}` : `version ${r.version}`) : "", has(r.targetSdk) ? `targetSdk ${r.targetSdk}` : "", r.uiStack, r.date].filter(has);

  // What stops the app at its tier: the fails in the next tier up, or that tier not being scanned. Layout never blocks.
  const next = tier === "none" ? 3 : tier === 1 ? null : tier - 1;
  const blocking = next ? r.rows.filter((x) => x.tier === next && x.mark === "fail").length : 0;
  const risks = n(r.rows, "risk");
  const verdict = [
    blocking ? chip(`${blocking} Tier ${next} ${blocking === 1 ? "failure" : "failures"}`, "fail") : next ? chip(`Tier ${next} not scanned`, "warn") : chip("Nothing blocks", "pass"),
    risks ? chip(`${risks} ${risks === 1 ? "risk" : "risks"} to check on a device`, "warn") : "",
  ].join("");

  const at = LADDER.findIndex(([t]) => t === tier);
  const ladder = `<ol class="ladder" aria-label="Tiers">${LADDER.map(([t, name], i) => {
    const cls = t === "none" ? (tier === "none" ? "blocked here" : "") : i <= at ? `reached${i === at ? " here" : ""}` : i === at + 1 && blocking ? "blocked" : "";
    return `<li class="${cls}"><b>${t === "none" ? "Not ready" : `Tier ${t}`}</b>${t === "none" ? (tier === "none" && !blocking ? "Tier 3 not fully scanned" : "A Tier 3 row fails") : esc(name)}</li>`;
  }).join("")}</ol>`;

  const seg = (m, cls) => (n(scanned, m) ? `<span class="${cls}" style="flex-grow:${n(scanned, m)}" title="${n(scanned, m)} ${m}"></span>` : "");
  const split = scanned.length ? `<div class="split" role="img" aria-label="${["pass", "fail", "risk", "n/a"].map((m) => `${n(scanned, m)} ${m}`).join(", ")} of ${scanned.length} scanned rows">${seg("pass", "p")}${seg("fail", "f")}${seg("risk", "r")}${seg("n/a", "o")}</div>
<p class="legend">${[["p", "pass"], ["f", "fail"], ["r", "risk"], ["o", "n/a"]].map(([c, m]) => `<span><i class="${c}"></i>${n(scanned, m)} ${m}</span>`).join("")}</p>` : "";

  const row = (x) => `<li class="case ad ${TONE[x.mark]}"><div class="cbody"><p class="ctitle">${esc(x.point)}</p><p class="tid">${esc(x.id)}</p>${x.mark === "not scanned" ? "" : `<p class="cnote">${evid(x)}</p>`}</div>
${chip(LABEL[x.mark], TONE[x.mark])}</li>`;
  const group = (t) => {
    const rows = r.rows.filter((x) => x.tier === t);
    if (!rows.length) return "";
    const tally = MARKS.filter((m) => n(rows, m) && m !== "not scanned").map((m) => `${n(rows, m)} ${m}`).join(" · ");
    // A skipped tier still lists its rows, so the page shows what the tier asks for.
    const note = rows.every((x) => x.mark === "not scanned") ? `<p class="skipped">Not scanned: a lower tier fails, so this tier cannot be reached yet. Its ${rows.length} test point${rows.length === 1 ? "" : "s"}:</p>` : "";
    const body = `${note}<ul class="cases${note ? " off" : ""}">${[...rows].sort((a, b) => ORDER[a.mark] - ORDER[b.mark]).map(row).join("")}</ul>`;
    // Native <details>: the arrow hides or shows the tier with no script. A skipped tier starts closed.
    return `<details class="group" id="tier-${esc(t)}"${note ? "" : " open"}><summary><h2>${esc(NAME[t])} <span class="muted">${esc(tally || `${rows.length} not scanned`)}</span></h2></summary>${body}</details>`;
  };
  const nav = TIERS.filter((t) => r.rows.some((x) => x.tier === t)).map((t) => `<a href="#tier-${t}">${t === "layout" ? "Layout" : `Tier ${t}`}</a>`).join("");

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark">
<title>${esc(r.app)}: ${esc(headline)} · adaptive screen test</title>
<style>${CSS}${PAGE_CSS}</style></head>
<body><header class="top"><nav aria-label="Sections">${nav}${THEME}</nav></header>
<main>
<section class="summary">
<div class="summary-head"><div><p class="eyebrow">${esc(eyebrow.join(" · "))}</p>
<h1>${esc(headline)}</h1></div>
<span class="chips">${verdict}</span></div>
${ladder}
${split}
<p class="muted">Read from the code against Google's adaptive app quality guidelines; no device ran. The tier is worked out from the marks below.</p>
</section>
${TIERS.map(group).join("\n")}
<p class="cta">${esc(FOOTER)} <a href="${SITE}">${SITE.replace("https://", "")}</a></p>
</main>
<footer>Built from the adaptive-screen-test result. A risk is something only a run on a tablet, foldable or desktop-mode phone can settle.</footer>
</body></html>
`;
}

/** CLI: read <file> (JSON), write the page to [out] (default: <file> with .html). Returns { code, lines }. */
export function runAdaptiveReport({ file, out }) {
  let r;
  try { r = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { return { code: 1, lines: [`${file}: ${e.code === "ENOENT" ? "not found" : e.message}`] }; }
  const problems = validate(r);
  if (problems.length) return { code: 1, lines: problems.map((p) => `${file}: ${p}`) };
  const dest = out ?? file.replace(/\.json$/i, "") + ".html";
  if (path.resolve(dest) === path.resolve(file)) return { code: 1, lines: [`${dest}: the page would overwrite the result it is built from; give another path`] };
  const tmp = path.join(path.dirname(dest), `.${path.basename(dest)}.${process.pid}.tmp`);
  try {
    fs.writeFileSync(tmp, renderAdaptive(r));
    fs.renameSync(tmp, dest);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    return { code: 1, lines: [`${dest}: cannot write the page: ${e.code ?? e.message}`] };
  }
  const t = tierOf(r.rows);
  return { code: 0, lines: [`${r.app}: ${t === "none" ? "Not ready" : `Tier ${t}`}`, `Wrote ${dest}`] };
}
