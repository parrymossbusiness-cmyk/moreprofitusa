// ARI standings chart, drawn with D3 (assets/vendor/d3.v7.9.2.min.js, from d3/d3).
// Reads the JSON inside each [data-ari-chart] figure and draws horizontal bars in the Profit Navy and Profit Gold system.
// Every mark carries a class and takes its look from assets/ari-chart.css; no D3 axis or default styling is used.
// The HTML table beside the figure is the no-script source; data-ari-replaces names a table the chart stands in for once drawn.
(() => {
  const d3 = window.d3;
  if (!d3) return;
  const draw = (fig) => {
    const src = fig.querySelector('script[type="application/json"]');
    const host = fig.querySelector('.ariPlot');
    if (!src || !host) return;
    const data = JSON.parse(src.textContent);
    // inRank keeps the person's row in its ranked place; otherwise it is set apart below the field
    const field = data.inRank ? data.rows : data.rows.filter((r) => !r.me);
    const mine = data.inRank ? [] : data.rows.filter((r) => r.me);
    const render = () => {
      const W = Math.round(host.clientWidth);
      if (!W) return;
      const narrow = W < 600;
      const nameW = narrow ? 0 : Math.min(250, Math.round(W * 0.27));
      const scoreW = narrow ? 44 : 64;
      const rowH = +fig.dataset.rowH || (narrow ? 56 : 48);
      const barH = +fig.dataset.barH || (narrow ? 14 : 20);
      const top = 30;
      const gap = mine.length ? 26 : 0;
      const plotX = nameW + (narrow ? 0 : 16);
      // the person's band reaches the same distance past both edges, so every name and score keeps one column
      const bleed = narrow ? 10 : 14;
      const plotW = Math.max(40, W - plotX - scoreW - 12);
      const x = d3.scaleLinear().domain([0, data.max]).range([0, plotW]);
      const rows = [...field.map((r, i) => ({ ...r, y: top + i * rowH })), ...mine.map((r, i) => ({ ...r, y: top + (field.length + i) * rowH + gap }))];
      const H = top + data.rows.length * rowH + gap + 6;

      const svg = d3.select(host).selectAll('svg').data([0]).join('svg')
        .attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('focusable', 'false');

      // the band behind the person's own row, as in the table it stands in for
      svg.selectAll('rect.ariMeBand').data(rows.filter((r) => r.me)).join('rect')
        .attr('class', 'ariMeBand').attr('x', -bleed).attr('y', (r) => r.y).attr('width', W + 2 * bleed).attr('height', rowH).attr('rx', 2);

      // gridlines and their values, every quarter of the scale
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * data.max);
      // on narrow screens the names sit above the bars, so each gridline runs only through the bar band of each row
      const barY = narrow ? rowH - barH - 10 : (rowH - barH) / 2;
      const grid = narrow
        ? ticks.flatMap((t) => rows.filter((r) => !r.me).map((r) => ({ t, y1: r.y + barY - 4, y2: r.y + barY + barH + 4 })))
        : ticks.map((t) => ({ t, y1: top - 6, y2: top + field.length * rowH }));
      svg.selectAll('line.ariGrid').data(grid).join('line').attr('class', 'ariGrid')
        .attr('x1', (g) => plotX + x(g.t)).attr('x2', (g) => plotX + x(g.t)).attr('y1', (g) => g.y1).attr('y2', (g) => g.y2);
      svg.selectAll('text.ariTick').data(ticks).join('text').attr('class', 'ariTick')
        .attr('x', (t) => plotX + x(t)).attr('y', top - 12).attr('text-anchor', (t, i) => (i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle')).text((t) => t);

      // the rule that sets the person's row apart
      svg.selectAll('line.ariSep').data(mine.length ? [0] : []).join('line').attr('class', 'ariSep')
        .attr('x1', 0).attr('x2', W).attr('y1', top + field.length * rowH + gap / 2).attr('y2', top + field.length * rowH + gap / 2);

      const g = svg.selectAll('g.ariRow').data(rows, (r) => r.name).join('g')
        .attr('class', (r) => `ariRow${r.me ? ' isMe' : ''}`).attr('transform', (r) => `translate(0,${r.y})`);
      g.selectAll('rect.ariTrack').data((r) => [r]).join('rect').attr('class', 'ariTrack')
        .attr('x', plotX).attr('y', barY).attr('width', plotW).attr('height', barH).attr('rx', 2);
      g.selectAll('rect.ariBar').data((r) => [r]).join('rect').attr('class', 'ariBar').style('--i', (r) => rows.indexOf(r))
        .attr('x', plotX).attr('y', barY).attr('width', (r) => x(r.score)).attr('height', barH).attr('rx', 2);
      g.selectAll('text.ariName').data((r) => [r]).join('text').attr('class', 'ariName')
        .attr('x', 0).attr('y', (r) => (narrow ? 18 : r.sub ? rowH / 2 - 3 : rowH / 2 + 5)).text((r) => r.name);
      g.selectAll('text.ariSub').data((r) => (r.sub ? [r] : [])).join('text').attr('class', 'ariSub')
        .attr('x', (r) => (narrow ? null : 0)).attr('y', narrow ? 18 : rowH / 2 + 14).text((r) => r.sub)
        .each(function (r) {
          if (!narrow) return;
          const name = this.parentNode.querySelector('.ariName');
          d3.select(this).attr('x', name.getBBox().width + 10);
        });
      g.selectAll('text.ariScore').data((r) => [r]).join('text').attr('class', 'ariScore')
        .attr('x', W).attr('y', barY + barH / 2 + (narrow ? 6 : 8)).attr('text-anchor', 'end').text((r) => r.score);
      fig.classList.add('isDrawn');
      const rep = fig.dataset.ariReplaces && document.querySelector(fig.dataset.ariReplaces);
      // the chart now speaks for the table it stands in for: one label with every name and score
      if (rep) {
        rep.hidden = true;
        host.removeAttribute('aria-hidden');
        host.setAttribute('role', 'img');
        host.setAttribute('aria-label', `${fig.dataset.ariLabel || 'ARI Score by agent'}: ${data.rows.map((r) => `${r.name}, ${r.score}`).join('; ')}.`);
      }
    };
    // the bars grow from zero the first time the chart comes into view (transform only; still under reduced motion)
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still && 'IntersectionObserver' in window) {
      fig.classList.add('isArmed');
      const io = new IntersectionObserver((es) => {
        if (!es.some((e) => e.isIntersecting)) return;
        io.disconnect();
        requestAnimationFrame(() => requestAnimationFrame(() => { fig.classList.remove('isArmed'); fig.classList.add('isGrown'); }));
      }, { threshold: 0.25 });
      io.observe(fig);
    }
    render();
    if (document.fonts) document.fonts.ready.then(render);
    if ('ResizeObserver' in window) {
      let last = 0;
      new ResizeObserver(() => { const w = Math.round(host.clientWidth); if (w !== last) { last = w; render(); } }).observe(host);
    } else window.addEventListener('resize', render);
  };
  document.querySelectorAll('[data-ari-chart]').forEach(draw);

  // ---------- Inside The ARI: every agent's points on every factor, as a drawn matrix ----------
  // Names sit in their own SVG, frozen at the left edge; the factor columns scroll sideways under them on phones.
  const NS = 'http://www.w3.org/2000/svg';
  const drawMap = (fig) => {
    const src = fig.querySelector('script[type="application/json"]');
    const host = fig.querySelector('.ariMapHost');
    if (!src || !host) return;
    const data = JSON.parse(src.textContent);
    const cols = data.cols;
    // inRank keeps the person's row in its ranked place; otherwise it is set apart below the field
    const field = data.inRank ? data.rows : data.rows.filter((r) => !r.me), mine = data.inRank ? [] : data.rows.filter((r) => r.me);
    host.innerHTML = '';
    const scroll = document.createElement('div');
    scroll.className = 'ariMapScroll';
    scroll.tabIndex = 0;
    scroll.setAttribute('role', 'region');
    scroll.setAttribute('aria-label', `${fig.dataset.ariLabel || 'The ARI'}, scrolls sideways on small screens`);
    const row = document.createElement('div');
    row.className = 'ariMapRow';
    scroll.appendChild(row);
    host.appendChild(scroll);
    const names = d3.select(row).append('svg').attr('class', 'ariMapNames').attr('aria-hidden', 'true').attr('focusable', 'false');
    const grid = d3.select(row).append('svg').attr('class', 'ariMapCells').attr('aria-hidden', 'true').attr('focusable', 'false');
    const hatchId = `ariHatch${Math.random().toString(36).slice(2, 7)}`;
    const render = () => {
      const W = Math.round(host.clientWidth);
      if (!W) return;
      const narrow = W < 640;
      // the scored factors, then the tracked channels after a gap, then the ARI score after another
      const nScored = cols.filter((c) => !c.tracked && !c.score).length;
      const nTracked = cols.filter((c) => c.tracked).length;
      const splits = (nTracked ? 1 : 0) + (cols.some((c) => c.score) ? 1 : 0);
      // fit (set per page): on desktop the whole table fits its container. The name column takes only the width the
      // names need, the factor cells (fills only, no text) share what is left, and the ARI score keeps a fixed column with room to spare.
      const fit = !!data.fit && !narrow;
      const nameNeed = () => {
        const probe = (cls, t) => { const el = names.append('text').attr('class', cls).text(t); const w = el.node().getComputedTextLength(); el.remove(); return w; };
        return Math.ceil(Math.max(probe('ariMapCorner', 'Agent or team'), ...data.rows.map((r) => Math.max(probe('ariMapNm', r.name) * (r.me ? 16 / 15 : 1), r.sub ? probe('ariMapSub', r.sub) : 0)))) + 18;
      };
      const gapW = fit ? 12 : narrow ? 14 : 18;
      const scoreW = fit ? 76 : 0, fitMargin = fit ? 16 : 0;
      const nameW = narrow ? 128 : fit ? Math.min(230, nameNeed()) : Math.min(230, Math.round(W * 0.2));
      const nCells = cols.length - (fit && cols.some((c) => c.score) ? 1 : 0);
      const colW = narrow ? 96 : fit ? Math.max(60, Math.min(96, Math.floor((W - nameW - scoreW - fitMargin - splits * gapW) / nCells))) : Math.max(80, Math.floor((W - nameW - splits * gapW) / cols.length));
      const cw = (i) => (fit && cols[i].score ? scoreW : colW);
      const colX = (i) => i * colW + (nTracked && i >= nScored ? gapW : 0) + (cols[i].score ? gapW : 0);
      // platform marks sit under the factor names: Google, LinkedIn (on Citations, where LinkedIn is counted), YouTube, Instagram, TikTok and Facebook
      const MARKS = {"citations": ["0 0 24 24", "<rect class=\"mkLi\" width=\"24\" height=\"24\" rx=\"3\"/><path class=\"mkW\" d=\"M7.1 9.6H4.4V19h2.7V9.6zM5.75 5a1.56 1.56 0 1 0 0 3.12A1.56 1.56 0 0 0 5.75 5zM19.6 13.8c0-2.53-.54-4.47-3.5-4.47-1.42 0-2.37.78-2.76 1.52h-.04V9.6h-2.6V19h2.7v-4.65c0-1.23.23-2.42 1.75-2.42 1.5 0 1.52 1.4 1.52 2.5V19h2.7z\"/>"], "google": ["0 0 48 48", "<path class=\"mkGr\" d=\"M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z\"/><path class=\"mkGb\" d=\"M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z\"/><path class=\"mkGy\" d=\"M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z\"/><path class=\"mkGg\" d=\"M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z\"/>"], "top": ["0 0 48 48", "<path class=\"mkGr\" d=\"M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z\"/><path class=\"mkGb\" d=\"M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z\"/><path class=\"mkGy\" d=\"M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z\"/><path class=\"mkGg\" d=\"M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z\"/>"], "youtube": ["0 0 28 20", "<path class=\"mkYt\" d=\"M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9z\"/><path class=\"mkW\" d=\"M11.2 14.3 18.5 10l-7.3-4.3z\"/>"], "instagram": ["0 0 24 24", "<defs><radialGradient id=\"ariIgGrad\" cx=\".28\" cy=\"1.05\" r=\"1.25\"><stop offset=\"0\" class=\"mkIg1\"/><stop offset=\".25\" class=\"mkIg2\"/><stop offset=\".55\" class=\"mkIg3\"/><stop offset=\".8\" class=\"mkIg4\"/><stop offset=\"1\" class=\"mkIg5\"/></radialGradient></defs><rect width=\"24\" height=\"24\" rx=\"6\" fill=\"url(#ariIgGrad)\"/><rect class=\"mkLine\" x=\"5\" y=\"5\" width=\"14\" height=\"14\" rx=\"4\"/><circle class=\"mkLine\" cx=\"12\" cy=\"12\" r=\"3.3\"/><circle class=\"mkW\" cx=\"16.4\" cy=\"7.6\" r=\"1.05\"/>"], "tiktok": ["0 0 24 24", "<rect class=\"mkTtInk\" width=\"24\" height=\"24\" rx=\"5\"/><g transform=\"translate(1.6 1.6) scale(.87)\"><path class=\"mkTtCyan\" transform=\"translate(-.8 -.8)\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/><path class=\"mkTtRed\" transform=\"translate(.8 .8)\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/><path class=\"mkW\" d=\"M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z\"/></g>"], "facebook": ["0 0 24 24", "<circle class=\"mkFb\" cx=\"12\" cy=\"12\" r=\"12\"/><path class=\"mkW\" d=\"M15.1 23.6v-8.1h2.7l.4-3.2h-3.1v-2c0-.9.3-1.6 1.6-1.6h1.7V5.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.3H9.2v3.2h2.7v8.1z\"/>"]};
      // each column header is one tight stack resting on its first cell: words on top, the logo under them, then the boxes.
      // every logo sits at one height directly above the boxes; a column of words alone sets its words directly above the boxes.
      const markS = 20, markGap = 6, wordGap = 7, lineH = 15, capH = 13, wordBase = 9;
      const markY = (hd) => hd - markGap - markS;
      const wordsBottom = (c, hd) => (MARKS[c.id] ? markY(hd) - wordGap : hd - wordBase);
      const stackH = (c) => (MARKS[c.id] ? markGap + markS + (c.lines.length ? wordGap : 0) : wordBase) + (c.lines.length ? capH + (c.lines.length - 1) * lineH : 0);
      const headH = Math.max(...cols.map(stackH)) + 10, rowH = narrow ? 54 : 52, gap = mine.length ? 26 : 0, pad = fit ? 5 : 3;
      const rows = [...field.map((r, i) => ({ ...r, y: headH + i * rowH })), ...mine.map((r, i) => ({ ...r, y: headH + (field.length + i) * rowH + gap }))];
      const H = headH + data.rows.length * rowH + gap + 4;
      const gridW = cols.reduce((s, c, i) => s + cw(i), 0) + splits * gapW + fitMargin;
      names.attr('width', nameW).attr('height', H).attr('viewBox', `0 0 ${nameW} ${H}`);
      grid.attr('width', gridW).attr('height', H).attr('viewBox', `0 0 ${gridW} ${H}`);

      // the frozen name column carries the section's own ground, so the cells pass under it cleanly
      names.selectAll('rect.ariMapNameBg').data([0]).join('rect').attr('class', 'ariMapNameBg').attr('width', nameW).attr('height', H);
      names.selectAll('text.ariMapCorner').data([0]).join('text').attr('class', 'ariMapCorner').attr('x', 0).attr('y', headH - wordBase).text('Agent or team');
      const ng = names.selectAll('g.ariMapName').data(rows, (r) => r.name).join('g').attr('class', (r) => `ariMapName${r.me ? ' isMe' : ''}`).attr('transform', (r) => `translate(0,${r.y})`);
      ng.selectAll('text.ariMapNm').data((r) => {
        // long names wrap to two lines inside the frozen column
        const words = r.name.split(' ');
        const lim = narrow ? 14 : 26;
        const lines = [];
        words.forEach((w) => { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= lim) lines[lines.length - 1] = `${l} ${w}`; else lines.push(w); });
        return lines.slice(0, 2).map((t, i, all) => ({ t, i, n: all.length, sub: !!r.sub }));
      }).join('text').attr('class', 'ariMapNm').attr('x', 0)
        .attr('y', (l) => rowH / 2 + 5 + (l.i - (l.n - 1) / 2) * 16 - (l.sub ? 8 : 0)).text((l) => l.t);
      ng.selectAll('text.ariMapSub').data((r) => (r.sub ? [r] : [])).join('text').attr('class', 'ariMapSub').attr('x', 0).attr('y', rowH / 2 + 14).text((r) => r.sub);

      // defs: the hatch for part of the points
      const defs = grid.selectAll('defs').data([0]).join('defs');
      defs.selectAll('pattern').data([0]).join('pattern').attr('id', hatchId).attr('width', 8).attr('height', 8)
        .attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
        .selectAll('rect').data([0]).join('rect').attr('class', 'ariMapHatch').attr('width', 2).attr('height', 8);

      // header: the factor, then its points, in scorecard order; the points total 100
      const hg = grid.selectAll('g.ariMapHead').data(cols).join('g').attr('class', 'ariMapHead').attr('transform', (c, i) => `translate(${colX(i)},0)`);
      hg.attr('class', (c) => `ariMapHead${c.tracked ? ' isTracked' : ''}${c.score ? ' isScore' : ''}`);
      hg.selectAll('text.ariMapCol').data((c) => c.lines.map((t, i) => ({ t, i, n: c.lines.length, b: wordsBottom(c, headH), w: cw(cols.indexOf(c)) }))).join('text').attr('class', 'ariMapCol')
        .attr('x', (l) => l.w / 2).attr('text-anchor', 'middle').attr('y', (l) => l.b - (l.n - 1 - l.i) * lineH).text((l) => l.t);
      hg.selectAll('svg.ariMapMark').data((c) => (MARKS[c.id] ? [c] : [])).join('svg').attr('class', 'ariMapMark').attr('aria-hidden', 'true')
        .attr('viewBox', (c) => MARKS[c.id][0]).attr('width', 20).attr('height', 20).attr('x', (c) => cw(cols.indexOf(c)) / 2 - 10)
        .attr('y', markY(headH)).html((c) => MARKS[c.id][1]);

      // the rule that sets John's row apart
      [names, grid].forEach((svg, k) => svg.selectAll('line.ariMapSep').data(mine.length ? [0] : []).join('line').attr('class', 'ariMapSep')
        .attr('x1', 0).attr('x2', k ? gridW : nameW).attr('y1', headH + field.length * rowH + gap / 2).attr('y2', headH + field.length * rowH + gap / 2));

      // every factor cell arrives as a state (lit, dim, dark) and shows its colour only; the last column carries the ARI score
      const words = { lit: 'Active', dim: 'Dormant', dark: 'None' };
      const state = (v) => ({ lit: 'isLit', dim: 'isDim', dark: 'isDark' }[v]);
      const rg = grid.selectAll('g.ariMapRowG').data(rows, (r) => r.name).join('g').attr('class', (r) => `ariMapRowG${r.me ? ' isMe' : ''}`).attr('transform', (r) => `translate(0,${r.y})`);
      const barF = [0.64, 0.48, 0.72, 0.56, 0.4];
      const cg = rg.selectAll('g.ariMapCell').data((r) => r.pts.map((v, i) => ({ v, max: cols[i].max, i, score: !!cols[i].score, f: barF[(rows.indexOf(r) + i) % barF.length] }))).join('g')
        .attr('class', (c) => (c.score ? 'ariMapCell isScore' : c.v === 'held' ? 'ariMapCell isHeld' : `ariMapCell ${state(c.v)}${c.max == null ? ' isTracked' : ''}`)).attr('transform', (c) => `translate(${colX(c.i)},0)`);
      cg.selectAll('rect.ariMapBox').data((c) => (c.score ? [] : [c])).join('rect').attr('class', 'ariMapBox')
        .attr('x', pad).attr('y', pad).attr('width', (c) => cw(c.i) - 2 * pad).attr('height', rowH - 2 * pad).attr('rx', 3)
        .style('fill', (c) => (c.v === 'dim' ? `url(#${hatchId})` : null));
      // a held cell carries no state: one placeholder bar of varied width, blurred like the record inspection's points 4 to 20
      cg.selectAll('rect.ariMapHeldBar').data((c) => (c.v === 'held' ? [c] : [])).join('rect').attr('class', 'ariMapHeldBar')
        .attr('x', (c) => (cw(c.i) - (cw(c.i) - 2 * pad - 16) * c.f) / 2).attr('width', (c) => (cw(c.i) - 2 * pad - 16) * c.f)
        .attr('y', rowH / 2 - 5).attr('height', 10).attr('rx', 2);
      cg.selectAll('text.ariMapV').data((c) => (c.max == null && !c.score && c.v !== 'held' ? [c] : [])).join('text').attr('class', 'ariMapV').attr('x', (c) => cw(c.i) / 2).attr('y', rowH / 2 + 6).attr('text-anchor', 'middle').text((c) => words[c.v]);
      cg.selectAll('text.ariMapScore').data((c) => (c.score ? [c] : [])).join('text').attr('class', 'ariMapScore').attr('x', (c) => cw(c.i) / 2).attr('y', rowH / 2 + 8).attr('text-anchor', 'middle').text((c) => c.v);

      fig.classList.add('isDrawn');
    };
    render();
    const edge = () => scroll.classList.toggle('isScrolled', scroll.scrollLeft > 2);
    scroll.addEventListener('scroll', edge, { passive: true });
    const rep = fig.dataset.ariReplaces && document.querySelector(fig.dataset.ariReplaces);
    if (rep) {
      // the table is the no-script source; once drawn, the matrix carries one label with every row's points
      rep.hidden = true;
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', `${fig.dataset.ariLabel || 'The ARI'}: ${data.rows.map((r) => `${r.name}, ${r.pts.every((v, i) => cols[i].score || v === 'held') ? `ARI score ${r.pts[cols.findIndex((c) => c.score)]}, every factor held until the full audit` : r.pts.map((v, i) => `${cols[i].score ? `ARI score ${v}` : `${cols[i].label} ${cols[i].max == null ? { lit: 'Active', dim: 'Dormant', dark: 'None' }[v] : { lit: 'full points', dim: 'part of the points', dark: 'no points' }[v]}`}`).join(', ')}`).join('; ')}.`);
    }
    if (document.fonts) document.fonts.ready.then(render);
    if ('ResizeObserver' in window) {
      let last = 0;
      new ResizeObserver(() => { const w = Math.round(host.clientWidth); if (w !== last) { last = w; render(); } }).observe(host);
    } else window.addEventListener('resize', render);
  };
  document.querySelectorAll('[data-ari-map]').forEach(drawMap);

  // share controls: copy the link, post to X, LinkedIn and Facebook
  document.querySelectorAll('[data-ari-share]').forEach((box) => {
    const url = box.dataset.url || location.href.split('#')[0];
    const text = box.dataset.text || document.title;
    const u = encodeURIComponent(url), t = encodeURIComponent(text);
    const links = { x: `https://twitter.com/intent/tweet?url=${u}&text=${t}`, linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}` };
    box.querySelectorAll('[data-net]').forEach((a) => { a.href = links[a.dataset.net]; });
    const btn = box.querySelector('[data-copy]');
    const said = box.querySelector('[data-copied]');
    if (btn) {
      btn.hidden = false;
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); } catch (_) {
          const i = document.createElement('input'); i.value = url; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove();
        }
        if (said) { said.textContent = 'Link copied'; setTimeout(() => { said.textContent = ''; }, 2400); }
      });
    }
  });
})();
