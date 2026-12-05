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
const cards = others.map((r) => `<li class="ppCard"><span class="ppCardMark" aria-hidden="true"></span><b>${esc(r.name)}</b><span>Named in the answers</span></li>`).join('');
const [lead, ...rest] = d.finding;
const hero = `
<section class="ppHero" id="film" aria-labelledby="ppHeroH">
<div class="wrap ppHeroIn">
<div class="ppHeroTop">
<h1 id="ppHeroH">${esc(d.page.heroHead)}</h1>
<div class="ppHeroAct">
<p class="ppSentence">${esc(d.page.heroSentence)}</p>
<div class="ppActs"><a class="ppBtn" href="#standings">See the standings</a><button class="ppGhost" type="button" data-film-btn hidden>Skip the film</button></div>
</div>
</div>
<div class="ppStage" data-film>
<p class="sr">On ${esc(d.test.dateLabel)}, ${esc(engines.join(' and '))} were asked three buyer questions in ${esc(d.test.sessions)}. ${esc(P.name)} was named in ${lead.count} of ${N} answers, the ${esc(P.team)} in ${rest[0]?.count ?? 0} of ${N}, and his site was cited in ${rest[1]?.count ?? 0} of ${N}.</p>
<div class="ppScene ppSlate" data-scene="slate" aria-hidden="true">
<p class="ppSlateDate">${esc(d.test.dateLabel)}</p>
<p class="ppSlateLine">Three buyer questions, asked word for word in ${esc(d.test.sessions)} on ${esc(engines.join(' and '))}.</p>
</div>
<div class="ppScene ppAsk" data-scene="ask" aria-hidden="true">
<div class="ppPrompt"><span class="ppPromptN" data-qn>Question 1 of 3</span><p class="ppPromptQ"><span data-qtext></span><i class="ppCaret"></i></p></div>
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
<div class="ppHead"><h2 id="ppStandH">The agents the engines name</h2>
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
  ...d.rubric.lines.map((l) => `<li${controlled.has(l.id) ? '' : ' class="ppFixed"'} data-brk="${l.id}"><div class="ppBrkT"><b>${esc(l.label)}</b><span>${controlled.has(l.id) ? esc(d.controls.find((c) => c.line === l.id).work) : 'Not one of the five deliverables'}</span></div><span class="ppBrkBar"><span class="ppBrkFill" style="--s:${(d.current[l.id] ?? 0) / l.max}"></span></span><span class="ppBrkV"><b>${d.current[l.id] ?? 0}</b> of ${l.max}</span></li>`),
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

// ---------- 5. Work ----------
const work = `
<section class="ppSec ppWork" id="work" aria-labelledby="ppWorkH">
<div class="wrap">
<div class="ppHead"><h2 id="ppWorkH">The work, in order</h2></div>
<ol class="ppSteps">${d.work.map((w, i) => `<li><span class="ppStepN" aria-hidden="true">${i + 1}</span><div><h3>${esc(w.title)}</h3><p>${esc(w.body)}</p></div></li>`).join('')}</ol>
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
<p>${esc(T.setup)}</p></div>
<div class="ppAskBox"><p>${esc(T.ask)}</p>
<a class="ppBtn" href="${esc(mail)}">${esc(T.askButton)}</a>
<p class="ppGuide"><a href="${esc(T.guide)}">${esc(T.guideLabel)}</a></p></div>
</div>
</section>`;

const body = [hero, standings, evidence, sim, work, timing, close].join('\n');
const version = Date.now().toString(36);
const html = tpl
  .replace('{{TITLE}}', esc(d.page.title))
  .replace('{{DESCRIPTION}}', esc(d.page.description))
  .replaceAll('{{VERSION}}', version)
  .replace('{{BODY}}', () => body)
  .replace('{{DATA}}', () => JSON.stringify(d).replace(/</g, '\\u003c'));
writeFileSync(join(dir, 'index.html'), html);
console.log(`wrote ${join(dir, 'index.html')} (${html.length} bytes)`);
