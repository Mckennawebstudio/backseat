(() => {
  const { h, shuffle, sound } = App;
  App.register({
    id: 'rather', title: 'Would You Rather', who: '2 or more', kind: 'group', blurb: 'Impossible choices. Read them out loud so everyone can play, even the driver.',
    rules: ['Just talk: read the question out loud and argue about it.', 'Guess the answer: one person picks in secret and everyone else guesses out loud. A right guess is a point. First to 5 wins.', 'The driver can guess too. Someone else holds the phone.'],
    icon: '<svg viewBox="0 0 52 52"><path d="M23.500 48V25L10 13v8H5V5h16v5h-8l13 11.500L39 10h-8V5h16v16h-5v-8L28.500 25v23z"/></svg>',
    mount(ctx) {
      let s;
      // Work through a shuffled deck that survives closing the app, so nothing repeats until all are used.
      function next() { let d = App.store.get('rather-deck', []).filter(i => i < RATHER.length); if (!d.length) d = shuffle(RATHER.map((_, i) => i)); const i = d.pop(); App.store.set('rather-deck', d); return RATHER[i]; }
      const setup = () => ctx.setup({
        options: [{ key: 'mode', label: 'How to play', choices: [['talk', 'Just talk'], ['guess', 'Guess the answer']] }], players: { min: 2, max: 10, when: o => o.mode === 'guess' },
        start(o, names) { s = { names, pts: names.map(() => 0), turn: 0 }; names.length ? seat() : talk(); }
      });
      const card = ([a, b], onpick, chosen) => [h('p', { class: 'lead', style: 'text-align:center' }, 'Would you rather…'),
        [a, b].map((t, i) => [i ? h('p', { class: 'or' }, 'or') : null, h('button', { class: 'choice' + (i ? ' b' : '') + (chosen != null && chosen !== i ? ' dim' : ''), disabled: !onpick, onclick: () => onpick(i) }, t)])];
      function talk(q = next(), c) { ctx.show(card(q, i => talk(q, i), c), h('button', { class: 'btn', onclick: () => talk() }, 'Next question'), h('button', { class: 'btn quiet', onclick: setup }, 'Change game')); }
      function seat() {
        const q = next(), name = s.names[s.turn];
        ctx.pass(name, 'Read the question out loud, then tap your answer in secret.', () => ctx.show(card(q, i => {
          ctx.show(h('div', { class: 'secret' }, h('p', { class: 'big' }, 'Locked in'), h('p', null, `Everyone else: say which one you think ${name} picked.`)), h('p', { class: 'hint' }, `${q[0]}, or ${q[1].charAt(0).toLowerCase() + q[1].slice(1)}?`),
            h('button', { class: 'btn', onclick: () => reveal(q, i, name) }, 'Show the answer'));
        })));
      }
      function reveal(q, c, name) {
        const right = new Set();
        ctx.show(h('p', { class: 'lead', style: 'text-align:center' }, `${name} would rather`), h('div', { class: 'choice' + (c ? ' b' : ''), style: 'display:grid;place-items:center;text-align:center' }, q[c]),
          h('p', { class: 'label' }, 'Who guessed right?'), h('div', { class: 'people' }, s.names.map((n, i) => i === s.turn ? null : h('button', { 'aria-pressed': 'false', onclick(e) { right.has(i) ? right.delete(i) : right.add(i); e.currentTarget.setAttribute('aria-pressed', String(right.has(i))); } }, n))),
          h('button', { class: 'btn', onclick() { right.forEach(i => s.pts[i]++); s.turn = (s.turn + 1) % s.names.length; scores(); } }, 'Next'));
      }
      function scores() {
        const top = Math.max(...s.pts), w = s.names.filter((_, i) => s.pts[i] === top);
        // Only end after everyone has had the same number of turns.
        const over = top >= 5 && s.turn === 0 && w.length === 1; if (over) sound('win');
        ctx.show(h('p', { class: 'big', style: 'text-align:center' }, over ? `${w[0]} wins` : 'Scores'), h('div', { class: 'stack' }, s.names.map((n, i) => [n, s.pts[i]]).sort((a, b) => b[1] - a[1]).map(([n, p]) => h('div', { class: 'rank' + (p === top && p ? ' first' : '') }, n, h('b', null, p)))),
          h('button', { class: 'btn', onclick() { if (over) s.pts = s.pts.map(() => 0); seat(); } }, over ? 'Play again' : 'Next question'), h('button', { class: 'btn quiet', onclick: setup }, 'Change game'));
      }
      setup();
    }
  });
})();
