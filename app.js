// Shared shell: routing, saving, setup screens, pass-the-phone, sheets.
// A game registers { id, title, who, kind, blurb, rules, icon, mount(ctx), unmount? }.
const App = (() => {
  const PRE = 'backseat:';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PRE + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { /* storage full or blocked: keep playing */ } },
    del(k) { try { localStorage.removeItem(PRE + k); } catch { } }
  };
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v; // only ever used with our own static SVG
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
    return el;
  }
  const $ = s => document.querySelector(s);
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  function shuffle(a, r = Math.random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const games = [];
  let ctx = null, cameFromHome = false, filter = store.get('filter', 'all');
  const settings = Object.assign({ theme: 'auto', sound: false }, store.get('settings', {}));

  const dark = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    document.documentElement.dataset.theme = settings.theme === 'auto' ? (dark.matches ? 'dark' : 'light') : settings.theme;
  }
  dark.addEventListener('change', applyTheme);
  applyTheme();

  let audio;
  function sound(kind = 'tap') {
    if (!settings.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const notes = { tap: [440], good: [523, 784], win: [523, 659, 784, 1047], bad: [220, 165] }[kind];
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .1;
        o.frequency.value = f; o.type = 'triangle';
        g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .17);
      });
    } catch { }
  }

  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.className = 'on';
    clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2200);
  }

  function closeSheet() { document.querySelectorAll('.scrim').forEach(s => s.remove()); $('#main').inert = $('#bar').inert = false; }
  function sheet(title, body, buttons) {
    closeSheet();
    const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
      h('h2', null, title), h('div', { class: 'sheet-body' }, body),
      h('div', { class: 'stack' }, buttons.map(([label, fn, cls], i) =>
        h('button', { class: 'btn ' + (cls ?? (i ? 'quiet' : '')), onclick() { closeSheet(); fn && fn(); } }, label))));
    $('#main').inert = $('#bar').inert = true;
    document.body.append(h('div', { class: 'scrim' }, box));
    box.focus();
  }
  const confirm = (title, text, yes, fn) => sheet(title, h('p', null, text), [[yes, fn], ['Keep playing']]);

  function seg(choices, value, onchange, label) {
    const el = h('div', { class: 'seg' + (choices.length > 4 ? ' many' : ''), role: 'group', 'aria-label': label });
    choices.forEach(([v, text]) => el.append(h('button', {
      'aria-pressed': String(v === value),
      onclick(e) { [...el.children].forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); onchange(v); }
    }, text)));
    return el;
  }

  function openSettings() {
    const keep = () => { store.set('settings', settings); applyTheme(); };
    sheet('Settings', [
      h('p', { class: 'label' }, 'Screen'),
      seg([['auto', 'Match phone'], ['light', 'Day'], ['dark', 'Night']], settings.theme, v => { settings.theme = v; keep(); }, 'Screen'),
      h('p', { class: 'label' }, 'Sound'),
      seg([[false, 'Off'], [true, 'On']], settings.sound, v => { settings.sound = v; keep(); sound('good'); }, 'Sound')
    ], [['Done'], ['Erase scores and saved games', () =>
      sheet('Erase everything?', h('p', null, 'This removes every score, saved game and player name on this phone. It can’t be undone.'),
        [['Erase', () => { Object.keys(localStorage).filter(k => k.startsWith(PRE)).forEach(k => localStorage.removeItem(k)); location.reload(); }, 'danger'], ['Keep them']])]]);
  }

  const ICON = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>'
  };

  let offline = 'saving';
  function offlineText() {
    return { saving: 'Saving games to this phone. Stay online for a moment.', ready: 'Saved to this phone. Works with no internet.',
      no: 'Not saved for offline yet. Open this page once from its https link while online.' }[offline];
  }
  function setOffline(s) { offline = s; const el = $('#offline'); if (el) { el.textContent = offlineText(); el.dataset.s = s; } }

  function home() {
    document.title = 'Backseat';
    $('#bar').replaceChildren(h('h1', { class: 'brand' }, 'Backseat'),
      h('button', { class: 'ibtn', 'aria-label': 'Settings', html: ICON.gear, onclick: openSettings }));
    const grid = h('div', { class: 'grid' });
    const draw = () => grid.replaceChildren(...games
      .filter(g => filter === 'all' || (filter === 'me' ? g.kind !== 'group' : g.kind !== 'solo'))
      .map(g => h('button', { class: 'sign ' + g.kind, onclick() { cameFromHome = true; location.hash = g.id; } },
        h('span', { class: 'glyph', html: g.icon, 'aria-hidden': 'true' }),
        h('span', { class: 'name' }, g.title),
        h('span', { class: 'who' }, store.get('save:' + g.id) ? 'Keep playing' : g.who))));
    draw();
    $('#main').replaceChildren(h('div', { class: 'home' },
      seg([['all', 'All games'], ['me', 'Just me'], ['us', 'Together']], filter, v => { filter = v; store.set('filter', v); draw(); }, 'Show'),
      grid, h('p', { id: 'offline', 'data-s': offline }, offlineText())));
  }

  function makeCtx(game) {
    const root = h('div', { class: 'game ' + game.kind, id: 'g-' + game.id });
    const timers = new Set();
    const c = {
      root, alive: true,
      show(...n) { root.replaceChildren(...n.flat(Infinity).filter(Boolean)); },
      after(ms, fn) { const t = setTimeout(() => { timers.delete(t); if (c.alive) fn(); }, ms); timers.add(t); return t; },
      stopTimers() { timers.forEach(clearTimeout); timers.clear(); },
      save: s => store.set('save:' + game.id, s),
      load: () => store.get('save:' + game.id, null),
      clear: () => store.del('save:' + game.id),
      best: (k, v) => v === undefined ? store.get(`best:${game.id}:${k}`, null) : store.set(`best:${game.id}:${k}`, v),

      // Options + player names, remembered between games.
      setup({ options = [], players, start, note }) {
        const opts = Object.assign(Object.fromEntries(options.map(o => [o.key, o.choices[0][0]])), store.get('opts:' + game.id, {}));
        options.forEach(o => { if (!o.choices.some(x => x[0] === opts[o.key])) opts[o.key] = o.choices[0][0]; });
        const names = store.get('names', ['', '', '']);
        const body = h('div', { class: 'stack' });
        const draw = () => {
          const parts = [];
          for (const o of options) {
            if (o.when && !o.when(opts)) continue;
            parts.push(h('p', { class: 'label' }, o.label), seg(o.choices, opts[o.key], v => { opts[o.key] = v; draw(); }, o.label));
          }
          const need = players && (!players.when || players.when(opts));
          let n = 0;
          if (need) {
            while (names.length < players.min) names.push('');
            n = Math.min(names.length, players.max);
            parts.push(h('p', { class: 'label' }, 'Players'));
            for (let i = 0; i < n; i++) parts.push(h('div', { class: 'pname' },
              h('input', { type: 'text', maxlength: 14, placeholder: 'Player ' + (i + 1), 'aria-label': 'Name of player ' + (i + 1), value: names[i], autocomplete: 'off', autocapitalize: 'words', oninput(e) { names[i] = e.target.value; } }),
              n > players.min && h('button', { class: 'ibtn', 'aria-label': 'Remove player ' + (i + 1), onclick() { names.splice(i, 1); draw(); } }, '×')));
            if (n < players.max) parts.push(h('button', { class: 'btn quiet', onclick() { names.push(''); draw(); } }, 'Add a player'));
          }
          parts.push(h('button', { class: 'btn', onclick() {
            store.set('opts:' + game.id, opts); if (need) store.set('names', names);
            start({ ...opts }, need ? names.slice(0, n).map((x, i) => x.trim() || 'Player ' + (i + 1)) : []);
          } }, 'Start'));
          if (note) parts.push(h('p', { class: 'hint' }, note(opts)));
          body.replaceChildren(...parts);
        };
        draw();
        c.show(h('p', { class: 'lead' }, game.blurb), body);
      },
      pass(name, why, fn) {
        c.show(h('div', { class: 'pass' }, h('p', { class: 'hint' }, 'Pass the phone to'), h('h2', null, name), h('p', null, why),
          h('button', { class: 'btn', onclick: fn }, `I’m ${name}`)));
      }
    };
    return c;
  }

  function route() {
    closeSheet();
    if (ctx) { ctx.alive = false; ctx.stopTimers(); ctx.game.unmount && ctx.game.unmount(); ctx = null; }
    scrollTo(0, 0);
    const g = games.find(x => x.id === location.hash.slice(1));
    if (!g) return home();
    document.title = g.title + ' · Backseat';
    ctx = makeCtx(g); ctx.game = g;
    $('#bar').replaceChildren(
      h('button', { class: 'ibtn', 'aria-label': 'All games', html: ICON.back, onclick: leave }),
      h('h1', null, g.title),
      h('button', { class: 'ibtn', 'aria-label': 'How to play', onclick() { sheet('How to play', g.rules.map(r => h('p', null, r)), [['Got it']]); } }, '?'));
    $('#main').replaceChildren(ctx.root);
    g.mount(ctx);
  }
  function leave() { if (cameFromHome) { cameFromHome = false; history.back(); } else location.hash = ''; }

  async function start() {
    addEventListener('hashchange', route);
    route();
    if (!('serviceWorker' in navigator)) return setOffline('no');
    try {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      setOffline('ready');
      navigator.storage && navigator.storage.persist && navigator.storage.persist();
    } catch { setOffline(navigator.serviceWorker.controller ? 'ready' : 'no'); }
  }

  return { store, h, rnd, pick, shuffle, sound, toast, sheet, confirm, seg, leave, start, games, register: g => games.push(g) };
})();
