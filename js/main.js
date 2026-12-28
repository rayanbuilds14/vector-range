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
  lamp(0xfff1e0, .9, -1, 1.6, .8); lamp(0x66d8ff, .6, -1.5, .2, -1); lamp(0xff6fb8, .3, 1.5, .5, -.8);
  gunScene.add(new THREE.HemisphereLight(0xdfe8ff, 0x30304a, .35), W.group);
  VR.arena.build(scene); VR.targets.init(scene);
  const G = { playing:false, paused:false };
  const ray = new THREE.Raycaster(), tracers = [];
  let mouse = false, aim = false, trigger = false, last = performance.now(), t = 0, markT = 0, bloom = 0, kickOwed = 0;
  let cameraKick = 0, cameraKickSide = 0;

  function applySettings() {
    VR.arena.graphics(renderer);
    camera.aspect = gunCam.aspect = innerWidth / innerHeight; gunCam.updateProjectionMatrix();
  }
  function lock() {
    const r = canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  }
  function release() { P.down = {}; mouse = aim = trigger = false; }
  function play(id) {
    VR.audio.init(); P.reset(); W.equip(VR.cfg.gun); P.sprint = P.crouch = false; release();
    M.start(id); G.playing = true; G.paused = false; VR.ui.menu(false); lock();
  }
  function pause() { if (!G.playing || G.paused) return; G.paused = true; release(); VR.ui.menu(true); VR.ui.show('play'); }
  function resume() { G.paused = false; VR.ui.menu(false); VR.audio.init(); lock(); }
  function stop() { G.playing = G.paused = false; release(); VR.ui.menu(true); }
  function quit() { if (M.active) M.finish(); else { VR.targets.clear(); stop(); VR.ui.show('play'); } }

  function spreadNow() {
    const moving = Math.hypot(P.vel.x, P.vel.z), x = VR.cfg.xh;
    const move = x.moveErr ? (moving * .004 + (P.onGround ? 0 : .03)) : 0;
    const fire = x.fireErr ? bloom * W.def.spread : 0;
    const base = W.def.pellets > 1 ? W.def.spread : W.def === W.LIST.sniper ? W.def.spread * (1 - W.ads) : W.def.spread * .15;
    return (base + move + fire) * (P.crouch ? .7 : 1);
  }
  function cast(spread) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    const dir = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyQuaternion(camera.quaternion);
    ray.set(camera.position, dir);
    const meshes = VR.targets.list.map(x => x.mesh).concat(VR.arena.solids.map(s => s.mesh));
    const h = ray.intersectObjects(meshes, false)[0];
    return { target: h && VR.targets.list.find(x => x.mesh === h.object), point: h ? h.point : camera.position.clone().addScaledVector(dir, 80) };
  }
  function shoot() {
    const spread = spreadNow();
    if (!W.fire()) return;
    const tracking = M.active && M.LIST[M.active].track;
    if (!tracking) M.stats.shots++;
    const hits = new Set();
    for (let i = 0; i < W.def.pellets; i++) {
      const c = cast(spread);
      if (c.target) hits.add(c.target);
      if (VR.cfg.effectsOn && i < 4) {
        const from = new THREE.Vector3(.18 * (1 - W.ads), -.13, -.8).applyQuaternion(camera.quaternion).add(camera.position);
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, c.point]), new THREE.LineBasicMaterial({ color:W.def.color }));
        scene.add(line); tracers.push({ line, life:.06 });
      }
    }
    if (hits.size) {
      // a shot counts as one hit for accuracy, even if pellets clip several targets
      const before = M.stats.hits;
      hits.forEach(x => { if (tracking) { markT = .1; VR.audio.fx('hit'); } else M.hit(x); });
      if (!tracking) M.stats.hits = before + 1;
      markT = .12;
    }
    // Stylized arcade camera feedback with a smooth spring return; not a real-weapon simulation.
    const k = Math.min(.075, W.def.kick * (1 - W.ads * .25) * 1.35);
    cameraKick = Math.min(.11, cameraKick + k);
    cameraKickSide = Math.max(-.018, Math.min(.018, cameraKickSide + (Math.random() - .5) * k * .22));
    P.pitch += k * .48; kickOwed += k * .48;
    bloom = Math.min(4, bloom + 1);
  }
  // tracking accuracy = share of firing time with the crosshair on the target
  function trackScore(dt) {
    if (!mouse || W.reloadT > 0) return;
    M.stats.fireTime += dt;
    if (cast(0).target) { M.stats.onTime += dt; M.stats.score += dt * 100; }
  }
  function hud() {
    const st = M.stats, r = M.avg(st.reacts), tracking = M.active === 'tracking';
    $('hScore').textContent = Math.round(st.score);
    $('hTime').textContent = M.active ? Math.ceil(M.left) : '∞';
    $('hAcc').textContent = Math.round(M.accuracy(st)) + '%';
    $('hReact').textContent = r && !tracking ? r + 'ms' : '-';
    $('mode').textContent = M.active ? M.LIST[M.active].name.toUpperCase() : 'FREE RANGE';
    $('wName').textContent = W.def.name;
    $('hAmmo').textContent = W.reloadT > 0 ? 'RELOADING' : W.ammo + ' / ' + W.def.mag;
    $('hitmark').style.opacity = markT > 0 ? 1 : 0;
    const pad = !M.active && VR.arena.pads.find(p => Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.6);
    $('hint').textContent = !document.pointerLockElement ? 'Click to capture the mouse' : pad ? `Press ${VR.cfg.keys.use.replace('Key','')} to start ${M.LIST[pad.id].name}` : 'Esc pause · Tab scoreboard';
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
        P.update(dt);
        if (mouse && (W.def.auto || trigger)) shoot();
        trigger = false; bloom = Math.max(0, bloom - dt * 7); markT -= dt;
        const back = Math.min(kickOwed, (1 - Math.exp(-13 * dt)) * kickOwed);
        kickOwed -= back; P.pitch -= back;
        cameraKick *= Math.exp(-11 * dt); cameraKickSide *= Math.exp(-14 * dt);
        M.update(dt); if (M.active === 'tracking') trackScore(dt);
      }
      for (let i = tracers.length - 1; i >= 0; i--) if ((tracers[i].life -= dt) <= 0) { const x = tracers[i].line; scene.remove(x); x.geometry.dispose(); x.material.dispose(); tracers.splice(i, 1); }
    }
    if (G.playing) {
      const moveAmount = P.onGround ? Math.min(1, Math.hypot(P.vel.x, P.vel.z) / 5.5) : 0;
      const walkBob = Math.sin(t * 9.5) * .012 * moveAmount;
      camera.position.set(P.pos.x, P.pos.y + P.height - .1 + walkBob, P.pos.z);
      camera.rotation.set(P.pitch - cameraKick, P.yaw + cameraKickSide, 0);
      W.update(G.paused ? 0 : dt, aim, P.onGround ? Math.min(1.5, Math.hypot(P.vel.x, P.vel.z) / 5) : 0, t);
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
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) { if (G.paused) resume(); else { document.exitPointerLock(); pause(); } } return; }
    if (G.paused) return;
    e.preventDefault();
    const a = action(e.code); if (!a) return;
    P.down[a] = true; if (e.repeat) return;
    P.press(a);
    if (a === 'reload') W.reload();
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
    if (e.button === 2) aim = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse = false; if (e.button === 2) aim = false; });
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
