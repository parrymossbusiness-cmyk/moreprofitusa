// Proposal page runtime. Reads the prospect JSON embedded by proposals/_template/build.mjs.
(() => {
  const el = document.getElementById('prospect-data');
  if (!el) return;
  const d = JSON.parse(el.textContent);
  document.documentElement.classList.add('js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // ---------- 0. sticky header clearance ----------
  // Anchor jumps stop below the site's sticky header plus 24px. tokens.css sets the header height per breakpoint;
  // this measures the real header so a wrapped nav or a zoomed font cannot put a heading under it.
  const hdr = $('header.top');
  if (hdr) {
    const setH = () => document.documentElement.style.setProperty('--pp-hdr-h', `${Math.round(hdr.getBoundingClientRect().height)}px`);
    setH();
    if ('ResizeObserver' in window) new ResizeObserver(setH).observe(hdr); else window.addEventListener('resize', setH);
  }

  // ---------- 0b. the gold rule spans the headline's longest line ----------
  const h1 = $('.ppHero h1'), rule = $('.ppRule');
  if (h1 && rule) {
    const fit = () => {
      const r = document.createRange();
      r.selectNodeContents(h1);
      const left = h1.getBoundingClientRect().left;
      const w = Math.max(0, ...Array.from(r.getClientRects(), (x) => x.right - left));
      if (w) rule.style.setProperty('--pp-rule-w', `${Math.ceil(w)}px`);
    };
    fit();
    if (document.fonts) document.fonts.ready.then(fit);
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(h1); else window.addEventListener('resize', fit);
  }

  // ---------- 1. the film ----------
  // The first frame (the title card) is in the HTML with .on, and the head script sets html.film,
  // so the stage paints with content before this file loads. Each new card fades in over the
  // previous one, which stays on screen (.was) until the new card is fully in. The names ticker sits
  // under the stage, arrives after the first question, and settles there when the film ends.
  const stage = $('[data-film]');
  const filmOn = () => document.documentElement.classList.contains('film');
  if (stage && !reduced && filmOn()) {
    window.ppFilm = true;
    const scenes = Object.fromEntries($$('[data-scene]', stage).map((s) => [s.dataset.scene, s]));
    const qn = $('[data-qn]', stage), qTyped = $('[data-qtyped]', stage), qRest = $('[data-qrest]', stage);
    const ticker = $('[data-ticker]');
    const replay = $('[data-replay]', stage);
    const count = $('[data-count]', stage), of = $('[data-of]', stage);
    const slots = $$('.ppSlot', stage), minor = $$('.ppMinor li', stage), end = $('.ppEnd', stage);
    const qs = d.test.questions, total = d.test.answers;
    const FADE = 520, HOLD = 800, AFTER = 1100, TYPE = 36;
    let run = 0, t0 = 0, tick = 0;
    let cur = Object.keys(scenes).find((k) => scenes[k].classList.contains('on')) || 'slate';
    const sleep = (ms, id) => new Promise((ok, no) => setTimeout(() => (id === run ? ok() : no()), ms));
    const show = (name) => {
      if (name === cur) return;
      const prev = scenes[cur], next = scenes[name];
      prev.classList.add('was');
      prev.classList.remove('on');
      next.classList.add('on');
      cur = name;
      setTimeout(() => { if (!prev.classList.contains('on')) prev.classList.remove('was'); }, FADE + 80);
    };
    const card = (i) => { qn.textContent = `Question ${i + 1} of ${qs.length}`; qTyped.textContent = ''; qRest.textContent = qs[i]; };
    const finish = () => {
      run++;
      clearInterval(tick);
      show('tally');
      if (ticker) ticker.classList.add('on', 'isSettled');
      slots.concat(minor).forEach((x) => x.classList.add('on'));
      end.classList.add('on');
      count.textContent = d.finding[0].count;
      of.textContent = total;
      stage.classList.add('isDone');
      stage.dataset.state = 'done';
      if (replay) replay.hidden = false;
    };
    // The film ends on the wall clock, not only on its chain of timers. Phone browsers delay or throttle timers
    // (scrolling, low power, a backgrounded tab), which would stretch the film.
    const LEN = HOLD + qs.reduce((t, q, i) => t + (i === 0 ? FADE + 200 : 450) + q.length * TYPE + AFTER, 0)
      + FADE + slots.length * 420 + minor.length * 500 + 300;
    const due = () => { if (stage.dataset.state === 'playing' && performance.now() - t0 > LEN + 1000) finish(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden && stage.dataset.state === 'playing') finish(); else due(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted && stage.dataset.state === 'playing') finish(); });
    window.addEventListener('scroll', due, { passive: true });
    const play = async () => {
      const id = ++run;
      t0 = performance.now();
      clearInterval(tick);
      tick = setInterval(due, 500);
      stage.dataset.state = 'playing';
      stage.classList.remove('isDone');
      if (ticker) ticker.classList.remove('isSettled');
      if (replay) replay.hidden = true;
      count.textContent = '0';
      of.textContent = '0';
      try {
        // beat 1: the title card, already on screen from the HTML
        await sleep(HOLD, id);
        // beat 2: each question card arrives complete, then types over itself
        for (let i = 0; i < qs.length; i++) {
          card(i);
          if (i === 0) show('ask');
          await sleep(i === 0 ? FADE + 200 : 450, id);
          const q = qs[i];
          for (let c = 1; c <= q.length; c++) { qTyped.textContent = q.slice(0, c); qRest.textContent = q.slice(c); await sleep(TYPE, id); }
          if (i === 0 && ticker) ticker.classList.add('on');
          await sleep(AFTER, id);
        }
        // beat 3: the tally
        show('tally');
        await sleep(FADE, id);
        for (let k = 0; k < slots.length; k++) {
          slots[k].classList.add('on');
          of.textContent = k + 1;
          count.classList.remove('tick'); void count.offsetWidth; count.classList.add('tick');
          await sleep(420, id);
        }
        for (const m of minor) { m.classList.add('on'); await sleep(500, id); }
        await sleep(300, id);
        finish();
      } catch (_) { /* cancelled */ }
    };
    if (replay) {
      replay.addEventListener('click', () => {
        run++;
        slots.concat(minor).forEach((x) => x.classList.remove('on'));
        end.classList.remove('on');
        card(0);
        show('slate');
        stage.focus({ preventScroll: true });
        play();
      });
    }
    play();
  }

  // ---------- 3. field map ----------
  // The frozen name column fades its right edge only once the channels have been swiped under it.
  const mapWrap = $('.ppMapWrap');
  if (mapWrap) {
    const edge = () => mapWrap.classList.toggle('isScrolled', mapWrap.scrollLeft > 2);
    mapWrap.addEventListener('scroll', edge, { passive: true });
    edge();
  }

  // ---------- 4. simulator ----------
  const form = $('[data-sim]');
  if (form) {
    const R = d.rubric, cur = d.current;
    const totalEl = $('[data-total]', form), placeEl = $('[data-place]', form);
    const field = d.standings.filter((r) => !r.prospect);
    const me = d.standings.find((r) => r.prospect);
    const ord = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth'];
    const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
    let shown = +totalEl.textContent;
    const values = () => {
      const v = { engines: cur.engines || 0 };
      R.lines.forEach((l) => {
        const r = form.querySelector(`input[data-line="${l.id}"]:checked`);
        v[l.id] = r ? +r.value : cur[l.id] || 0;
      });
      return v;
    };
    const place = (t) => {
      const ahead = field.filter((r) => r.score > t);
      const level = field.filter((r) => r.score === t).map((r) => r.name);
      const pos = ahead.length + 1, of = field.length + 1;
      let s = `At ${t}, a record places ${ord[pos - 1] || pos} of ${of} in the ${d.edition.release || `${d.edition.name} scores`}`;
      if (level.length) s += `, level with ${list(level)}`;
      if (ahead.length) { const a = ahead[ahead.length - 1]; s += `, behind ${a.name} at ${a.score}`; }
      else s += ', at the top of the field';
      return s + '.';
    };
    const update = () => {
      const v = values();
      const t = Object.values(v).reduce((a, b) => a + b, 0);
      R.lines.forEach((l) => {
        const li = form.querySelector(`[data-brk="${l.id}"]`);
        li.querySelector('.ppBrkFill').style.setProperty('--s', v[l.id] / l.max);
        li.querySelector('.ppBrkV b').textContent = v[l.id];
      });
      placeEl.textContent = place(t);
      form.dataset.total = t;
      const from = shown, t0 = performance.now(), dur = reduced ? 0 : 450;
      const step = (n) => {
        const p = dur ? Math.min(1, (n - t0) / dur) : 1;
        totalEl.textContent = Math.round(from + (t - from) * p);
        if (p < 1) requestAnimationFrame(step); else shown = t;
      };
      requestAnimationFrame(step);
    };
    form.addEventListener('change', update);
    form.addEventListener('reset', () => setTimeout(update, 0));
    update();
  }

  // ---------- 6. countdown ----------
  const clock = $('[data-countdown]');
  if (clock) {
    const target = new Date(clock.dataset.countdown).getTime();
    const u = Object.fromEntries($$('[data-u]', clock).map((b) => [b.dataset.u, b]));
    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => {
      let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const days = Math.floor(s / 86400); s -= days * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      u.days.textContent = days; u.hours.textContent = pad(h); u.minutes.textContent = pad(m); u.seconds.textContent = pad(s);
    };
    tick();
    setInterval(tick, 1000);
  }
})();
