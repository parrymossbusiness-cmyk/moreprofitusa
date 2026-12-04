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
  const stage = $('[data-film]');
  if (stage && !reduced) {
    const scenes = Object.fromEntries($$('[data-scene]', stage).map((s) => [s.dataset.scene, s]));
    const btn = $('[data-film-btn]');
    const qn = $('[data-qn]', stage), qt = $('[data-qtext]', stage);
    const track = $('.ppTrackWrap', stage);
    const count = $('[data-count]', stage), of = $('[data-of]', stage);
    const slots = $$('.ppSlot', stage), minor = $$('.ppMinor li', stage), end = $('.ppEnd', stage);
    const qs = d.test.questions, total = d.test.answers;
    let run = 0;
    const sleep = (ms, id) => new Promise((res, rej) => setTimeout(() => (id === run ? res() : rej()), ms));
    const show = (name) => Object.entries(scenes).forEach(([k, s]) => s.classList.toggle('on', k === name));
    const finish = () => {
      run++;
      show('tally');
      track.classList.add('on');
      slots.concat(minor).forEach((x) => x.classList.add('on'));
      end.classList.add('on');
      count.textContent = d.finding[0].count;
      of.textContent = total;
      stage.classList.add('isDone');
      btn.textContent = 'Replay the film';
      stage.dataset.state = 'done';
    };
    const play = async () => {
      const id = ++run;
      stage.classList.remove('isDone');
      stage.dataset.state = 'playing';
      btn.textContent = 'Skip the film';
      track.classList.remove('on');
      slots.concat(minor).forEach((x) => x.classList.remove('on'));
      end.classList.remove('on');
      count.textContent = '0';
      of.textContent = '0';
      try {
        show('slate');
        await sleep(2600, id);
        show('ask');
        for (let i = 0; i < qs.length; i++) {
          qn.textContent = `Question ${i + 1} of ${qs.length}`;
          qt.textContent = '';
          await sleep(350, id);
          for (const ch of qs[i]) { qt.textContent += ch; await sleep(36, id); }
          if (i === 0) track.classList.add('on');
          await sleep(1700, id);
        }
        show('tally');
        await sleep(500, id);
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
    stage.classList.add('isFilm');
    btn.hidden = false;
    btn.addEventListener('click', () => (stage.dataset.state === 'playing' ? finish() : play()));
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
