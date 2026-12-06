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
    const field = data.rows.filter((r) => !r.me);
    const mine = data.rows.filter((r) => r.me);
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
      svg.selectAll('rect.ariMeBand').data(mine.length ? rows.filter((r) => r.me) : []).join('rect')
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
    const field = data.rows.filter((r) => !r.me), mine = data.rows.filter((r) => r.me);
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
      // the tracked channels follow the scored factors after a gap, and carry no points
      const nScored = cols.filter((c) => !c.tracked).length;
      const split = nScored < cols.length ? (narrow ? 14 : 18) : 0;
      const nameW = narrow ? 128 : Math.min(230, Math.round(W * 0.2));
      const colW = narrow ? 96 : Math.max(84, Math.floor((W - nameW - split) / cols.length));
      const colX = (i) => i * colW + (i >= nScored ? split : 0);
      const headH = narrow ? 92 : 84, rowH = narrow ? 54 : 52, gap = mine.length ? 26 : 0, pad = 3;
      const rows = [...field.map((r, i) => ({ ...r, y: headH + i * rowH })), ...mine.map((r, i) => ({ ...r, y: headH + (field.length + i) * rowH + gap }))];
      const H = headH + data.rows.length * rowH + gap + 4;
      const gridW = colW * cols.length + split;
      names.attr('width', nameW).attr('height', H).attr('viewBox', `0 0 ${nameW} ${H}`);
      grid.attr('width', gridW).attr('height', H).attr('viewBox', `0 0 ${gridW} ${H}`);

      // the frozen name column carries the section's own ground, so the cells pass under it cleanly
      names.selectAll('rect.ariMapNameBg').data([0]).join('rect').attr('class', 'ariMapNameBg').attr('width', nameW).attr('height', H);
      names.selectAll('text.ariMapCorner').data([0]).join('text').attr('class', 'ariMapCorner').attr('x', 0).attr('y', headH - 14).text('Agent or team');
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
      hg.selectAll('text.ariMapPts').data((c) => [c]).join('text').attr('class', 'ariMapPts').attr('x', colW / 2).attr('y', 16).attr('text-anchor', 'middle').text((c) => (c.tracked ? 'No points' : `${c.max} points`));
      hg.attr('class', (c) => `ariMapHead${c.tracked ? ' isTracked' : ''}`);
      hg.selectAll('line.ariMapPtsRule').data((c) => [c]).join('line').attr('class', 'ariMapPtsRule').attr('x1', pad + 4).attr('x2', colW - pad - 4).attr('y1', 25).attr('y2', 25);
      hg.selectAll('text.ariMapCol').data((c) => c.lines.map((t, i) => ({ t, i, n: c.lines.length }))).join('text').attr('class', 'ariMapCol')
        .attr('x', colW / 2).attr('text-anchor', 'middle').attr('y', (l) => headH - 14 - (l.n - 1 - l.i) * 15).text((l) => l.t);

      // the rule that sets John's row apart
      [names, grid].forEach((svg, k) => svg.selectAll('line.ariMapSep').data(mine.length ? [0] : []).join('line').attr('class', 'ariMapSep')
        .attr('x1', 0).attr('x2', k ? gridW : nameW).attr('y1', headH + field.length * rowH + gap / 2).attr('y2', headH + field.length * rowH + gap / 2));

      // every cell arrives as a state (lit, dim, dark); scored cells show a blurred mark, never a number
      const words = { lit: 'Active', dim: 'Dormant', dark: 'None' };
      const state = (v) => ({ lit: 'isLit', dim: 'isDim', dark: 'isDark' }[v]);
      const blurId = `${hatchId}-blur`;
      defs.selectAll('filter').data([0]).join('filter').attr('id', blurId).attr('x', '-50%').attr('y', '-100%').attr('width', '200%').attr('height', '300%')
        .selectAll('feGaussianBlur').data([0]).join('feGaussianBlur').attr('stdDeviation', 2.6);
      const rg = grid.selectAll('g.ariMapRowG').data(rows, (r) => r.name).join('g').attr('class', (r) => `ariMapRowG${r.me ? ' isMe' : ''}`).attr('transform', (r) => `translate(0,${r.y})`);
      const cg = rg.selectAll('g.ariMapCell').data((r) => r.pts.map((v, i) => ({ v, max: cols[i].max, i }))).join('g')
        .attr('class', (c) => `ariMapCell ${state(c.v)}${c.max == null ? ' isTracked' : ''}`).attr('transform', (c) => `translate(${colX(c.i)},0)`);
      cg.selectAll('rect.ariMapBox').data((c) => [c]).join('rect').attr('class', 'ariMapBox')
        .attr('x', pad).attr('y', pad).attr('width', colW - 2 * pad).attr('height', rowH - 2 * pad).attr('rx', 3)
        .style('fill', (c) => (c.v === 'dim' ? `url(#${hatchId})` : null));
      cg.selectAll('text.ariMapV').data((c) => (c.max == null ? [c] : [])).join('text').attr('class', 'ariMapV').attr('x', colW / 2).attr('y', rowH / 2 + 6).attr('text-anchor', 'middle').text((c) => words[c.v]);
      cg.selectAll('rect.ariMapBlur').data((c) => (c.max == null ? [] : [c])).join('rect').attr('class', 'ariMapBlur')
        .attr('x', (c) => colW / 2 - [11, 8, 13][c.i % 3]).attr('y', rowH / 2 - 6).attr('width', (c) => 2 * [11, 8, 13][c.i % 3]).attr('height', 12).attr('rx', 3).attr('filter', `url(#${blurId})`);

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
      row.setAttribute('aria-label', `${fig.dataset.ariLabel || 'The ARI'}: ${data.rows.map((r) => `${r.name}, ${r.pts.map((v, i) => `${cols[i].label} ${cols[i].max == null ? { lit: 'Active', dim: 'Dormant', dark: 'None' }[v] : { lit: 'full points', dim: 'part of the points', dark: 'no points' }[v]}`).join(', ')}`).join('; ')}.`);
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
