// Targets: spawning, movement patterns and hit detection.
VR.targets = (() => {
  const list = [], sparks = [];
  let scene;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function init(s) { scene = s; }
  function spawn(o) {
    const size = o.size * VR.cfg.tSize;
    const m = VR.orb.create();
    m.scale.setScalar(size);
    const home = new THREE.Vector3(rnd(-o.spreadX, o.spreadX), rnd(o.minY, o.maxY), rnd(o.farZ, o.nearZ));
    m.position.copy(home); scene.add(m);
    const move = VR.cfg.tMove === 'default' ? o.move : VR.cfg.tMove;
    const t = { mesh:m, size, home, move, speed:o.speed * VR.cfg.tSpeed, age:0, life:o.life || Infinity, hp:o.hp || 1, maxHp:o.hp || 1, phase:rnd(0, 6), vel:new THREE.Vector3(rnd(-1,1), rnd(-.4,.4), rnd(-.3,.3)).normalize(), turn:0 };
    list.push(t); return t;
  }
  function remove(t, burst) {
    const i = list.indexOf(t); if (i < 0) return;
    list.splice(i, 1); scene.remove(t.mesh);
    if (!burst || !VR.cfg.effectsOn) return;
    const glow = color => new THREE.MeshBasicMaterial({ color, transparent:true, toneMapped:false, fog:false });
    const add = (geo, color, scale, extra) => {
      const p = new THREE.Mesh(geo, glow(color)); p.position.copy(t.mesh.position); p.scale.setScalar(scale);
      p.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); scene.add(p); sparks.push(Object.assign({ mesh:p, size:scale, life:.45, full:.45 }, extra));
    };
    // a wire ball that swells and fades, with chips flying out of it
    add(VR.orb.wire, VR.orb.pink, t.size, { v:new THREE.Vector3(), grow:1.1, life:.32, full:.32 });
    for (let j = 0; j < 12; j++) add(VR.orb.chip, VR.orb.CHIPS[j % 3], t.size * rnd(.6, 1.5), { v:new THREE.Vector3(rnd(-5,5), rnd(-2,6), rnd(-5,5)) });
  }
  function clear() {
    while (list.length) remove(list[0]);
    for (const s of sparks.splice(0)) { scene.remove(s.mesh); s.mesh.material.dispose(); }
  }
  function update(dt, onExpire) {
    VR.orb.tick(dt);
    for (const t of list.slice()) {
      t.age += dt; const p = t.mesh.position, s = t.speed, a = t.age * s + t.phase;
      if (t.move === 'strafe') p.x = t.home.x + Math.sin(a * .8) * 4;
      else if (t.move === 'jump') { p.x = t.home.x + Math.sin(a * .5) * 3; p.y = t.home.y + Math.abs(Math.sin(a * 2)) * 2.2; }
      else if (t.move === 'random') {
        if ((t.turn -= dt) <= 0) { t.turn = rnd(.35, 1.1); t.vel.set(rnd(-1,1), rnd(-.5,.5), rnd(-.3,.3)).normalize(); }
        p.addScaledVector(t.vel, s * 3.5 * dt);
        for (const k of ['x','y','z']) { const lim = k === 'x' ? 5 : k === 'y' ? 2 : 3; if (Math.abs(p[k] - t.home[k]) > lim) t.vel[k] = -Math.sign(p[k] - t.home[k]) * Math.abs(t.vel[k]); }
        p.y = Math.max(p.y, .6);
      }
      t.mesh.lookAt(VR.player.pos.x, 1.6, VR.player.pos.z); VR.orb.animate(t.mesh, t.age);
      if (t.age > t.life) { remove(t); onExpire && onExpire(); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt; const left = Math.max(0, s.life / s.full);
      s.mesh.material.opacity = Math.min(1, left * 1.6);
      if (s.grow) s.mesh.scale.setScalar(s.size * (1 + s.grow * (1 - left * left)));
      else { s.v.y -= 14 * dt; s.mesh.position.addScaledVector(s.v, dt); s.mesh.rotation.x += 9 * dt; }
      if (s.life <= 0) { scene.remove(s.mesh); s.mesh.material.dispose(); sparks.splice(i, 1); }
    }
  }
  return { init, spawn, remove, clear, update, list };
})();
