(() => {
  const { h, shuffle, rnd, sound } = App;
  const LEVEL = { easy: { len: 3, max: 6, tries: 8 }, medium: { len: 4, max: 6, tries: 8 }, hard: { len: 4, max: 8, tries: 9, repeat: true } };
  function score(secret, guess) {
    let exact = 0; const a = [], b = [];
    secret.forEach((d, i) => { if (d === guess[i]) exact++; else { a.push(d); b.push(guess[i]); } });
    let near = 0; for (const d of b) { const i = a.indexOf(d); if (i >= 0) { near++; a.splice(i, 1); } }
    return [exact, near];
  }
  const secretFor = L => L.repeat ? [...Array(L.len)].map(() => 1 + rnd(L.max)) : shuffle([...Array(L.max)].map((_, i) => i + 1)).slice(0, L.len);
  App.register({
    id: 'code', title: 'Crack the Code', who: 'Solo or 2 players', kind: 'both', blurb: 'Work out the hidden number from the clues.',
    rules: ['Type a guess and check it.', 'A filled dot means a digit is right and in the right place. A ring means a digit is in the code but somewhere else.', 'The dots are not in order, so they don’t tell you which digit is which.', 'With two players, each sets a code for the other. Fewest guesses wins.'],
    icon: '<svg viewBox="0 0 52 52"><path fill-rule="evenodd" d="M14 22v-7a12 12 0 0 1 24 0v7h3a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V25a3 3 0 0 1 3-3zm6 0h12v-7a6 6 0 0 0-12 0zm6 7a4 4 0 0 0-2 7.500V42h4v-5.500a4 4 0 0 0-2-7.500z"/></svg>',
    _: { score, secretFor, LEVEL },
    mount(ctx) {
      let s = ctx.load(), cur = [];
      const setup = () => { ctx.clear(); ctx.setup({
        options: [{ key: 'mode', label: 'Who’s playing', choices: [['solo', 'Just me'], ['duo', '2 players']] }, { key: 'level', label: 'Level', choices: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']] }],
        players: { min: 2, max: 2, when: o => o.mode === 'duo' },
        note: o => { const L = LEVEL[o.level]; return `${L.len} digits from 1 to ${L.max}, ${L.repeat ? 'digits can repeat' : 'no repeats'}. ${L.tries} guesses.`; },
        start(o, names) { cur = []; if (o.mode === 'solo') { s = { level: o.level, secret: secretFor(LEVEL[o.level]), g: [] }; draw(); } else { s = { level: o.level, names, round: 0, res: [] }; setCode(); } }
      }); };
      const keypad = (L, ok, label, redraw) => [
        h('div', { class: 'pad' }, [...Array(L.max)].map((_, i) => h('button', { disabled: cur.length >= L.len || (!L.repeat && cur.includes(i + 1)), onclick() { cur.push(i + 1); redraw(); } }, i + 1))),
        h('div', { class: 'row' }, h('button', { class: 'btn quiet', disabled: !cur.length, onclick() { cur.pop(); redraw(); } }, 'Erase'), h('button', { class: 'btn', disabled: cur.length < L.len, onclick: ok }, label))];
      const digits = (a, n) => [...Array(n)].map((_, i) => h('span', { class: 'dig' }, a[i] ?? ''));
      function setCode() {
        const setter = s.names[s.round], guesser = s.names[1 - s.round], L = LEVEL[s.level];
        const enter = () => ctx.show(h('p', { class: 'lead' }, `Pick a secret code for ${guesser}. Don’t let them see.`), h('div', { class: 'guess cur', style: 'justify-content:center' }, digits(cur, L.len)),
          keypad(L, () => { s.secret = cur; s.g = []; cur = []; ctx.pass(guesser, 'Your turn to crack the code.', draw); }, 'Lock it in', enter));
        cur = []; ctx.pass(setter, `Set a secret code for ${guesser}.`, enter);
      }
      function check() {
        const L = LEVEL[s.level]; s.g.push([cur, score(s.secret, cur)]); cur = [];
        const hit = s.g[s.g.length - 1][1][0] === L.len, over = hit || s.g.length >= L.tries;
        sound(hit ? 'win' : over ? 'bad' : 'tap'); draw(over);
        if (!over) return;
        ctx.clear();
        const code = s.secret.join(' '), n = s.g.length;
        if (!s.names) {
          let best = ctx.best(s.level); if (hit && (!best || n < best)) ctx.best(s.level, best = n);
          return App.sheet(hit ? 'Cracked it' : 'Out of guesses', h('p', null, `The code was ${code}. ${hit ? `You took ${n} ${n === 1 ? 'guess' : 'guesses'}.` : ''} ${best ? `Best: ${best}.` : ''}`),
            [['Play again', () => { s = { level: s.level, secret: secretFor(L), g: [] }; draw(); }], ['Change level', setup], ['All games', App.leave]]);
        }
        s.res[1 - s.round] = hit ? n : L.tries + 1;
        const say = r => r > L.tries ? 'not cracked' : `${r} ${r === 1 ? 'guess' : 'guesses'}`;
        if (!s.round) return App.sheet(hit ? 'Cracked it' : 'Out of guesses', h('p', null, `The code was ${code}. ${s.names[1]}: ${say(s.res[1])}.`), [['Swap roles', () => { s.round = 1; setCode(); }]]);
        const [a, b] = s.res;
        App.sheet(a === b ? 'It’s a tie' : `${s.names[a < b ? 0 : 1]} wins`, s.names.map((x, i) => h('div', { class: 'rank' + (s.res[i] === Math.min(a, b) ? ' first' : '') }, x, h('b', null, say(s.res[i])))),
          [['Play again', () => { s = { level: s.level, names: s.names, round: 0, res: [] }; setCode(); }], ['Change game', setup], ['All games', App.leave]]);
      }
      function draw(over) {
        const L = LEVEL[s.level]; if (!s.names && over !== true) ctx.save(s);
        ctx.show(h('div', { class: 'stat' }, h('span', null, s.names ? `${s.names[1 - s.round]} is guessing` : `Digits 1 to ${L.max}${L.repeat ? ', repeats allowed' : ''}`), h('span', null, `${L.tries - s.g.length} left`)),
          h('div', { class: 'guesses' }, s.g.map(([g, [e, n]]) => h('div', { class: 'guess' }, digits(g, L.len), h('span', { class: 'pegs', role: 'img', 'aria-label': `${e} right place, ${n} wrong place` }, [...Array(L.len)].map((_, i) => h('i', { class: 'peg ' + (i < e ? 'full' : i < e + n ? '' : 'none') }))))),
            over !== true && h('div', { class: 'guess cur' }, digits(cur, L.len))),
          h('div', { class: 'key' }, h('span', null, h('i', { class: 'peg full' }), 'right place'), h('span', null, h('i', { class: 'peg' }), 'wrong place')),
          over !== true && keypad(L, check, 'Check', draw),
          over !== true && !s.names && h('button', { class: 'btn quiet', onclick() { s.g.length ? App.confirm('Start a new game?', 'This code will be lost.', 'New game', setup) : setup(); } }, 'New game'));
      }
      s ? draw() : setup();
    }
  });
})();
