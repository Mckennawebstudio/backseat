(() => {
  const { h, rnd, sound } = App;
  const f = ms => (ms / 1000).toFixed(2);
  App.register({
    id: 'timer', title: 'Timer Game', who: '2 to 12 players', kind: 'group', blurb: 'Stop the clock as close to the target as you can.',
    rules: ['Everyone gets one try at the same target time. Closest wins the round.', 'Clock showing: watch the numbers and hit it exactly.', 'Clock hidden: count in your head.', 'Try hiding it and having everyone else talk to throw you off.'],
    icon: '<svg viewBox="0 0 52 52"><path fill-rule="evenodd" d="M20 3h12v5h-3.500v3.200A18.500 18.500 0 1 1 23.500 11.200V8H20zM26 16a13.500 13.500 0 1 0 0 27 13.500 13.500 0 0 0 0-27zm-2.500 4h5v11h-5z"/></svg>',
    mount(ctx) {
      let s;
      const setup = () => ctx.setup({ options: [{ key: 'hide', label: 'Clock', choices: [[true, 'Hidden'], [false, 'Showing']] }], players: { min: 2, max: 12 },
        start(o, names) { s = { hide: o.hide, names, pts: names.map(() => 0) }; round(); } });
      const round = () => { s.target = s.hide ? 4000 + rnd(9) * 1000 : 3000 + rnd(50) * 100; s.res = []; turn(); };
      function turn() {
        const i = s.res.length, clock = h('div', { class: 'clock', role: 'timer' }, '0.00'); let t0 = 0, stopped = 0;
        const btn = h('button', { class: 'stop' }, 'Start');
        // pointerdown, not click: reacts the instant the finger lands.
        const press = e => {
          e.preventDefault();
          const now = performance.now();
          if (!t0) {
            t0 = now; stopped = now; btn.textContent = 'Stop'; btn.classList.add('run'); clock.textContent = s.hide ? '?' : '0.00';
            if (!s.hide) (function tick() { if (!ctx.alive || s.res.length > i) return; clock.textContent = f(performance.now() - t0); requestAnimationFrame(tick); })();
          } else if (now - stopped > 300 && s.res.length === i) { s.res.push(now - t0); clock.textContent = f(now - t0); after(i); }
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) press(e); });
        ctx.show(h('p', { class: 'lead', style: 'text-align:center' }, `${s.names[i]}, stop at`), h('p', { class: 'big', style: 'text-align:center' }, f(s.target) + ' sec'), clock, btn);
      }
      function after(i) {
        const d = s.res[i] - s.target, more = s.res.length < s.names.length; sound(Math.abs(d) < 250 ? 'good' : 'tap');
        ctx.show(h('p', { class: 'lead', style: 'text-align:center' }, `${s.names[i]} stopped at`), h('div', { class: 'clock' }, f(s.res[i])),
          h('p', { class: 'lead', style: 'text-align:center' }, f(s.res[i]) === f(s.target) ? 'Exactly right!' : `${f(Math.abs(d))} sec too ${d < 0 ? 'early' : 'late'}`),
          h('button', { class: 'btn', onclick: more ? turn : results }, more ? `Pass to ${s.names[i + 1]}` : 'See who won'));
      }
      function results() {
        // Compare in hundredths, the same numbers people saw on screen.
        const off = s.res.map(r => Math.abs(Math.round(+f(r) * 100) - Math.round(s.target / 10))), min = Math.min(...off), w = s.names.filter((_, i) => off[i] === min);
        off.forEach((o, i) => { if (o === min) s.pts[i]++; }); sound('win');
        ctx.show(h('p', { class: 'big', style: 'text-align:center' }, w.length > 1 ? 'It’s a tie' : `${w[0]} wins`), h('p', { class: 'hint' }, `Target was ${f(s.target)} sec`),
          h('div', { class: 'stack' }, s.names.map((n, i) => i).sort((a, b) => off[a] - off[b]).map(i => h('div', { class: 'rank' + (off[i] === min ? ' first' : '') }, h('span', null, `${s.names[i]}, ${s.pts[i]} ${s.pts[i] === 1 ? 'win' : 'wins'}`), h('b', null, f(s.res[i]))))),
          h('button', { class: 'btn', onclick: round }, 'Next round'), h('button', { class: 'btn quiet', onclick: setup }, 'Change players'));
      }
      setup();
    }
  });
})();
