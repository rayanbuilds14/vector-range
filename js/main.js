// Renderer, input, pointer lock, shooting and the game loop.
VR.game = (() => {
  const $ = VR.ui.$, P = VR.player, W = VR.weapons, M = VR.modes;
  const canvas = $('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 1, .05, 300);
  camera.rotation.order = 'YXZ';
  // the gun has its own scene so it never clips into walls
  const gunScene = new THREE.Scene(), gunCam = new THREE.PerspectiveCamera(60, 1, .01, 10);
  gunScene.environment = VR.gunkit.environment(renderer);
  const lamp = (color, power, x, y, z) => { const l = new THREE.DirectionalLight(color, power); l.position.set(x, y, z); gunScene.add(l); };
  lamp(0xfff8f0, 1.1, -1, 1.6, .8); lamp(0xeef4ff, .7, -1.5, .2, -1); lamp(0xffffff, .4, 1.5, .5, -.8);
  gunScene.add(new THREE.HemisphereLight(0xffffff, 0x3a3a40, .45), W.group);
  VR.arena.build(scene, renderer); VR.targets.init(scene);
  const G = { playing:false, paused:false };
  const ray = new THREE.Raycaster(), tracers = [];
  let mouse = false, aim = false, aimSlot = '', slip = 0, trigger = false, last = performance.now(), t = 0, markT = 0, bloom = 0, wheelT = 0, stride = 0, fall = 0;

  function applySettings() {
    VR.arena.graphics(renderer);
    camera.aspect = gunCam.aspect = innerWidth / innerHeight; gunCam.updateProjectionMatrix();
  }
  function lock() {
    const r = canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  }
  function release() { P.down = {}; mouse = aim = trigger = false; $('board').hidden = true; }
  function play(id) {
    VR.audio.init(); P.reset(); W.preload(); W.equip(VR.cfg.gun); W.prev = 'sidearm'; VR.recoil.reset(); P.sprint = P.crouch = false; release();
    M.start(id); G.playing = true; G.paused = false; VR.ui.menu(false); lock();
  }
  function pause() { if (!G.playing || G.paused) return; G.paused = true; release(); VR.ui.menu(true); VR.ui.show('play'); }
  function resume() { G.paused = false; VR.ui.menu(false); VR.audio.init(); lock(); }
  function stop() { G.playing = G.paused = false; release(); VR.ui.menu(true); }
  function quit() { if (M.active) M.finish(); else { VR.targets.clear(); stop(); VR.ui.show('play'); } }

  function spreadNow() {
    const moving = Math.hypot(P.vel.x, P.vel.z), x = VR.cfg.xh;
    const move = x.moveErr ? (moving * .004 + (P.onGround ? 0 : .03)) : 0;
    const fire = x.fireErr ? bloom * W.def.spread * .4 : 0;
    const base = W.def.pellets > 1 ? W.def.spread : W.def === W.LIST.sniper ? W.def.spread * (1 - W.ads) : W.def.spread * .15;
    return (base + move + fire) * (P.crouch ? .7 : 1);
  }
  // offset = [up, right] angle between the crosshair and the bullet
  function cast(spread, offset = [0, 0]) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    const dir = new THREE.Vector3(Math.cos(a) * r + Math.tan(offset[1]), Math.sin(a) * r + Math.tan(offset[0]), -1).normalize().applyQuaternion(camera.quaternion);
    ray.set(camera.position, dir);
    const meshes = VR.targets.list.map(x => x.mesh).concat(VR.arena.solids.map(s => s.mesh));
    const h = ray.intersectObjects(meshes, false)[0];
    return { target: h && VR.targets.list.find(x => x.mesh === h.object), solid: !!h, point: h ? h.point : camera.position.clone().addScaledVector(dir, 80) };
  }
  // nearest target in front of you and within reach, not hidden behind something solid
  function slash() {
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), solid = VR.arena.solids.map(s => s.mesh);
    let best = null, bd = Infinity;
    for (const x of VR.targets.list) {
      const to = x.mesh.position.clone().sub(camera.position), d = to.length(), gap = d - x.size * .5; to.divideScalar(d || 1);
      if (gap > W.def.reach || gap >= bd || to.dot(look) < (gap < .4 ? .3 : .75)) continue;
      ray.set(camera.position, to); const wall = ray.intersectObjects(solid, false)[0];
      if (!wall || wall.distance > gap) { best = x; bd = gap; }
    }
    if (!best) return;
    markT = .12; VR.audio.fx('cut');
    if (M.active && M.LIST[M.active].track) return M.damage(best, Infinity);
    M.stats.shots++; M.hit(best);   // swings that hit nothing do not hurt accuracy
  }
  // steps follow the distance walked; landing depends on how fast you fell
  function footsteps(dt) {
    const v = Math.hypot(P.vel.x, P.vel.z);
    if (!P.onGround) { fall = Math.min(fall, P.vel.y); return; }
    if (fall < -3) { VR.audio.fx('land', { vol:Math.min(1, -fall / 9) }); stride = 0; }
    fall = 0;
    if (v < 1) { stride = 1; return; }
    if ((stride += v * dt) > (v > 6.5 ? 2.5 : 1.9)) { stride = 0; VR.audio.fx('step', { vol:P.crouch ? .3 : v > 6.5 ? 1 : .7, bend:.09 }); }
  }
  function shoot() {
    if (W.def.melee) return W.attack(false);
    const spread = spreadNow(), offset = VR.recoil.bullet();
    if (!W.fire()) return;
    const tracking = M.active && M.LIST[M.active].track;
    if (!tracking) M.stats.shots++;
    const hits = new Set(); let wall = null;
    for (let i = 0; i < W.def.pellets; i++) {
      const c = cast(spread, offset);
      if (c.target) hits.add(c.target); else if (c.solid) wall = c.point;
      if (VR.cfg.effectsOn && i < 4) {
        const from = new THREE.Vector3(.18 * (1 - W.ads), -.13, -.8).applyQuaternion(camera.quaternion).add(camera.position);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, c.point]), new THREE.LineBasicMaterial({ color:W.def.color }));
        scene.add(line); tracers.push({ line, life:.06 });
      }
    }
    // tracking is about following: the crosshair counts too, so recoil cannot carry every bullet over the target
    if (tracking && !hits.size) { const x = cast(0).target; if (x) hits.add(x); }
    if (wall && !hits.size) {
      const to = wall.clone().sub(camera.position), far = to.length(); to.applyQuaternion(camera.quaternion.clone().invert());
      VR.audio.fx('metal', { vol:1 / (1 + far * .06), pan:to.x / far * .8, delay:far / 340, bend:.12 });
    }
    if (hits.size) {
      // a shot counts as one hit for accuracy, even if pellets clip several targets
      const before = M.stats.hits;
      // tracking: slower guns do more per shot, so every gun breaks a target in about the same time
      hits.forEach(x => tracking ? M.damage(x, W.def.rate) : M.hit(x));
      if (!tracking) M.stats.hits = before + 1;
      markT = .12;
    }
    VR.recoil.kick(W.id, VR.cfg.recoil * (1 - W.ads * .2) * (P.crouch ? .85 : 1));
    bloom = Math.min(4, bloom + 1);
  }
  // tracking accuracy = share of firing time with the crosshair or the spray on the target
  function trackScore(dt) {
    const st = M.stats, firing = mouse && W.reloadT <= 0 && !W.def.melee, t = firing ? cast(0).target || cast(0, VR.recoil.bullet()).target : null;
    if (st.kills !== st.broken) { if (st.kills) slip = -1; st.broken = st.kills; }     // a broken target gives you a second to reach the next one
    if (firing && (t || slip >= 0)) st.fireTime += dt;
    if (t) { st.onTime += dt; st.score += dt * 100; }
    // the streak survives a slip of a moment
    slip = t ? 0 : slip + dt; st.streak = t ? (st.streak || 0) + dt : slip > .15 ? 0 : st.streak || 0;
    st.longest = Math.max(st.longest || 0, st.streak);
    for (const x of VR.targets.list) VR.orb.lock(x.mesh, x === t, st.streak);
  }
  const label = a => VR.cfg.keys[a].replace(/Digit|Key/, '');
  function hud() {
    const st = M.stats, r = M.avg(st.reacts), tracking = M.active === 'tracking';
    $('hScore').textContent = Math.round(st.score);
    $('hTime').textContent = M.active ? Math.ceil(M.left) : '∞';
    $('hAcc').textContent = Math.round(M.accuracy(st)) + '%';
    $('hReact').textContent = r && !tracking ? r + 'ms' : '-';
    $('track').hidden = !tracking;
    if (tracking) {
      const s = st.streak || 0;                                                       // one lap of the ring every 2 seconds, then the next colour
      $('track').className = s ? 'on' : ''; $('track').style.setProperty('--c', ['#36e0ff', '#ffcc4d', '#ff6db5'][Math.min(2, Math.floor(s / 2))]);
      $('trackArc').style.strokeDasharray = `${s % 2 * 50} 100`;
      $('trackText').textContent = s ? `${slip < 0 ? 'NEXT TARGET' : 'ON TARGET'} ${s.toFixed(1)} s` : mouse ? 'OFF TARGET' : 'HOLD FIRE BUTTON';
    }
    $('mode').textContent = M.active ? M.LIST[M.active].name.toUpperCase() : 'FREE RANGE';
    $('wName').textContent = W.def.name;
    $('hAmmo').textContent = W.def.melee ? '' : '∞ / ∞';   // ammo never runs out
    $('hitmark').style.opacity = markT > 0 ? 1 : 0;
    const loadout = W.slot + VR.cfg.gun + VR.cfg.keys.primary + VR.cfg.keys.sidearm + VR.cfg.keys.knife;
    if (loadout !== G.loadout) { G.loadout = loadout; $('slots').innerHTML = W.SLOTS.map(s => `<div class="${s === W.slot ? 'on' : ''}"><b>${label(s)}</b>${W.LIST[W.idIn(s)].name}</div>`).join(''); }
    const pad = !M.active && VR.arena.pads.find(p => Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.6);
    $('hint').textContent = !document.pointerLockElement ? 'Click to capture the mouse' : pad ? `Press ${label('use')} to start ${M.LIST[pad.id].name}` : `Esc pause · ${label('score')} scoreboard`;
    G.pad = pad;
    const px = spreadNow() * innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360);
    VR.crosshair.draw($('xhair'), Math.min(60, px));
    const scoped = W.ads > .82;
    $('scope').classList.toggle('active', scoped);
    $('xhair').style.opacity = scoped ? 0 : 1 - W.ads * .3;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!G.paused) {
      t += dt; VR.arena.update(t);
      if (G.playing) {
        P.update(dt); footsteps(dt);
        if (W.slot !== aimSlot) { aimSlot = W.slot; if (VR.cfg.aimMode === 'toggle') aim = false; }   // a new weapon starts unscoped
        if (trigger || (mouse && W.def.auto)) shoot();
        trigger = false; bloom = Math.max(0, bloom - dt * 7); markT -= dt;
        VR.recoil.update(dt, W.id, W.def.rate); wheelT -= dt;
        M.update(dt); if (M.active === 'tracking') trackScore(dt);
      }
      for (let i = tracers.length - 1; i >= 0; i--) if ((tracers[i].life -= dt) <= 0) { const x = tracers[i].line; scene.remove(x); x.geometry.dispose(); x.material.dispose(); tracers.splice(i, 1); }
    }
    if (G.playing) {
      const moveAmount = P.onGround ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5.5) : 0;
      const walkBob = Math.sin(t * 9.5) * .012 * moveAmount;
      camera.position.set(P.pos.x, P.pos.y + P.height - .1 + walkBob, P.pos.z);
      const [up, side] = VR.recoil.view();
      camera.rotation.set(Math.max(-1.56, Math.min(1.56, P.pitch + up)), P.yaw - side, 0);
      W.update(G.paused ? 0 : dt, aim, P.onGround ? Math.min(1.5, Math.hypot(P.vel.x, P.vel.z) / 5) : 0, t);
      if (W.strike) { W.strike = null; slash(); }
      hud();
    } else { camera.position.set(Math.sin(t * .1) * 14, 8, 24); camera.lookAt(0, 2, -14); }
    // FOV is horizontal at 16:9; aiming down sights zooms in
    const zoom = 1 + (W.def.ads - 1) * W.ads;
    const h = Math.tan(VR.cfg.fov * Math.PI / 360) * 9 / 16;
    camera.fov = 2 * Math.atan(h / (G.playing ? zoom : 1)) * 180 / Math.PI; camera.updateProjectionMatrix();
    renderer.clear(); renderer.render(scene, camera);
    if (G.playing) { renderer.clearDepth(); renderer.render(gunScene, gunCam); }
  }

  const action = code => code === 'KeyC' && !Object.values(VR.cfg.keys).includes('KeyC') ? 'crouch' : Object.keys(VR.cfg.keys).find(a => VR.cfg.keys[a] === code);
  addEventListener('keydown', e => {
    if (!G.playing) return;
    if (e.code === 'Escape' || (e.code === 'KeyP' && !action('KeyP'))) { if (!e.repeat) { if (G.paused) resume(); else { document.exitPointerLock(); pause(); } } return; }
    if (G.paused) return;
    e.preventDefault();
    const a = action(e.code); if (!a) return;
    P.down[a] = true; if (e.repeat) return;
    P.press(a);
    if (a === 'reload') W.reload();
    if (W.SLOTS.includes(a)) W.select(a);
    if (a === 'swap') W.swap();
    if (a === 'use' && G.pad) M.start(G.pad.id);
    if (a === 'score') { $('board').innerHTML = `<h2>SCOREBOARD</h2><p>Current: ${Math.round(M.stats.score)} pts · ${M.stats.kills} targets · ${M.stats.escaped} escaped · ${Math.round(M.stats.time)}s</p><br>` + VR.ui.table(VR.cfg.history.slice(0, 8)); $('board').hidden = false; }
  });
  addEventListener('keyup', e => { const a = action(e.code); if (!a) return; P.down[a] = false; if (a === 'score') $('board').hidden = true; });
  addEventListener('mousemove', e => {
    if (!G.playing || G.paused || !document.pointerLockElement) return;
    const k = .0022 * VR.cfg.sens / (1 + (W.def.ads - 1) * W.ads);
    P.yaw -= e.movementX * k;
    P.pitch = Math.max(-1.55, Math.min(1.55, P.pitch - e.movementY * k));
  });
  addEventListener('mousedown', e => {
    if (!G.playing || G.paused) return;
    if (!document.pointerLockElement) return lock();
    if (e.button === 0) { mouse = true; trigger = true; }
    if (e.button === 2) { if (W.def.melee) W.attack(true); else aim = VR.cfg.aimMode === 'toggle' ? !aim : true; }
  });
  addEventListener('wheel', e => {
    if (!G.playing || G.paused || !document.pointerLockElement) return;
    e.preventDefault();   // Ctrl is crouch, and Ctrl + wheel would zoom the page
    if (wheelT > 0 || !e.deltaY) return;
    wheelT = .15; W.cycle(Math.sign(e.deltaY));
  }, { passive:false });
  addEventListener('mouseup', e => { if (e.button === 0) mouse = false; if (e.button === 2 && VR.cfg.aimMode !== 'toggle') aim = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
  addEventListener('blur', () => pause());
  // Ctrl+W closes a browser tab, so ask before leaving mid-session
  addEventListener('beforeunload', e => { if (G.playing) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('resize', applySettings);

  Object.assign(G, { play, pause, resume, stop, quit, applySettings, camera, shoot });
  setTimeout(() => { W.equip(VR.cfg.gun); applySettings(); VR.ui.show('play'); requestAnimationFrame(frame); });
  return G;
})();
