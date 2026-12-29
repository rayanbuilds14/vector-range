// First-person hands and arms: bare hands with knuckles, tendons and nails, in long sleeves. Each hand is sculpted as one smooth surface from posed finger bones,
// so fingers, palm and thumb blend together and actually wrap around the grip.
// Bone points are [right, up, forward] in metres, relative to the part being held.
VR.hands = (() => {
  const lerp = (a, b, t) => a + (b - a) * t, clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ---- poses: palm = [a, b, radiusA, radiusB]; fingers = joints + radii ----
  // Around a pistol grip. slope tilts the grip; index 'trigger' or 'wrap'.
  function gripPose(o = {}) {
    const slope = o.slope == null ? .21 : o.slope, front = y => .0225 - (o.thin || 0) + (y + .02) * slope;
    const curl = (y, r) => ({ pts:[[.036, y + .009, -.03], [.0345, y + .003, front(y) + .003], [-.019, y, front(y) + .0125], [-.0335, y + .001, front(y) - .013]], r:[.0125, r, r * .96, r * .84] });
    const wrist = o.wrist || [.021, -.068, -.108];
    const index = o.index === 'wrap' ? curl(-.029, .0105) : { pts:[[.036, -.02, -.026], [.0385, -.016, .018], [.024, -.019, .05], [.007, -.02, .0585]], r:[.0125, .0105, .0095, .0085] };
    return {
      wrist, elbow:o.elbow || [.13, -.33, -.62], back:[.93, .1, -.35],
      palm:[[wrist, [.034, -.024, -.034], .02, .0145], [wrist, [.0345, -.046, -.034], .02, .0145], [wrist, [.0335, -.066, -.036], .02, .014], [wrist, [.031, -.086, -.04], .019, .0125], [wrist, [.0, -.03, -.074], .019, .0165]],
      fingers:[index, curl(-.05, .0108), curl(-.071, .0104), curl(-.0905, .0092),
        { thumb:true, pts:[[.002, -.03, -.077], [-.022, -.019, -.066], [-.0355, -.0125, -.036], [-.036, -.0125, -.005]], r:[.0165, .0135, .0118, .0098] }]
    };
  }
  // Cupped under a fore-end that is 2 * hw wide: fingers close on the right, thumb rests on the left.
  function supportPose(hw, elbow) {
    const x = hw + .0095, finger = (f, r, up) => ({ pts:[[-.004, -.0225, f - .004], [x - .003, -.013, f + .003], [x + .001, .014, f + .006], [x - .0035, .014 + up, f + .006]], r:[.0135, r, r * .95, r * .83] });
    const wrist = [-hw - .022, -.052, -.074];
    return {
      wrist, elbow:elbow || [-.42, -.33, -.62], back:[-.25, -.95, 0],
      palm:[[wrist, [-.004, -.0235, .031], .021, .0135], [wrist, [-.002, -.0245, .009], .021, .014], [wrist, [-.003, -.0245, -.013], .021, .014], [wrist, [-.006, -.0235, -.034], .02, .013], [wrist, [-hw - .004, -.02, -.024], .02, .0165]],
      fingers:[finger(.035, .0106, .02), finger(.0135, .011, .023), finger(-.008, .0106, .02), finger(-.0285, .0094, .015),
        { thumb:true, pts:[[-hw - .004, -.024, -.03], [-hw - .012, -.003, -.01], [-x - .001, .014, .014], [-x + .001, .021, .043]], r:[.0165, .0135, .0118, .0098] }]
    };
  }
  // Second hand of a two-handed pistol hold, wrapped over the first hand.
  function pistolSupportPose() {
    const front = y => .0225 + (y + .02) * .21;
    const curl = (y, r) => ({ pts:[[-.05, y + .006, -.018], [-.0475, y + .001, front(y) + .019], [.012, y - .001, front(y) + .0325], [.048, y, front(y) + .014]], r:[.0125, r, r * .96, r * .84] });
    const wrist = [-.05, -.085, -.1];
    return {
      wrist, elbow:[-.34, -.33, -.58], back:[-.95, 0, -.2],
      palm:[[wrist, [-.049, -.05, -.022], .02, .014], [wrist, [-.05, -.069, -.022], .02, .014], [wrist, [-.049, -.088, -.026], .02, .0135], [wrist, [-.047, -.105, -.03], .019, .012], [wrist, [-.04, -.044, -.055], .019, .016]],
      fingers:[curl(-.057, .0104), curl(-.0775, .0106), curl(-.0975, .0102), curl(-.116, .009),
        { thumb:true, pts:[[-.041, -.046, -.06], [-.0425, -.034, -.036], [-.041, -.0285, -.004], [-.033, -.024, .026]], r:[.016, .0132, .0116, .0096] }]
    };
  }
  const flip = p => [-p[0], p[1], p[2]];
  const mirror = o => ({ wrist:flip(o.wrist), elbow:flip(o.elbow), back:flip(o.back), palm:o.palm.map(([a, b, r, s]) => [flip(a), flip(b), r, s]), fingers:o.fingers.map(f => Object.assign({}, f, { pts:f.pts.map(flip) })) });

  // ---- sculpting ----
  function sculpt(pose) {
    const FAT = 1.17, PALM = 1.14;                                                    // overall thickness of fingers and palm
    const add = (a, b, k) => [a[0] + b[0]*k, a[1] + b[1]*k, a[2] + b[2]*k], unit = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
    const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    const bones = [], seg = (a, b, ra, rb, part, i) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      bones.push({ a, d, inv:1 / (d[0]*d[0] + d[1]*d[1] + d[2]*d[2]), ra, rb, part, i, t:0 });
    };
    pose.palm.forEach(([a, b, ra, rb], i) => seg(a, b, ra * PALM, rb * PALM, -1, i));
    const w = pose.wrist, e = pose.elbow, L = Math.hypot(e[0]-w[0], e[1]-w[1], e[2]-w[2]);
    // wrist and lower forearm: two bones side by side, so it is wider than it is deep
    const back = unit(pose.back), along = unit([0, 1, 2].map(k => e[k] - w[k])), wide = unit(cross(back, along));
    for (const s of [-1, 1]) seg(add(w, wide, s * .007), add(add(w, along, .1), wide, s * .0085), .0215, .0265, -2, 0);
    // knuckles sit proud on the back of the hand; the thumb has its muscle at the base and a web of skin to the index finger
    const thumb = pose.fingers.find(f => f.thumb), first = pose.fingers[0];
    pose.fingers.forEach(f => { if (!f.thumb) { const k = add(f.pts[0], back, .0035); seg(k, add(k, along, .006), .0128, .0095, -3, 0); } });
    seg(add(w, along, -.012), thumb.pts[1], .0205, .0165, -2, 1); seg(thumb.pts[1], first.pts[0], .0105, .0105, -2, 2);
    // which way the back of each finger faces: away from the middle of its curl
    pose.fingers.forEach(f => {
      const mid = [0, 1, 2].map(k => (f.pts[0][k] + f.pts[1][k] + f.pts[2][k] + f.pts[3][k]) / 4);
      f.up = [0, 1, 2].map(i => { const d = unit(add(f.pts[i+1], f.pts[i], -1)), o = add(add(f.pts[i], f.pts[i+1], 1).map(q => q / 2), mid, -1); return unit(add(add(o, back, .004), d, -dot(add(o, back, .004), d))); });
    });
    pose.fingers.forEach((f, n) => { for (let i = 0; i < 3; i++) { seg(f.pts[i], f.pts[i+1], f.r[i] * FAT, f.r[i+1] * FAT, n, i); bones[bones.length-1].up = i ? f.up[i] : back; } });
    const near = (b, x, y, z) => {
      const px = x - b.a[0], py = y - b.a[1], pz = z - b.a[2], t = clamp((px*b.d[0] + py*b.d[1] + pz*b.d[2]) * b.inv); b.t = t;
      return Math.hypot(px - b.d[0]*t, py - b.d[1]*t, pz - b.d[2]*t) - (b.ra + (b.rb - b.ra) * t) * (b.part >= 0 ? 1.03 - .3 * t * (1 - t) : 1);     // fingers are slimmer between the joints
    };
    const field = (x, y, z, list) => {
      let palm = 1, fingers = 1, one = 1, part = -9;
      for (const b of list) {
        const d = near(b, x, y, z);
        if (b.part < 0) palm = smin(palm, d, .012);
        else { if (b.part !== part) { fingers = smin(fingers, one, .0018); one = 1; part = b.part; } one = smin(one, d, .004); }
      }
      return smin(palm, smin(fingers, one, .0018), .009);
    };
    // naive surface nets
    const H = .0025, lo = [9, 9, 9], hi = [-9, -9, -9];
    for (const b of bones) for (let k = 0; k < 3; k++) { const p = b.a[k], q = p + b.d[k], r = .034; lo[k] = Math.min(lo[k], p - r, q - r); hi[k] = Math.max(hi[k], p + r, q + r); }
    const nx = Math.ceil((hi[0]-lo[0])/H), ny = Math.ceil((hi[1]-lo[1])/H), nz = Math.ceil((hi[2]-lo[2])/H), id = (i, j, k) => (k * ny + j) * nx + i;
    const v = new Float32Array(nx * ny * nz), cell = new Int32Array(v.length).fill(-1);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) {
      // only the bones that pass close to this row matter
      const Y = lo[1] + j*H, Z = lo[2] + k*H, M = .045, row = bones.filter(b => Y > Math.min(b.a[1], b.a[1] + b.d[1]) - M && Y < Math.max(b.a[1], b.a[1] + b.d[1]) + M && Z > Math.min(b.a[2], b.a[2] + b.d[2]) - M && Z < Math.max(b.a[2], b.a[2] + b.d[2]) + M);
      if (!row.length) { v.fill(1, id(0, j, k), id(0, j, k) + nx); continue; }
      for (let i = 0; i < nx;) {
      const d = field(lo[0] + i*H, Y, Z, row); v[id(i, j, k)] = d;
      // far from the surface: skip ahead, the field cannot cross zero sooner than its own distance
      let skip = Math.max(1, Math.floor((Math.abs(d) - .008) / H)); for (let s = 1; s < skip && i + s < nx; s++) v[id(i + s, j, k)] = d; i += skip;
      }
    }
    const pos = [], corner = []; for (let c = 0; c < 8; c++) corner.push([c & 1, c >> 1 & 1, c >> 2]);
    for (let k = 0; k < nz-1; k++) for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
      let mask = 0; for (let c = 0; c < 8; c++) if (v[id(i + corner[c][0], j + corner[c][1], k + corner[c][2])] < 0) mask |= 1 << c;
      if (!mask || mask === 255) continue;
      let n = 0, sx = 0, sy = 0, sz = 0;
      for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) { const o = c | bit; if (o === c || (mask >> c & 1) === (mask >> o & 1)) continue;
        const A = corner[c], B = corner[o], va = v[id(i+A[0], j+A[1], k+A[2])], vb = v[id(i+B[0], j+B[1], k+B[2])], t = va / (va - vb);
        sx += lerp(A[0], B[0], t); sy += lerp(A[1], B[1], t); sz += lerp(A[2], B[2], t); n++; }
      cell[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx/n)*H, lo[1] + (j + sy/n)*H, lo[2] + (k + sz/n)*H);
    }
    const index = [], quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz-1; k++) for (let j = 1; j < ny-1; j++) for (let i = 1; i < nx-1; i++) {
      const s = v[id(i, j, k)] < 0;
      if (s !== v[id(i+1, j, k)] < 0) quad(cell[id(i,j-1,k-1)], cell[id(i,j,k-1)], cell[id(i,j,k)], cell[id(i,j-1,k)], s);
      if (s !== v[id(i, j+1, k)] < 0) quad(cell[id(i-1,j,k-1)], cell[id(i-1,j,k)], cell[id(i,j,k)], cell[id(i,j,k-1)], s);
      if (s !== v[id(i, j, k+1)] < 0) quad(cell[id(i-1,j-1,k)], cell[id(i,j-1,k)], cell[id(i,j,k)], cell[id(i-1,j,k)], s);
    }
    // normals from the field, colour zones from the closest bone
    const count = pos.length / 3, nor = new Float32Array(pos.length), col = new Float32Array(pos.length), uv = new Float32Array(count * 2), out = new Float32Array(pos.length), E = .0012;
    const SKIN = [.30, .142, .082], FLUSH = [.34, .115, .075], INNER = [.37, .19, .12], NAIL = [.47, .27, .2], FOLD = [.15, .058, .034];
    const joints = []; pose.fingers.forEach(f => f.pts.forEach((q, i) => joints.push([!i && !f.thumb ? add(q, back, .012) : q, f.r[i] * FAT * (i ? 1.15 : 1)])));
    const mix = (c, d, t) => { for (let k = 0; k < 3; k++) c[k] = lerp(c[k], d[k], t); };
    for (let i = 0; i < count; i++) {
      const x = pos[i*3], y = pos[i*3+1], z = pos[i*3+2];
      const close = []; let best = null, bd = 9, other = 9;                            // other = next finger beside this one
      for (const b of bones) {
        const d = near(b, x, y, z); if (d < .02) close.push(b);
        if (d < bd) { if (best && best.part >= 0 && best.part !== b.part) other = Math.min(other, bd); bd = d; best = b; } else if (b.part >= 0 && b.part !== best.part) other = Math.min(other, d);
      }
      let gx = field(x+E,y,z,close) - field(x-E,y,z,close), gy = field(x,y+E,z,close) - field(x,y-E,z,close), gz = field(x,y,z+E,close) - field(x,y,z-E,close); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      near(best, x, y, z); const t = best.t, c = SKIN.slice(), n = [gx, gy, gz];
      mix(c, INNER, smooth(.1, .9, -dot(n, best.up || back)) * .45);                    // palm side is paler
      let warm = 0; for (const [q, r] of joints) warm = Math.max(warm, 1 - smooth(.35, 1.75, Math.hypot(x - q[0], y - q[1], z - q[2]) / r));
      mix(c, FLUSH, warm * .75);                                                       // redder at knuckles, joints and fingertips
      if (best.part >= 0) {
        if (best.i) mix(c, FOLD, (1 - smooth(0, .09, t)) * .4);                         // skin folds at the joints
        if (best.i === 2) {                                                            // finger nail with a darker rim
          const top = dot(n, best.up), nail = smooth(.5, .62, top) * smooth(.36, .44, t), rim = nail * (1 - smooth(.62, .76, top) * smooth(.44, .54, t));
          mix(c, NAIL, nail); mix(c, FOLD, rim * .55);
        }
        mix(c, FOLD, (1 - smooth(0, .0045, other - bd)) * .6);                          // shadow where two fingers press together
      }
      for (let k = 0; k < 3; k++) col[i*3+k] = c[k];
      out[i*3] = x; out[i*3+1] = y; out[i*3+2] = -z; nor[i*3] = gx; nor[i*3+1] = gy; nor[i*3+2] = -gz;
      uv[i*2] = (x * .8 + z) / .032; uv[i*2+1] = (y + x * .3) / .032;
    }
    const g = new THREE.BufferGeometry(); g.setIndex(index);
    g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return g;
  }

  // forearm: cuff, creased sleeve and an armour plate. Built along +y, wrist at 0.
  const turn = (pts, seg = 28, from = 0, len = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg, from, len);
  let armGeo;
  function armParts() {
    if (armGeo) return armGeo;
    const sleeve = [[.092, .034], [.094, .0415], [.1, .0435], [.112, .0435], [.116, .041]];
    for (let i = 1; i <= 40; i++) { const u = i / 40; sleeve.push([.116 + u * .62, .041 + u * .034 + Math.sin(u * 38 + Math.sin(u * 9) * 2) * .0013 * (1 - u * .5)]); }
    const cloth = turn(sleeve, 36), p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {                                              // diagonal fabric folds
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .035 * smooth(.12, .2, y) * Math.sin(a * 2 + y * 42) * Math.sin(y * 23 + a);
      p.setXYZ(i, x * k, y, z * k);
    }
    cloth.computeVertexNormals();
    const plate = turn([[.15, .043], [.153, .0515], [.165, .0535], [.27, .06], [.285, .0585], [.289, .049]], 14, 0, 2.1);
    const line = turn([[.168, .0535], [.169, .0551], [.176, .0555], [.177, .054]], 14, .12, 1.86);
    return armGeo = { cloth, plate, line };
  }

  // tiling normal map of fine skin lines: borders between small cells, plus pores
  function skin() {
    const N = 256, C = 18, h = new Float32Array(N * N), seed = []; for (let i = 0; i < C * C * 2; i++) seed.push(Math.random());
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * C, v = y / N * C, cu = Math.floor(u), cv = Math.floor(v); let a = 9, b = 9;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = ((cv + j + C) % C * C + (cu + i + C) % C) * 2, d = Math.hypot(cu + i + seed[k] - u, cv + j + seed[k+1] - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      h[y * N + x] = Math.min(1, (b - a) * 3.5);
    }
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), at = (x, y) => h[(y + N) % N * N + (x + N) % N];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = at(x-1, y) - at(x+1, y), dy = at(x, y+1) - at(x, y-1), l = Math.hypot(dx, dy, 1.6), i = (y * N + x) * 4; im.data[i] = (dx / l * .5 + .5) * 255; im.data[i+1] = (dy / l * .5 + .5) * 255; im.data[i+2] = (1.6 / l * .5 + .5) * 255; im.data[i+3] = 255; }
    g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }

  const shapes = {};
  const handMat = {};
  function create(kind, m, o = {}) {
    const key = kind + (o.hw || '');
    const pose = (shapes[key] = shapes[key] || (() => {
      const p = kind === 'grip' ? gripPose()
        : kind === 'knife' ? gripPose({ index:'wrap', slope:0, thin:.02, elbow:[.14, -.62, -.42] })
        : kind === 'fist' ? mirror(gripPose({ index:'wrap', slope:0, thin:.024, elbow:[.14, -.5, -.5] }))
        : kind === 'support' ? supportPose(o.hw) : kind === 'pistolSupport' ? pistolSupportPose()
        : mirror(gripPose({ index:'wrap', slope:0, wrist:[.05, -.072, -.1], elbow:[.42, -.33, -.6] }));
      return { pose:p, geo:sculpt(p) };
    })());
    const g = new THREE.Group(), P = pose.pose;
    handMat.v = handMat.v || new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.56, metalness:0, normalMap:skin(), normalScale:new THREE.Vector2(.55, .55), envMapIntensity:.55 });
    g.add(new THREE.Mesh(pose.geo, handMat.v));
    const arm = new THREE.Group(), A = armParts();
    for (const [geo, mat] of [[A.cloth, m.sleeve], [A.plate, m.armour], [A.line, m.accent]]) arm.add(new THREE.Mesh(geo, mat));
    const from = new THREE.Vector3(P.wrist[0], P.wrist[1], -P.wrist[2]), dir = new THREE.Vector3(P.elbow[0], P.elbow[1], -P.elbow[2]).sub(from).normalize();
    // keep the armour plate on the upper side of the forearm
    const up = new THREE.Vector3(P.wrist[0] < 0 ? -.35 : .1, 1, 0).addScaledVector(dir, -dir.y).normalize(), side = new THREE.Vector3().crossVectors(dir, up).normalize(); up.crossVectors(side, dir);
    arm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, dir, up)); arm.rotateY(-1.05);
    arm.position.copy(from); g.add(arm);
    return g;
  }
  return { create };
})();
