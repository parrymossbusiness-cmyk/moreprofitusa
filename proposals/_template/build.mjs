#!/usr/bin/env node
// Renders <dir>/index.html from <dir>/prospect.json.
// Usage: node proposals/_template/build.mjs ari/john-solaegui
// Every person-specific value lives in prospect.json. The standings and the rubric come from the ARI release
// (ari/_data/san-francisco.json, scored by ari/_tools/release.mjs), the same source the scorecard guide is written from.
// The page is rendered to static HTML (readable with scripting off), and the same JSON is embedded for the film,
// the rubric calculator and the countdown.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubric as R, standings as field } from '../../ari/_tools/release.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.argv[2] || '.');
const d = JSON.parse(readFileSync(join(dir, 'prospect.json'), 'utf8'));
const tpl = readFileSync(join(here, 'template.html'), 'utf8');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const P = d.prospect;
// The rubric and the standings, from the release. The person's own total is computed from current the same way.
const [engCol, ...lineCols] = R.columns;
d.rubric = { max: R.max, engines: { label: engCol.label, max: engCol.max, rule: engCol.rule }, lines: lineCols.map(({ id, label, max, rule, options }) => ({ id, label, max, rule, options })) };
for (const c of R.columns) if (!(c.id in d.current)) throw new Error(`current is missing ${c.id}`);
d.standings = [...field.map((a) => ({ name: a.name, score: a.score })), { name: P.name, score: R.columns.reduce((s, c) => s + d.current[c.id], 0), prospect: true }];
const others = d.standings.filter((r) => !r.prospect);
const me = d.standings.find((r) => r.prospect);
const N = d.test.answers;
const engines = d.test.engines;
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });

// ---------- 1. Hero film ----------
const slots = engines.flatMap((e) => d.test.questions.map((_, i) => `<li class="ppSlot"><b>${esc(e)}</b><span>Question ${i + 1}</span><em>Not named</em></li>`)).join('');
const cards = others.map((r) => `<li class="ppCard"><b>${esc(r.name)}</b></li>`).join('');
const [lead, ...rest] = d.finding;
const hero = `
<section class="ppHero" id="film" aria-labelledby="ppHeroH">
<div class="wrap ppHeroIn">
<div class="ppHeroTop">
<div class="ppHeadBlock"><h1 id="ppHeroH">${esc(d.page.heroHead)}</h1><span class="ppRule" aria-hidden="true"></span></div>
<div class="ppHeroAct">
<p class="ppSentence">${esc(d.page.heroSentence)}</p>
<div class="ppActs"><a class="ppBtn" href="#standings">See the standings</a></div>
</div>
</div>
<div class="ppReel">
<div class="ppStage isFilm" data-film tabindex="-1">
<p class="sr">On ${esc(d.test.dateLabel)}, ${esc(engines.join(' and '))} were asked three buyer questions in ${esc(d.test.sessions)}. ${esc(P.name)} was named in ${lead.count} of ${N} answers, the ${esc(P.team)} in ${rest[0]?.count ?? 0} of ${N}, and his site was cited in ${rest[1]?.count ?? 0} of ${N}.</p>
<div class="ppScene ppSlate on" data-scene="slate" aria-hidden="true">
<p class="ppSlateDate">${esc(d.test.dateLabel)}</p>
<p class="ppSlateLine">Three buyer questions, asked word for word in ${esc(d.test.sessions)} on ${esc(engines.join(' and '))}.</p>
</div>
<div class="ppScene ppAsk" data-scene="ask" aria-hidden="true">
<div class="ppPrompt"><span class="ppPromptN" data-qn>Question 1 of 3</span><p class="ppPromptQ"><span data-qtyped></span><i class="ppCaret"></i><span class="ppQRest" data-qrest>${esc(d.test.questions[0])}</span></p></div>
<ol class="ppQs">${d.test.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
</div>
<div class="ppScene ppTally" data-scene="tally" aria-hidden="true">
<div class="ppCount"><p class="ppCountN"><b data-count>${lead.count}</b> of <span data-of>${N}</span></p><p class="ppCountL">${esc(lead.label)}</p></div>
<ol class="ppSlots" data-slots>${slots}</ol>
<ul class="ppMinor">${rest.map((f) => `<li><span>${esc(f.label)}</span><b>${f.count} of ${N}</b></li>`).join('')}</ul>
<div class="ppEnd"><p class="ppTag">${esc(d.page.tagline)}</p>${d.page.privateNote ? `<p class="ppNote">${esc(d.page.privateNote)}</p>` : ''}</div>
</div>
<button class="ppReplay" type="button" data-replay hidden>Replay</button>
</div>
<div class="ppTrackWrap" data-ticker><ul class="ppTrack">${cards}${cards.replace(/<li class="ppCard">/g, '<li class="ppCard" aria-hidden="true">')}</ul></div>
</div>
</div>
</section>`;

// ---------- 2. Standings ----------
const row = (r) => `<tr${r.prospect ? ' class="ppMe"' : ''}><th scope="row">${esc(r.name)}${r.prospect ? ` <span class="ppYou">${esc(P.teamLine)}</span>` : ''}</th><td class="ppBarCell"><span class="ppBar"><span class="ppFill" style="--s:${r.score / d.rubric.max}"></span></span></td><td class="ppScore"><b>${r.score}</b></td></tr>`;
const standings = `
<section class="ppSec ppStand" id="standings" aria-labelledby="ppStandH">
<div class="wrap">
<div class="ppHead"><h2 id="ppStandH">${esc(d.standingsHead.heading)}</h2>
<p>${esc(d.standingsHead.sub)} The search &ldquo;${esc(d.demand.term)}&rdquo; runs ${esc(d.demand.qualifier)} ${esc(d.demand.monthly)} times a month at ${esc(d.demand.cpc)} a click, and the city sees roughly ${esc(d.demand.city)} real estate service searches a month.</p></div>
<figure class="ariFig" data-ari-chart data-ari-replaces="#ppStandTable" data-ari-label="ARI Score out of ${d.rubric.max}, ${esc(d.edition.release)}">
<div class="ariPlot" aria-hidden="true"></div>
<script type="application/json">${JSON.stringify({ max: d.rubric.max, rows: d.standings.map((r) => ({ name: r.name, score: r.score, ...(r.prospect ? { me: true, sub: P.teamLine } : {}) })) }).replace(/</g, '\\u003c')}</script>
</figure>
<div class="ppTableWrap" id="ppStandTable" data-standings>
<table class="ppTable">
<caption class="sr">The ${esc(d.edition.release)}, by ${esc(d.edition.scoreName)}, with ${esc(P.name)}</caption>
<thead><tr><th scope="col">Agent or team</th><th scope="col" class="ppBarHead">${esc(d.edition.release)}</th><th scope="col">${esc(d.edition.scoreName)}</th></tr></thead>
<tbody>${others.map(row).join('')}</tbody>
<tfoot>${row(me)}</tfoot>
</table>
</div>
</div>
</section>`;

// ---------- 3. Evidence ----------
const fig = (e) => {
  if (e.kind === 'status') return `<dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd class="ppVerdict">${esc(i.v)}</dd></div>`).join('')}</dl>`;
  if (e.kind === 'reviews') {
    const total = e.items.reduce((s, i) => s + i.count, 0);
    return `<div class="ppRev"><dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd><b>${i.count}</b> reviews at ${esc(i.stars)} stars</dd></div>`).join('')}</dl><p class="ppRevSum"><b>${total}</b> ${esc(e.note)}</p></div>`;
  }
  if (e.kind === 'compare') return `<div class="ppCmp"><div><span>${esc(e.left.k)}</span><b class="ppVerdict">${esc(e.left.v)}</b></div><i aria-hidden="true">vs</i><div><span>${esc(e.right.k)}</span><b class="ppVerdict">${esc(e.right.v)}</b></div></div>`;
  return '';
};
const evidence = `
<section class="ppSec ppEv" id="evidence" aria-labelledby="ppEvH">
<div class="wrap">
<div class="ppHead"><h2 id="ppEvH">Five citations from John&rsquo;s public record</h2>
<p>What an AI engine finds when it reads ${esc(P.first)}&rsquo;s name, and checked by hand.</p></div>
<ol class="ppCites">${d.evidence.map((e, i) => `<li class="ppCite"><span class="ppCiteN" aria-hidden="true">${i + 1}</span><div class="ppCiteT"><h3><span class="sr">Citation ${i + 1}. </span>${esc(e.title)}</h3></div><div class="ppCiteF">${fig(e)}</div></li>`).join('')}</ol>${d.evidenceMore ? `
<p class="ppCiteMore">${esc(d.evidenceMore)}</p>` : ''}
</div>
</section>`;

// ---------- 3b. Content: where it runs ----------
const C = d.content;
const content = !C ? '' : `
<section class="ppSec ppRuns" id="distribution" aria-labelledby="ppRunsH">
<div class="wrap">
<div class="ppHead ppHeadWide"><h2 id="ppRunsH">${esc(C.heading)}</h2></div>
<div class="ppRunsPart">
<p class="ppLead">${esc(C.creditLead)}</p>
<dl class="ppCredits">${C.credits.map((c) => `<div><dt>${esc(c.k)}</dt><dd>${esc(c.v)}</dd></div>`).join('')}</dl>
<p class="ppLead">${esc(C.creditClose)}</p>
</div>
<div class="ppRunsPart">
<p class="ppLead">${esc(C.gapLead)}</p>
<div class="ppSplit">
<div class="ppSplitOn"><h3>${esc(C.runs.label)}</h3><p class="ppSplitBig">${esc(C.runs.channels)}</p><p>${esc(C.runs.why)}</p></div>
<div class="ppSplitOff"><h3>Where almost nothing runs</h3><dl class="ppDl">${C.missing.map((m) => `<div><dt>${esc(m.k)}</dt><dd>${esc(m.v)}</dd></div>`).join('')}</dl></div>
</div>
</div>
<div class="ppRunsPart ppBuyerNote">
<div class="ppBuyerBox"><ul class="ppPlain">${C.buyer.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
<p class="ppResult">${esc(C.buyerResult)}</p>
</div>
<div class="ppRunsPart">
${C.synthesis ? `<dl class="ppSynth">${C.synthesis.map((x) => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>
<p class="ppLead">${esc(C.synthesisClose)}</p>
` : ''}<p class="ppMethod">${esc(C.method)}</p>
</div>
</div>
</section>`;

// ---------- 3c. Buyer chapter: one number per screen ----------
const B = d.buyerChapter;
const buyer = !B ? '' : `
<section class="ppChapter" id="buyers" aria-labelledby="ppBuyH">
<h2 id="ppBuyH" class="sr">${esc(B.label)}</h2>
${B.screens.map((x, i) => `<div class="ppScreen"><div class="wrap ppScreenIn">
<p class="ppMega">${esc(x.n)}</p>
<p class="ppMegaLine">${esc(x.line)}</p>
<p class="ppSource">Source: ${esc(x.source)}</p>
</div></div>`).join('\n')}
</section>`;

// ---------- 3d. Field map ----------
const M = d.fieldMap;
const stateWord = { lit: 'Lit', dim: 'Dim', dark: 'Dark' };
// Platform marks for the field map header, drawn inline so they need no request. Colours come from tokens.css.
const gMark = '<svg class="ppMark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path class="mkGr" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path class="mkGb" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path class="mkGy" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path class="mkGg" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const marks = {
  'Google profile': { svg: gMark, sr: 'Google ', word: 'profile' },
  'Google reviews': { svg: gMark, sr: 'Google ', word: 'reviews' },
  YouTube: { svg: '<svg class="ppMark" viewBox="0 0 28 20" aria-hidden="true" focusable="false"><path class="mkYt" d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9z"/><path class="mkW" d="M11.2 14.3 18.5 10l-7.3-4.3z"/></svg>', word: 'YouTube' },
  LinkedIn: { svg: '<svg class="ppMark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect class="mkLi" width="24" height="24" rx="3"/><path class="mkW" d="M7.1 9.6H4.4V19h2.7V9.6zM5.75 5a1.56 1.56 0 1 0 0 3.12A1.56 1.56 0 0 0 5.75 5zM19.6 13.8c0-2.53-.54-4.47-3.5-4.47-1.42 0-2.37.78-2.76 1.52h-.04V9.6h-2.6V19h2.7v-4.65c0-1.23.23-2.42 1.75-2.42 1.5 0 1.52 1.4 1.52 2.5V19h2.7z"/></svg>', word: 'LinkedIn' },
  Instagram: { svg: '<svg class="ppMark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><defs><radialGradient id="ppIgGrad" cx=".28" cy="1.05" r="1.25"><stop offset="0" class="mkIg1"/><stop offset=".25" class="mkIg2"/><stop offset=".55" class="mkIg3"/><stop offset=".8" class="mkIg4"/><stop offset="1" class="mkIg5"/></radialGradient></defs><rect width="24" height="24" rx="6" fill="url(#ppIgGrad)"/><rect class="mkLine" x="5" y="5" width="14" height="14" rx="4"/><circle class="mkLine" cx="12" cy="12" r="3.3"/><circle class="mkW" cx="16.4" cy="7.6" r="1.05"/></svg>', word: 'Instagram' },
};
const chanHead = (c) => {
  const m = marks[c];
  // Every header has the same two slots, a mark and a label, so all labels share one baseline.
  if (!m) return `<th scope="col"><span class="ppMarkIn"><span class="ppMarkSlot" aria-hidden="true"></span><span class="ppMarkWord">${esc(c)}</span></span></th>`;
  return `<th scope="col" class="ppMarkHead"><span class="ppMarkIn"><span class="ppMarkSlot">${m.svg}</span><span class="ppMarkWord">${m.sr ? `<span class="sr">${m.sr}</span>` : ''}${esc(m.word)}</span></span></th>`;
};
const map = !M ? '' : `
<section class="ppSec ppMap" id="field-map" aria-labelledby="ppMapH">
<div class="wrap">
<div class="ppHead"><h2 id="ppMapH">${esc(M.heading)}</h2><p>${esc(M.sub)}</p></div>
<ul class="ppLegend">${['lit', 'dim', 'dark'].map((k) => `<li><i class="ppCell is-${k}" aria-hidden="true"></i>${esc(M.legend[k])}</li>`).join('')}</ul>
<div class="ppMapWrap" tabindex="0" role="region" aria-label="${esc(M.heading)}, scrolls sideways on small screens">
<table class="ppMapT">
<caption class="sr">${esc(M.sub)}</caption>
<colgroup><col class="ppColName">${M.channels.map(() => '<col>').join('')}</colgroup>
<thead>${M.points ? `<tr class="ppPtsRow"><td class="ppPtsCorner"></td>${M.points.map((g) => g.pts ? `<th scope="colgroup" colspan="${g.span}"><span>${g.pts} points</span></th>` : `<td colspan="${g.span}"></td>`).join('')}</tr>` : ''}<tr><th scope="col">Agent or team</th>${M.channels.map(chanHead).join('')}</tr></thead>
<tbody>${M.rows.map((r) => `${r.prospect ? `<tr class="ppMapSep" aria-hidden="true"><td colspan="${M.channels.length + 1}"></td></tr>` : ''}<tr${r.prospect ? ' class="ppMe"' : ''}><th scope="row">${esc(r.name)}${r.prospect ? `<span class="ppMapTeam">${esc(P.teamLine)}</span>` : ''}</th>${r.cells.map((c, ci) => {
    const bright = r.bright === ci;
    return `<td><i class="ppCell is-${c}${bright ? ' is-bright' : ''}" aria-hidden="true">${bright && r.brightNote ? `<b>${esc(r.brightNote)}</b><small>followers</small>` : c === 'dark' && M.darkLabel ? `<span>${esc(M.darkLabel)}</span>` : ''}</i><span class="sr">${esc(M.channels[ci])}: ${stateWord[c]}${bright && r.brightNote ? `, ${esc(r.brightNote)} followers` : ''}</span></td>`;
  }).join('')}</tr>`).join('')}</tbody>
</table>
</div>${M.dispute && M.disputeEmail ? `
<p class="ppMapNote">${esc(M.dispute)} <a href="mailto:${esc(M.disputeEmail)}">${esc(M.disputeEmail)}</a>.</p>` : ''}
</div>
</section>`;

// ---------- 3e. Luxury ----------
const X = d.luxury;
const luxury = !X ? '' : `
<section class="ppSec ppLux" id="luxury" aria-labelledby="ppLuxH">
<div class="wrap">
<div class="ppHead"><h2 id="ppLuxH">${esc(X.heading)}</h2><p>${esc(X.segment)}</p></div>
<div class="ppLuxGrid">${X.engines.map((e) => `<div class="ppLuxCol"><h3>${esc(e.name)} named</h3><ol>${e.named.map((n) => `<li>${esc(n)}</li>`).join('')}</ol><p class="ppLuxMiss">${esc(P.name)}: not named</p></div>`).join('')}</div>
<div class="ppLuxRead">
<p class="ppLead">${esc(X.absent)}</p>
<dl class="ppReadDl">${X.read.map((r) => `<div><dd>${esc(r.n)}</dd><dt>${esc(r.k)}</dt></div>`).join('')}</dl>
<p class="ppLuxNote">${esc(X.note)}</p>
</div>
</div>
</section>`;

// ---------- 4. Rubric calculator ----------
// One control per rubric line, in rubric order. Being named is shown but locked: it is earned in the answers.
const ctrl = (l) => {
  const cur = d.current[l.id] ?? 0;
  return `<fieldset class="ppCtl"><legend>${esc(l.label)}</legend><p class="ppCtlSays">${esc(l.rule)}</p><div class="ppSeg">${l.options.map((o) => `<label><input type="radio" name="ctl-${l.id}" value="${o.pts}" data-line="${l.id}"${o.pts === cur ? ' checked' : ''}><span>${esc(o.label)}<small>${o.pts}</small></span></label>`).join('')}</div></fieldset>`;
};
const brk = [
  `<li class="ppLock"><div class="ppBrkT"><b>${esc(d.rubric.engines.label)}</b><span>Earned in the answers, not set here. ${esc(d.rubric.engines.rule)}</span></div><span class="ppBrkBar"><span class="ppBrkFill" style="--s:${d.current.engines / d.rubric.engines.max}"></span></span><span class="ppBrkV"><b>${d.current.engines}</b> of ${d.rubric.engines.max}</span></li>`,
  ...d.rubric.lines.map((l) => `<li data-brk="${l.id}"><div class="ppBrkT"><b>${esc(l.label)}</b></div><span class="ppBrkBar"><span class="ppBrkFill" style="--s:${(d.current[l.id] ?? 0) / l.max}"></span></span><span class="ppBrkV"><b>${d.current[l.id] ?? 0}</b> of ${l.max}</span></li>`),
].join('');
const startTotal = me.score;
const sim = `
<section class="ppSec ppSim" id="calculator" aria-labelledby="ppSimH">
<div class="wrap">
<div class="ppHead"><h2 id="ppSimH">${esc(d.calc.heading)}</h2>
<p>${esc(d.calc.sub)}</p></div>
<form class="ppSimGrid" data-sim onsubmit="return false">
<div class="ppCtls">${d.rubric.lines.map(ctrl).join('')}<button class="ppGhost ppReset" type="reset">Back to John&rsquo;s record</button></div>
<div class="ppBoard" aria-live="polite">
<p class="ppTotal"><b data-total>${startTotal}</b><span>of ${d.rubric.max}</span></p>
<p class="ppPlace" data-place></p>
<ul class="ppBrk">${brk}</ul>
</div>
</form>
</div>
</section>`;

// ---------- 4b. Gap list ----------
const G = d.gaps;
const lineOf = Object.fromEntries(R.columns.map((c) => [c.id, c]));
const gaps = !G ? '' : `
<section class="ppSec ppWork ppGaps" id="gaps" aria-labelledby="ppGapsH">
<div class="wrap">
<div class="ppHead"><h2 id="ppGapsH">${esc(G.heading)}</h2><p>${esc(G.sub)}</p></div>
<ol class="ppSteps">${G.items.map((g, i) => { const c = lineOf[g.id]; const have = d.current[g.id] ?? 0; return `<li><span class="ppStepN" aria-hidden="true">${i + 1}</span><div><h3>${esc(c.label)}</h3><p>${esc(g.shows)}</p></div><p class="ppGapPts"><b>${have}</b> of ${c.max}<span>${c.max - have} points open</span></p></li>`; }).join('')}</ol>
<p class="ppGapNamed">${esc(G.named)}</p>
<p class="ppGapState">${esc(G.statement)}</p>
${G.inspection ? `<p class="ppGapIn">${esc(G.inspection.lead)}</p>
<dl class="ppInspect">
<div><dt>Points checked</dt><dd>${G.inspection.checked}</dd></div>
<div><dt>In good shape</dt><dd>${G.inspection.good}</dd></div>
<div class="ppInspectAttn"><dt>Need attention</dt><dd>${G.inspection.attention}</dd></div>
</dl>` : ''}
</div>
</section>`;

// ---------- 5. Roadmap ----------
const work = !d.work ? '' : `
<section class="ppSec ppWork" id="roadmap" aria-labelledby="ppWorkH">
<div class="wrap">
<div class="ppHead"><h2 id="ppWorkH">${esc(d.roadmap?.heading || 'The work, in order')}</h2></div>
<ol class="ppSteps">${d.work.map((w, i) => `<li><span class="ppStepN" aria-hidden="true">${i + 1}</span><div><h3>${esc(w.title)}</h3><p>${esc(w.body)}</p></div></li>`).join('')}</ol>
</div>
</section>`;

// ---------- 5b. White Glove Recommendation Service ----------
const W = d.whiteGlove;
const glove = !W ? '' : `
<section class="ppSec ppGlove" id="white-glove" aria-labelledby="ppGloveH">
<div class="wrap">
<div class="ppHead"><h2 id="ppGloveH">${esc(W.heading)}</h2><p>${esc(W.inspection.lead)}</p></div>
<dl class="ppInspect">
<div><dt>Points checked</dt><dd>${W.inspection.checked}</dd></div>
<div><dt>In good shape</dt><dd>${W.inspection.good}</dd></div>
<div class="ppInspectAttn"><dt>Need attention</dt><dd>${W.inspection.attention}</dd></div>
</dl>
<div class="ppGloveGrid">
<div><h3>${esc(W.stepsHead)}</h3>
<ol class="ppGloveSteps">${W.steps.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>
<div><h3>${esc(W.outcomeHead)}</h3>
<p class="ppOutcome">${esc(W.outcome)}</p>
<dl class="ppDl ppOutDl">${W.outcomeLines.map((o) => `<div><dt>${esc(o.k)}</dt><dd>${esc(o.v)}</dd></div>`).join('')}</dl>
<p class="ppGloveEngines">${esc(W.engines)}</p></div>
</div>
<p class="ppAssure">${esc(W.assurance)}</p>
</div>
</section>`;

// ---------- 6. Timing ----------
const timing = `
<section class="ppTime" id="timing" aria-labelledby="ppTimeH">
<div class="wrap ppTimeIn">
<div><h2 id="ppTimeH">The ${esc(d.timing.label)}</h2><p>${d.timing.lead ? `${esc(d.timing.lead)} ` : 'Opens '}${esc(fmtDate(d.timing.target))}. ${esc(d.timing.line)}</p></div>
<div class="ppClock" data-countdown="${esc(d.timing.target)}" role="timer" aria-label="Time until the ${esc(d.timing.label)}">
${['days', 'hours', 'minutes', 'seconds'].map((u) => `<div><b data-u="${u}">0</b><span>${u}</span></div>`).join('')}
</div>
</div>
</section>`;

// ---------- 7. Close ----------
const T = d.terms;
const mail = T ? `mailto:${T.email}?subject=${encodeURIComponent(T.emailSubject)}` : '';
const close = !T ? '' : `
<section class="ppSec ppClose" id="terms" aria-labelledby="ppCloseH">
<div class="wrap ppCloseIn">
<div><h2 id="ppCloseH">${esc(T.plan)}</h2>
${T.priceFigure ? `<p class="ppPriceFig"><b>${esc(T.priceFigure)}</b><span>${esc(T.pricePer)}</span><em>${esc(T.priceAlt)}</em></p>
` : ''}<p class="ppPrice">${esc(T.monthly)}, ${esc(T.upfront)}.</p>
<p>${esc(T.setup)}</p>${T.proof ? `\n<p class="ppProof">${esc(T.proof)}</p>` : ''}</div>
<div class="ppAskBox"><p>${esc(T.ask)}</p>
<a class="ppBtn" href="${esc(mail)}">${esc(T.askButton)}</a>
<p class="ppGuide"><a href="${esc(T.guide)}">${esc(T.guideLabel)}</a></p></div>
</div>
</section>`;

// ---------- 7b. About the record (a measurement page closes on its method, not an offer) ----------
const Rec = d.record;
const record = !Rec ? '' : `
<section class="ppSec ppClose ppRecord" id="record" aria-labelledby="ppRecH">
<div class="wrap ppCloseIn">
<div><h2 id="ppRecH">${esc(Rec.heading)}</h2>
${Rec.lines.map((t) => `<p>${esc(t)}</p>`).join('\n')}</div>
<div class="ppAskBox"><ul class="ppRecLinks">${Rec.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join('')}</ul>
<p class="ppGuide">${esc(Rec.correction)} <a href="mailto:${esc(Rec.email)}">${esc(Rec.email)}</a>.</p></div>
</div>
</section>`;

const body = [hero, standings, map, evidence, content, buyer, luxury, gaps, sim, work, glove, timing, close, record].join('\n');
const version = Date.now().toString(36);
const html = tpl
  .replace('{{TITLE}}', esc(d.page.title))
  .replace('{{DESCRIPTION}}', esc(d.page.description))
  .replaceAll('{{VERSION}}', version)
  .replace('{{BODY}}', () => body)
  .replace('{{DATA}}', () => JSON.stringify(d).replace(/</g, '\\u003c'));
writeFileSync(join(dir, 'index.html'), html);
console.log(`wrote ${join(dir, 'index.html')} (${html.length} bytes)`);
