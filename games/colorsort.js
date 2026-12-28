(() => {
  const { h, shuffle, sound, toast } = App;
  const CAP = 4;
  // Each colour also has its own shape, so it works for colour-blind players and in dim light.
  const BALL = [['#c3271d', '●'], ['#1d63b8', '▲'], ['#e0a50f', '■'], ['#1c7d47', '◆'], ['#7a3fb0', '★'], ['#d9581c', '✚'], ['#0f8b94', '♥'], ['#c43c86', '✖'], ['#5b4636', '☾']];
  const NAMES = ['red', 'blue', 'yellow', 'green', 'purple', 'orange', 'teal', 'pink', 'brown'];
  const top = t => t[t.length - 1];
  const run = t => { let n = 0; while (n < t.length && t[t.length - 1 - n] === top(t)) n++; return n; };
  const done = t => t.length === CAP && run(t) === CAP;
  const won = ts => ts.every(t => !t.length || done(t));
  const amount = (a, b) => !a.length || a === b || b.length >= CAP || (b.length && top(a) !== top(b)) ? 0 : Math.min(run(a), CAP - b.length);
  // Moves that change something: skip finished tubes and tipping a one-colour tube into an empty one.
  function moves(ts) {
    const out = [];
    ts.forEach((a, i) => { if (!a.length || done(a)) return;
      let empty = false;
      ts.forEach((b, j) => {
        if (!amount(a, b)) return;
        if (!b.length) { if (empty || run(a) === a.length) return; empty = true; out.unshift([i, j]); } else out.push([i, j]);
      });
    });
    return out;
  }
  const pour = (ts, i, j) => { const n = amount(ts[i], ts[j]), r = ts.map(t => t.slice()); r[j].push(...r[i].splice(r[i].length - n)); return r; };
  function solve(start, limit = 20000) {
    const seen = new Set(), stack = [[start, null]];
    while (stack.length && seen.size < limit) {
      const node = stack.pop(), ts = node[0];
      if (won(ts)) { const path = []; for (let n = node; n[1]; n = n[1]) path.unshift(n[2]); return path; }
      const key = ts.map(t => t.join('')).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      for (const [i, j] of moves(ts)) stack.push([pour(ts, i, j), node, [i, j]]);
    }
    return null;
  }
  const colors = level => Math.min(9, 3 + Math.floor((level - 1) / 2));
  function make(level) {
    const n = colors(level);
    for (;;) {
      const balls = shuffle([...Array(n * CAP)].map((_, i) => i % n));
      const ts = [...Array(n)].map((_, i) => balls.slice(i * CAP, i * CAP + CAP));
      ts.push([], []);
      if (!ts.some(done) && solve(ts)) return ts;
    }
  }
  App.register({
    id: 'sort', title: 'Color Sort', who: 'Solo', kind: 'solo', blurb: 'Sort every color into its own tube.',
    rules: ['Tap a tube to pick up its top color, then tap where it should go.', 'You can only pour onto the same color or into an empty tube.', 'Undo as much as you like. Every level can be solved.'],
    icon: '<svg viewBox="0 0 52 52"><path d="M5 6v30a9 9 0 0 0 18 0V6h-4v30a5 5 0 0 1-10 0V6zM29 6v30a9 9 0 0 0 18 0V6h-4v30a5 5 0 0 1-10 0V6z"/><circle cx="14" cy="35" r="4"/><circle cx="14" cy="25" r="4"/><circle cx="38" cy="35" r="4"/><circle cx="38" cy="25" r="4"/><circle cx="38" cy="15" r="4"/></svg>',
    _: { make, solve, pour, won, amount },
    mount(ctx) {
      let s = ctx.load(), sel = -1;
      const begin = level => { const t = make(level); s = { level, start: t, tubes: t, hist: [] }; sel = -1; draw(); };
      const tap = i => {
        if (sel < 0) { if (s.tubes[i].length && !done(s.tubes[i])) sel = i; return draw(); }
        const from = sel; sel = -1;
        if (from === i) return draw();
        if (!amount(s.tubes[from], s.tubes[i])) { if (s.tubes[i].length && !done(s.tubes[i])) sel = i; return draw(); }
        s.hist.push(s.tubes); s.tubes = pour(s.tubes, from, i); sound(done(s.tubes[i]) ? 'good' : 'tap'); draw();
        if (won(s.tubes)) {
          const next = s.level + 1, n = s.hist.length;
          const t = make(next); ctx.save({ level: next, start: t, tubes: t, hist: [] });
          sound('win');
          App.sheet(`Level ${s.level} sorted`, h('p', null, `Done in ${n} pours.`), [['Next level', () => { s = ctx.load(); draw(); }], ['All games', App.leave]]);
        } else if (!moves(s.tubes).length) toast('No useful moves left. Try undo.');
      };
      function draw() {
        if (!won(s.tubes)) ctx.save(s);
        ctx.show(h('div', { class: 'stat' }, h('span', null, 'Level ' + s.level), h('span', null, s.hist.length + ' pours')),
          h('div', { class: 'tubes' }, s.tubes.map((t, i) => h('button', {
            class: 'tube' + (i === sel ? ' sel' : '') + (done(t) ? ' done' : ''), onclick: () => tap(i),
            'aria-label': `Tube ${i + 1}: ${t.length ? t.map(c => NAMES[c]).join(', ') + ' on top' : 'empty'}`
          }, t.map(c => h('span', { class: 'ball', style: 'background:' + BALL[c][0] }, BALL[c][1] + '\uFE0E'))))),
          h('div', { class: 'row' },
            h('button', { class: 'btn', disabled: !s.hist.length, onclick() { s.tubes = s.hist.pop(); sel = -1; draw(); } }, 'Undo'),
            h('button', { class: 'btn quiet', disabled: !s.hist.length, onclick() { s.tubes = s.start; s.hist = []; sel = -1; draw(); } }, 'Start over')));
      }
      s ? draw() : begin(1);
    }
  });
})();
