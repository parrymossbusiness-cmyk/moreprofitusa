#!/usr/bin/env node
// The ARI release: scores every named agent from ari/_data/san-francisco.json on the published rubric.
// Imported by proposals/_template/build.mjs (the ARI pages) and run directly to rewrite the scorecard guide,
// so both places print the same totals from the same data.
//   node ari/_tools/release.mjs          print the standings
//   node ari/_tools/release.mjs --write  also rewrite the guide's standings table, agent chips and rubric table
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const release = JSON.parse(readFileSync(join(root, 'ari/_data/san-francisco.json'), 'utf8'));
export const rubric = release.rubric;
const col = Object.fromEntries(rubric.columns.map((c) => [c.id, c]));

const tierPts = { yes: 10, half: 5, none: 0 };
// The scores print the adopted rubric: each agent's factor splits are set in its adopted field, and the total is their sum.
export const points = (a) => {
  const p = { ...a.adopted };
  for (const c of rubric.columns) if (!(p[c.id] >= 0 && p[c.id] <= c.max)) throw new Error(`${a.name}: ${c.id} ${p[c.id]}`);
  return p;
};
// The earlier column scoring from the audited cells, kept only to prove the cells reproduce the totals first published from them.
const computed = (a) => {
  // Named by the engines, across the nine core answers (three questions on three engines). The published six answer
  // bands (both engines 25, one 12) rescaled in the same proportions: three engines 25, two 16, one 8, rounded down as 12.5 was.
  const named = ['chatgpt', 'gemini', 'perplexity'].filter((e) => a.named[e]).length;
  const engines = [0, 8, 16, 25][named] + (a.named.everyAnswer ? 10 : 0);
  const r = a.google.reviews;
  const google = a.google.unclaimed || r == null ? 0 : r >= 200 ? 20 : r >= 100 ? 15 : r >= 50 ? 10 : 5;
  const citations = tierPts[a.portal.tier] + (a.profiles === 'lit' ? 5 : 0);
  const flagship = a.site.yes ? 15 : 0;
  const top = a.top.yes ? 10 : 0;
  const youtube = { active: 5, small: 3, none: 0 }[a.youtube.tier];
  const p = { engines, google, citations, flagship, top, youtube };
  for (const k of Object.keys(p)) if (p[k] > col[k].max || Number.isNaN(p[k])) throw new Error(`${a.name}: ${k} ${p[k]}`);
  return p;
};
export const total = (p) => Object.values(p).reduce((s, v) => s + v, 0);

// The Edition 1 rubric, kept only to prove the data reproduces the totals first published from it.
const edition1 = (a) => {
  const p = computed(a);
  const two = (a.named.chatgpt ? 1 : 0) + (a.named.gemini ? 1 : 0);
  return (two === 2 ? 25 : two === 1 ? 12 : 0) + (a.named.everyAnswer ? 10 : 0) + p.google + p.flagship + p.top + tierPts[a.portal.tier] + { active: 10, small: 5, none: 0 }[a.youtube.tier];
};
const published1 = { krishnan: 100, lazier: 67, bellings: 62, kim: 52, ward: 50, montgomery: 42, gullicksen: 42, goodman: 42, kam: 37, schindler: 27 };
const sixAnswer = (a) => { const p = computed(a); const two = (a.named.chatgpt ? 1 : 0) + (a.named.gemini ? 1 : 0); return total(p) - p.engines + (two === 2 ? 25 : two === 1 ? 12 : 0) + (a.named.everyAnswer ? 10 : 0); };
const published6 = { krishnan: 100, lazier: 67, bellings: 62, kim: 55, ward: 55, montgomery: 47, gullicksen: 47, goodman: 45, kam: 42, schindler: 32 };
const audited = release.agents.filter((a) => a.id in published6);
for (const a of audited) if (sixAnswer(a) !== published6[a.id]) throw new Error(`data for ${a.name} does not reproduce its six answer total`);
for (const a of audited) if (edition1(a) !== published1[a.id]) throw new Error(`data for ${a.name} does not reproduce its Edition 1 total`);

// Sorted by score, ties kept in the order of the report.
export const standings = release.agents
  .map((a, i) => ({ ...a, points: points(a), score: total(points(a)), i }))
  .sort((x, y) => y.score - x.score || x.i - y.i);

export const noteMark = (a) => (a.note ? release.adoptedNotes[a.note].mark : '');
export const notesUsed = [...new Set(release.agents.map((a) => a.note).filter(Boolean))].map((k) => release.adoptedNotes[k]);
export const citationsCell = (a) => {
  const prof = a.profiles === 'lit';
  const t = a.portal.tier === 'yes' ? (prof ? 'Portal and profiles' : 'Portal')
    : a.portal.tier === 'half' ? `${a.portal.t} portal${prof ? ', profiles' : ''}`
    : prof ? 'Profiles' : 'None';
  return { t, c: points(a).citations === col.citations.max ? 'y' : points(a).citations === 0 ? 'n' : '' };
};
const cells = (a) => ({ engines: a.named, google: a.google, citations: citationsCell(a), flagship: a.site, top: a.top, youtube: a.youtube });

// ---------- guide rewrite ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const swap = (s, re, to, what) => {
  if (!re.test(s)) throw new Error(`guide: could not find ${what}`);
  return s.replace(re, to);
};
const scoreName = 'ARI Score';
function writeGuide() {
  const cols = rubric.columns;
  // standings table
  const stPath = join(root, 'scorecard/guide/standings/index.html');
  let st = readFileSync(stPath, 'utf8');
  const head = `<thead><tr><th scope="col">Agent / team</th>${cols.map((c) => `<th scope="col">${esc(c.head)}</th>`).join('')}<th scope="col" class="gScoreH">${scoreName}</th></tr></thead>`;
  const body = `<tbody>${standings.map((a) => `<tr><th scope="row">${a.subject ? esc(a.name) : `<a href="/scorecard/guide/agents/#${a.id}">${esc(a.name)}</a>`}${noteMark(a) ? `<sup class="gMark">${noteMark(a)}</sup>` : ''}<span class="gRest">${esc(a.rest)}</span></th>${cols.map((c) => { const v = a.points[c.id]; const x = { c: v === c.max ? 'y' : v === 0 ? 'n' : '' }; return `<td class="${x.c}" data-col="${esc(c.head)}"><b class="gBlur" aria-hidden="true" style="--w:${[64, 48, 80, 40, 56][(a.score + c.max) % 5]}%"></b></td>`; }).join('')}<td class="gScore" data-col="${scoreName}"><b>${a.score}</b><span>of ${rubric.max}</span></td></tr>`).join('')}</tbody>`;
  st = swap(st, /<thead>[\s\S]*?<\/thead>/, head, 'standings thead');
  // the footnotes behind the marks on the standings, written after the table
  const fn = notesUsed.length ? `<p class="gNote" id="standings-notes">${notesUsed.map((n) => `${n.mark} ${esc(n.text)}`).join(' ')}</p>\n` : '';
  st = st.replace(/<p class="gNote" id="standings-notes">[^\n]*<\/p>\n/, '');
  st = swap(st, /(<p class="gScroll" aria-hidden="true">[^\n]*<\/p>\n)/, (m) => m + fn, 'table scroll note');
  st = swap(st, /<tbody>[\s\S]*?<\/tbody>/, body, 'standings tbody');
  // the D3 chart of the same totals, with share controls, above the table
  const pageUrl = 'https://moreprofitusa.com/scorecard/guide/standings/';
  const shareText = 'The AI Recommendation Index, San Francisco, December 2026 release: who the AI engines name, and why.';
  const chartJson = JSON.stringify({ max: rubric.max, rows: standings.map((a) => ({ name: a.name + (noteMark(a) ? ` ${noteMark(a)}` : ''), score: a.score })) }).replace(/</g, '\\u003c');
  const ic = {
    link: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10.6 13.4a1 1 0 0 1 0-1.4l3-3a1 1 0 1 1 1.4 1.4l-3 3a1 1 0 0 1-1.4 0zM8.5 19.6a4 4 0 0 1-2.8-6.8l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a2 2 0 0 0 2.8 2.8l2.1-2.1a1 1 0 1 1 1.4 1.4l-2.1 2.1a4 4 0 0 1-2.8 1.2zm7.1-6.1a1 1 0 0 1-.7-1.7l2.1-2.1a2 2 0 0 0-2.8-2.8l-2.1 2.1a1 1 0 1 1-1.4-1.4l2.1-2.1a4 4 0 0 1 5.6 5.6l-2.1 2.1a1 1 0 0 1-.7.3z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3v-11zm7 0h3.8v1.5h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1v5.45h-4v-4.83c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.91h-4v-11z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z"/></svg>',
  };
  const u = encodeURIComponent(pageUrl), t = encodeURIComponent(shareText);
  const block = `<!-- ARI chart: written by ari/_tools/release.mjs -->
<figure class="ariFig gAriFig" data-ari-chart aria-labelledby="ari-fig-cap">
<figcaption id="ari-fig-cap" class="gAriCap">ARI Score by agent, San Francisco, December 2026 release</figcaption>
<div class="ariPlot" aria-hidden="true"></div>
<script type="application/json">${chartJson}</script>
</figure>
<div class="ariShare" data-ari-share data-url="${pageUrl}" data-text="${esc(shareText)}"><p class="ariShareH">Share this chart</p><button type="button" data-copy hidden>${ic.link}Copy link</button><a data-net="x" href="https://twitter.com/intent/tweet?url=${u}&amp;text=${t}" target="_blank" rel="noopener">${ic.x}Post on X</a><a data-net="linkedin" href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" target="_blank" rel="noopener">${ic.linkedin}LinkedIn</a><a data-net="facebook" href="https://www.facebook.com/sharer/sharer.php?u=${u}" target="_blank" rel="noopener">${ic.facebook}Facebook</a><span class="ariCopied" data-copied role="status" aria-live="polite"></span></div>
<!-- /ARI chart -->`;
  st = st.replace(/<!-- ARI chart: written by ari\/_tools\/release\.mjs -->[\s\S]*?<!-- \/ARI chart -->\n?/, '');
  st = swap(st, /<div class="gFull"><div class="gTableWrap"/, `<div class="gFull">${block}\n<div class="gTableWrap"`, 'standings table start');
  if (!st.includes('/assets/ari-chart.css')) st = swap(st, /<link rel="stylesheet" href="\/assets\/site\.css">/, '<link rel="stylesheet" href="/assets/site.css">\n<link rel="stylesheet" href="/assets/ari-chart.css">', 'site.css link');
  if (!st.includes('/assets/ari-chart.js')) st = swap(st, /<\/body>/, '<script src="/assets/vendor/d3.v7.9.2.min.js" defer></script>\n<script src="/assets/ari-chart.js" defer></script>\n</body>', 'body end');
  const og = 'https://moreprofitusa.com/images/ari-standings-og.png';
  st = st.replace(/<meta property="og:image" content="[^"]*">(\n<meta property="og:image:[^\n]*>)*(\n<meta name="twitter:image"[^\n]*>)?/, `<meta property="og:image" content="${og}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="Bar chart of ARI Scores for the ten agents and teams the AI engines named in San Francisco, December 2026 release">\n<meta name="twitter:image" content="${og}">`);
  writeFileSync(stPath, st);

  // agent chips
  const agPath = join(root, 'scorecard/guide/agents/index.html');
  let ag = readFileSync(agPath, 'utf8');
  for (const a of standings.filter((x) => !x.subject)) {
    const chips = `<ul class="gChips" aria-label="Standings row"><li class="gChipScore"><span>${scoreName}</span><b>${a.score} of ${rubric.max}</b></li>${cols.map((c) => { const x = cells(a)[c.id]; return `<li><span>${esc(c.head)}</span><b class="${x.c}">${esc(x.t)}</b></li>`; }).join('')}</ul>`;
    const re = new RegExp(`(<section class="gAgent" id="${a.id}"[\\s\\S]*?)<ul class="gChips"[\\s\\S]*?<\\/ul>`);
    ag = swap(ag, re, (_, pre) => pre + chips, `chips for ${a.id}`);
  }
  writeFileSync(agPath, ag);

  // method rubric
  const mPath = join(root, 'scorecard/guide/method/index.html');
  let m = readFileSync(mPath, 'utf8');
  const rub = `<tbody>${cols.map((c) => `<tr><th scope="row">${esc(c.label)}</th><td class="gRubPts">${c.max}</td><td>${esc(c.rule)}</td></tr>`).join('')}</tbody>`;
  m = swap(m, /(<table class="gRub">[\s\S]*?)<tbody>[\s\S]*?<\/tbody>/, (_, pre) => pre + rub, 'rubric tbody');
  const S = rubric.citationSources;
  const note = `<p class="gNote">${esc(rubric.notes)}</p>\n<p class="gNote" id="citations-sources">The citations column counts two sources. The portal is ${esc(S.portal)} The profiles are ${esc(S.profiles)} Google is scored in its own column, and YouTube in its own.</p>`;
  const Tk = release.tracked;
  const tracked = Tk ? `\n<p class="gNote" id="tracked-channels">The ARI pages also track ${esc(Tk.channels.slice(0, -1).join(', '))} and ${esc(Tk.channels[Tk.channels.length - 1])} as channel columns beside the scored factors. ${esc(Tk.rule)}</p>` : '';
  m = swap(m, /<p class="gNote">[^\n]*<\/p>(\n<p class="gNote" id="citations-sources">[^\n]*<\/p>)?(\n<p class="gNote" id="tracked-channels">[^\n]*<\/p>)?/, note + tracked, 'rubric note');
  writeFileSync(mPath, m);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const a of standings) console.log(`${String(a.score).padStart(3)}  ${a.name.padEnd(26)} ${rubric.columns.map((c) => `${c.id} ${a.points[c.id]}`).join(', ')}`);
  if (process.argv.includes('--write')) { writeGuide(); console.log('guide rewritten'); }
}
