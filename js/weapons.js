// Weapon stats and view models. To add a gun, add one entry to LIST.
VR.weapons = (() => {
  const LIST = {
    pistol:{ name:'Pip-9', type:'Sidearm', slot:'sidearm', run:1.05, mag:12, rate:.18, reload:1.1, auto:false, pellets:1, spread:.004, kick:.012, tone:380, boom:.12, ads:1.25, len:.3, color:0x36e0ff },
    smg:   { name:'Hornet', type:'SMG', mag:32, rate:.067, reload:1.6, auto:true, pellets:1, spread:.016, kick:.007, tone:300, boom:.08, ads:1.25, len:.45, color:0x2fd39a },
    rifle: { name:'Arc-4', type:'Assault rifle', mag:30, rate:.1, reload:2, auto:true, pellets:1, spread:.006, kick:.011, tone:220, boom:.12, ads:1.5, len:.65, color:0xff7a3d },
    shotgun:{ name:'Breaker', type:'Shotgun', mag:6, rate:.85, reload:2.4, auto:false, pellets:9, spread:.045, kick:.06, tone:120, boom:.3, ads:1.15, len:.55, color:0xff3d9a },
    sniper:{ name:'Longsight', type:'Precision rifle', mag:5, rate:1.2, reload:2.8, auto:false, pellets:1, spread:.03, kick:.07, tone:150, boom:.35, ads:3.5, len:.9, color:0x9b7bff },
    heavy: { name:'Atlas', type:'Heavy', mag:100, rate:.085, reload:4.2, auto:true, pellets:1, spread:.022, kick:.008, tone:170, boom:.11, ads:1.2, len:.7, color:0xffcc4d },
    knife: { name:'Edge', type:'Knife', slot:'knife', run:1.15, melee:true, mag:1, rate:.42, heavy:.95, reach:2.4, reload:0, auto:true, pellets:1, spread:0, kick:0, tone:200, boom:.1, ads:1, len:.3, color:0x36e0ff }
  };
  if (!Object.keys(LIST).includes(VR.cfg.gun)) VR.cfg.gun = 'rifle';   // unknown gun in the saved settings
  const w = { LIST, def:LIST.rifle, ammo:30, cool:0, reloadT:0, recoil:0, ads:0, model:null, group:new THREE.Group(), id:'rifle', slot:'primary', prev:'sidearm', swing:null, strike:null };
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
  function equip(id) {
    if (!LIST[id]) id = 'rifle';
    w.id = id; w.slot = LIST[id].slot || 'primary'; w.swing = w.strike = null; VR.recoil.release();
    if (w.prev === w.slot) w.prev = w.slot === 'primary' ? 'sidearm' : 'primary';
    w.def = LIST[id]; w.ammo = w.def.mag; w.cool = 0; w.reloadT = 0; w.recoil = 0;
    if (w.model) w.group.remove(w.model);
    w.parts = make(id); w.model = w.parts.root; w.flash = w.parts.flash; w.group.add(w.model);
    w.draw = 1;
  }
  // Training-range infinite ammo: reload is intentionally disabled.
  function reload() {
    w.ammo = w.def.mag;
    w.reloadT = 0;
  }
  // returns true if a shot left the barrel
  function fire() {
    if (w.cool > 0 || w.reloadT > 0 || w.draw > .3 || w.def.melee) return false;
    if (w.ammo <= 0) { VR.audio.fx('empty'); reload(); return false; }
    // Keep the magazine topped up for uninterrupted practice.
    w.ammo = w.def.mag;
    w.cool += w.def.rate; w.recoil = 1;   // cool is just below 0 here; keeping that part makes the rate exact
    VR.audio.shot(w.id); return true;
  }
  // knife: quick alternating slashes, or a slower stab
  let flip = false;
  function attack(heavy) {
    if (!w.def.melee || w.cool > 0 || w.draw > .3) return;
    const dur = heavy ? w.def.heavy : w.def.rate; flip = !flip;
    w.cool = dur; w.swing = { t:0, dur:heavy ? .7 : .4, kind:heavy ? 'stab' : flip ? 'left' : 'right', hitAt:heavy ? .27 : .12, done:false }; VR.audio.fx(heavy ? 'stab' : 'swing');
  }
  // values for windup, strike and return: from 0 to -1, then 1, then back to 0
  const beat = (p, a, b) => p < a ? -ease(p / a) : p < b ? -1 + 2 * ease((p - a) / (b - a)) : 1 - ease((p - b) / (1 - b));
  function moveKnife(dt, d, t, bob) {
    let s = 0, kind = '';
    if (w.swing) {
      const g = w.swing; g.t += dt; kind = g.kind;
      if (!g.done && g.t >= g.hitAt) { g.done = true; w.strike = kind; }
      if (g.t >= g.dur) { w.swing = null; kind = ''; } else s = kind === 'stab' ? beat(g.t / g.dur, .28, .46) : beat(g.t / g.dur, .2, .5);
    }
    const f = Math.max(0, s), b = Math.max(0, -s), draw = w.draw * w.draw, breathe = Math.sin(t * 1.7) * .003;
    const p = d.arm.position, r = d.arm.rotation;
    p.set(.17, -.15, -.42); r.set(-.5, .25, .3);
    if (kind === 'left') { p.x += b * .07 - f * .3; p.y += b * .04 - f * .03; p.z -= f * .1; r.x -= f * .45; r.y += -b * .3 + f * .35; r.z += -b * .75 + f * 1.05; }
    if (kind === 'right') { p.x += -b * .26 + f * .06; p.y += b * .03; p.z -= f * .1 + b * .04; r.x -= .4 * (f + b * .7); r.y += b * .4 - f * .3; r.z += b * 1.05 - f * 1.1; }
    if (kind === 'stab') { p.x -= f * .13; p.y += b * .05 + f * .05; p.z += b * .1 - f * .26; r.x -= f * .42 - b * .15; r.y += f * .1; r.z -= f * .15; }
    d.leftHand.position.set(d.leftHome.x - f * .05, d.leftHome.y - f * .05, d.leftHome.z + f * .05);
    w.group.position.set(Math.sin(t * 9) * bob * 1.3 - swayX, Math.abs(Math.cos(t * 9)) * bob * 1.3 + breathe + swayY - draw * .3, 0);
    w.group.rotation.set(-draw * .5, swayX, 0); w.group.visible = true;
  }
  const ease = x => x * x * (3 - 2 * x), clamp = x => Math.max(0, Math.min(1, x));
  let swayX = 0, swayY = 0, lastYaw = 0, lastPitch = 0;
  function update(dt, aiming, moving, t) {
    w.cool = Math.max(-dt, w.cool - dt); w.recoil = Math.max(0, w.recoil - dt * 8); w.draw = Math.max(0, w.draw - dt * 3);
    if (w.reloadT > 0 && (w.reloadT -= dt) <= 0) w.ammo = w.def.mag;
    w.ads += ((aiming && w.reloadT <= 0 && !w.def.melee ? 1 : 0) - w.ads) * Math.min(1, dt * 14);
    const d = w.parts, a = w.ads, hip = 1 - a, kick = w.recoil * w.recoil;
    const bob = moving * hip * .009;
    // the gun lags slightly behind the view
    const P = VR.player, k = Math.min(1, dt * 10);
    swayX += (Math.max(-.05, Math.min(.05, (P.yaw - lastYaw) * .7)) - swayX) * k;
    swayY += (Math.max(-.05, Math.min(.05, (P.pitch - lastPitch) * .7)) - swayY) * k;
    lastYaw = P.yaw; lastPitch = P.pitch;
    if (w.def.melee) { w.ads = 0; return moveKnife(dt, d, t, bob); }
    const phase = w.reloadT > 0 ? 1 - w.reloadT / w.def.reload : 0;
    const tilt = w.reloadT > 0 ? ease(clamp(phase / .18)) * ease(clamp((1 - phase) / .18)) : 0;
    const out = w.reloadT > 0 ? ease(clamp((phase - .15) / .2)) * ease(clamp((.72 - phase) / .2)) : 0;
    const small = d.length < .4 ? 1 : 0, breathe = Math.sin(t * 1.7) * .0025 * hip, draw = w.draw * w.draw;
    w.group.position.set(
      (small ? .145 : .185) * hip + Math.sin(t * 9) * bob - swayX * hip,
      (small ? -.125 : -.185) * hip - d.sight * a + Math.abs(Math.cos(t * 9)) * bob + breathe + swayY * hip - tilt * .035 - draw * .25,
      (small ? -.45 : -.5) * hip + (small ? -.42 : -.46) * a + kick * (d.length > .4 ? .055 : .07));
    w.group.rotation.set(kick * (small ? .22 : .07) + tilt * .22 + swayY * hip - draw * .7, .1 * hip + swayX * hip, tilt * -.55);
    // moving parts
    const locked = small && w.ammo === 0 ? 1 : 0;
    if (d.slide) d.slide.position.z = d.travel * Math.max(locked, small ? w.recoil : kick);
    if (d.pump) {
      const c = 1 - clamp(w.cool / w.def.rate);
      d.pump.position.z = w.cool > 0 ? Math.sin(Math.PI * clamp((c - .25) / .5)) * d.travel : 0;
    }
    if (w.def === LIST.sniper) {
      const c = 1 - clamp(w.cool / w.def.rate);
      d.slide.position.z = w.cool > 0 ? Math.sin(Math.PI * clamp((c - .2) / .6)) * d.travel : 0;
    }
    d.mag.position.y = -out * .22; d.mag.rotation.x = out * .35;
    d.leftHand.position.copy(d.leftHome);
    if (d.mag.children.length && !d.pump) { d.leftHand.position.y -= out * .2; d.leftHand.position.z += out * .08; }
    if (d.pump) d.leftHand.position.y -= out * .06;
    const firing = VR.cfg.effectsOn && w.recoil > .65;
    d.flash.visible = firing; d.light.intensity = firing ? 2 : 0;
    if (firing) { d.flash.material.rotation = w.ammo * 2.4; d.flash.scale.setScalar((w.def.pellets > 1 || w.def === LIST.sniper ? .22 : .13) * (1 - a * .5)); }
    // Keep the weapon from covering the optic view while aiming. The scope overlay is rendered by the HUD.
    w.group.visible = a < .82;
  }
  return Object.assign(w, { equip, fire, reload, update, attack, select, cycle, swap, preload, idIn, SLOTS });
})();
