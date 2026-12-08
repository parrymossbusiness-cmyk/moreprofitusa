#!/usr/bin/env node
// Renders <dir>/index.html from <dir>/prospect.json.
// Usage: node proposals/_template/build.mjs ari/john-solaegui
// Every person-specific value lives in prospect.json. The standings and the rubric come from the ARI release
// (ari/_data/san-francisco.json, scored by ari/_tools/release.mjs), the same source the scorecard guide is written from.
// The page is rendered to static HTML (readable with scripting off), and the same JSON is embedded for the film,
// and the countdown.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as REL from '../../ari/_tools/release.mjs';
// the East Bay and Richmond releases carry no footnote marks, so these two are optional
const { rubric: R, standings: ranked } = REL;
// the release's footnote marks stay in the record and the guide; this page prints neither the marks nor the notes
// the release carries the page's own subject as a ranked row; the field is everyone else
const field = ranked.filter((a) => !a.subject);

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.argv[2] || '.');
// A page's data can live outside the published site: _private/<page path>/prospect.json is read first.
// _private/ is in .gitignore, so it is never committed and GitHub Pages never serves it.
const privateData = join(here, '..', '..', '_private', relative(join(here, '..', '..'), dir), 'prospect.json');
const d = JSON.parse(readFileSync(existsSync(privateData) ? privateData : join(dir, 'prospect.json'), 'utf8'));
const tpl = readFileSync(join(here, 'template.html'), 'utf8');
// Pages whose footer never carries the service-area line. Kept here in the shared builder, not in the
// private data, so the line stays off on every build from any machine.
const REGION_LINE = '<br>More Profit USA serves clients in Northern California.';
const NO_REGION_LINE = new Set(['ari/john-solaegui']);
const pagePath = relative(join(here, '..', '..'), dir).split(sep).join('/');
// Every ARI page books the same way: one label, one calendar link, on every booking button and the header button.
// The next release date is set here too, so every ARI page counts down to the same day.
const isAri = pagePath.startsWith('ari/');
const BOOK_LABEL = 'Book my 30-minute review';
const BOOK_URL = 'https://calendar.app.google/KGbY8LzQc6U6vZ6T6';
const NEXT_RELEASE = '2027-01-04T00:00:00-08:00';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const P = d.prospect;
// The rubric and the standings, from the release. The person's own total is computed from current the same way.
const [engCol, ...lineCols] = R.columns;
d.rubric = { max: R.max, engines: { label: engCol.label, max: engCol.max, rule: engCol.rule }, lines: lineCols.map(({ id, label, max, rule, options }) => ({ id, label, max, rule, options })) };
for (const c of R.columns) if (!(c.id in d.current)) throw new Error(`current is missing ${c.id}`);
const myScore = R.columns.reduce((s, c) => s + d.current[c.id], 0);
const myRow = ranked.find((a) => a.subject && a.subject === relative(join(here, '..', '..'), dir));
if (myRow && (myRow.score !== myScore || R.columns.some((c) => myRow.points[c.id] !== d.current[c.id]))) throw new Error(`current does not match the release row for ${page}`);
// with a release row the person stands in their ranked place; without one, below the field
d.standings = myRow
  ? ranked.map((a) => (a === myRow ? { name: P.name, score: myScore, prospect: true } : { name: a.name, score: a.score }))
  : [...field.map((a) => ({ name: a.name, score: a.score })), { name: P.name, score: myScore, prospect: true }];
const others = d.standings.filter((r) => !r.prospect);
const me = d.standings.find((r) => r.prospect);
if (isAri) d.timing.target = NEXT_RELEASE;
const N = d.test.answers;
const engines = d.test.engines;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });

// ---------- 1. Hero film ----------
const slots = engines.flatMap((e) => d.test.questions.map((_, i) => `<li class="ppSlot"><b>${esc(e)}</b><span>Question ${i + 1}</span></li>`)).join('');
const cards = others.map((r) => `<li class="ppCard"><b>${esc(r.name)}</b></li>`).join('');
const hero = `
<section class="ppHero" id="film" aria-labelledby="ppHeroH">
<div class="wrap ppHeroIn">
<div class="ppBrand"><span class="ppAriMark" aria-hidden="true">ARI</span><h1 id="ppHeroH" class="ppBrandLine">${esc(d.page.brandLine)}</h1></div>
<div class="ppReel">
<div class="ppStage isFilm" data-film tabindex="-1">
<div class="ppStageHead">
<p class="ppSlateDate">${esc(d.test.dateLabel)}</p>
<p class="ppSlateLine">${d.test.slateLine ? esc(d.test.slateLine) : `Three buyer questions, asked word for word in ${esc(d.test.sessions)} on ${esc(list(engines))}.`}</p>${d.test.sessionLine ? `
<p class="ppSlateSub">${esc(d.test.sessionLine)}</p>` : ''}
</div>
<div class="ppScenes">
<div class="ppScene ppAsk on" data-scene="ask" aria-hidden="true">
<div class="ppPrompt"><span class="ppPromptN" data-qn>Question 1 of 3</span><p class="ppPromptQ"><span data-qtyped></span><i class="ppCaret"></i><span class="ppQRest" data-qrest>${esc(d.test.questions[0])}</span></p></div>
<ol class="ppQs">${d.test.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
</div>
<div class="ppScene ppTally" data-scene="tally" aria-hidden="true">
<ol class="ppSlots" data-slots>${slots}</ol>
<div class="ppEnd"><p class="ppTag">${esc(d.page.tagline)}</p>${d.page.privateNote ? `<p class="ppNote">${esc(d.page.privateNote)}</p>` : ''}</div>
</div>
</div>
${d.test.namesNote ? `<p class="ppHeroNote">${esc(d.test.namesNote)}</p>` : ''}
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
<p>${esc(d.standingsHead.sub)}</p></div>
<figure class="ariFig" data-ari-chart data-ari-replaces="#ppStandTable" data-ari-label="ARI Score out of ${d.rubric.max}, ${esc(d.edition.release)}">
<div class="ariPlot" aria-hidden="true"></div>
<script type="application/json">${JSON.stringify({ max: d.rubric.max, rows: d.standings.map((r) => ({ name: r.name, score: r.score, ...(r.prospect ? { me: true, sub: P.teamLine } : {}) })), ...(myRow ? { inRank: true } : {}) }).replace(/</g, '\\u003c')}</script>
</figure>
<div class="ppTableWrap" id="ppStandTable" data-standings>
<table class="ppTable">
<caption class="sr">The ${esc(d.edition.release)}, by ${esc(d.edition.scoreName)}, with ${esc(P.name)}</caption>
<thead><tr><th scope="col">Agent or team</th><th scope="col" class="ppBarHead">${esc(d.edition.release)}</th><th scope="col">${esc(d.edition.scoreName)}</th></tr></thead>
${myRow ? `<tbody>${d.standings.map(row).join('')}</tbody>` : `<tbody>${others.map(row).join('')}</tbody>
<tfoot>${row(me)}</tfoot>`}
</table>
</div>
</div>
</section>`;

// ---------- 3. Evidence ----------
const fig = (e) => {
  if (e.kind === 'status') return `<dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd class="ppVerdict">${esc(i.v)}</dd></div>`).join('')}</dl>`;
  if (e.kind === 'reviews') {
    const total = e.items.reduce((s, i) => s + i.count, 0);
    return `<div class="ppRev"><dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd><b>${i.count}</b> reviews at ${esc(i.stars)} stars</dd></div>`).join('')}</dl><p class="ppRevSum">${e.totalLabel ? `${esc(e.totalLabel)} ` : ''}<b>${total}</b> ${esc(e.note)}</p></div>`;
  }
  if (e.kind === 'compare') return `<div class="ppCmp"><div><span>${esc(e.left.k)}</span><b class="ppVerdict">${esc(e.left.v)}</b></div><i aria-hidden="true">vs</i><div><span>${esc(e.right.k)}</span><b class="ppVerdict">${esc(e.right.v)}</b></div></div>`;
  return '';
};
const Rs = d.research;
const S = d.solutions;
const bookHref = isAri ? BOOK_URL : S?.bookUrl || (S ? `mailto:${d.terms.email}?subject=${encodeURIComponent(S.emailSubject)}` : '');
const bookBtn = !S ? '' : `<a class="ppBtn" href="${esc(bookHref)}">${esc(isAri ? BOOK_LABEL : S.button)}</a>`;
// a booking box: an optional heading, its lines, and the booking button; with no lines, the button alone
const ctaBox = (lines, head) => !S ? '' : `<div class="ppLockCta">${head || lines.length > 1 ? `<div class="ppLockText">${head ? `<h3>${esc(head)}</h3>` : ''}${lines.map((t) => `<p>${esc(t)}</p>`).join('')}</div>` : lines.map((t) => `<p>${esc(t)}</p>`).join('')}
${bookBtn}</div>`;
const bookBox = !S ? '' : ctaBox(S.lockedLine ? [S.lockedLine] : []);
// the box after Inside The ARI; the box closing the audit; the box at the end of the page. Each can be set or left off in the data.
const mapBox = !S ? '' : S.road ? ctaBox([S.road.text], S.road.heading) : bookBox;
const researchBox = !S ? '' : S.researchClose ? ctaBox(S.researchClose.lines || []) : bookBox;
const endBox = !S || S.endBox === false ? '' : bookBox;

const C = d.content;
// the navy buyer box as a feature: paragraphs of plain text, any of which can carry a pull-quote block ({ quote, cite }) mid-paragraph
const buyerParas = (paras) => paras.map((parts) => `<div class="ppBuyerPara">${parts.map((x) => (typeof x === 'string' ? `<p class="ppBuyerText">${esc(x)}</p>` : `<figure class="ppBuyerQuote"><blockquote><p>${esc(x.quote)}</p></blockquote><figcaption>${esc(x.cite)}</figcaption></figure>`)).join('')}</div>`).join('');
// the inspection counts, read from the stored 20 point record whenever there is one; the needs updating line always shows, even at 0
const recStates = d.whiteGlove?.inspection?.record ? [['In good shape', 'In good shape', 'in good shape', 'are'], ['Needs attention', 'Need attention', 'need attention', ''], ['Worth knowing', 'Worth knowing', 'worth knowing', 'are'], ['Needs updating', 'Need updating', 'needs updating', ''], ['Needs to be set up', 'Need to be set up', 'needs to be set up', '']]
  .map(([state, label, phrase, verb]) => ({ state, label, phrase, verb, n: d.whiteGlove.inspection.record.filter((r) => r.state === state).length })).filter((s) => s.n || s.state === 'Needs updating') : null;
// the inspection counts as a list, one state per line
const countLine = !recStates ? null : (() => {
  const parts = recStates.map((s, i) => {
    const plural = s.n !== 1;
    const p = s.phrase.replace(/^needs /, plural ? 'need ' : 'needs ');
    return i === 0 ? `${s.n} ${plural ? 'points' : 'point'} ${plural ? 'are' : 'is'} ${p}` : `${s.n} ${s.verb ? `${plural ? 'are' : 'is'} ` : ''}${p}`;
  });
  return parts;
})();
const St = d.stands;
const stands = !St ? '' : `
<section class="ppSec ppRuns ppStands" id="where-he-stands" aria-labelledby="ppStandsH">
<div class="wrap">
<div class="ppHead ppHeadWide"><h2 id="ppStandsH">${esc(St.heading)}</h2></div>
<div class="ppRunsPart ppStandsLead">
<p class="ppStandsBig">${esc(St.lead)}</p>
<p class="ppLead">${esc(St.para)}</p>
<div class="ppStrengths"><h3>${esc(St.strengthsHead)}</h3>
${typeof St.strengths[0] === 'string' ? `<ul>${St.strengths.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<dl>${St.strengths.map((x) => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>`}</div>
</div>${C ? `
<div class="ppRunsPart">
<div class="ppSplit">
<div class="ppSplitOn"><h3>${esc(C.runs.label)}</h3><p class="ppSplitBig">${esc(C.runs.channels)}</p><p>${esc(C.runs.why)}</p></div>
<div class="ppSplitOff"><h3>Where almost nothing runs</h3>${Array.isArray(C.missing) ? `<dl class="ppDl">${C.missing.map((m) => `<div><dt>${esc(m.k)}</dt><dd>${esc(m.v)}</dd></div>`).join('')}</dl>` : `<p class="ppSplitText">${esc(C.missing)}</p>`}</div>
</div>
</div>
<div class="ppRunsPart ppBuyerNote">
<div class="ppBuyerBox">${C.buyer.heading ? `<h3 class="ppBuyerHead">${esc(C.buyer.heading)}</h3>` : ''}${C.buyer.paragraphs ? buyerParas(C.buyer.paragraphs) : Array.isArray(C.buyer) ? `<ul class="ppPlain">${C.buyer.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : `<p class="ppBuyerText">${esc(C.buyer)}</p>`}</div>
</div>${C.synthesis ? `
<div class="ppRunsPart">
<dl class="ppSynth">${C.synthesis.map((x) => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>
<p class="ppLead">${esc(C.synthesisClose)}</p>
</div>` : ''}` : ''}
</div>
</section>`;
const research = `
<section class="ppSec ppEv" id="research" aria-labelledby="ppEvH">
<div class="wrap">
<div class="ppHead"><h2 id="ppEvH">${esc(Rs.heading)}</h2>
<p>${esc(Rs.sub)}</p>${countLine ? `
<ul class="ppInspCounts">${countLine.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>
<ol class="ppCites">${d.evidence.map((e, i) => ((Rs.heldCitations || []).includes(i + 1) ? '' : `<li class="ppCite"><span class="ppCiteN" aria-hidden="true">${i + 1}</span><div class="ppCiteT"><h3><span class="sr">Finding ${i + 1}. </span>${esc(e.title)}</h3>${Rs.showPoints && e.points ? `<p class="ppCitePts">${esc(e.points)}</p>` : ''}</div><div class="ppCiteF">${fig(e)}${e.fix ? `
<p class="ppFix"><b>The fix:</b> ${esc(e.fix.text)}${e.fix.price ? ` <span class="ppFixPrice">${esc(e.fix.price)}</span>` : ''}</p>` : ''}</div></li>`)).join('')}${Rs.afterFindings ? `<li class="ppCite ppCiteAfter">${Rs.afterFindings.map((t) => `<p class="ppLead">${esc(t)}</p>`).join('')}</li>` : ''}${Rs.inspection ? `<li class="ppCite ppInspRest">
<ol class="ppInspList ppInspLocked" start="${Rs.inspection.items.length + 1}" aria-hidden="true">${Array.from({ length: Rs.inspection.total - Rs.inspection.items.length }, (_, i) => `<li><i style="--w:${[64, 48, 72, 56, 40][i % 5]}%"></i><i style="--w:${[22, 30, 26][i % 3]}%"></i></li>`).join('')}</ol>
<p class="ppInspNote">${esc(Rs.inspection.lockedLine)}</p></li>` : ''}</ol>
${researchBox}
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

// ---------- 3d. Inside The ARI: every agent's points on every factor of the scorecard ----------
const M = d.fieldMap;
// the map's figure label and its table's region label can be held apart from the visible heading with fieldMap.label
const mapCols = R.columns.map((c) => ({ id: c.id, label: { engines: 'Named by AI', google: 'Google Business Profile', citations: 'Citations, LinkedIn', flagship: 'Flagship site', top: 'Search', youtube: 'YouTube' }[c.id], lines: { engines: ['Named by', 'AI'], google: ['Business', 'Profile'], citations: [], flagship: ['Flagship site'], top: ['Search'], youtube: [] }[c.id], max: c.max }));
const trackCols = [['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['facebook', 'Facebook']].map(([id, label]) => ({ id, label, lines: [], max: null, tracked: true }));
const stateWords = { lit: 'Active', dim: 'Dormant', dark: 'None' };
mapCols.push(...trackCols, { id: 'score', label: 'ARI score', lines: ['ARI score'], max: null, score: true });
const cellState = (v, max) => (v === max ? 'lit' : v > 0 ? 'dim' : 'dark');
// every factor and social cell is held until the full audit: the page carries no cell's state, only a blurred placeholder; the ARI score stays readable
const HELD = true;
const cellOf = (c, pts, tr, total) => (c.score ? total : HELD ? 'held' : c.tracked ? tr[c.id].state : cellState(pts[c.id], c.max));
const meMapRow = { name: P.name, sub: P.teamLine, me: true, pts: mapCols.map((c) => cellOf(c, d.current, d.tracked, me.score)) };
const fieldMapRow = (a) => ({ name: a.name, pts: mapCols.map((c) => cellOf(c, a.points, a.tracked, a.score)) });
// with a release row the person sits in ranked place here too, as on the standings chart
const mapRows = myRow ? ranked.map((a) => (a === myRow ? meMapRow : fieldMapRow(a))) : [...field.map(fieldMapRow), meMapRow];
const pointWords = { lit: 'full points', dim: 'part of the points', dark: 'no points' };
const map = !M ? '' : `
<section class="ppSec ppMap" id="field-map" aria-labelledby="ppMapH">
<div class="wrap">
<div class="ppHead"><h2 id="ppMapH">${esc(M.heading)}</h2><p>${esc(M.sub)}</p></div>
${M.legend.hide ? '' : `<ul class="ppLegend">${['lit', 'dim', 'dark'].map((k) => `<li><i class="ppCell is-${k}" aria-hidden="true"></i>${esc(M.legend[k])}</li>`).join('')}</ul>`}${M.legend.tracked ? `
<p class="ppLegendNote">${esc(M.legend.tracked)}</p>` : ''}
<figure class="ariMapFig" data-ari-map data-ari-replaces="#ppMapTable" data-ari-label="${esc(M.label || M.heading)}">
<div class="ariMapHost"></div>
<script type="application/json">${JSON.stringify({ cols: mapCols, rows: mapRows, ...(myRow ? { inRank: true } : {}), ...(M.fit ? { fit: true } : {}) }).replace(/</g, '\\u003c')}</script>
</figure>
<div class="ppMapWrap" id="ppMapTable" tabindex="0" role="region" aria-label="${esc(M.label || M.heading)}, scrolls sideways on small screens">
<table class="ppMapT">
<caption class="sr">${esc(M.sub)}</caption>
<colgroup><col class="ppColName">${mapCols.map(() => '<col>').join('')}</colgroup>
<thead><tr><th scope="col">Agent or team</th>${mapCols.map((c) => `<th scope="col"><span class="ppMarkWord">${esc(c.label)}</span></th>`).join('')}</tr></thead>
<tbody>${mapRows.map((r, ri) => `${r.me && !myRow ? `<tr class="ppMapSep" aria-hidden="true"><td colspan="${mapCols.length + 1}"></td></tr>` : ''}<tr${r.me ? ' class="ppMe"' : ''}><th scope="row">${esc(r.name)}${r.me ? `<span class="ppMapTeam">${esc(r.sub)}</span>` : ''}</th>${r.pts.map((v, i) => `${mapCols[i].score ? `<td class="ppMapScore">${v}</td>` : `<td>${v === 'held' ? `<i class="ppCell is-held" aria-hidden="true"><i style="--w:${[64, 48, 72, 56, 40][(ri + i) % 5]}%"></i></i>` : `<i class="ppCell is-${v}">${mapCols[i].tracked ? `<span>${stateWords[v]}</span>` : `<span class="sr">${pointWords[v]}</span>`}</i>`}</td>`}`).join('')}</tr>`).join('')}</tbody>
</table>
</div>
${mapBox}
</div>
</section>`;

// ---------- 3e. Luxury ----------
const bookEnd = !endBox ? '' : `
<section class="ppSec ppBookEnd" id="book" aria-label="${esc(isAri ? BOOK_LABEL : S.button)}">
<div class="wrap">${endBox}</div>
</section>`;

// ---------- 5b. White Glove Recommendation Service ----------
const W = d.whiteGlove;
// the section can be left off a page (show: false) while its stored inspection record still feeds the counts elsewhere
const glove = !W || W.show === false ? '' : `
<section class="ppSec ppGlove" id="white-glove" aria-labelledby="ppGloveH">
<div class="wrap">
<div class="ppHead"><h2 id="ppGloveH">${esc(W.heading)}</h2><p>${esc(W.inspection.lead)}</p></div>
<dl class="ppInspect">
<div><dt>Points checked</dt><dd>${W.inspection.checked}</dd></div>
${recStates ? recStates.map((s) => `<div${s.state === 'Needs attention' ? ' class="ppInspectAttn"' : ''}><dt>${esc(s.label)}</dt><dd>${s.n}</dd></div>`).join('\n') : `<div><dt>In good shape</dt><dd>${W.inspection.good}</dd></div>
<div class="ppInspectAttn"><dt>Need attention</dt><dd>${W.inspection.attention}</dd></div>`}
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
const mail = isAri ? BOOK_URL : T ? `mailto:${T.email}?subject=${encodeURIComponent(T.emailSubject)}` : '';
const askLabel = T ? (isAri ? BOOK_LABEL : T.askButton) : '';
// showPlan: false leaves off the plan, the price and the proof, keeping only the review meeting ask and the guide link
const close = !T ? '' : `
${T.showPlan === false ? `<section class="ppSec ppClose ppCloseAskOnly" id="terms" ${T.askHead ? 'aria-labelledby="ppAskH"' : `aria-label="${esc(askLabel)}"`}>
<div class="wrap ppCloseIn">` : `<section class="ppSec ppClose" id="terms" aria-labelledby="ppCloseH">
<div class="wrap ppCloseIn">
<div><h2 id="ppCloseH">${esc(T.plan)}</h2>
${T.priceFigure ? `<p class="ppPriceFig"><b>${esc(T.priceFigure)}</b><span>${esc(T.pricePer)}</span><em>${esc(T.priceAlt)}</em></p>
` : ''}<p class="ppPrice">${esc(T.monthly)}, ${esc(T.upfront)}.</p>
<p>${esc(T.setup)}</p>${T.proof ? `\n<p class="ppProof">${esc(T.proof)}</p>` : ''}</div>`}
<div class="ppAskBox">${T.askHead ? `<h2 id="ppAskH">${esc(T.askHead)}</h2>` : ''}<p>${esc(T.ask)}</p>
<a class="ppBtn" href="${esc(mail)}">${esc(askLabel)}</a>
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

const body = [hero, standings, map, stands, research, buyer, timing, glove, close, bookEnd, record].join('\n');
const version = Date.now().toString(36);
const html = tpl
  .replace('{{TITLE}}', esc(d.page.title))
  .replace('{{DESCRIPTION}}', esc(d.page.description))
  .replaceAll('{{VERSION}}', version)
  .replace('{{BODY}}', () => body)
  .replace('{{DATA}}', () => JSON.stringify({ test: d.test, finding: d.finding }).replace(/</g, '\\u003c'))
  // The template's service-area line is left off the pages listed in NO_REGION_LINE, whatever their data says;
  // any other page can still drop it with footer.region: false. The email line stays either way.
  // the header button and the menu button book the review on every ARI page
  .replace(/<a class="btn small" href="[^"]*">Free audit<\/a>/, (m) => (isAri ? `<a class="btn small" href="${BOOK_URL}">${BOOK_LABEL}</a>` : m))
  .replace(/<a class="pill" href="[^"]*">Get my free audit<\/a>/, (m) => (isAri ? `<a class="pill" href="${BOOK_URL}">${BOOK_LABEL}</a>` : m))
  .replace(REGION_LINE, () => (NO_REGION_LINE.has(pagePath) || d.footer?.region === false ? '' : REGION_LINE));
writeFileSync(join(dir, 'index.html'), html);
console.log(`wrote ${join(dir, 'index.html')} (${html.length} bytes)`);
