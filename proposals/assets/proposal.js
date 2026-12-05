// Proposal page runtime. Reads the prospect JSON embedded by proposals/_template/build.mjs.
(() => {
  const el = document.getElementById('prospect-data');
  if (!el) return;
  const d = JSON.parse(el.textContent);
  document.documentElement.classList.add('js');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // ---------- 1. the film ----------
  // The first frame (the title card) is in the HTML with .on, and the head script sets html.film,
  // so the stage paints with content before this file loads. Each new card fades in over the
  // previous one, which stays on screen (.was) until the new card is fully in.
  const stage = $('[data-film]');
  const filmOn = () => document.documentElement.classList.contains('film');
  if (stage && !reduced && filmOn()) {
    window.ppFilm = true;
    const scenes = Object.fromEntries($$('[data-scene]', stage).map((s) => [s.dataset.scene, s]));
    const btn = $('[data-film-btn]');
    const qn = $('[data-qn]', stage), qTyped = $('[data-qtyped]', stage), qRest = $('[data-qrest]', stage);
    const track = $('.ppTrackWrap', stage);
    const count = $('[data-count]', stage), of = $('[data-of]', stage);
    const slots = $$('.ppSlot', stage), minor = $$('.ppMinor li', stage), end = $('.ppEnd', stage);
    const qs = d.test.questions, total = d.test.answers;
    const FADE = 520;
    let run = 0;
    let cur = Object.keys(scenes).find((k) => scenes[k].classList.contains('on')) || 'slate';
    const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej()), ms));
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
      show('tally');
      track.classList.add('on');
      slots.concat(minor).forEach((x) => x.classList.add('on'));
      end.classList.add('on');
      count.textContent = d.finding[0].count;
      of.textContent = total;
      stage.classList.add('isDone');
      // the control leaves for good: hidden, and an inline display:none that no stylesheet rule can override
      btn.hidden = true;
      btn.style.display = 'none';
      stage.dataset.state = 'done';
    };
    // The film ends on the wall clock, not only on its chain of timers. Phone browsers delay or throttle timers
    // (scrolling, low power, a backgrounded tab), which stretched the film and left the control on screen.
    const LEN = 2600 + qs.reduce((t, q, i) => t + (i === 0 ? FADE + 200 : 450) + q.length * 36 + 1700, 0)
      + FADE + slots.length * 420 + minor.length * 500 + 300;
    const t0 = performance.now();
    const due = () => { if (stage.dataset.state === 'playing' && performance.now() - t0 > LEN + 1000) finish(); };
    const tick = setInterval(() => { due(); if (stage.dataset.state !== 'playing') clearInterval(tick); }, 500);
    document.addEventListener('visibilitychange', () => { if (document.hidden && stage.dataset.state === 'playing') finish(); else due(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted && stage.dataset.state === 'playing') finish(); });
    window.addEventListener('scroll', due, { passive: true });
    const play = async () => {
      const id = ++run;
      stage.dataset.state = 'playing';
      btn.hidden = false;
      count.textContent = '0';
      of.textContent = '0';
      try {
        // beat 1: the title card, already on screen from the HTML
        await sleep(2600, id);
        // beat 2: each question card arrives complete, then types over itself
        for (let i = 0; i < qs.length; i++) {
          card(i);
          if (i === 0) show('ask');
          await sleep(i === 0 ? FADE + 200 : 450, id);
          const q = qs[i];
          for (let c = 1; c <= q.length; c++) { qTyped.textContent = q.slice(0, c); qRest.textContent = q.slice(c); await sleep(36, id); }
          if (i === 0) track.classList.add('on');
          await sleep(1700, id);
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
    btn.addEventListener('click', () => { if (stage.dataset.state === 'playing') finish(); });
    play();
  }

  // ---------- 2. standings count-up ----------
  const stand = $('.ppStand');
  if (stand && !reduced && 'IntersectionObserver' in window) {
    stand.classList.add('isArmed');
    const nums = $$('[data-to]', stand);
    nums.forEach((n) => (n.textContent = '0'));
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void stand.offsetWidth;
      stand.classList.add('isRun');
      const t0 = performance.now(), dur = 1400;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
        nums.forEach((n) => (n.textContent = Math.round(+n.dataset.to * e)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.2 });
    io.observe($('[data-standings]', stand));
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
      let s = `At ${t}, ${d.prospect.first} places ${ord[pos - 1] || pos} of ${of} against ${d.edition.name} scores`;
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
