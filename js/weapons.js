// Weapon stats and view models. To add a gun, add one entry to LIST.
VR.weapons = (() => {
  const LIST = {
    pistol:{ name:'Pip-9', type:'Sidearm', slot:'sidearm', run:1.05, mag:12, rate:.18, reload:1.1, auto:false, pellets:1, spread:.004, kick:.012, tone:380, boom:.12, ads:1.25, len:.3, color:0x36e0ff },
    smg:   { name:'Hornet', type:'SMG', mag:32, rate:.067, reload:1.6, auto:true, pellets:1, spread:.016, kick:.007, tone:300, boom:.08, ads:1.25, len:.45, color:0x2fd39a },
    rifle: { name:'Arc-4', type:'Assault rifle', mag:30, rate:.1, reload:2, auto:true, pellets:1, spread:.006, kick:.011, tone:220, boom:.12, ads:1.5, len:.65, color:0xff7a3d },
    shotgun:{ name:'Breaker', type:'Shotgun', mag:6, rate:.85, reload:2.4, auto:false, pellets:9, spread:.06, kick:.06, tone:120, boom:.3, ads:1.15, len:.55, color:0xff3d9a },
    sniper:{ name:'Longsight', type:'Precision rifle', mag:5, rate:1.2, reload:2.8, auto:false, pellets:1, spread:.03, kick:.07, tone:150, boom:.35, ads:3.5, len:.9, color:0x9b7bff },
    heavy: { name:'Atlas', type:'Heavy', mag:100, rate:.085, reload:4.2, auto:true, pellets:1, spread:.022, kick:.008, tone:170, boom:.11, ads:1.2, len:.7, color:0xffcc4d },
    knife: { name:'Edge', type:'Knife', slot:'knife', run:1.15, melee:true, mag:1, rate:.42, heavy:.95, reach:2.4, reload:0, auto:true, pellets:1, spread:0, kick:0, tone:200, boom:.1, ads:1, len:.3, color:0x36e0ff }
  };
  if (!Object.keys(LIST).includes(VR.cfg.gun)) VR.cfg.gun = 'rifle';   // unknown gun in the saved settings
  const w = { LIST, def:LIST.rifle, ammo:30, cool:0, reloadT:0, recoil:0, ads:0, spin:0, model:null, group:new THREE.Group(), id:'rifle', slot:'primary', prev:'sidearm', swing:null, strike:null };
  const SLOTS = ['primary','sidearm','knife'], idIn = slot => slot === 'primary' ? VR.cfg.gun : slot === 'sidearm' ? 'pistol' : 'knife';
  const built = {};
  let flashTex;
  function makeFlash() {
    if (!flashTex) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      const r = g.createRadialGradient(64, 64, 2, 64, 64, 62); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ffd36a'); r.addColorStop(1, 'rgba(255,90,0,0)');
      g.fillStyle = r; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, l = i % 2 ? 22 : 62; g.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); } g.fill();
      flashTex = new THREE.CanvasTexture(c);
    }
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map:flashTex, blending:THREE.AdditiveBlending, depthWrite:false, transparent:true }));
    f.visible = false; return f;
  }
  function make(id) {
    if (built[id]) return built[id];
    const d = VR.gunmodels.create(id);
    if (!LIST[id].melee) {
      d.flash = makeFlash(); d.flash.position.set(0, d.muzzle[1], -d.muzzle[0] - .02); d.root.add(d.flash);
      d.light = new THREE.PointLight(0xffb050, 0, 1.2); d.light.position.copy(d.flash.position); d.root.add(d.light);
    }
    return built[id] = d;
  }
  // build the whole loadout up front, so switching never stutters
  const preload = () => SLOTS.forEach(s => make(idIn(s)));
  function select(slot) {
    if (!SLOTS.includes(slot) || slot === w.slot) return;
    const from = w.slot; equip(idIn(slot)); w.prev = from; VR.audio.fx(slot === 'knife' ? 'drawKnife' : 'draw');
  }
  const cycle = dir => select(SLOTS[(SLOTS.indexOf(w.slot) + dir + SLOTS.length) % SLOTS.length]);
  const swap = () => select(w.prev);
  // the old weapon drops out of view on its own while the new one is on its way
  const E = VR.equip, old = new THREE.Group(); let oldT = 1; const oldAt = new THREE.Vector3(), oldTurn = new THREE.Euler();
  function putAway(model) {
    w.group.remove(model); if (!w.group.parent || w.scoped) return;
    old.clear(); old.add(model); oldAt.copy(w.group.position); oldTurn.copy(w.group.rotation); oldT = 0; w.group.parent.add(old);
  }
  function dropOld(dt) {
    if (oldT >= 1) return;
    oldT = Math.min(1, oldT + dt / E.AWAY); const k = oldT * oldT;
    old.position.set(oldAt.x + .04 * k, oldAt.y - .34 * k, oldAt.z + .06 * k); old.rotation.set(oldTurn.x - .5 * k, oldTurn.y + .1 * k, oldTurn.z - .15 * k); if (oldT >= 1) old.clear();
  }
  function equip(id) {
    if (!LIST[id]) id = 'rifle';
    w.id = id; w.slot = LIST[id].slot || 'primary'; w.swing = w.strike = null; lastCut = -1e4; held.fill(0); marks.length = 0; trail.visible = false; VR.recoil.release();
    if (w.prev === w.slot) w.prev = w.slot === 'primary' ? 'sidearm' : 'primary';
    w.def = LIST[id]; w.ammo = w.def.mag; w.cool = 0; w.reloadT = 0; w.recoil = 0;
    if (w.model) putAway(w.model);
    w.parts = make(id); w.model = w.parts.root; w.flash = w.parts.flash; w.group.add(w.model);
    w.draw = 1; w.drawT = -E.WAIT; w.cues = E.cues(id); w.group.visible = false;
  }
  // Training-range infinite ammo: reload is intentionally disabled.
  function reload() {
    w.ammo = w.def.mag;
    w.reloadT = 0;
  }
  // returns true if a shot left the barrel
  function fire() {
    if (w.cool > 0 || w.reloadT > 0 || w.draw > 1 - E.READY || w.def.melee) return false;
    if (w.ammo <= 0) { VR.audio.fx('empty'); reload(); return false; }
    // Keep the magazine topped up for uninterrupted practice.
    w.ammo = w.def.mag;
    w.cool += w.def.rate; w.recoil = 1;   // cool is just below 0 here; keeping that part makes the rate exact
    VR.audio.shot(w.id); return true;
  }
  // knife: a chain of three different slashes, or a slower stab with more reach
  function attack(heavy) {
    if (!w.def.melee || w.cool > 0 || w.draw > 1 - E.READY) return;
    const now = performance.now(); chain = now - lastCut < 1100 ? (chain + 1) % 3 : 0; lastCut = now;
    const kind = heavy ? 'stab' : ['across', 'back', 'down'][chain], c = CUTS[kind];
    w.cool = heavy ? w.def.heavy : w.def.rate; w.swing = { t:0, dur:c.dur, keys:c.keys, hitAt:c.hit, kind, from:held.slice(), done:false }; VR.audio.fx(heavy ? 'stab' : 'swing');
  }
  // Each cut is a path for the hand: [time 0..1, right, up, back, tilt, turn, roll] relative to the resting pose.
  // Slow lift, very fast cut through the middle, a follow-through that keeps drifting, then a calm way home.
  const CUTS = {
    across:{ dur:.56, hit:.15, keys:[[.15, .07, .08, .05, .25, -.35, -.7], [.27, -.04, .05, -.09, -.4, 0, .3], [.36, -.16, -.03, -.05, -.65, .35, .9], [.5, -.2, -.14, .04, -.6, .42, 1.05], [.68, -.12, -.15, .05, -.3, .25, .65]] },
    back:{ dur:.56, hit:.15, keys:[[.15, -.17, -.05, .04, -.4, .4, 1.0], [.27, -.1, .03, -.08, -.5, .1, .5], [.36, .03, .05, -.08, -.4, -.3, -.45], [.5, .08, .02, .0, -.2, -.45, -.85], [.68, .06, -.03, .02, -.05, -.25, -.45]] },
    down:{ dur:.62, hit:.18, keys:[[.18, .02, .2, .1, .75, -.1, -.35], [.29, -.05, .12, -.14, -.35, .05, .05], [.38, -.13, -.09, -.18, -1.35, .15, .4], [.52, -.16, -.2, -.08, -1.6, .2, .5], [.7, -.08, -.2, .03, -.8, .1, .25]] },
    stab:{ dur:.86, hit:.29, keys:[[.2, .05, .05, .15, -.35, -.1, -.5], [.29, .04, .05, .15, -.6, -.08, -.55], [.38, -.12, .07, -.27, -1.12, .12, -.25], [.5, -.13, .06, -.29, -1.16, .14, -.1], [.7, -.03, -.05, .02, -.5, .05, -.1]] }
  };
  const held = [0, 0, 0, 0, 0, 0]; let chain = 0, lastCut = -1e4;
  // smooth path through the keys: every key is passed at the speed that fits its neighbours
  function path(keys, from, p, out) {
    const K = [[0, ...from], ...keys, [1, 0, 0, 0, 0, 0, 0]]; let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (p - a[0]) / h, before = K[i - 1], after = K[i + 2];
    for (let k = 1; k < 7; k++) {
      const m0 = before ? (b[k] - before[k]) / (b[0] - before[0]) * h : 0, m1 = after ? (after[k] - a[k]) / (after[0] - a[0]) * h : 0, u2 = u * u, u3 = u2 * u;
      out[k - 1] = (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * m1;
    }
  }
  // thin streak of light behind the blade while it is moving fast
  const TRAIL = 14, trailPos = new Float32Array(TRAIL * 6), trailFade = new Float32Array(TRAIL * 2), marks = [];
  const trail = (() => {
    const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i + 1 < TRAIL; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); g.setAttribute('fade', new THREE.BufferAttribute(trailFade, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
      vertexShader:'attribute float fade; varying float f; void main() { f = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader:'varying float f; void main() { gl_FragColor = vec4(vec3(.62, .74, .85) * f * f * .3, 1.); }' }));
    m.frustumCulled = false; m.visible = false; return m;
  })();
  function streak(dt, d, speed) {
    for (const m of marks) m.life -= dt * 9; while (marks.length && marks[marks.length - 1].life <= 0) marks.pop();
    if (speed) { d.arm.updateMatrix(); marks.unshift({ a:new THREE.Vector3(0, .1, -.01).applyMatrix4(d.arm.matrix), b:new THREE.Vector3(0, .24, -.01).applyMatrix4(d.arm.matrix), life:1 }); marks.length = Math.min(marks.length, TRAIL); }
    trail.visible = marks.length > 1 && VR.cfg.effectsOn; if (!trail.visible) return; if (trail.parent !== w.group) w.group.add(trail);
    for (let i = 0; i < TRAIL; i++) { const m = marks[Math.min(i, marks.length - 1)]; m.a.toArray(trailPos, i * 6); m.b.toArray(trailPos, i * 6 + 3); trailFade[i * 2] = 0; trailFade[i * 2 + 1] = i < marks.length ? Math.max(0, m.life) : 0; }
    trail.geometry.attributes.position.needsUpdate = trail.geometry.attributes.fade.needsUpdate = true;
  }
  function moveKnife(dt, d, t, bob) {
    const g = w.swing; let fast = false;
    if (g) {
      g.t += dt;
      if (!g.done && g.t >= g.hitAt) { g.done = true; w.strike = g.kind; }
      if (g.t >= g.dur) { w.swing = null; held.fill(0); } else { path(g.keys, g.from, g.t / g.dur, held); const q = g.t / g.dur; fast = q > g.keys[0][0] + .02 && q < g.keys[3][0]; }
    }
    const e = 1 - w.draw, k = E.spring(e), turn = E.spring(e * .92), breathe = Math.sin(t * 1.7) * .003, reach = g ? Math.max(0, -held[2]) * 4 : 0;
    const p = d.arm.position, r = d.arm.rotation;
    // taking it out: the wrist rolls the blade up from behind
    const place = o => { p.set(.18 + .08 * k + o[0], -.155 - .24 * k + o[1], -.34 + .05 * k + o[2]); r.set(-.3 + .5 * turn + o[3], .5 - .5 * turn + o[4], .5 - 1.9 * turn + o[5]); };
    // the streak is worked out in small steps, so it stays round at low frame rates
    if (fast) { const n = Math.max(1, Math.ceil(dt / .008)), o = [0, 0, 0, 0, 0, 0]; for (let i = n - 1; i > 0; i--) { path(g.keys, g.from, Math.max(0, g.t - dt * i / n) / g.dur, o); place(o); streak(dt / n, d, true); } place(held); streak(dt / n, d, true); }
    else { place(held); streak(dt, d, false); }
    // the other hand pulls back as the knife goes forward, and the whole body turns a little into the cut
    d.leftHand.position.set(d.leftHome.x - reach * .06 - .08 * k, d.leftHome.y - reach * .05 - .2 * k, d.leftHome.z + reach * .06);
    w.group.position.set(Math.sin(t * 9) * bob * 1.3 - swayX, Math.abs(Math.cos(t * 9)) * bob * 1.3 + breathe + swayY, 0);
    w.group.rotation.set(-held[1] * .1, swayX + held[0] * .22, held[0] * .16); w.group.visible = w.drawT >= 0;
  }
  const ease = x => x * x * (3 - 2 * x), clamp = x => Math.max(0, Math.min(1, x));
  const V = new THREE.Vector3();
  let swayX = 0, swayY = 0, lastYaw = 0, lastPitch = 0;
  function update(dt, aiming, moving, t) {
    w.cool = Math.max(-dt, w.cool - dt); w.recoil = Math.max(0, w.recoil - dt * 8); dropOld(dt);
    w.drawT = Math.min(9, w.drawT + dt); w.draw = Math.max(0, Math.min(1, 1 - w.drawT / E.TIME[w.id]));
    while (w.cues.length && 1 - w.draw >= w.cues[0][0]) VR.audio.fx(w.cues.shift()[1]);
    if (w.reloadT > 0 && (w.reloadT -= dt) <= 0) w.ammo = w.def.mag;
    w.ads += ((aiming && w.draw < 1 - E.READY && w.reloadT <= 0 && !w.def.melee ? 1 : 0) - w.ads) * Math.min(1, dt * 14);
    const d = w.parts, a = w.ads, hip = 1 - a, kick = w.recoil * w.recoil;
    const bob = moving * hip * .009;
    // the gun lags slightly behind the view
    const P = VR.player, k = Math.min(1, dt * 10);
    swayX += (Math.max(-.05, Math.min(.05, (P.yaw - lastYaw) * .7)) - swayX) * k;
    swayY += (Math.max(-.05, Math.min(.05, (P.pitch - lastPitch) * .7)) - swayY) * k;
    lastYaw = P.yaw; lastPitch = P.pitch;
    if (w.def.melee) { w.ads = 0; w.scoped = false; return moveKnife(dt, d, t, bob); }
    const phase = w.reloadT > 0 ? 1 - w.reloadT / w.def.reload : 0;
    const tilt = w.reloadT > 0 ? ease(clamp(phase / .18)) * ease(clamp((1 - phase) / .18)) : 0;
    const out = w.reloadT > 0 ? ease(clamp((phase - .15) / .2)) * ease(clamp((.72 - phase) / .2)) : 0;
    const small = d.length < .4 ? 1 : 0, breathe = Math.sin(t * 1.7) * .0025 * hip, q = E.pose(w.id, 1 - w.draw);
    const [hx, hy, hz, turn = .1, up = 0, roll = 0] = d.hip || (small ? [.145,-.125,-.45] : [.185,-.185,-.5]);
    w.group.position.set(
      hx * hip + Math.sin(t * 9) * bob - swayX * hip + q.x,
      hy * hip - d.sight * a + Math.abs(Math.cos(t * 9)) * bob + breathe + swayY * hip - tilt * .035 + q.y,
      hz * hip - (d.eye || .46) * a + kick * (d.length > .4 ? .055 : .07) * (1 - a * .75) + q.z);
    w.group.rotation.set(kick * (small ? .22 : .07) * (1 - a * .85) + tilt * .22 + swayY * hip + up * hip + q.rx, turn * hip + swayX * hip + q.ry, tilt * -.55 + roll * hip + q.rz);
    // moving parts
    const locked = small && w.ammo === 0 ? 1 : 0;
    let reach = 0;
    if (d.slide) d.slide.position.z = d.travel * Math.max(locked, small ? w.recoil : kick, q.part);
    if (w.def === LIST.sniper) {
      const c = 1 - clamp(w.cool / w.def.rate);
      if (w.cool > 0) { reach = E.win(c, .08, .24, .74, .92); d.slide.position.z = Math.sin(Math.PI * clamp((c - .24) / .5)) * d.travel; }   // the right hand works the bolt
    }
    // the minigun barrels speed up while shooting and run out slowly
    if (d.barrels) { w.spin += ((w.cool > 0 ? 26 : w.draw > .55 ? 14 : 0) - w.spin) * Math.min(1, dt * (w.cool > 0 ? 9 : 2.2)); d.barrels.rotation.z += w.spin * dt; }
    d.mag.position.y = -out * .22; d.mag.rotation.x = out * .35;
    d.leftHand.position.copy(d.leftHome).add(V.fromArray(q.left));
    d.rightHand.position.copy(d.rightHome).add(V.fromArray(q.right)); if (reach) d.rightHand.position.add(V.set(.045 * reach, .05 * reach, -.05 * reach + d.slide.position.z));
    if (d.mag.children.length) { d.leftHand.position.y -= out * .2; d.leftHand.position.z += out * .08; }
    if (w.def === LIST.shotgun) { const push = out * Math.sin(phase * w.def.reload * 9) * .02; d.leftHand.position.y -= out * .05 - push; d.leftHand.position.z += out * .12; }   // pushes shells in from below
    const firing = VR.cfg.effectsOn && w.recoil > .65;
    d.flash.visible = firing; d.light.intensity = firing ? 2 : 0;
    if (firing) { d.flash.material.rotation = w.ammo * 2.4; d.flash.scale.setScalar((w.def.pellets > 1 || w.def === LIST.sniper ? .22 : .13) * (1 - a * .5)); }
    // the sniper swaps to the scope drawn by the HUD; every other gun is aimed through its own sight
    w.scoped = !d.eye && a > .82; w.group.visible = !w.scoped && w.drawT >= 0;
  }
  return Object.assign(w, { equip, fire, reload, update, attack, select, cycle, swap, preload, idIn, SLOTS });
})();
