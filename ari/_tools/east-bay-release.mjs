#!/usr/bin/env node
// The East Bay ARI release: scores every agent in ari/_data/east-bay.json on the published rubric, the same way
// ari/_tools/release.mjs scores San Francisco, and checks each total against the one recorded in the data.
// Exports the same names as release.mjs (rubric, standings, points, total), so the unchanged page builder can render
// an East Bay page from it: see ari/_tools/build-east-bay.mjs. The subject row is left out of standings, because the
// builder adds the page's subject itself from prospect.json's current.
//   node ari/_tools/east-bay-release.mjs   print the standings
import { readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const release = JSON.parse(readFileSync(join(root, 'ari/_data/east-bay.json'), 'utf8'));
export const rubric = release.rubric;
const col = Object.fromEntries(rubric.columns.map((c) => [c.id, c]));

const tierPts = { yes: 10, half: 5, none: 0 };
export const points = (a) => {
  const named = ['chatgpt', 'gemini', 'perplexity'].filter((e) => a.named[e]).length;
  const engines = [0, 8, 16, 25][named] + (a.named.everyAnswer ? 10 : 0);
  const r = a.google.reviews;
  const google = a.google.unclaimed || r == null || r === 0 ? 0 : r >= 200 ? 20 : r >= 100 ? 15 : r >= 50 ? 10 : 5;
  const citations = tierPts[a.portal.tier] + (a.profiles === 'lit' ? 5 : 0);
  const flagship = a.site.yes ? 15 : 0;
  const top = a.top.yes ? 10 : 0;
  const youtube = { active: 5, small: 3, none: 0 }[a.youtube.tier];
  const p = { engines, google, citations, flagship, top, youtube };
  for (const k of Object.keys(p)) if (p[k] > col[k].max || Number.isNaN(p[k])) throw new Error(`${a.name}: ${k} ${p[k]}`);
  return p;
};
export const total = (p) => Object.values(p).reduce((s, v) => s + v, 0);

// every computed factor and total must match the recorded points and total
for (const a of release.agents) {
  const p = points(a);
  for (const k of Object.keys(p)) if (p[k] !== a.points[k]) throw new Error(`${a.name}: ${k} computes ${p[k]}, recorded ${a.points[k]}`);
  if (total(p) !== a.total) throw new Error(`${a.name}: total computes ${total(p)}, recorded ${a.total}`);
}

// Sorted by score, ties kept in the order of the report. The subject row is not part of the field.
export const subject = release.agents.find((a) => a.subject);
export const standings = release.agents
  .filter((a) => !a.subject)
  .map((a, i) => ({ ...a, points: points(a), score: total(points(a)), i }))
  .sort((x, y) => y.score - x.score || x.i - y.i);

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const a of [...standings, { ...subject, points: points(subject), score: total(points(subject)) }]) console.log(`${String(a.score).padStart(3)}  ${a.name.padEnd(36)} ${rubric.columns.map((c) => `${c.id} ${a.points[c.id]}`).join(', ')}${a.subject ? '  (subject)' : ''}`);
}
