(() => {
  const { h, rnd, sound } = App;
  const N = 20;
  const legal = (slots, n, i) => slots[i] == null && slots.every((v, j) => v == null || (j < i ? v < n : v > n));
  const open = (slots, n) => slots.map((_, i) => i).filter(i => legal(slots, n, i));
  function nextNum(slots) { let n; do n = 1 + rnd(1000); while (slots.includes(n)); return n; }
  App.register({
    id: 'twenty', title: '20 Numbers', who: 'Solo or pass around', kind: 'both', blurb: 'Fit 20 random numbers in order, without knowing what’s next.',
    rules: ['You get one number at a time, from 1 to 1000. Put it in any open slot.', 'The list must always run from smallest to largest. Once a number is placed it can’t move.', 'If a number has nowhere to go, the round is over. Your score is how many you placed.'],
    icon: '<svg viewBox="0 0 52 52"><path d="M5 6h10v7H5zM19 6h28v7H19zM5 17h10v7H5zM19 17h20v7H19zM5 28h10v7H5zM19 28h24v7H19zM5 39h10v7H5zM19 39h14v7H19z"/></svg>',
    _: { legal, open, nextNum },
    mount(ctx) {
      let s = ctx.load();
      const round = () => { s.slots = Array(N).fill(null); s.n = nextNum(s.slots); };
      const setup = () => { ctx.clear(); ctx.setup({
        options: [{ key: 'mode', label: 'Who’s playing', choices: [['solo', 'Just me'], ['many', 'Pass around']] }], players: { min: 2, max: 6, when: o => o.mode === 'many' },
        start(o, names) { s = { names, turn: 0, res: [] }; names.length ? pass() : (round(), draw()); }
      }); };
      const pass = () => { round(); ctx.pass(s.names[s.turn], 'Place as many numbers as you can.', draw); };
      function place(i) {
        s.slots[i] = s.n; const count = s.slots.filter(v => v != null).length;
        if (count === N) return over(count);
        s.n = nextNum(s.slots); sound();
        if (!open(s.slots, s.n).length) return over(count);
        draw();
      }
      function over(count) {
        draw(true); ctx.clear(); sound(count === N ? 'win' : 'bad');
        const why = count === N ? 'Every number placed. That almost never happens!' : `${s.n} had nowhere to go.`;
        if (!s.names.length) {
          const old = ctx.best('solo') || 0, best = Math.max(old, count); ctx.best('solo', best);
          return App.sheet(`${count} placed`, h('p', null, `${why} ${count > old ? 'New best!' : `Best: ${best}.`}`), [['Play again', () => { round(); draw(); }], ['Change game', setup], ['All games', App.leave]]);
        }
        s.res.push(count);
        if (++s.turn < s.names.length) return App.sheet(`${count} placed`, h('p', null, why), [['Next player', pass]]);
        const top = Math.max(...s.res), w = s.names.filter((_, i) => s.res[i] === top);
        App.sheet(w.length > 1 ? 'It’s a tie' : `${w[0]} wins`, [h('p', null, why), s.names.map((x, i) => [x, s.res[i]]).sort((a, b) => b[1] - a[1]).map(([x, r]) => h('div', { class: 'rank' + (r === top ? ' first' : '') }, x, h('b', null, r)))],
          [['Play again', () => { s = { names: s.names, turn: 0, res: [] }; pass(); }], ['Change game', setup], ['All games', App.leave]]);
      }
      function draw(over) {
        if (!s.names.length && over !== true) ctx.save(s);
        const count = s.slots.filter(v => v != null).length;
        ctx.show(h('div', { class: 'now20' }, h('span', { class: 'hint' }, s.names.length ? `${s.names[s.turn]}, place this number` : 'Place this number'), h('b', null, s.n)),
          h('div', { class: 'slots' }, s.slots.map((v, i) => { const ok = over !== true && legal(s.slots, s.n, i);
            return h('button', { class: 'slot20' + (v != null ? ' full' : ok ? ' open' : ''), disabled: !ok, onclick: () => place(i), 'aria-label': `Slot ${i + 1}, ${v ?? 'empty'}` }, h('i', null, i + 1), v ?? ''); })),
          h('p', { class: 'hint' }, `${count} of ${N} placed`),
          !s.names.length && h('button', { class: 'btn quiet', onclick() { count ? App.confirm('Start a new game?', 'This round will be lost.', 'New game', setup) : setup(); } }, 'New game'));
      }
      s ? draw() : setup();
    }
  });
})();
