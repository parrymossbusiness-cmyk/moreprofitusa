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
export const points = (a) => {
  const engines = (a.named.engines === 2 ? 25 : a.named.engines === 1 ? 12 : 0) + (a.named.everyAnswer ? 10 : 0);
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
  const p = points(a);
  return p.engines + p.google + p.flagship + p.top + tierPts[a.portal.tier] + { active: 10, small: 5, none: 0 }[a.youtube.tier];
};
const published1 = { krishnan: 100, lazier: 67, bellings: 62, kim: 52, ward: 50, montgomery: 42, gullicksen: 42, goodman: 42, kam: 37, schindler: 27 };
for (const a of release.agents) if (edition1(a) !== published1[a.id]) throw new Error(`data for ${a.name} does not reproduce its Edition 1 total`);

// Sorted by score, ties kept in the order of the report.
export const standings = release.agents
  .map((a, i) => ({ ...a, points: points(a), score: total(points(a)), i }))
  .sort((x, y) => y.score - x.score || x.i - y.i);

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
const scoreName = 'AI Recommendation Score';
function writeGuide() {
  const cols = rubric.columns;
  // standings table
  const stPath = join(root, 'scorecard/guide/standings/index.html');
  let st = readFileSync(stPath, 'utf8');
  const head = `<thead><tr><th scope="col">Agent / team</th>${cols.map((c) => `<th scope="col">${esc(c.head)}</th>`).join('')}<th scope="col" class="gScoreH">${scoreName}</th></tr></thead>`;
  const body = `<tbody>${standings.map((a) => `<tr><th scope="row"><a href="/scorecard/guide/agents/#${a.id}">${esc(a.name)}</a><span class="gRest">${esc(a.rest)}</span></th>${cols.map((c) => { const x = cells(a)[c.id]; return `<td class="${x.c}" data-col="${esc(c.head)}">${esc(x.t)}</td>`; }).join('')}<td class="gScore" data-col="${scoreName}"><b>${a.score}</b><span>of ${rubric.max}</span></td></tr>`).join('')}</tbody>`;
  st = swap(st, /<thead>[\s\S]*?<\/thead>/, head, 'standings thead');
  st = swap(st, /<tbody>[\s\S]*?<\/tbody>/, body, 'standings tbody');
  writeFileSync(stPath, st);

  // agent chips
  const agPath = join(root, 'scorecard/guide/agents/index.html');
  let ag = readFileSync(agPath, 'utf8');
  for (const a of standings) {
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
  m = swap(m, /<p class="gNote">[^\n]*<\/p>(\n<p class="gNote" id="citations-sources">[^\n]*<\/p>)?/, note, 'rubric note');
  writeFileSync(mPath, m);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const a of standings) console.log(`${String(a.score).padStart(3)}  ${a.name.padEnd(26)} ${rubric.columns.map((c) => `${c.id} ${a.points[c.id]}`).join(', ')}`);
  if (process.argv.includes('--write')) { writeGuide(); console.log('guide rewritten'); }
}
