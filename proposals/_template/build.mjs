#!/usr/bin/env node
// Renders proposals/<slug>/index.html from proposals/<slug>/prospect.json.
// Usage: node proposals/_template/build.mjs proposals/john-solaegui
// Every prospect-specific value lives in prospect.json. The page is rendered
// to static HTML (readable with scripting off), and the same JSON is embedded
// for the film, the standings count-up, the simulator and the countdown.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(process.argv[2] || '.');
const d = JSON.parse(readFileSync(join(dir, 'prospect.json'), 'utf8'));
const tpl = readFileSync(join(here, 'template.html'), 'utf8');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const P = d.prospect;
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
<div class="ppActs"><a class="ppBtn" href="#standings">See the standings</a><button class="ppGhost" type="button" data-film-btn hidden>Skip the film</button></div>
</div>
</div>
<div class="ppStage isFilm" data-film>
<p class="sr">On ${esc(d.test.dateLabel)}, ${esc(engines.join(' and '))} were asked three buyer questions in ${esc(d.test.sessions)}. ${esc(P.name)} was named in ${lead.count} of ${N} answers, the ${esc(P.team)} in ${rest[0]?.count ?? 0} of ${N}, and his site was cited in ${rest[1]?.count ?? 0} of ${N}.</p>
<div class="ppScene ppSlate on" data-scene="slate" aria-hidden="true">
<p class="ppSlateDate">${esc(d.test.dateLabel)}</p>
<p class="ppSlateLine">Three buyer questions, asked word for word in ${esc(d.test.sessions)} on ${esc(engines.join(' and '))}.</p>
</div>
<div class="ppScene ppAsk" data-scene="ask" aria-hidden="true">
<div class="ppPrompt"><span class="ppPromptN" data-qn>Question 1 of 3</span><p class="ppPromptQ"><span data-qtyped></span><i class="ppCaret"></i><span class="ppQRest" data-qrest>${esc(d.test.questions[0])}</span></p></div>
<ol class="ppQs">${d.test.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
<div class="ppTrackWrap"><ul class="ppTrack" data-track>${cards}${cards.replace(/<li class="ppCard">/g, '<li class="ppCard" aria-hidden="true">')}</ul></div>
</div>
<div class="ppScene ppTally" data-scene="tally" aria-hidden="true">
<div class="ppCount"><p class="ppCountN"><b data-count>${lead.count}</b> of <span data-of>${N}</span></p><p class="ppCountL">${esc(lead.label)}</p></div>
<ol class="ppSlots" data-slots>${slots}</ol>
<ul class="ppMinor">${rest.map((f) => `<li><span>${esc(f.label)}</span><b>${f.count} of ${N}</b></li>`).join('')}</ul>
<div class="ppEnd"><p class="ppTag">${esc(d.page.tagline)}</p>${d.page.privateNote ? `<p class="ppNote">${esc(d.page.privateNote)}</p>` : ''}</div>
</div>
</div>
</div>
</section>`;

// ---------- 2. Standings ----------
const row = (r) => `<tr${r.prospect ? ' class="ppMe"' : ''}><th scope="row">${esc(r.name)}${r.prospect ? ` <span class="ppYou">${esc(P.teamLine)}</span>` : ''}</th><td class="ppBarCell"><span class="ppBar"><span class="ppFill" style="--s:${r.score / d.rubric.max}"></span></span></td><td class="ppScore"><b data-to="${r.score}">${r.score}</b></td></tr>`;
const standings = `
<section class="ppSec ppStand" id="standings" aria-labelledby="ppStandH">
<div class="wrap">
<div class="ppHead"><h2 id="ppStandH">The agents the AI engines name</h2>
<p>${esc(d.edition.scoreName)} out of ${d.rubric.max}, from the public ${esc(d.edition.name)} scorecard. The search &ldquo;${esc(d.demand.term)}&rdquo; runs ${esc(d.demand.qualifier)} ${esc(d.demand.monthly)} times a month at ${esc(d.demand.cpc)} a click, and the city sees roughly ${esc(d.demand.city)} real estate service searches a month.</p></div>
<div class="ppTableWrap" data-standings>
<table class="ppTable">
<caption class="sr">${esc(d.edition.name)} standings by ${esc(d.edition.scoreName)}, with ${esc(P.name)} added</caption>
<thead><tr><th scope="col">Agent or team</th><th scope="col"><span class="sr">Score bar</span></th><th scope="col">Score</th></tr></thead>
<tbody>${others.map(row).join('')}</tbody>
<tfoot>${row(me)}</tfoot>
</table>
</div>
</div>
</section>`;

// ---------- 3. Evidence ----------
const fig = (e) => {
  if (e.kind === 'status') return `<dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd>${esc(i.v)}</dd></div>`).join('')}</dl>`;
  if (e.kind === 'reviews') {
    const total = e.items.reduce((s, i) => s + i.count, 0);
    return `<div class="ppRev"><dl class="ppDl">${e.items.map((i) => `<div><dt>${esc(i.k)}</dt><dd><b>${i.count}</b> reviews at ${esc(i.stars)} stars</dd></div>`).join('')}</dl><p class="ppRevSum"><b>${total}</b> ${esc(e.note)}</p></div>`;
  }
  if (e.kind === 'compare') return `<div class="ppCmp"><div><span>${esc(e.left.k)}</span><b>${esc(e.left.v)}</b></div><i aria-hidden="true">vs</i><div><span>${esc(e.right.k)}</span><b>${esc(e.right.v)}</b></div></div>`;
  return '';
};
const evidence = `
<section class="ppSec ppEv" id="evidence" aria-labelledby="ppEvH">
<div class="wrap">
<div class="ppHead"><h2 id="ppEvH">Five exhibits from John&rsquo;s public record</h2>
<p>What an AI engine finds when it reads ${esc(P.first)}&rsquo;s name, and checked by hand.</p></div>
<ol class="ppExhibits">${d.evidence.map((e, i) => `<li class="ppEx"><span class="ppExN" aria-hidden="true">${i + 1}</span><div class="ppExT"><h3><span class="sr">Exhibit ${i + 1}. </span>${esc(e.title)}</h3></div><div class="ppExF">${fig(e)}</div></li>`).join('')}</ol>${d.evidenceMore ? `
<p class="ppExMore">${esc(d.evidenceMore)}</p>` : ''}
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
<ul class="ppPlain">${C.buyer.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
<p class="ppResult">${esc(C.buyerResult)}</p>
</div>
<div class="ppRunsPart">
<dl class="ppSynth">${C.synthesis.map((x) => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v)}</dd></div>`).join('')}</dl>
<p class="ppLead">${esc(C.synthesisClose)}</p>
<p class="ppMethod">${esc(C.method)}</p>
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
const map = !M ? '' : `
<section class="ppSec ppMap" id="field-map" aria-labelledby="ppMapH">
<div class="wrap">
<div class="ppHead"><h2 id="ppMapH">${esc(M.heading)}</h2><p>${esc(M.sub)}</p></div>
<ul class="ppLegend">${['lit', 'dim', 'dark'].map((k) => `<li><i class="ppCell is-${k}" aria-hidden="true"></i>${esc(M.legend[k])}</li>`).join('')}</ul>
<div class="ppMapWrap" tabindex="0" role="region" aria-label="${esc(M.heading)}, scrolls sideways on small screens">
<table class="ppMapT">
<caption class="sr">${esc(M.sub)}</caption>
<thead><tr><th scope="col">Agent or team</th>${M.channels.map((c) => `<th scope="col"><span>${esc(c)}</span></th>`).join('')}</tr></thead>
<tbody>${M.rows.map((r) => `<tr${r.prospect ? ' class="ppMe"' : ''}><th scope="row">${esc(r.name)}</th>${r.cells.map((c, ci) => {
    const bright = r.bright === ci;
    return `<td><i class="ppCell is-${c}${bright ? ' is-bright' : ''}" aria-hidden="true">${bright && r.brightNote ? `<b>${esc(r.brightNote)}</b>` : ''}</i><span class="sr">${esc(M.channels[ci])}: ${stateWord[c]}${bright && r.brightNote ? `, ${esc(r.brightNote)} followers` : ''}</span></td>`;
  }).join('')}</tr>`).join('')}</tbody>
</table>
</div>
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

// ---------- 4. Simulator ----------
const lineById = Object.fromEntries(d.rubric.lines.map((l) => [l.id, l]));
const ctrl = (c, ci) => {
  if (!c.line) {
    return `<fieldset class="ppCtl"><legend>${esc(c.work)}</legend><p class="ppCtlSays">${esc(c.says)}</p><label class="ppCheck"><input type="checkbox" data-ctl="${ci}"><span>Done</span></label></fieldset>`;
  }
  const l = lineById[c.line];
  const cur = d.current[c.line] ?? 0;
  return `<fieldset class="ppCtl"><legend>${esc(c.work)}</legend><p class="ppCtlSays">${esc(c.says)}</p><div class="ppSeg">${l.options.map((o, oi) => `<label><input type="radio" name="ctl${ci}" value="${o.pts}" data-line="${l.id}"${o.pts === cur ? ' checked' : ''}><span>${esc(o.label)}<small>${o.pts}</small></span></label>`).join('')}</div></fieldset>`;
};
const controlled = new Set(d.controls.map((c) => c.line).filter(Boolean));
const brk = [
  `<li class="ppLock"><div class="ppBrkT"><b>${esc(d.rubric.engines.label)}</b><span>${esc(d.rubric.engines.locked)}. ${esc(d.rubric.engines.rule)}</span></div><span class="ppBrkBar"><span class="ppBrkFill" style="--s:${d.current.engines / d.rubric.engines.max}"></span></span><span class="ppBrkV"><b>${d.current.engines}</b> of ${d.rubric.engines.max}</span></li>`,
  ...d.rubric.lines.map((l) => `<li${controlled.has(l.id) ? '' : ' class="ppFixed"'} data-brk="${l.id}"><div class="ppBrkT"><b>${esc(l.label)}</b><span>${controlled.has(l.id) ? esc(d.controls.find((c) => c.line === l.id).work) : 'Not on this roadmap'}</span></div><span class="ppBrkBar"><span class="ppBrkFill" style="--s:${(d.current[l.id] ?? 0) / l.max}"></span></span><span class="ppBrkV"><b>${d.current[l.id] ?? 0}</b> of ${l.max}</span></li>`),
].join('');
const startTotal = ['engines', ...d.rubric.lines.map((l) => l.id)].reduce((s, k) => s + (d.current[k] ?? 0), 0);
const sim = `
<section class="ppSec ppSim" id="simulator" aria-labelledby="ppSimH">
<div class="wrap">
<div class="ppHead"><h2 id="ppSimH">Move the work, and watch the score</h2>
<p>The published rubric, scored exactly. It starts where ${esc(P.first)} stands today.</p></div>
<form class="ppSimGrid" data-sim onsubmit="return false">
<div class="ppCtls">${d.controls.map(ctrl).join('')}<button class="ppGhost ppReset" type="reset">Back to today</button></div>
<div class="ppBoard" aria-live="polite">
<p class="ppTotal"><b data-total>${startTotal}</b><span>of ${d.rubric.max}</span></p>
<p class="ppPlace" data-place></p>
<ul class="ppBrk">${brk}</ul>
</div>
</form>
</div>
</section>`;

// ---------- 5. Roadmap ----------
const work = `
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
<div><h2 id="ppTimeH">The ${esc(d.timing.label)}</h2><p>Opens ${esc(fmtDate(d.timing.target))}. ${esc(d.timing.line)}</p></div>
<div class="ppClock" data-countdown="${esc(d.timing.target)}" role="timer" aria-label="Time until the ${esc(d.timing.label)}">
${['days', 'hours', 'minutes', 'seconds'].map((u) => `<div><b data-u="${u}">0</b><span>${u}</span></div>`).join('')}
</div>
</div>
</section>`;

// ---------- 7. Close ----------
const T = d.terms;
const mail = `mailto:${T.email}?subject=${encodeURIComponent(T.emailSubject)}`;
const close = `
<section class="ppSec ppClose" id="terms" aria-labelledby="ppCloseH">
<div class="wrap ppCloseIn">
<div><h2 id="ppCloseH">${esc(T.plan)}</h2>
<p class="ppPrice">${esc(T.monthly)}, ${esc(T.upfront)}.</p>
<p>${esc(T.setup)}</p>${T.proof ? `\n<p class="ppProof">${esc(T.proof)}</p>` : ''}</div>
<div class="ppAskBox"><p>${esc(T.ask)}</p>
<a class="ppBtn" href="${esc(mail)}">${esc(T.askButton)}</a>
<p class="ppGuide"><a href="${esc(T.guide)}">${esc(T.guideLabel)}</a></p></div>
</div>
</section>`;

const body = [hero, standings, evidence, content, buyer, map, luxury, sim, work, glove, timing, close].join('\n');
const version = Date.now().toString(36);
const html = tpl
  .replace('{{TITLE}}', esc(d.page.title))
  .replace('{{DESCRIPTION}}', esc(d.page.description))
  .replaceAll('{{VERSION}}', version)
  .replace('{{BODY}}', () => body)
  .replace('{{DATA}}', () => JSON.stringify(d).replace(/</g, '\\u003c'));
writeFileSync(join(dir, 'index.html'), html);
console.log(`wrote ${join(dir, 'index.html')} (${html.length} bytes)`);
