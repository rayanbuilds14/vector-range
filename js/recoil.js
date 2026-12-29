// Valorant-style recoil. Every gun has a fixed spray pattern: the first shot is exact, then the spray climbs,
// levels off and sways sideways. The view follows part of the kick and bullets land above the crosshair,
// so you counter it by pulling the mouse against the pattern. All angles are in degrees.
VR.recoil = (() => {
  // climb: highest point, rise: shots to get there, sway: side to side reach, start: shot where sway begins,
  // period: shots per full sway, side: first direction (1 right, -1 left), settle: recovery speed
  const PATTERN = {
    pistol: { climb:3.4, rise:5,  sway:.5,  start:2, period:7,  side:1,  settle:11 },
    smg:    { climb:4.6, rise:10, sway:1.7, start:6, period:17, side:-1, settle:10 },
    rifle:  { climb:6.4, rise:9,  sway:2.1, start:7, period:16, side:1,  settle:9 },
    shotgun:{ climb:4.2, rise:1,  sway:0,   start:9, period:9,  side:1,  settle:6 },
    sniper: { climb:5,   rise:1,  sway:0,   start:9, period:9,  side:1,  settle:5 },
    heavy:  { climb:5.6, rise:14, sway:2.4, start:9, period:24, side:-1, settle:8 }
  };
  const VIEW = .6, RAD = Math.PI / 180;            // share of the kick that moves the camera
  const s = { PATTERN, shots:0, up:0, side:0, viewUp:0, viewSide:0, idle:0 };
  // where shot number n lands relative to where you aimed, as [up, right]
  function at(id, n) {
    const p = PATTERN[id]; if (!p || n <= 0) return [0, 0];
    const u = Math.min(1, n / p.rise), up = p.climb * u * (1.45 - .45 * u);
    const k = Math.max(0, n - p.start), side = p.side * p.sway * Math.min(1, k / 4) * Math.sin(k / p.period * Math.PI * 2);
    return [up, side];
  }
  function reset() { s.shots = s.up = s.side = s.viewUp = s.viewSide = s.idle = 0; }
  // forget the spray but let the view glide back, used when switching weapons
  function release() { s.shots = s.up = s.side = s.idle = 0; }
  // call after a bullet has left the barrel. scale: aiming, crouching and the recoil setting
  // wild: 0 to 1, how much you are moving; the kick gets far stronger and jumps around at random
  function kick(id, scale, wild = 0) {
    s.shots = Math.round(s.shots) + 1; s.idle = 0;
    const [u, r] = at(id, s.shots); s.up = (u * (1 + wild * 1.2) + Math.random() * wild * 3) * scale; s.side = (r + (Math.random() - .5) * (.25 + wild * 11)) * scale;
  }
  function update(dt, id, rate) {
    s.idle += dt;
    if (s.idle > Math.min(.22, rate * 1.25 + .02)) { const f = Math.exp(-(PATTERN[id] ? PATTERN[id].settle : 9) * dt); s.shots *= f; s.up *= f; s.side *= f; }
    const v = 1 - Math.exp(-26 * dt);
    s.viewUp += (s.up * VIEW - s.viewUp) * v; s.viewSide += (s.side * VIEW - s.viewSide) * v;
  }
  // camera offset in radians, and the extra angle between crosshair and bullet
  const view = () => [s.viewUp * RAD, s.viewSide * RAD];
  const bullet = () => [(s.up - s.viewUp) * RAD, (s.side - s.viewSide) * RAD];
  return Object.assign(s, { at, kick, update, reset, release, view, bullet });
})();
