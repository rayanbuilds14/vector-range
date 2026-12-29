// Menus: home, game modes, weapons, crosshair, statistics, settings, pause and results.
// Every control writes straight into VR.cfg and saves. Screens are functions in PAGES; open one with show(name).
VR.ui = (() => {
  const $ = id => document.getElementById(id);
  const page = $('page'), nav = $('nav'), menuBox = $('menu');
  let current = '', tab = 'controls', listening = null, played = null, last = null, shownAt = 0;

  // ---- small building blocks ----
  const el = (tag, html, parent, cls) => { const e = document.createElement(tag); if (html != null) e.innerHTML = html; if (cls) e.className = cls; (parent || page).appendChild(e); return e; };
  const btn = (label, fn, parent, cls = 'b') => { const b = el('button', label, parent, cls); b.type = 'button'; b.onclick = fn; return b; };
  // destructive buttons ask for a second click
  function sureBtn(label, fn, parent) {
    const b = btn(label, () => { if (b.classList.contains('sure')) return fn(); b.classList.add('sure'); b.textContent = 'CLICK AGAIN TO CONFIRM'; }, parent, 'b warn');
    b.onblur = () => { b.classList.remove('sure'); b.textContent = label; };
  }
  const panel = (label, parent) => { const p = el('section', '', parent, 'panel'); if (label) el('h2', label, p, 'label'); return p; };
  const heading = (title, sub, parent) => { el('h2', title, parent, 'title'); el('p', sub, parent, 'sub'); };
  const tile = (value, label, parent, color) => { const t = el('div', `<b>${value}</b>${label}`, parent, 'tile'); if (color) t.style.setProperty('--c', color); };
  function changed() { VR.save(); VR.audio.volumes(); VR.game.applySettings(); const p = $('preview'); if (p) VR.crosshair.draw(p, 0); }
  const percent = v => Math.round(v * 100) + '%', seconds = v => v + ' s', times = v => v + '×';
  function row(parent, label, obj, key, kind, a, b, step, show = v => v, typed) {
    const r = el('label', `<span>${label}</span>`, parent, 'row'), box = el('span', '', r, 'ctl'); let i, out;
    if (kind === 'select') { i = el('select', '', box); for (const v of a) i.add(new Option(v[0].toUpperCase() + v.slice(1), v)); i.value = obj[key]; }
    else {
      i = document.createElement('input'); i.type = kind;
      if (kind === 'range') { i.min = a; i.max = b; i.step = step; out = document.createElement(typed ? 'input' : 'output'); if (typed) typeIn(out, i, label, obj, key, typed); else out.textContent = show(obj[key]); }
      if (kind === 'checkbox') i.checked = obj[key]; else i.value = obj[key];
      box.append(i); if (out) box.append(out);
    }
    i.oninput = () => { obj[key] = kind === 'checkbox' ? i.checked : kind === 'range' ? +i.value : i.value; if (typed) out.value = obj[key]; else if (out) out.textContent = show(obj[key]); changed(); };
  }
  // number box beside a slider: takes exact values, also outside the slider's own range
  function typeIn(box, slider, label, obj, key, [min, max]) {
    box.type = 'text'; box.inputMode = 'decimal'; box.className = 'num'; box.maxLength = 6; box.value = obj[key]; box.setAttribute('aria-label', label + ', type a number');
    box.onfocus = () => box.select();
    box.onkeydown = e => { if (e.key === 'Enter') box.blur(); };
    box.onchange = () => {
      const v = parseFloat(box.value.replace(',', '.'));
      if (v > 0) { obj[key] = Math.round(Math.min(max, Math.max(min, v)) * 1000) / 1000; slider.value = obj[key]; changed(); }
      box.value = obj[key];
    };
  }

  // ---- keys ----
  const ACTIONS = { forward:'Move forward', back:'Move back', left:'Move left', right:'Move right', sprint:'Sprint', crouch:'Crouch', jump:'Jump', reload:'Reload', score:'Scoreboard', primary:'Main weapon', sidearm:'Sidearm', knife:'Knife', swap:'Last weapon' };
  const keyName = a => VR.cfg.keys[a].replace(/^(Digit|Key)/, '').replace(/^(Shift|Control|Alt|Meta)(Left|Right)$/, (_, k, side) => side + ' ' + (k === 'Control' ? 'Ctrl' : k)).replace(/^Arrow(.+)/, '$1 arrow');

  // ---- game modes ----
  // Menu text and artwork. Names, descriptions and rules come from VR.modes.LIST; free range has no entry there.
  const dot = (x, y, r, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" opacity="${o}"/><circle cx="${x}" cy="${y}" r="${r + 5}" fill="none" stroke="currentColor" opacity="${o * .45}"/>`;
  const line = (d, extra = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" ${extra}/>`;
  const cross = (x, y) => `<path d="M${x - 13} ${y}h8M${x + 5} ${y}h8M${x} ${y - 13}v8M${x} ${y + 5}v8" stroke="#fff" stroke-width="2"/>`;
  const EXTRA = {
    flick:    { trains:'fast, accurate flicks', art:dot(52, 66, 7, .35) + dot(118, 28, 7, .5) + line('M60 61L108 33M128 31L190 58', 'stroke-dasharray="5 5" opacity=".7"') + dot(200, 62, 11) + cross(200, 62) },
    tracking: { trains:'smooth aim on a moving target', art:line('M20 62C60 10 90 10 120 48S190 88 222 34', 'stroke-dasharray="3 6" opacity=".7"') + dot(120, 48, 13) + cross(120, 48) },
    reaction: { trains:'reaction time', art:line('M14 50H88L98 22L112 78L122 50H150') + dot(182, 50, 14) + '<circle cx="182" cy="50" r="27" fill="none" stroke="currentColor" opacity=".3"/><circle cx="182" cy="50" r="36" fill="none" stroke="currentColor" opacity=".15"/>' },
    precision:{ trains:'small, careful corrections', art:'<circle cx="120" cy="50" r="38" fill="none" stroke="currentColor" opacity=".35"/><circle cx="120" cy="50" r="22" fill="none" stroke="currentColor" opacity=".6"/>' + line('M64 50h42M134 50h42M120 4v32M120 64v32', 'opacity=".5"') + '<circle cx="120" cy="50" r="4" fill="currentColor"/>' + dot(206, 30, 3, .6) },
    multi:    { trains:'target switching and awareness', art:dot(40, 62, 13) + dot(88, 30, 8, .75) + dot(128, 66, 10, .9) + dot(170, 32, 6, .6) + dot(208, 58, 11) + line('M56 57L78 36M97 36L118 58M139 60L163 37M177 37L194 51', 'opacity=".4"') },
    npc:      { trains:'headshots on robots that walk and crouch', art:'<path d="M72 100C74 76 92 70 108 67V58H132V67C148 70 166 76 168 100Z" fill="currentColor" opacity=".35"/><circle cx="120" cy="40" r="21" fill="currentColor" opacity=".75"/><path d="M97 38A23 23 0 0 1 143 38Z" fill="currentColor"/>' + cross(120, 42) }
  };
  const RANGE = { name:'Free Range', info:'No timer and no score. Warm up, move around and try guns.', trains:'anything you like, at your own pace',
    art:line('M10 92L96 40M230 92L144 40M75 92L108 40M165 92L132 40M96 40H144M66 58H174M36 76H204', 'opacity=".5"') + dot(104, 26, 5, .7) + dot(140, 20, 5, .7) + dot(122, 30, 7) };
  const modeIds = () => [...Object.keys(VR.modes.LIST), 'range'];
  function info(id) {
    const m = VR.modes.LIST[id]; if (!m) return Object.assign({ color:'#dfe7ff' }, RANGE);
    return Object.assign({ color:'#' + m.t.color.toString(16).padStart(6, '0'), trains:'your aim', art:dot(120, 50, 14) }, EXTRA[id], { name:m.name, info:m.info });
  }
  const chosen = () => modeIds().includes(VR.cfg.mode) ? VR.cfg.mode : VR.defaults.mode;
  const idOf = name => Object.keys(VR.modes.LIST).find(k => VR.modes.LIST[k].name === name);
  const play = id => VR.game.play(id === 'range' ? null : id);
  // the history only keeps 50 sessions, so the best scores are stored separately as well
  function best(id, history = VR.cfg.history) {
    const m = VR.modes.LIST[id]; if (!m) return null;
    const all = history.filter(r => r.mode === m.name).map(r => +r.score); if (id in VR.cfg.best) all.push(+VR.cfg.best[id]);
    return all.length ? Math.max(...all) : null;
  }
  const points = v => v == null ? 'Not played yet' : v.toLocaleString('en-US');
  const bestText = id => id === 'range' ? 'No scoring' : points(best(id));

  // ---- screens ----
  const PAGES = {
    home() {
      const id = chosen(), m = info(id), k = VR.cfg.keys, L = VR.weapons.LIST;
      const box = el('div', '', page, 'home'), hero = el('div', '', box, 'hero');
      el('div', 'SELECTED MODE', hero, 'label'); el('h2', m.name, hero, 'title'); el('p', m.info, hero);
      el('div', id === 'range' ? '<span>No time limit</span>' : `<span>Best score <b>${bestText(id)}</b></span><span>Session <b>${VR.cfg.duration} s</b></span>`, hero, 'facts');
      const b = el('div', '', hero, 'btns'); btn('PLAY', () => play(id), b, 'b main big'); btn('CHANGE MODE', () => show('modes'), b, 'b wide');
      const load = el('section', '', box, 'load'); el('h2', 'LOADOUT', load, 'label');
      const slot = (gun, key, cls) => btn(`<span class="key">${keyName(key)}</span><b>${L[gun].name}</b><small>${L[gun].type}</small><img src="img/${gun}.png" alt="">`, () => show('weapons'), load, 'slot ' + cls);
      slot(VR.weapons.idIn('primary'), 'primary', 'full'); slot('pistol', 'sidearm', ''); slot('knife', 'knife', '');
    },
    pause() {
      const M = VR.modes, st = M.stats, id = M.active || 'range', m = info(id), box = el('div', '', page, 'narrow');
      heading('PAUSED', m.name + (M.active ? ` · ${Math.ceil(M.left)} s left` : ''), box);
      const b = el('div', '', box, 'btns'); btn('RESUME', () => VR.game.resume(), b, 'b main wide'); btn('RESTART', () => play(id), b, 'b wide');
      btn(M.active ? 'END SESSION' : 'LEAVE THE RANGE', () => { played = M.active; VR.game.quit(); }, b, 'b warn wide');
      const t = el('div', '', box, 'tiles'); tile(Math.round(st.score).toLocaleString('en-US'), 'Score', t); tile(Math.round(M.accuracy(st)) + '%', 'Accuracy', t);
      tile(st.kills, id === 'tracking' ? 'Targets broken' : 'Targets hit', t);
      if (id !== 'tracking') { tile(M.avg(st.reacts) ? M.avg(st.reacts) + ' ms' : '-', 'Avg reaction', t); }
      el('p', `Esc also resumes. You can change weapons, crosshair and settings from the bar above and come back.${M.active ? ' End session shows your results.' : ''}`, box, 'note');
    },
    modes() {
      const box = el('div', '', page, 'wrap'); heading('GAME MODES', 'Pick what you want to train, or teleport straight there.', box);
      const g = el('div', '', box, 'modes'), cards = {};
      const bar = el('div', '', page, 'startbar'), who = el('div', '', bar, 'who');
      btn('SESSION OPTIONS', () => { tab = 'training'; show('settings'); }, bar); const go = btn('', () => play(chosen()), bar, 'b main wide');
      const teleport = id => 'TELEPORT TO ' + info(id).name.toUpperCase();
      const mark = () => {
        const id = chosen(), m = info(id);
        for (const k in cards) { cards[k].classList.toggle('on', k === id); cards[k].setAttribute('aria-pressed', k === id); }
        who.innerHTML = `<b>${m.name}</b><small>${id === 'range' ? 'No time limit' : VR.cfg.duration + ' second session'}${VR.game.paused ? ' · replaces the paused session without saving it' : ''}</small>`;
        go.textContent = teleport(id);
      };
      for (const id of modeIds()) {
        const m = info(id), cell = el('div', '', g, 'cell');
        cards[id] = btn(`<svg viewBox="0 0 240 100" aria-hidden="true">${m.art}</svg><span class="tick">SELECTED</span><span class="in"><span class="name">${m.name}</span><span>${m.info}</span><span class="trains"><b>Trains</b> ${m.trains}</span><span class="best"><span>Best score</span><b>${bestText(id)}</b></span></span>`,
          () => { VR.cfg.mode = id; VR.save(); mark(); }, cell, 'mode');
        btn(teleport(id), () => { VR.cfg.mode = id; VR.save(); play(id); }, cell, 'tele'); cell.style.setProperty('--c', m.color);
      }
      mark();
    },
    weapons() {
      const L = VR.weapons.LIST, box = el('div', '', page, 'wrap');
      heading('WEAPONS', `Choose your main weapon (key ${keyName('primary')}). The sidearm and knife are always with you.`, box);
      const g = el('div', '', box, 'guns'), pic = id => `<img src="img/${id}.png" alt=""><b>${L[id].name}</b>`;
      for (const [id, d] of Object.entries(L)) {
        if (d.slot) continue;
        const b = btn(`${pic(id)}<small>${d.type} · ${d.mag} rounds · ${Math.round(60 / d.rate)} rpm · ${d.reload} s reload</small><span class="tick">EQUIPPED</span>`, () => { VR.cfg.gun = id; VR.save(); VR.weapons.equip(id); show('weapons'); }, g, 'gun');
        b.classList.toggle('on', VR.cfg.gun === id); b.setAttribute('aria-pressed', VR.cfg.gun === id);
      }
      const two = el('div', '', box, 'two foot');
      const s = panel('ALWAYS WITH YOU', two), c = el('div', '', s, 'load');
      el('div', `${pic('pistol')}<small>Sidearm · ${L.pistol.mag} rounds</small><span class="key">${keyName('sidearm')}</span>`, c, 'gun');
      el('div', `${pic('knife')}<small>Left slash, right stab, run faster</small><span class="key">${keyName('knife')}</span>`, c, 'gun');
      const h = panel('HANDLING', two); row(h, 'Recoil strength', VR.cfg, 'recoil', 'range', 0, 1.5, .1, percent);
      el('p', `0% turns recoil off. Switch weapons with the number keys or the mouse wheel; ${keyName('swap')} goes back to your last weapon.`, h, 'note');
    },
    crosshair() { const box = el('div', '', page, 'wrap'); heading('CROSSHAIR', 'Changes are saved right away.', box); crosshair(box); },
    stats() {
      const box = el('div', '', page, 'wrap'), h = VR.cfg.history; heading('STATISTICS', 'Best score per mode, and your last 50 sessions.', box);
      const t = el('div', '', box, 'tiles'); for (const id in VR.modes.LIST) { const v = best(id); tile(v == null ? '-' : points(v), info(id).name, t, info(id).color); }
      el('div', table(h), panel('RECENT SESSIONS', box), 'scroll');
      if (h.length || Object.keys(VR.cfg.best).length) sureBtn('CLEAR STATISTICS', () => { VR.cfg.history = []; VR.cfg.best = {}; VR.save(); show('stats'); }, el('div', '', box, 'btns foot'));
    },
    credits() {
      const box = el('div', '', page, 'wrap'); heading('CREDITS', 'Thank you to everyone whose work is in this game.', box);
      for (const g of VR.credits) {
        const p = panel(g.title, box);
        for (const i of g.items) {
          const r = el('div', '', p, 'row'), name = el('span', '', r); if (!i.url) { el(i.bold ? 'b' : 'span', i.what, name); continue; }
          const a = el('a', i.what, name); a.href = i.url; a.target = '_blank'; a.rel = 'noopener';
          el('span', ` by ${i.who}`, name); el('span', i.licence, r, 'licence');
        }
        if (!g.items.length) el('p', g.empty, p, 'note');
      }
    },
    settings() {
      const box = el('div', '', page, 'wrap'); heading('SETTINGS', 'Changes are saved right away.', box);
      const t = el('div', '', box, 'tabs');
      for (const k in TABS) { const b = btn(k.toUpperCase(), () => { listening = null; tab = k; show('settings'); page.scrollTop = 0; }, t); b.classList.toggle('on', k === tab); b.setAttribute('aria-pressed', k === tab); }
      TABS[tab](box);
      sureBtn('RESET ALL SETTINGS', () => {
        const c = VR.cfg, { history, presets, best } = c; Object.assign(c, JSON.parse(JSON.stringify(VR.defaults)), { history, presets, best });
        listening = null; VR.weapons.equip(c.gun); changed(); show('settings');
      }, el('div', '', box, 'btns foot'));
    },
    results() {
      const { st, id, saved, before } = last, m = info(id), score = Math.round(st.score), box = el('div', '', page, 'narrow');
      el('div', 'SESSION COMPLETE', box, 'label'); el('h2', m.name, box, 'title');
      const s = el('div', `<b>${score.toLocaleString('en-US')}</b>`, box, 'score');
      if (!saved) el('span', 'Too short to save', s); else if (score > 0 && (before == null || score > before)) { el('span', 'NEW BEST', s, 'new'); if (before != null) el('span', `Previous best ${points(before)}`, s); } else el('span', `Best score ${points(Math.max(before || 0, score))}`, s);
      const t = el('div', '', box, 'tiles'); tile(Math.round(VR.modes.accuracy(st)) + '%', id === 'tracking' ? 'Time on target' : 'Accuracy', t);
      tile(st.kills, id === 'tracking' ? 'Targets broken' : id === 'npc' ? 'NPCs dropped' : 'Targets hit', t);
      if (id === 'tracking') tile((st.longest || 0).toFixed(1) + ' s', 'Longest streak', t);
      else { const r = VR.modes.avg(st.reacts); tile(Math.max(0, st.shots - st.hits), 'Missed shots', t); id === 'npc' ? tile(st.heads, 'Headshots', t) : tile(st.escaped, 'Escaped', t); tile(r ? r + ' ms' : '-', 'Avg reaction', t); }
      tile(Math.round(st.time) + ' s', 'Time', t);
      const b = el('div', '', box, 'btns'); btn('PLAY AGAIN', () => play(id), b, 'b main wide'); btn('CHANGE MODE', () => show('modes'), b, 'b wide'); btn('HOME', () => show('home'), b, 'b wide');
      const same = VR.cfg.history.filter(r => r.mode === m.name).slice(0, 5);
      if (same.length > 1) el('div', table(same), panel(`LATEST ${m.name.toUpperCase()} SESSIONS`, el('div', '', box, 'foot')), 'scroll');
    }
  };

  // ---- settings tabs ----
  function crosshair(box) {
    const x = VR.cfg.xh, two = el('div', '', box, 'two'), left = panel('PREVIEW', two), right = panel('SHAPE', two);
    const p = el('canvas', null, el('div', '', left, 'shade')); p.id = 'preview'; p.width = p.height = 160;
    const use = v => () => { Object.assign(VR.cfg.xh, v); changed(); show(current); };
    el('h2', 'PRESETS', left, 'label'); const b = el('div', '', left, 'btns');
    for (const [n, v] of Object.entries(VR.crosshair.PRESETS)) btn(n, use(v), b);
    for (const [n, v] of Object.entries(VR.cfg.presets)) btn('★ ' + n, use(v), b);
    const c = el('div', '', left, 'btns foot'); btn('SAVE AS PRESET', () => { const n = 'Custom ' + (Object.keys(VR.cfg.presets).length + 1); VR.cfg.presets[n] = Object.assign({}, x); changed(); show(current); }, c); btn('RESET CROSSHAIR', use(VR.defaults.xh), c);
    row(right, 'Colour', x, 'color', 'color'); row(right, 'Line length', x, 'length', 'range', 0, 20, 1); row(right, 'Line thickness', x, 'thick', 'range', 1, 8, 1);
    row(right, 'Gap', x, 'gap', 'range', 0, 20, 1); row(right, 'Opacity', x, 'opacity', 'range', .1, 1, .1, percent); row(right, 'Outer line opacity', x, 'outer', 'range', 0, 1, .1, percent);
    row(right, 'Centre dot', x, 'dot', 'checkbox'); row(right, 'Outline', x, 'outline', 'checkbox'); row(right, 'Movement error', x, 'moveErr', 'checkbox'); row(right, 'Firing error', x, 'fireErr', 'checkbox');
    VR.crosshair.draw(p, 0);
  }
  const TABS = {
    controls(box) {
      const c = VR.cfg, two = el('div', '', box, 'two'), left = panel('MOUSE AND MOVEMENT', two), right = panel('KEY BINDINGS', two);
      row(left, 'Mouse sensitivity', c, 'sens', 'range', .1, 4, .05, undefined, [.01, 20]);
      row(left, 'Aim down sights sensitivity', c, 'adsSens', 'range', .1, 3, .05, undefined, [.01, 10]); row(left, 'Scope sensitivity (sniper)', c, 'scopeSens', 'range', .1, 3, .05, undefined, [.01, 10]);
      row(left, 'Sprint', c, 'sprintMode', 'select', ['hold','toggle']); row(left, 'Crouch', c, 'crouchMode', 'select', ['hold','toggle']); row(left, 'Aim / scope (right click)', c, 'aimMode', 'select', ['toggle','hold']);
      el('p', 'The aim and scope settings multiply your mouse sensitivity while you aim, so 1 is the normal feel. Drag a slider, or click its number and type your own.', left, 'note');
      el('p', 'C also crouches. Fire and aim are the left and right mouse buttons. Esc pauses.', left, 'note');
      el('p', 'To change a key, click it and press the new one. Esc cancels. If the key is already used, the two swap.', left, 'note');
      for (const a in c.keys) {
        const r = el('div', `<span>${ACTIONS[a] || a}</span>`, right, 'row'), on = listening === a;
        const b = btn(on ? 'Press a key…' : keyName(a), () => { listening = a; show('settings'); }, r, on ? 'bind on' : 'bind'); b.setAttribute('aria-label', `${ACTIONS[a] || a}: ${b.textContent}`);
      }
    },
    crosshair,
    video(box) {
      const c = VR.cfg, p = panel('VIDEO', el('div', '', box, 'narrow'));
      row(p, 'Field of view', c, 'fov', 'range', 60, 110, 1, v => v + '°'); row(p, 'Brightness', c, 'brightness', 'range', .5, 1.8, .1, percent);
    },
    graphics(box) {
      const c = VR.cfg, two = el('div', '', box, 'two'), p = panel('GRAPHICS QUALITY', two), q = panel('EFFECTS', two), marks = {};
      const line = el('div', '', p, 'btns presets');
      for (const k in VR.graphics) marks[k] = btn(k.toUpperCase(), () => { Object.assign(c, VR.graphics[k]); changed(); show('settings'); }, line);
      const mark = () => { for (const k in marks) { const on = Object.keys(VR.graphics[k]).every(n => c[n] === VR.graphics[k][n]); marks[k].classList.toggle('on', on); marks[k].setAttribute('aria-pressed', on); } };
      row(p, 'Sharpness', c, 'quality', 'select', ['low','medium','high']); row(p, 'Resolution scale', c, 'scale', 'range', .5, 1, .05, percent);
      row(p, 'Shadows', c, 'shadows', 'select', ['off','low','high']);
      row(q, 'PBR textures', c, 'pbr', 'checkbox'); row(q, 'Bloom (glow around lights)', c, 'glow', 'checkbox'); row(q, 'Reflections on floor and guns (need PBR)', c, 'reflect', 'checkbox');
      row(q, 'Light beams', c, 'beams', 'checkbox'); row(q, 'Raised bricks and rubble', c, 'detail', 'checkbox'); row(q, 'Muzzle flash and sparks', c, 'effectsOn', 'checkbox');
      el('p', 'Low, medium and high set everything below and beside them, except the resolution scale and the muzzle flash. You can still change each one on its own.', p, 'note');
      el('p', 'If the game feels slow, pick a lower quality. Turning PBR textures off makes the hall look flat but runs the fastest.', p, 'note');
      box.addEventListener('input', mark); box.addEventListener('change', mark); mark();
    },
    audio(box) {
      const p = panel('VOLUME', el('div', '', box, 'narrow'));
      for (const [k, n] of [['master','Master'],['music','Music'],['weapon','Weapons'],['effects','Effects']]) row(p, n, VR.cfg, k, 'range', 0, 1, .05, percent);
    },
    training(box) {
      const c = VR.cfg, p = panel('SESSIONS AND TARGETS', el('div', '', box, 'narrow'));
      row(p, 'Session length', c, 'duration', 'range', 15, 180, 15, seconds); row(p, 'Target size', c, 'tSize', 'range', .5, 2, .1, times); row(p, 'Target speed', c, 'tSpeed', 'range', .25, 3, .25, times);
      row(p, 'Target quantity (Multi-Target and Precision)', c, 'tCount', 'range', 1, 8, 1); row(p, 'Spawn frequency', c, 'tRate', 'range', .25, 3, .25, times);
      row(p, 'Movement pattern', c, 'tMove', 'select', ['default','static','strafe','jump','random']);
    }
  };
  function table(h) {
    if (!h.length) return '<p>No sessions yet.</p>';
    return '<table><tr><th>Mode</th><th>Score</th><th>Acc</th><th>Hits/Miss</th><th>Kills</th><th>Reaction</th><th>Time</th></tr>' +
      h.map(r => `<tr><td>${r.mode}</td><td>${+r.score}</td><td>${+r.acc}%</td><td>${r.kills != null && r.mode === 'Tracking' ? '-' : +r.hits + '/' + +r.misses}</td><td>${+r.kills}</td><td>${r.react ? +r.react + ' ms' : '-'}</td><td>${+r.secs}s</td></tr>`).join('') + '</table>';
  }

  // ---- navigation ----
  const TITLES = { home:'HOME', modes:'MODES', weapons:'WEAPONS', crosshair:'CROSSHAIR', stats:'STATISTICS', settings:'SETTINGS', credits:'CREDITS' };
  const focusable = () => [...page.querySelectorAll('button,input,select')];
  function show(name) {
    // the game loop asks for 'play': the pause screen during a session, otherwise home
    if (name === 'play' || name === 'home') name = VR.game.paused ? 'pause' : 'home';
    const same = name === current, top = page.scrollTop, focus = same ? focusable().indexOf(document.activeElement) : -1; current = name;
    menuBox.dataset.view = name; page.className = name === 'modes' ? 'bars' : ''; page.innerHTML = '';
    PAGES[name](); page.scrollTop = same ? top : 0;
    for (const b of nav.children) { const on = b.dataset.p === (name === 'pause' ? 'home' : name); b.className = on ? 'on' : ''; if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    nav.firstChild.textContent = VR.game.paused ? 'PAUSED' : 'HOME';
    $('live').innerHTML = ''; if (VR.game.paused && name !== 'pause') btn('RESUME', () => VR.game.resume(), $('live'), 'b main');
    if (focus >= 0) { const f = focusable()[focus]; if (f) f.focus({ preventScroll:true }); }
    if (!same) { void page.offsetWidth; page.classList.add('enter'); if (!nav.contains(document.activeElement)) page.focus({ preventScroll:true }); }
  }
  for (const [k, v] of Object.entries(TITLES)) { const b = btn(v, () => { listening = null; show(k); }, nav, ''); b.dataset.p = k; }
  addEventListener('keydown', e => {
    if (!listening) { if (e.code === 'Escape' && !menuBox.hidden && !VR.game.playing && current !== 'home') show('home'); return; }
    e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
    if (e.code !== 'Escape') { const k = VR.cfg.keys, old = k[listening]; for (const a in k) if (k[a] === e.code) k[a] = old; k[listening] = e.code; VR.save(); }
    listening = null; show('settings');
  }, true);
  // a session can end while you are still shooting, so clicks on the results screen only count after a moment
  menuBox.addEventListener('click', e => { if (performance.now() - shownAt < 600) { e.preventDefault(); e.stopPropagation(); } }, true);
  function menu(on) { menuBox.hidden = !on; $('hud').hidden = on; if (!on) listening = null; }
  // called by modes.js when a session ends; a session longer than a second is already first in the history
  function results() {
    document.exitPointerLock(); VR.game.stop();
    const st = VR.modes.stats, h = VR.cfg.history, saved = st.time > 1, id = saved ? idOf(h[0].mode) : played;
    last = { st, id, saved, before:best(id, saved ? h.slice(1) : h) };
    if (saved) { VR.cfg.best[id] = best(id); VR.save(); }
    shownAt = performance.now(); show('results');
  }
  return { show, menu, results, table, $ };
})();
