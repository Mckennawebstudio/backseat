(() => {
  const { h, rnd, pick, sound } = App;
  const C = 7, R = 6, ORDER = [3, 2, 4, 1, 5, 0, 6]; // board is C*R cells, index = col*R + row, row 0 at the bottom
  const LINES = [];
  for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]])
    if (c + 3 * dc < C && r + 3 * dr < R && r + 3 * dr >= 0) LINES.push([0, 1, 2, 3].map(k => (c + k * dc) * R + r + k * dr));
  const THRU = [...Array(C * R)].map((_, i) => LINES.filter(l => l.includes(i)));
  const row = (b, c) => { for (let r = 0; r < R; r++) if (!b[c * R + r]) return r; return -1; };
  const winAt = (b, i) => THRU[i].find(l => l.every(k => b[k] === b[i]));
  function evaluate(b, me) {
    let v = 0;
    for (const l of LINES) { let a = 0, o = 0; for (const k of l) if (b[k]) b[k] === me ? a++ : o++; if (!o) v += [0, 1, 6, 30][a]; else if (!a) v -= [0, 1, 6, 30][o]; }
    return v;
  }
  function search(b, me, depth, alpha, beta) {
    let any = false;
    for (const c of ORDER) {
      const r = row(b, c); if (r < 0) continue;
      any = true;
      const i = c * R + r; b[i] = me;
      const v = winAt(b, i) ? 10000 + depth : depth ? -search(b, 3 - me, depth - 1, -beta, -alpha) : evaluate(b, me);
      b[i] = 0;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return any ? alpha : 0;
  }
  function choose(board, me, level) {
    const b = board.slice(), cols = ORDER.filter(c => row(b, c) >= 0);
    if (level === 'easy' && Math.random() < .35) return pick(cols);
    const depth = { easy: 1, medium: 3, hard: 6 }[level];
    let best = -Infinity, bests = [];
    for (const c of cols) {
      const i = c * R + row(b, c); b[i] = me;
      const v = winAt(b, i) ? 99999 : -search(b, 3 - me, depth - 1, -Infinity, Infinity);
      b[i] = 0;
      if (v > best) { best = v; bests = [c]; } else if (v === best) bests.push(c);
    }
    return level === 'hard' ? bests[0] : pick(bests);
  }
  App.register({
    id: 'four', title: 'Four in a Row', who: 'Solo or 2 players', kind: 'both', blurb: 'Drop discs and line up four before the other side does.',
    rules: ['Tap a column to drop your disc.', 'Get four in a line, across, up or diagonal, to win.', 'Whoever went second goes first next time.'],
    icon: '<svg viewBox="0 0 52 52"><circle cx="9" cy="43" r="6"/><circle cx="20.500" cy="31.500" r="6"/><circle cx="32" cy="20" r="6"/><circle cx="43" cy="9" r="6"/><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="20.500" cy="43" r="4.500"/><circle cx="32" cy="43" r="4.500"/><circle cx="32" cy="31.500" r="4.500"/><circle cx="43" cy="43" r="4.500"/></g></svg>',
    _: { choose, row, winAt, C, R },
    mount(ctx) {
      let s = ctx.load();
      const setup = () => { ctx.clear(); ctx.setup({
        options: [{ key: 'mode', label: 'Who’s playing', choices: [['cpu', 'Me vs computer'], ['duo', '2 players']] }, { key: 'level', label: 'Computer', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], when: o => o.mode === 'cpu' }],
        players: { min: 2, max: 2, when: o => o.mode === 'duo' },
        start(o, names) { s = { cpu: o.mode === 'cpu' && o.level, names: names.length ? names : ['You', 'Computer'], score: [0, 0], first: 1 }; fresh(); }
      }); };
      const fresh = () => { s.b = Array(C * R).fill(0); s.turn = s.first; s.first = 3 - s.first; s.last = -1; next(); };
      const next = () => { draw(); if (s.cpu && s.turn === 2) ctx.after(500, () => drop(choose(s.b, 2, s.cpu))); };
      function drop(c) {
        const r = row(s.b, c); if (r < 0) return;
        const i = c * R + r; s.b[i] = s.turn; s.last = i; sound();
        const line = winAt(s.b, i), full = s.b.every(Boolean);
        if (!line && !full) { s.turn = 3 - s.turn; return next(); }
        if (line) s.score[s.turn - 1]++;
        draw(line || []); ctx.clear();
        const lost = s.cpu && s.turn === 2; sound(line && !lost ? 'win' : 'bad');
        ctx.after(900, () => App.sheet(!line ? 'It’s a draw' : s.cpu ? (lost ? 'Computer wins' : 'You win') : `${s.names[s.turn - 1]} wins`,
          h('p', null, `Score: ${s.names[0]} ${s.score[0]}, ${s.names[1]} ${s.score[1]}`), [['Play again', fresh], ['Change game', setup], ['All games', App.leave]]));
      }
      function draw(line) {
        if (!line) ctx.save(s);
        ctx.show(h('div', { class: 'turns' }, [0, 1].map(p => h('div', { class: s.turn === p + 1 ? 'on' : '', style: `--c:var(--p${p + 1})` }, h('i'), h('span', null, s.names[p]), h('b', null, s.score[p])))),
          h('div', { class: 'board4' }, [...Array(C)].map((_, c) => h('button', { class: 'col4', 'aria-label': `Column ${c + 1}, ${Math.max(0, row(s.b, c) < 0 ? 0 : R - row(s.b, c))} spaces left`, disabled: !!line || row(s.b, c) < 0 || (s.cpu && s.turn === 2), onclick: () => drop(c) },
            [...Array(R)].map((_, k) => { const i = c * R + R - 1 - k; return h('span', { class: 'hole ' + ['', 'a', 'b'][s.b[i]] + (line && line.includes(i) ? ' win' : i === s.last ? ' last' : '') }); })))),
          h('p', { class: 'hint' }, line ? '' : s.cpu && s.turn === 2 ? 'Computer is thinking' : `${s.names[s.turn - 1]}${s.names[s.turn - 1] === 'You' ? 'r turn' : '’s turn'}`),
          h('button', { class: 'btn quiet', onclick() { !line && s.b.some(Boolean) ? App.confirm('Start a new game?', 'This game will be lost.', 'New game', () => { ctx.stopTimers(); setup(); }) : (ctx.stopTimers(), setup()); } }, 'New game'));
      }
      s ? next() : setup();
    }
  });
})();
