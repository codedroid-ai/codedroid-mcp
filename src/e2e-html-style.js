// The one stylesheet shared by every e2e page. Light by default, dark through prefers-color-scheme; the Auto / Light /
// Dark radios in the top bar override it with :has(), so the switch needs no script (it does not carry over between pages).
export const CSS = `
:root{color-scheme:light dark;--bg:#fafbf8;--fg:#1d2b23;--muted:#59665e;--card:#fff;--line:#dfe5de;--link:#176341;--accent:#176341;
--pass-bg:#e3f3e9;--pass-fg:#0f4b30;--fail-bg:#fbe5e1;--fail-fg:#8a2318;--warn-bg:#f6efd9;--warn-fg:#5e4708;--ask-bg:#e4ecf6;--ask-fg:#1d3f66;--info-bg:#edf2ec;--info-fg:#33433a;--code:#edf2ec;
--serif:ui-serif,"Iowan Old Style","Palatino Linotype",Georgia,serif;--sans:system-ui,-apple-system,"Segoe UI",sans-serif}
@media (prefers-color-scheme: dark){:root{--bg:#121814;--fg:#e6ece7;--muted:#9fada4;--card:#18201b;--line:#2c3830;--link:#6fd39f;--accent:#6fd39f;
--pass-bg:#173828;--pass-fg:#b5ecca;--fail-bg:#45201b;--fail-fg:#ffc9c0;--warn-bg:#3b3214;--warn-fg:#f3dc96;--ask-bg:#1d3047;--ask-fg:#c5dbf5;--info-bg:#223029;--info-fg:#d3ddd6;--code:#202a24}}
:root:has(#theme-light:checked){color-scheme:light;--bg:#fafbf8;--fg:#1d2b23;--muted:#59665e;--card:#fff;--line:#dfe5de;--link:#176341;--accent:#176341;
--pass-bg:#e3f3e9;--pass-fg:#0f4b30;--fail-bg:#fbe5e1;--fail-fg:#8a2318;--warn-bg:#f6efd9;--warn-fg:#5e4708;--ask-bg:#e4ecf6;--ask-fg:#1d3f66;--info-bg:#edf2ec;--info-fg:#33433a;--code:#edf2ec}
:root:has(#theme-dark:checked){color-scheme:dark;--bg:#121814;--fg:#e6ece7;--muted:#9fada4;--card:#18201b;--line:#2c3830;--link:#6fd39f;--accent:#6fd39f;
--pass-bg:#173828;--pass-fg:#b5ecca;--fail-bg:#45201b;--fail-fg:#ffc9c0;--warn-bg:#3b3214;--warn-fg:#f3dc96;--ask-bg:#1d3047;--ask-fg:#c5dbf5;--info-bg:#223029;--info-fg:#d3ddd6;--code:#202a24}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 var(--sans);-webkit-font-smoothing:antialiased}
a{color:var(--link)}
a:focus-visible,summary:focus-visible,input:focus-visible+label{outline:2px solid var(--link);outline-offset:2px}
.top{position:sticky;top:0;z-index:2;background:var(--card);border-bottom:1px solid var(--line)}
.top nav{max-width:52rem;margin:0 auto;padding:.4rem 1rem;display:flex;flex-wrap:wrap;gap:.25rem .5rem}
.top a,.top span{padding:.25rem .6rem;border-radius:6px;text-decoration:none;font-size:.95rem;color:var(--fg)}
.top a[aria-current]{background:var(--info-bg);font-weight:600}
.theme{margin-left:auto;display:inline-flex;gap:2px;padding:2px;border:1px solid var(--line);border-radius:999px;font-size:.8rem}
.theme input{position:absolute;opacity:0;width:1px;height:1px}
.theme label{padding:.15rem .6rem;border-radius:999px;color:var(--muted);cursor:pointer}
.theme input:checked+label{background:var(--info-bg);color:var(--fg);font-weight:500}
.theme input:focus-visible+label{outline:2px solid var(--link);outline-offset:1px}
.top span{color:var(--muted)}
main{max-width:52rem;margin:0 auto;padding:1rem 1rem 3rem}
footer{max-width:52rem;margin:0 auto;padding:0 1rem 2rem;color:var(--muted);font-size:.85rem}
h1,h2{font-family:var(--serif);font-weight:500}
h1{font-size:2rem;line-height:1.15;letter-spacing:-.02em;margin:1rem 0 .4rem}
h2{font-size:1.45rem;line-height:1.2;letter-spacing:-.015em;margin:2.4rem 0 .7rem;scroll-margin-top:3.5rem}
h3{font-size:1.05rem;margin:1.2rem 0 .4rem}
h4,h5,h6{font-size:1rem;margin:1rem 0 .3rem}
.lede,.muted{color:var(--muted)}
.lede{margin:.2rem 0 1rem}
.banner{margin:.8rem 0;padding:.7rem .9rem;border:1px solid var(--warn-fg);border-radius:8px;background:var(--warn-bg);color:var(--warn-fg)}
.banner a{color:inherit;font-weight:600}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:1rem 1.2rem;margin:.8rem 0;scroll-margin-top:3.5rem}
.card.problems{border-color:var(--fail-fg)}
.card h2,.card h3{margin-top:0}
.card .card{background:transparent;margin:.7rem 0 0;padding:.6rem .8rem}
.head{display:flex;flex-wrap:wrap;gap:.3rem .5rem;align-items:baseline}
.head h2,.head h3{margin:0;flex:1 1 14rem}
.chips{display:inline-flex;flex-wrap:wrap;gap:.3rem;align-items:center}
.chip{display:inline-block;padding:.1rem .6rem;border-radius:999px;font-size:.8rem;font-weight:500;line-height:1.5;white-space:nowrap;background:var(--info-bg);color:var(--info-fg);border:1px solid var(--line)}
.chip.pass{background:var(--pass-bg);color:var(--pass-fg)}
.chip.fail{background:var(--fail-bg);color:var(--fail-fg)}
.chip.warn{background:var(--warn-bg);color:var(--warn-fg)}
.chip.ask{background:var(--ask-bg);color:var(--ask-fg)}
.by{color:var(--muted);font-size:.78rem}
.verdict{margin:.5rem 0;padding:.35rem .7rem;border-left:3px solid var(--line);font-size:.9rem;overflow-wrap:anywhere}
.verdict.clamp{padding-block:0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;line-clamp:4;overflow:hidden}
.verdict.warn{border-color:var(--warn-fg)}
.verdict.fail{border-color:var(--fail-fg)}
.verdict.ask{border-color:var(--ask-fg)}
details.history{margin:.6rem 0 0;font-size:.9rem}
details.history summary{cursor:pointer;color:var(--muted)}
details.history ol{margin:.4rem 0;padding-left:1.4rem}
details.history li{margin:.4rem 0;overflow-wrap:anywhere}
ul.inline{display:flex;flex-wrap:wrap;gap:.4rem 1rem}
.tile small.sub{display:block;margin-top:.2rem}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(10rem,1fr));gap:.6rem;margin:.8rem 0}
.tile{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:.6rem .8rem}
.tile b{display:block;font-size:1.35rem;line-height:1.3}
.tile small{color:var(--muted)}
.bar{height:6px;border-radius:3px;background:var(--info-bg);margin-top:.3rem;overflow:hidden}
.bar span{display:block;height:100%;background:var(--link)}
dl.meta{display:grid;grid-template-columns:max-content 1fr;gap:.2rem .8rem;margin:.5rem 0}
dl.meta dt{color:var(--muted)}
dl.meta dd{margin:0;min-width:0;overflow-wrap:anywhere}
.scroll{overflow-x:auto;margin:.6rem 0;max-width:100%}
table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{text-align:left;vertical-align:top;padding:.35rem .6rem;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
th{color:var(--muted);font-weight:600;font-size:.82rem;overflow-wrap:normal}
.nw{white-space:nowrap}
code,pre{font:.85em ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--code);border-radius:4px}
code{padding:.05rem .3rem}
pre{padding:.6rem .8rem;overflow-x:auto}
pre code{padding:0;background:none}
ul,ol{padding-left:1.4rem;margin:.4rem 0}
li{margin:.15rem 0}
ul.plain{list-style:none;padding:0}
.zoom{position:absolute;opacity:0;width:1px;height:1px}
.zoom:checked+label img{width:auto;max-width:100%;cursor:zoom-out}
.summary{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:1.4rem 1.5rem 1rem;margin:1.2rem 0 0}
.summary-head{display:flex;flex-wrap:wrap-reverse;justify-content:space-between;align-items:flex-start;gap:.8rem 1rem}
.summary h1{margin:.35rem 0 0;font-size:clamp(1.5rem,1.2rem + 1.4vw,2rem)}
.summary .chip{font-size:.85rem;padding:.25rem .75rem;border:0}
.summary>p.muted{font-size:.85rem;margin:.7rem 0 0}
.eyebrow{margin:0;color:var(--muted);font-size:.82rem;font-weight:500}
.split{display:flex;gap:3px;height:8px;margin-top:1.2rem;border-radius:4px;overflow:hidden}
.split span{min-width:4px}
.split .p{background:var(--accent)}.split .f{background:var(--fail-fg)}.split .o{background:var(--line)}
.group h2 .muted{font-family:var(--sans);font-size:1rem;font-weight:400}
ul.cases{list-style:none;margin:0;padding:0;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}
li.case{display:grid;grid-template-columns:5.5rem 1fr auto;gap:.3rem 1rem;align-items:start;margin:0;padding:.85rem 1.2rem;border-top:1px solid var(--line);scroll-margin-top:3.5rem}
li.case:first-child{border-top:0}
li.case .cid a,li.case .cid span{font:.8rem/1.9 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);text-decoration:none}
li.case .cid a:hover{color:var(--link);text-decoration:underline}
li.case p{margin:0}
.ctitle{font-weight:500;line-height:1.5}
.cnote{margin-top:.3rem!important;color:var(--muted);font-size:.9rem;overflow-wrap:anywhere}
li.case>.chip{margin-top:.15rem;border:0}
.shots{display:flex;flex-wrap:wrap;gap:.9rem;margin-top:.8rem}
figure.phone{position:relative;margin:0;width:7.5rem;max-width:100%}
figure.phone:has(.zoom:checked){width:min(100%,24rem)}
figure.phone img{display:block;width:100%;height:auto;border:4px solid var(--fg);border-radius:14px;box-shadow:0 20px 32px -24px rgb(0 0 0/.45);cursor:zoom-in;background:var(--fg)}
figure.phone .zoom:checked+label img{cursor:zoom-out}
figure.phone figcaption{margin-top:.35rem;color:var(--muted);font-size:.72rem;overflow-wrap:anywhere}
.prose>h1:first-child,.prose>h2:first-child{margin-top:.2rem}
.prose{overflow-wrap:anywhere}
@media (max-width:36rem){li.case{grid-template-columns:1fr auto}li.case .cbody{grid-column:1/-1;grid-row:2}}
@media (max-width:30rem){dl.meta{grid-template-columns:1fr}dl.meta dt{margin-top:.3rem}}
@media print{.top{position:static}.theme{display:none}.card,figure,tr{break-inside:avoid}.scroll{overflow:visible}body{background:#fff;color:#000}}
`;
