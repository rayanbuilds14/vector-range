// Menus. Every control writes straight into VR.cfg and saves.
VR.ui = (() => {
  const $ = id => document.getElementById(id);
  const page = $('page'), nav = $('nav');
  let current = 'play', listening = null;
  const el = (tag, html, parent, cls) => { const e = document.createElement(tag); if (html != null) e.innerHTML = html; if (cls) e.className = cls; (parent || page).appendChild(e); return e; };
  const btn = (label, fn, parent) => { const b = el('button', label, parent); b.onclick = fn; return b; };
  function changed() { VR.save(); VR.audio.volumes(); VR.game.applySettings(); const p = $('preview'); if (p) VR.crosshair.draw(p, 0); }
  function row(label, obj, key, kind, a, b, step) {
    const r = el('div', `<span>${label}</span>`, page, 'row'); let i, out;
    if (kind === 'select') { i = el('select', '', r); for (const v of a) i.add(new Option(v, v)); i.value = obj[key]; }
    else { i = el('input', null, r); i.type = kind; if (kind === 'range') { i.min = a; i.max = b; i.step = step; out = el('output', obj[key], r); } if (kind === 'checkbox') i.checked = obj[key]; else i.value = obj[key]; }
    i.oninput = () => { obj[key] = kind === 'checkbox' ? i.checked : kind === 'range' ? +i.value : i.value; if (out) out.value = obj[key]; changed(); };
  }
  const start = id => () => VR.game.play(id);
  const PAGES = {
    play() {
      if (VR.game.paused) { el('h2', 'PAUSED'); const b = el('div', '', page, 'btns'); btn('RESUME', () => VR.game.resume(), b);
        btn('END SESSION', () => VR.game.quit(), b); return; }
      el('h2', 'START TRAINING');
      el('p', 'Enter the range and walk onto a coloured pad (press E), or choose a mode under Practice Modes.');
      const b = el('div', '', page, 'btns'); btn('▶ ENTER THE RANGE', start(null), b); btn('QUICK FLICK SESSION', start('flick'), b);
    },
    modes() {
      el('h2', 'PRACTICE MODES'); const g = el('div', '', page, 'cards');
      for (const [id, m] of Object.entries(VR.modes.LIST)) btn(`${m.name}<small>${m.info}</small>`, start(id), g);
      el('h2', 'TARGET OPTIONS'); const c = VR.cfg;
      row('Session length (s)', c, 'duration', 'range', 15, 180, 15);
      row('Target size', c, 'tSize', 'range', .5, 2, .1); row('Target speed', c, 'tSpeed', 'range', .25, 3, .25);
      row('Target quantity (multi/precision)', c, 'tCount', 'range', 1, 8, 1); row('Spawn frequency', c, 'tRate', 'range', .25, 3, .25);
      row('Movement pattern', c, 'tMove', 'select', ['default','static','strafe','jump','random']);
    },
    weapons() {
      const k = VR.cfg.keys, key = a => k[a].replace(/Digit|Key/, '');
      el('h2', `MAIN WEAPON · KEY ${key('primary')}`); const g = el('div', '', page, 'cards');
      for (const [id, d] of Object.entries(VR.weapons.LIST)) {
        if (d.slot) continue;
        const b = btn(`${d.name}<small>${d.type} · ${d.mag} rounds · ${Math.round(60/d.rate)} rpm · ${d.reload}s reload</small>`, () => { VR.cfg.gun = id; VR.save(); VR.weapons.equip(id); show('weapons'); }, g);
        if (VR.cfg.gun === id) b.className = 'on';
      }
      el('h2', 'ALWAYS WITH YOU').style.marginTop = '18px'; const s = el('div', '', page, 'cards'), L = VR.weapons.LIST;
      el('div', `<b>${L.pistol.name}</b><small>Sidearm · key ${key('sidearm')} · ${L.pistol.mag} rounds</small>`, s, 'card');
      el('div', `<b>${L.knife.name}</b><small>Knife · key ${key('knife')} · left click slash, right click stab · run faster</small>`, s, 'card');
      el('p', `Switch with the number keys or mouse wheel. ${key('swap')} goes back to your last weapon.`).style.margin = '14px 0';
      row('Recoil strength', VR.cfg, 'recoil', 'range', 0, 1.5, .1);
    },
    crosshair() {
      el('h2', 'CROSSHAIR'); const p = el('canvas', null); p.id = 'preview'; p.width = p.height = 110;
      const x = VR.cfg.xh, b = el('div', '', page, 'btns');
      const use = v => () => { Object.assign(VR.cfg.xh, v); changed(); show('crosshair'); };
      for (const [n, v] of Object.entries(VR.crosshair.PRESETS)) btn(n, use(v), b);
      for (const [n, v] of Object.entries(VR.cfg.presets)) btn('★ ' + n, use(v), b);
      btn('SAVE PRESET', () => { const n = 'Custom ' + (Object.keys(VR.cfg.presets).length + 1); VR.cfg.presets[n] = Object.assign({}, x); changed(); show('crosshair'); }, b);
      btn('RESET', use(VR.defaults.xh), b);
      row('Colour', x, 'color', 'color'); row('Line length', x, 'length', 'range', 0, 20, 1); row('Line thickness', x, 'thick', 'range', 1, 8, 1);
      row('Gap', x, 'gap', 'range', 0, 20, 1); row('Opacity', x, 'opacity', 'range', .1, 1, .1); row('Outer line opacity', x, 'outer', 'range', 0, 1, .1);
      row('Center dot', x, 'dot', 'checkbox'); row('Outline', x, 'outline', 'checkbox'); row('Movement error', x, 'moveErr', 'checkbox'); row('Firing error', x, 'fireErr', 'checkbox');
      VR.crosshair.draw(p, 0);
    },
    settings() {
      const c = VR.cfg;
      el('h2', 'CONTROLS'); row('Mouse sensitivity', c, 'sens', 'range', .1, 4, .05); row('Field of view', c, 'fov', 'range', 60, 110, 1);
      row('Sprint', c, 'sprintMode', 'select', ['hold','toggle']); row('Crouch', c, 'crouchMode', 'select', ['hold','toggle']);
      for (const a in c.keys) { const r = el('div', `<span>${a}</span>`, page, 'row'); btn(listening === a ? 'press a key…' : c.keys[a], () => { listening = a; show('settings'); }, r); }
      el('p', 'C also crouches. Fire and aim are the left and right mouse buttons; Esc pauses.');
      el('h2', 'AUDIO'); for (const [k, n] of [['master','Master'],['music','Music'],['weapon','Weapons'],['effects','Effects']]) row(n + ' volume', c, k, 'range', 0, 1, .05);
      el('h2', 'GRAPHICS'); row('Brightness', c, 'brightness', 'range', .5, 1.8, .1); row('Quality', c, 'quality', 'select', ['low','medium','high']);
      row('Shadows', c, 'shadows', 'select', ['off','low','high']); row('Resolution scale', c, 'scale', 'range', .5, 1, .05); row('Visual effects', c, 'effectsOn', 'checkbox');
      btn('RESET ALL SETTINGS', () => { const h = c.history, p = c.presets; Object.assign(c, JSON.parse(JSON.stringify(VR.defaults)), { history:h, presets:p }); VR.weapons.equip(c.gun); changed(); show('settings'); }, el('div', '', page, 'btns'));
    },
    stats() {
      el('h2', 'STATISTICS'); el('div', table(VR.cfg.history));
      btn('CLEAR STATISTICS', () => { VR.cfg.history = []; VR.save(); show('stats'); }, el('div', '', page, 'btns'));
    }
  };
  function table(h) {
    if (!h.length) return '<p>No sessions yet.</p>';
    return '<table><tr><th>Mode</th><th>Score</th><th>Acc</th><th>Hits/Miss</th><th>Kills</th><th>Reaction</th><th>Time</th></tr>' +
      h.map(r => `<tr><td>${r.mode}</td><td>${+r.score}</td><td>${+r.acc}%</td><td>${r.kills != null && r.mode === 'Tracking' ? '-' : +r.hits + '/' + +r.misses}</td><td>${+r.kills}</td><td>${r.react ? +r.react + ' ms' : '-'}</td><td>${+r.secs}s</td></tr>`).join('') + '</table>';
  }
  const TITLES = { play:'PLAY', modes:'PRACTICE MODES', weapons:'WEAPONS', crosshair:'CROSSHAIR', settings:'SETTINGS', stats:'STATISTICS' };
  function show(name) {
    const same = name === current, top = page.scrollTop; current = name;
    page.innerHTML = ''; PAGES[name](); page.scrollTop = same ? top : 0;
    for (const b of nav.children) b.className = b.dataset.p === name ? 'on' : '';
  }
  for (const [k, v] of Object.entries(TITLES)) { const b = btn(v, () => { listening = null; show(k); }, nav); b.dataset.p = k; }
  addEventListener('keydown', e => {
    if (!listening) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.code !== 'Escape') { const k = VR.cfg.keys, old = k[listening]; for (const a in k) if (k[a] === e.code) k[a] = old; k[listening] = e.code; VR.save(); }
    listening = null; show('settings');
  }, true);
  function menu(on) { $('menu').hidden = !on; $('hud').hidden = on; }
  function results() {
    document.exitPointerLock(); VR.game.stop(); show('stats');
  }
  return { show, menu, results, table, $ };
})();
