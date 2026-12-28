(() => {
  const { h, sound, toast } = App;
  const WORDS = LADDER_WORDS, COMMON = new Set(WORDS), ALL = new Set([...WORDS, ...LADDER_ACCEPT]);
  const diff = (a, b) => [...a].filter((c, i) => c !== b[i]).length;
  const nexts = w => { const out = []; for (let i = 0; i < 4; i++) for (const c of 'abcdefghijklmnopqrstuvwxyz') { const n = w.slice(0, i) + c + w.slice(i + 1); if (n !== w && COMMON.has(n)) out.push(n); } return out; };
  // Steps from `from` to every common word it can reach.
  function dist(from) { const d = new Map([[from, 0]]), q = [from]; for (const w of q) for (const n of nexts(w)) if (!d.has(n)) { d.set(n, d.get(w) + 1); q.push(n); } return d; }
  function seeded(str) { let a = 7; for (const c of str) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function make(r = Math.random) {
    for (;;) {
      const start = WORDS[Math.floor(r() * WORDS.length)], d = dist(start);
      const goals = [...d].filter(([w, n]) => n >= 4 && n <= 6 && diff(w, start) >= 3).map(x => x[0]).sort();
      if (goals.length) { const goal = goals[Math.floor(r() * goals.length)]; return { start, goal, par: d.get(goal) }; }
    }
  }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  App.register({
    id: 'ladder', title: 'Word Ladder', who: 'Solo', kind: 'solo', blurb: 'Turn one word into another, one letter at a time.',
    rules: ['Change one letter to make a new real word. Keep going until you reach the goal.', 'Tap a letter in the big word, then tap its replacement on the keyboard.', 'Letters turn green when they match the goal. There is a new daily puzzle every day, plus as many extras as you want.'],
    icon: '<svg viewBox="0 0 52 52"><path d="M12 4h5v44h-5zM35 4h5v44h-5zM16 11h20v5H16zM16 23.500h20v5H16zM16 36h20v5H16z"/></svg>',
    _: { make, seeded, dist, nexts, diff },
    mount(ctx) {
      let s = ctx.load(), pos = -1;
      const begin = daily => { const day = today(); s = { ...make(daily ? seeded('backseat' + day) : Math.random), daily: daily ? day : null, hints: 0 }; s.path = [s.start]; pos = -1; draw(); };
      const now = () => s.path[s.path.length - 1];
      function step(w) {
        s.path.push(w); pos = -1; sound(); draw();
        if (w !== s.goal) return;
        ctx.clear(); sound('win'); if (s.daily) ctx.best('daily', s.daily);
        const n = s.path.length - 1;
        App.sheet(n < s.par ? 'Shorter than our best!' : n === s.par ? 'Perfect ladder' : 'You made it', [
          h('p', null, `${n} steps${s.hints ? ` with ${s.hints} hint${s.hints > 1 ? 's' : ''}` : ''}. The shortest we know is ${s.par}.`),
          h('p', null, s.path.join(' → ').toUpperCase())], [['Another puzzle', () => begin(false)], ['All games', App.leave]]);
      }
      function key(c) {
        if (now() === s.goal) return;
        if (pos < 0) return toast('Tap a letter in the big word first');
        const w = now().slice(0, pos) + c + now().slice(pos + 1);
        if (w === now()) return;
        if (!ALL.has(w)) { sound('bad'); return toast(`${w.toUpperCase()} isn’t in the word list`); }
        step(w);
      }
      function hint() {
        const d = dist(s.goal), opts = nexts(now()).filter(w => d.has(w)).sort((a, b) => d.get(a) - d.get(b));
        if (!opts.length) return toast('No hint from here. Try undo.');
        s.hints++; step(opts[0]);
      }
      const rung = (w, cls, tap) => h('div', { class: 'rung ' + cls }, [...w].map((c, i) => h(tap ? 'button' : 'span', { class: 'lt' + (c === s.goal[i] && cls !== 'goal' ? ' hit' : '') + (tap && i === pos ? ' sel' : ''), onclick: tap && (() => { pos = i; draw(); }), 'aria-label': tap && `Letter ${i + 1}, ${c.toUpperCase()}` }, c)));
      function draw() {
        if (now() !== s.goal) ctx.save(s);
        ctx.show(h('div', { class: 'stat' }, h('span', null, s.daily ? 'Daily puzzle' : 'Extra puzzle'), h('span', null, `${s.path.length - 1} steps, best ${s.par}`)),
          h('div', { class: 'rungs' }, s.path.slice(0, -1).slice(-4).map(w => rung(w, 'old')), rung(now(), 'now', true), h('p', { class: 'hint' }, 'Goal'), rung(s.goal, 'goal')),
          h('div', { class: 'kb' }, ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map(r => h('div', null, [...r].map(c => h('button', { onclick: () => key(c) }, c))))),
          h('div', { class: 'row' },
            h('button', { class: 'btn', disabled: s.path.length < 2, onclick() { s.path.pop(); pos = -1; draw(); } }, 'Undo'),
            h('button', { class: 'btn quiet', onclick: hint }, 'Hint'),
            h('button', { class: 'btn quiet', onclick() { s.path.length > 1 ? App.confirm('Skip this puzzle?', 'You’ll get a new one.', 'New puzzle', () => begin(false)) : begin(false); } }, 'Skip')));
      }
      s && (!s.daily || s.daily === today()) ? draw() : begin(ctx.best('daily') !== today());
    }
  });
})();
