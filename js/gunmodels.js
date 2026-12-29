// Puts the weapons together from models/*.js: the body, the parts that move, an open sight where needed and the gloves.
// Numbers are [forward, up] in metres, measured from the top of the pistol grip.
// sight: height of the aim point. eye: how far the grip is from the eye while aiming (no eye = full-screen scope).
VR.gunmodels = (() => {
  const K = VR.gunkit;
  const G = () => new THREE.Group();
  const SIZE = 1.17;                        // guns, hands and knife together, compared with the numbers below
  // window frame facing the shooter
  function frame(p, mat, w, h, t, len, y, f, r = .006) {
    const q = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]], s = K.path(q(w/2, h/2), new THREE.Shape(), r); s.holes.push(K.path(q(w/2 - t, h/2 - t), new THREE.Path(), r * .7));
    let g = new THREE.ExtrudeGeometry(s, { depth:len - .002, bevelEnabled:true, bevelThickness:.001, bevelSize:.001, bevelOffset:-.001, bevelSegments:1, curveSegments:5 }); if (g.index) g = g.toNonIndexed();
    return K.place(K.crease(g), mat, p, 0, y, -f - len / 2);
  }

  // open sight with clear glass, the player's own crosshair shows inside it (see reticle); returns the height of the aim point
  function optic(body, m, f, y) {
    const cy = y + .05;
    K.profile(body, [[f-.05,y-.004],[f+.05,y-.004],[f+.046,y+.012],[f+.034,y+.02],[f-.04,y+.02],[f-.048,y+.012]], .044, m.black, { bevel:.007, round:.008 });
    frame(body, m.black, .068, .064, .0065, .036, cy, f + .008, .017);
    K.place(new THREE.PlaneGeometry(.056, .052), m.glass, body, 0, cy, -f - .014);
    return cy;
  }
  // Realistic models from models/*.js (made by the artists in credits.js).
  // muzzle: [forward, up] of the barrel end. optic: [forward, up] where the open sight is mounted. sight: aim point of a gun's own sights.
  const REAL = {
    // hip = where the gun is held: [right, up, back, turn inwards, tilt up, roll]; eye = distance to the sight while aiming
    pistol: { travel:.03, muzzle:[.176,.0245], sight:.045, eye:.31, hip:[.115,-.115,-.32,.07,.04,0], length:.3 },
    rifle:  { travel:.07, muzzle:[.615,.0255], optic:[.04,.06], eye:.15, hip:[.14,-.16,-.32,.07,.03,0], length:.65 },
    smg:    { travel:.03, muzzle:[.46,.034], optic:[.115,.096], eye:.135, hip:[.15,-.185,-.35,.08,.03,0], length:.45 },
    shotgun:{ travel:.075, muzzle:[.65,.0375], optic:[.125,.061], eye:.15, hip:[.145,-.145,-.3,.07,.03,0], length:.55 },
    sniper: { travel:.08, muzzle:[.92,.044], sight:.09, hip:[.155,-.17,-.31,.07,.03,0], length:.9 },
    // spin: height of the axis the barrels turn around. post: the scope stands on a post this high. 
    heavy:  { muzzle:[.79,-.052], spin:-.09, optic:[.138,.127], post:.124, eye:.22, hip:[.29,-.24,-.5,.09,.03,0], length:.7 }
  };
  for (const k of ['gunmetal', 'shell', 'black']) VR.modelkit.worn(K.materials()[k], -.03, true);   // the sights are as used as the guns
  const MOVES = ['slide','mag'], HIDE = ['rear'];
  function real(id) {
    const d = Object.assign({ body:G(), mag:G() }, REAL[id]);
    for (const p in VR.models[id].parts) {
      if (HIDE.includes(p)) continue;
      const to = MOVES.includes(p) ? (d[p] = d[p] || G()) : d.body, m = VR.modelkit.mesh(id, p);
      if (p === 'spin') { d.barrels = G(); d.barrels.position.y = d.spin; m.position.y = -d.spin; d.barrels.add(m); } else to.add(m);
    }
    if (d.optic) { const o = G(), k = .8, [f, y] = d.optic, glass = G(); d.sight = y + optic(glass, K.materials(), 0, 0) * k; glass.scale.setScalar(k); glass.position.set(0, y, -f); o.add(glass); if (d.post) K.box(o, K.materials().black, .02, d.post, .045, 0, d.optic[1] - d.post / 2, d.optic[0]); K.bake(o); d.body.add(o); }
    return d;
  }
  // The whole right arm with the knife is one part, so attacks can swing it.
  function knife() {
    const arm = G(), root = G(); arm.add(VR.modelkit.mesh('knife', 'body'), VR.gloves.create(VR.poses.knife.right)); arm.scale.setScalar(SIZE); root.add(arm);
    const leftHand = VR.gloves.create(VR.poses.knife.left); leftHand.scale.setScalar(SIZE); root.add(leftHand);
    return { root, arm, leftHand, leftHome:leftHand.position.clone(), muzzle:[0,0], sight:0, length:.3 };
  }

  function create(id) {
    if (id === 'knife') return knife();
    const d = real(id), root = G(), pose = VR.poses[id], out = Object.assign(d, { root });
    for (const k of ['body','slide','mag','barrels']) if (d[k]) root.add(d[k]);
    const right = VR.gloves.create(pose.right); root.add(right); out.rightHand = right; out.rightHome = right.position.clone();
    const left = VR.gloves.create(pose.left); root.add(left);
    out.leftHand = left; out.leftHome = left.position.clone();
    root.scale.setScalar(SIZE); out.reticle = !!out.eye; out.sight *= SIZE;
    return out;
  }
  return { create };
})();
