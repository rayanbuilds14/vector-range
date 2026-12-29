// How a weapon is taken out: it swings up with some weight, the left hand joins, then the hands work the action.
// p runs from 0 (just switched) to 1 (settled). Offsets are [right, up, back] in metres.
VR.equip = (() => {
  const TIME = { pistol:.7, smg:.8, rifle:.85, shotgun:.85, sniper:.95, heavy:.95, knife:.7 };   // seconds
  const READY = .72;                       // from this point the weapon can shoot
  const AWAY = .13, WAIT = .05;            // seconds the old weapon needs to drop out of view, and when the new one starts
  const smooth = (a, b, p) => { const t = Math.max(0, Math.min(1, (p - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); };
  const win = (p, a, b, c, d) => smooth(a, b, p) * (1 - smooth(c, d, p));      // up between a and b, down between c and d
  const spring = p => p <= 0 ? 1 : p >= 1 ? 0 : (Math.cos(4.6 * p) + .9 * Math.sin(4.6 * p)) * Math.exp(-6.4 * p) * (1 - p * p * p);   // 1 to 0, a little too far, back
  const jolt = (p, at) => p < at ? 0 : Math.exp(-(p - at) * 22) * Math.sin((p - at) * 45);
  // grab: when the hand is at the part. pull: when the part is back. hand: way from the grip to that part. tilt: how far the gun turns meanwhile
  const ACTION = {
    pistol:  { side:'left',  grab:[.3,.44,.58,.72], pull:[.44,.53,.54,.58], hand:[.02,.05,.0], move:.03, tilt:[.1,.05,.2] },
    rifle:   { side:'right', grab:[.3,.45,.6,.74],  pull:[.45,.55,.56,.6],  hand:[.045,.025,-.17], move:.07, tilt:[.05,.05,.2] },
    sniper:  { side:'right', grab:[.3,.44,.62,.74], pull:[.44,.53,.55,.62], hand:[.045,.05,-.05], move:.08, tilt:[.04,.04,.16] },
    smg:     { side:'left',  grab:[.3,.46,.52,.6],  hand:[-.03,.1,.03], tilt:[.03,-.03,-.12], hit:.56 },
    shotgun: { side:'right', grab:[.3,.45,.6,.74], pull:[.45,.55,.56,.6], hand:[.045,.045,-.17], move:.07, tilt:[.05,.05,.2] },
    heavy:   { tilt:[0,0,0] }
  };
  const zero = [0, 0, 0];
  function pose(id, p) {
    const a = ACTION[id], k = spring(p), r = spring(p * 1.08 - .06), o = { x:.06 * k, y:-.25 * k, z:.08 * k, rx:-.6 * r, ry:.36 * r, rz:.42 * r, left:zero, right:zero, part:0 };
    if (!a) return o;                      // knife, see weapons.js
    const grab = a.grab ? win(p, ...a.grab) : a.pull ? win(p, .28, .4, .6, .78) : 0, pull = a.pull ? win(p, ...a.pull) : 0, hit = jolt(p, a.hit || (a.pull ? a.pull[3] - .01 : .5));
    o.rx += a.tilt[0] * grab + .035 * hit + .03 * pull; o.ry += a.tilt[1] * grab; o.rz += a.tilt[2] * grab; o.z += .02 * pull + .008 * hit; o.y -= .006 * hit;
    const late = 1 - smooth(.04, .3, p), to = a.hand ? a.hand.map((v, i) => v * grab + (i === 2 ? (a.move || 0) * pull : 0)) : zero;
    o.left = [-.1 * late, -.2 * late, .12 * late]; if (a.side === 'left') o.left = o.left.map((v, i) => v + to[i]); if (a.side === 'right') o.right = to;
    o.part = pull; return o;
  }
  // the moments that make a sound: hand pulls back, part snaps forward
  const cues = id => { const a = ACTION[id]; return !a ? [] : a.pull ? [[a.pull[0] + .03, 'rackBack'], [a.pull[3] - .02, 'rackHome']] : a.hit ? [[a.hit, 'rackHome']] : []; };
  return { TIME, READY, AWAY, WAIT, pose, cues, spring, smooth, win };
})();
