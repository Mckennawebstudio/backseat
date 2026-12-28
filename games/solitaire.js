(() => {
  const { h, shuffle, sound, toast } = App;
  const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUIT = ['♠', '♥', '♣', '♦'], SNAME = ['spades', 'hearts', 'clubs', 'diamonds'];
  const rank = c => c % 13, suit = c => Math.floor(c / 13), red = c => suit(c) % 2;
  const last = a => a[a.length - 1];
  function deal(deck = shuffle([...Array(52).keys()])) {
    deck = deck.slice();
    return { tab: [...Array(7)].map((_, i) => ({ down: deck.splice(0, i), up: deck.splice(0, 1) })), stock: deck, waste: [], found: [[], [], [], []] };
  }
  // A source is {p:'w'}, {p:'f',c} or {p:'t',c,i}; a destination is {p:'f',c} or {p:'t',c}.
  const cardsAt = (b, s) => s.p === 'w' ? b.waste.slice(-1) : s.p === 'f' ? b.found[s.c].slice(-1) : b.tab[s.c].up.slice(s.i);
  function dests(b, s) {
    const cs = cardsAt(b, s); if (!cs.length) return [];
    const c = cs[0], out = [];
    if (cs.length === 1 && s.p !== 'f' && b.found[suit(c)].length === rank(c)) out.push({ p: 'f', c: suit(c) });
    let usedEmpty = false;
    b.tab.forEach((t, i) => {
      if (s.p === 't' && s.c === i) return;
      if (!t.up.length) {
        const pointless = s.p === 't' && s.i === 0 && !b.tab[s.c].down.length;
        if (rank(c) === 12 && !usedEmpty && !pointless) { usedEmpty = true; out.push({ p: 't', c: i }); }
      } else if (rank(last(t.up)) === rank(c) + 1 && red(last(t.up)) !== red(c)) out.push({ p: 't', c: i });
    });
    return out;
  }
  function move(b, s, d) {
    const cs = s.p === 'w' ? b.waste.splice(-1) : s.p === 'f' ? b.found[s.c].splice(-1) : b.tab[s.c].up.splice(s.i);
    (d.p === 'f' ? b.found[d.c] : b.tab[d.c].up).push(...cs);
    if (s.p === 't') { const t = b.tab[s.c]; if (!t.up.length && t.down.length) t.up.push(t.down.pop()); }
  }
  function draw1(b) { if (b.stock.length) b.waste.push(b.stock.pop()); else { b.stock = b.waste.reverse(); b.waste = []; } }
  const won = b => b.found.every(f => f.length === 13);
  const canFinish = b => !won(b) && b.tab.every(t => !t.down.length);
  function finishStep(b) {
    for (const s of [{ p: 'w' }, ...b.tab.map((t, c) => ({ p: 't', c, i: t.up.length - 1 })).filter(s => s.i >= 0)]) {
      const d = dests(b, s).find(d => d.p === 'f'); if (d) return move(b, s, d);
    }
    draw1(b);
  }
  App.register({
    id: 'solitaire', title: 'Solitaire', who: 'Solo', kind: 'solo', blurb: 'Build each suit from ace to king.',
    rules: ['Tap a card and it moves by itself. If it could go to more than one place, the choices light up and you tap one.', 'Stack cards downward in alternating colors. Only a king can fill an empty column.', 'Tap the deck for a new card. Build all four suits from ace to king to win.', 'Not every deal can be won, so undo or deal again any time.'],
    icon: '<svg viewBox="0 0 52 52"><path d="M26 4C20 14 7 19 7 30c0 6 4.500 10 10 10 3 0 5.500-1 7-3-.5 5-2 8-5 11h14c-3-3-4.500-6-5-11 1.500 2 4 3 7 3 5.500 0 10-4 10-10C45 19 32 14 26 4z"/></svg>',
    _: { deal, dests, move, draw1, won, canFinish, finishStep, cardsAt },
    mount(ctx) {
      let s = ctx.load(), sel = null, auto = false;
      const fresh = () => { s = { b: deal(), hist: [], moves: 0 }; sel = null; auto = false; draw(); };
      const remember = () => { s.hist.push(JSON.stringify(s.b)); if (s.hist.length > 300) s.hist.shift(); s.moves++; };
      const go = (src, d) => { remember(); move(s.b, src, d); sel = null; sound(d.p === 'f' ? 'good' : 'tap'); draw(); check(); };
      function check() {
        if (!won(s.b)) return;
        ctx.clear(); sound('win'); auto = false;
        const wins = (ctx.best('wins') || 0) + 1, best = Math.min(ctx.best('moves') || Infinity, s.moves);
        ctx.best('wins', wins); ctx.best('moves', best);
        App.sheet('You won', h('p', null, `${s.moves} moves. Best is ${best}. Wins so far: ${wins}.`), [['Deal again', fresh], ['All games', App.leave]]);
      }
      const isDest = (p, c) => sel && sel.ds.find(d => d.p === p && d.c === c);
      function tap(src, p, c) {
        if (auto) return;
        const d = isDest(p, c); if (d) return go(sel.src, d);
        if (sel && JSON.stringify(sel.src) === JSON.stringify(src)) { sel = null; return draw(); }
        sel = null;
        if (!src) return draw();
        const ds = dests(s.b, src);
        if (!ds.length) { draw(); return toast('That card has nowhere to go'); }
        // Aces and twos always belong up top, so don't ask.
        if (ds.length === 1 || (ds[0].p === 'f' && rank(cardsAt(s.b, src)[0]) < 2)) return go(src, ds[0]);
        sel = { src, ds }; draw();
      }
      function finish() { auto = true; sel = null; remember(); (function step() { if (won(s.b)) return check(); finishStep(s.b); draw(); ctx.after(70, step); })(); }
      function draw() {
        if (!won(s.b)) ctx.save(s);
        const W = Math.min(innerWidth, 560) - 24, cw = (W - 24) / 7, ch = cw * 1.4, els = [];
        const x = i => `calc((var(--w) + 4px) * ${i})`;
        const put = (i, y, attrs, ...kids) => els.push(h('button', { ...attrs, style: `left:${x(i)};top:${y}px`, class: 'card ' + (attrs.class || '') }, ...kids));
        const face = (c, i, y, src, p, col) => put(i, y, {
          class: (red(c) ? 'red' : '') + (isDest(p, col) && src && JSON.stringify(src) === JSON.stringify(topSrc(p, col)) ? ' dest' : '') + (sel && sel.src.p === src.p && sel.src.c === src.c && (src.p !== 't' || src.i >= sel.src.i) ? ' sel' : ''),
          'aria-label': `${RANK[rank(c)]} of ${SNAME[suit(c)]}`, onclick: () => tap(src, p, col)
        }, RANK[rank(c)] + SUIT[suit(c)] + '\uFE0E', h('span', { class: 's' }, SUIT[suit(c)] + '\uFE0E'));
        const topSrc = (p, c) => p === 'f' ? { p: 'f', c } : { p: 't', c, i: s.b.tab[c].up.length - 1 };
        for (let f = 0; f < 4; f++) {
          const c = last(s.b.found[f]);
          c === undefined ? put(f, 0, { class: 'slot' + (isDest('f', f) ? ' dest' : ''), 'aria-label': 'Empty ' + SNAME[f] + ' pile', onclick: () => tap(null, 'f', f) }, SUIT[f] + '\uFE0E') : face(c, f, 0, { p: 'f', c: f }, 'f', f);
        }
        const w = last(s.b.waste);
        w === undefined ? put(5, 0, { class: 'slot', disabled: true, 'aria-label': 'No card drawn' }) : face(w, 5, 0, { p: 'w' }, 'w', 0);
        put(6, 0, { class: s.b.stock.length ? 'down' : 'slot', disabled: !s.b.stock.length && !s.b.waste.length, 'aria-label': s.b.stock.length ? `Draw a card, ${s.b.stock.length} left` : 'Turn the deck over',
          onclick() { if (auto) return; remember(); draw1(s.b); sel = null; sound(); draw(); } }, s.b.stock.length ? '' : '↻');
        const y0 = ch + 16, room = Math.max(300, innerHeight - 230 - y0);
        let bottom = 0;
        s.b.tab.forEach((t, c) => {
          let y = y0;
          const dn = Math.min(11, room / 22);
          const up = Math.min(cw * .62, (room - ch - t.down.length * dn) / Math.max(1, t.up.length - 1));
          if (!t.up.length) put(c, y, { class: 'slot' + (isDest('t', c) ? ' dest' : ''), 'aria-label': 'Empty column ' + (c + 1), onclick: () => tap(null, 't', c) });
          t.down.forEach(() => { put(c, y, { class: 'down', disabled: true, 'aria-label': 'Face-down card' }); y += dn; });
          t.up.forEach((k, i) => { face(k, c, y, { p: 't', c, i }, 't', c); y += up; });
          bottom = Math.max(bottom, y + ch);
        });
        ctx.show(h('div', { class: 'sol', style: `height:${Math.max(bottom, y0 + room * .8)}px` }, els),
          canFinish(s.b) && !auto && h('button', { class: 'btn', onclick: finish }, 'Finish for me'),
          h('div', { class: 'row' },
            h('button', { class: 'btn', disabled: !s.hist.length || auto, onclick() { s.b = JSON.parse(s.hist.pop()); s.moves++; sel = null; draw(); } }, 'Undo'),
            h('button', { class: 'btn quiet', disabled: auto, onclick() { s.moves ? App.confirm('Deal a new game?', 'This game will be lost.', 'New deal', fresh) : fresh(); } }, 'New deal')),
          h('p', { class: 'hint' }, s.moves + ' moves'));
      }
      const onresize = () => ctx.alive ? draw() : removeEventListener('resize', onresize);
      addEventListener('resize', onresize);
      s ? draw() : fresh();
    }
  });
})();
