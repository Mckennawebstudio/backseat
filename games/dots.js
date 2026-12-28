(() => {
  const { h, pick, sound } = App;
  // Edges: horizontals first (row*n+col), then verticals (row*(n+1)+col). Boxes: row*n+col.
  const cache = {};
  function geo(n) {
    if (cache[n]) return cache[n];
    const H = n * (n + 1), E = 2 * H, boxes = [], edges = [...Array(E)].map(() => []);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const b = [r * n + c, (r + 1) * n + c, H + r * (n + 1) + c, H + r * (n + 1) + c + 1];
      b.forEach(e => edges[e].push(boxes.length)); boxes.push(b);
    }
    return cache[n] = { n, H, E, boxes, edges };
  }
  const missing = (g, on, b) => g.boxes[b].filter(e => !on[e]).length;
  const closes = (g, on, e) => g.edges[e].filter(b => missing(g, on, b) === 1);
  // How many boxes the other side can sweep up right after this move.
  function giveaway(g, on0, e) { const on = on0.slice(); on[e] = 1; let n = 0, m; while ((m = on.findIndex((x, i) => !x && closes(g, on, i).length)) >= 0) { n += closes(g, on, m).length; on[m] = 1; } return n; }
  // Exact endgame: best box difference for the side to move, over every subset of the remaining edges.
  function perfect(g, on, free) {
    const k = free.length, memo = new Int8Array(1 << k).fill(-128), at = new Map(free.map((e, i) => [e, i]));
    const box = g.boxes.map(b => b.reduce((m, e) => on[e] ? m : m | 1 << at.get(e), 0));
    const val = m => { if (!m) return 0; if (memo[m] !== -128) return memo[m]; let best = -127; for (let i = 0; i < k; i++) if (m >> i & 1) best = Math.max(best, play(m, i)); return memo[m] = best; };
    const play = (m, i) => { let got = 0; for (const b of g.edges[free[i]]) if ((box[b] & m) === 1 << i) got++; const v = val(m & ~(1 << i)); return got ? got + v : -v; };
    let best = -127, bests = [];
    free.forEach((e, i) => { const v = play((1 << k) - 1, i); if (v > best) { best = v; bests = [e]; } else if (v === best) bests.push(e); });
    return pick(bests);
  }
  function choose(n, on, level) {
    const g = geo(n), free = [...Array(g.E).keys()].filter(e => !on[e]);
    if (level === 'hard' && free.length <= 18) return perfect(g, on, free);
    const take = free.filter(e => closes(g, on, e).length);
    if (take.length && (level !== 'easy' || Math.random() < .7)) return pick(take);
    if (level === 'easy') return pick(free);
    const safe = free.filter(e => g.edges[e].every(b => missing(g, on, b) !== 2));
    if (safe.length) return pick(safe);
    if (level === 'medium') return pick(free);
    const cost = free.map(e => giveaway(g, on, e)), min = Math.min(...cost);
    return pick(free.filter((_, i) => cost[i] === min));
  }
  App.register({
    id: 'dots', title: 'Dots & Boxes', who: 'Solo or 2 players', kind: 'both', blurb: 'Draw lines, close boxes, grab more than the other side.',
    rules: ['Tap between two dots to draw a line.', 'Draw the fourth side of a box and it’s yours, and you go again.', 'Most boxes when the board is full wins. Try not to draw the third side of a box!'],
    icon: '<svg viewBox="0 0 52 52"><path d="M10 8.500h32v3H10zM8.500 10h3v32h-3zM24.500 10h3v16h-3zM10 24.500h16v3H10z"/><path d="M13 13h10v10H13z" opacity=".6"/><circle cx="10" cy="10" r="5"/><circle cx="26" cy="10" r="5"/><circle cx="42" cy="10" r="5"/><circle cx="10" cy="26" r="5"/><circle cx="26" cy="26" r="5"/><circle cx="42" cy="26" r="5"/><circle cx="10" cy="42" r="5"/><circle cx="26" cy="42" r="5"/><circle cx="42" cy="42" r="5"/></svg>',
    _: { geo, choose, closes },
    mount(ctx) {
      let s = ctx.load();
      const setup = () => { ctx.clear(); ctx.setup({
        options: [{ key: 'mode', label: 'Who’s playing', choices: [['cpu', 'Me vs computer'], ['duo', '2 players']] },
          { key: 'level', label: 'Computer', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], when: o => o.mode === 'cpu' },
          { key: 'n', label: 'Board', choices: [[3, 'Quick'], [5, 'Full size']] }],
        players: { min: 2, max: 2, when: o => o.mode === 'duo' },
        start(o, names) { s = { n: o.n, cpu: o.mode === 'cpu' && o.level, names: names.length ? names : ['You', 'Computer'], first: 0 }; fresh(); }
      }); };
      const fresh = () => { const g = geo(s.n); s.on = Array(g.E).fill(0); s.own = Array(g.boxes.length).fill(0); s.turn = s.first; s.first = 1 - s.first; s.last = -1; next(); };
      const next = () => { draw(); if (s.cpu && s.turn === 1) ctx.after(550, () => line(choose(s.n, s.on, s.cpu))); };
      const score = p => s.own.filter(x => x === p + 1).length;
      function line(e) {
        if (s.on[e]) return;
        const got = closes(geo(s.n), s.on, e); s.on[e] = s.turn + 1; s.last = e; got.forEach(b => s.own[b] = s.turn + 1);
        sound(got.length ? 'good' : 'tap');
        if (!got.length) s.turn = 1 - s.turn;
        if (!s.on.every(Boolean)) return next();
        draw(true); ctx.clear();
        const w = score(0) > score(1) ? 0 : 1; sound(s.cpu && w ? 'bad' : 'win');
        ctx.after(700, () => App.sheet(s.cpu ? (w ? 'Computer wins' : 'You win') : `${s.names[w]} wins`, s.names.map((x, p) => h('div', { class: 'rank' + (p === w ? ' first' : '') }, x, h('b', null, score(p)))),
          [['Play again', fresh], ['Change game', setup], ['All games', App.leave]]));
      }
      function draw(over) {
        if (!over) ctx.save(s);
        const g = geo(s.n), U = 100, n = s.n, wait = over || (s.cpu && s.turn === 1); let svg = '';
        s.own.forEach((o, b) => { if (o) svg += `<rect class="box ${'ab'[o - 1]}" x="${b % n * U}" y="${Math.floor(b / n) * U}" width="${U}" height="${U}"/>`; });
        let hits = '';
        for (let e = 0; e < g.E; e++) {
          const hz = e < g.H, r = hz ? Math.floor(e / n) : Math.floor((e - g.H) / (n + 1)), c = hz ? e % n : (e - g.H) % (n + 1), x = c * U, y = r * U;
          svg += `<line class="e ${s.on[e] ? 'ab'[s.on[e] - 1] : ''}${e === s.last ? ' last' : ''}" x1="${x}" y1="${y}" x2="${hz ? x + U : x}" y2="${hz ? y : y + U}"/>`;
          // Diamond-shaped tap areas cover the whole board, so there are no dead spots between lines.
          if (!s.on[e] && !wait) hits += `<polygon class="hit" data-e="${e}" role="button" aria-label="${hz ? 'Across' : 'Down'} line, row ${r + 1}, column ${c + 1}" points="${hz ? `${x},${y} ${x + 50},${y - 50} ${x + U},${y} ${x + 50},${y + 50}` : `${x},${y} ${x + 50},${y + 50} ${x},${y + U} ${x - 50},${y + 50}`}"/>`;
        }
        for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) svg += `<circle cx="${c * U}" cy="${r * U}" r="${n > 3 ? 11 : 9}"/>`;
        const board = h('div', { html: `<svg class="dots" viewBox="-50 -50 ${n * U + 100} ${n * U + 100}">${svg}${hits}</svg>`, onclick(ev) { const e = ev.target.dataset.e; if (e != null) line(+e); } });
        ctx.show(h('div', { class: 'turns' }, [0, 1].map(p => h('div', { class: s.turn === p && !over ? 'on' : '', style: `--c:var(--p${p + 1})` }, h('i'), h('span', null, s.names[p]), h('b', null, score(p))))), board,
          h('button', { class: 'btn quiet', onclick() { const go = () => { ctx.stopTimers(); setup(); }; !over && s.on.some(Boolean) ? App.confirm('Start a new game?', 'This game will be lost.', 'New game', go) : go(); } }, 'New game'));
      }
      s ? next() : setup();
    }
  });
})();
