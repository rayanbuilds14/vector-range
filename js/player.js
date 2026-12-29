// First-person movement with acceleration, gravity and box collision.
VR.player = (() => {
  const pos = new THREE.Vector3(0, 0, 6), vel = new THREE.Vector3();
  const s = { pos, vel, yaw:0, pitch:0, height:1.7, onGround:true, down:{}, sprint:false, crouch:false, low:false, ride:null };
  const R = .4;
  function reset() { pos.set(0, 0, 6); vel.set(0,0,0); s.yaw = 0; s.pitch = 0; s.ride = null; }
  // touching is not overlapping: without the small margin, rounding errors push the player along the whole wall
  const EPS = 1e-6;
  function overlaps(b, h) {
    const c = b.mesh.position, e = b.half;
    return Math.abs(pos.x - c.x) < e.x + R - EPS && Math.abs(pos.z - c.z) < e.z + R - EPS && pos.y < c.y + e.y - EPS && pos.y + h > c.y - e.y;
  }
  function moveAxis(axis, amt, h) {
    pos[axis] += amt;
    for (const b of VR.arena.solids) {
      if (!overlaps(b, h)) continue;
      const c = b.mesh.position[axis], e = b.half[axis];
      const top = b.mesh.position.y + b.half.y;
      if (axis === 'y') {
        if (amt <= 0) { pos.y = top; s.onGround = true; s.ride = b.mesh; } else pos.y = b.mesh.position.y - b.half.y - h;
        vel.y = 0;
      } else if (s.onGround && top - pos.y <= .45) pos.y = top;       // step up stairs
      else { pos[axis] = c + (pos[axis] > c ? 1 : -1) * (e + R); vel[axis] = 0; }
    }
  }
  function press(action) {
    const c = VR.cfg;
    if (action === 'sprint' && c.sprintMode === 'toggle') s.sprint = !s.sprint;
    if (action === 'crouch' && c.crouchMode === 'toggle') s.crouch = !s.crouch;
  }
  function update(dt) {
    const k = s.down, c = VR.cfg;
    if (c.sprintMode === 'hold') s.sprint = !!k.sprint;
    if (c.crouchMode === 'hold') s.crouch = !!k.crouch;
    let h = s.crouch ? 1.1 : 1.7;
    // stay crouched if there is no headroom
    if (!s.crouch && s.low && VR.arena.solids.some(b => overlaps(b, 1.7))) h = 1.1;
    s.low = h < 1.6;
    s.height += (h - s.height) * (1 - Math.exp(-14 * dt));
    const f = (k.forward ? 1 : 0) - (k.back ? 1 : 0), r = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    const speed = (h < 1.6 ? 2.8 : s.sprint && f > 0 ? 8.5 : 5.2) * (VR.weapons.def.run || 1), len = Math.hypot(f, r) || 1;
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    const tx = (r * cos - f * sin) / len * speed, tz = (-r * sin - f * cos) / len * speed;
    // Frame-rate-independent acceleration and braking for smoother starts and stops.
    const hasInput = !!(f || r);
    const rate = s.onGround ? (hasInput ? 15 : 19) : 2.8;
    const a = 1 - Math.exp(-rate * dt);
    vel.x += (tx - vel.x) * a; vel.z += (tz - vel.z) * a;
    if (k.jump && s.onGround) { vel.y = 6.5; s.onGround = false; VR.audio.fx('jump'); }
    vel.y -= 18 * dt;
    if (s.onGround && s.ride) { const p = VR.arena.platforms.find(p => p.mesh === s.ride); if (p) pos.x += p.dx; }
    moveAxis('x', vel.x * dt, h); moveAxis('z', vel.z * dt, h);
    s.onGround = false; s.ride = null; moveAxis('y', (vel.y + 9 * dt) * dt, h);   // average speed of this frame
  }
  return Object.assign(s, { update, reset, press });
})();
