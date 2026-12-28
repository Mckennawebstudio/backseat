(() => {
  const { h, rnd, pick, shuffle, sound } = App;
  App.register({
    id: 'imposter', title: 'Imposter', who: '3 to 12 players', kind: 'group', blurb: 'Everyone knows the secret word except the imposter. Find out who’s bluffing.',
    rules: ['Pass the phone around. Everyone secretly sees the same word, except the imposter.', 'Take turns saying one word about it. Be clear enough to look innocent, but don’t give the word away.', 'Go around once or twice, then vote. The imposter tries to blend in.', 'If the imposter gets caught, they can still steal the win by guessing the word.'],
    icon: '<svg viewBox="0 0 52 52"><path fill-rule="evenodd" d="M4 16c8-4 16-3 22 1 6-4 14-5 22-1 1 14-4 23-12 23-5 0-7-4-10-4s-5 4-10 4C8 39 3 30 4 16zm7 7c1 5 8 6 11 3-2-4-7-5-11-3zm30 0c-4-2-9-1-11 3 3 3 10 2 11-3z"/></svg>',
    mount(ctx) {
      let s;
      const setup = () => ctx.setup({
        options: [{ key: 'cat', label: 'Topic', choices: [['mix', 'Mix'], ...Object.keys(IMPOSTER_WORDS).map(k => [k, k])] },
          { key: 'n', label: 'Imposters', choices: [[1, 'One'], [2, 'Two']] }, { key: 'hint', label: 'Imposter sees the topic', choices: [[true, 'Yes'], [false, 'No']] }],
        players: { min: 3, max: 12 }, note: o => o.n === 2 ? 'Two imposters needs at least 5 players. With fewer, there will be one.' : 'Best with 4 or more.',
        start(o, names) { s = { o, names }; round(); }
      });
      function round() {
        const { o, names } = s, cat = o.cat !== 'mix' ? o.cat : pick(Object.keys(IMPOSTER_WORDS));
        // Skip words used recently, so long trips don't repeat.
        const used = App.store.get('imposter-used', []), fresh = IMPOSTER_WORDS[cat].filter(w => !used.includes(w));
        s.cat = cat; s.word = pick(fresh.length ? fresh : IMPOSTER_WORDS[cat]);
        App.store.set('imposter-used', [...used, s.word].slice(-100));
        const count = o.n === 2 && names.length >= 5 ? 2 : 1;
        s.bad = shuffle(names.map((_, i) => i)).slice(0, count); s.first = rnd(names.length);
        deal(0);
      }
      function deal(i) {
        if (i === s.names.length) return talk();
        ctx.pass(s.names[i], 'Make sure nobody else can see.', () => {
          const bad = s.bad.includes(i);
          ctx.show(h('div', { class: 'secret' }, h('p', { class: 'hint' }, bad ? 'You are the' : 'The secret word is'), h('p', { class: 'big' }, bad ? 'Imposter' : s.word),
            h('p', null, bad ? (s.o.hint ? `The topic is ${s.cat.toLowerCase()}. Blend in!` : 'Listen closely and blend in!') : 'Don’t say it out loud.')),
            h('button', { class: 'btn', onclick: () => deal(i + 1) }, 'Hide it'));
        });
      }
      function talk() {
        const chosen = new Set(), need = s.bad.length, grid = h('div', { class: 'people' }), go = h('button', { class: 'btn', disabled: true, onclick: () => reveal([...chosen]) }, 'Reveal');
        s.names.forEach((n, i) => grid.append(h('button', { 'aria-pressed': 'false', onclick(e) {
          if (chosen.has(i)) chosen.delete(i); else { if (chosen.size === need) { if (need > 1) return; chosen.clear(); [...grid.children].forEach(b => b.setAttribute('aria-pressed', 'false')); } chosen.add(i); }
          e.currentTarget.setAttribute('aria-pressed', String(chosen.has(i))); go.disabled = chosen.size !== need;
        } }, n)));
        ctx.show(h('div', { class: 'secret' }, h('p', { class: 'big' }, s.names[s.first]), h('p', null, 'goes first. Say one word about the secret word, then keep going around the car.')),
          h('p', { class: 'label' }, need > 1 ? 'Ready to vote? Pick two suspects.' : 'Ready to vote? Pick who the group suspects.'), grid, go);
      }
      function reveal(chosen) {
        const caught = s.bad.filter(i => chosen.includes(i)).length, who = s.bad.map(i => s.names[i]).join(' and ');
        sound(caught === s.bad.length ? 'win' : 'bad');
        const title = caught === s.bad.length ? 'Caught!' : caught ? 'You caught one' : 'The imposter got away';
        ctx.show(h('div', { class: 'secret' }, h('p', { class: 'hint' }, title), h('p', { class: 'big' }, who), h('p', null, s.bad.length > 1 ? 'were the imposters.' : 'was the imposter.'),
          caught ? h('p', null, 'Last chance to steal the win: guess the word out loud before you tap.') : null),
          h('button', { class: 'btn', onclick() { ctx.show(h('div', { class: 'secret' }, h('p', { class: 'hint' }, 'The word was'), h('p', { class: 'big' }, s.word)),
            h('button', { class: 'btn', onclick: round }, 'Play again'), h('button', { class: 'btn quiet', onclick: setup }, 'Change players or topic')); } }, 'Show the word'));
      }
      setup();
    }
  });
})();
