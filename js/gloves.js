// The gloved hands. One right-hand model gets finger bones here and is bent into a pose per weapon; the left hand is its mirror image.
// A pose: at = where the middle of the palm sits, turn = [pitch, yaw, roll] of the hand, elbow = point the forearm comes from (all in weapon space),
// fingers = [knuckle, middle, tip, sideways] in degrees from index to little finger, thumb = [towards palm, down, tip].
VR.gloves = (() => {
  const U = .0089, V = (x, y, f) => new THREE.Vector3(x * U, y * U, -f * U), RAD = Math.PI / 180;
  // joints of the open hand as [right, up, forward] in model units
  const BONES = [
    [[18.7, 1.2, 31.6], [17.2, .3, 37.2], [15.5, -.8, 41], [13.6, -1.8, 44]], [[19.2, -1.8, 31.8], [17.6, -2.6, 37.4], [15.4, -4, 40.7], [13, -5.3, 43.2]],
    [[18.9, -4.6, 31], [17.2, -5.7, 36.6], [14.9, -6.9, 39.2], [13, -7.9, 40.9]], [[17.9, -7, 30.2], [16.3, -8.1, 34.9], [14.7, -8.9, 36.5], [13.4, -9.4, 37.8]],
    [[18.4, 1.4, 25], [15.6, 2.9, 29.4], [12.8, 3.5, 32.3], [10.9, 3.7, 35.4]]
  ].map(f => f.map(p => V(...p)));
  const RADIUS = [1.35, 1.4, 1.38, 1.25, 1.3].map(r => r * U), WRIST = V(20.6, 0, 22.4), PALM = V(16.4, -2.4, 30.5), FORE = V(.1, 4.6, -20.5).normalize();
  const axes = BONES.map((f, i) => {
    const a = f[1].clone().sub(f[0]), b = f[3].clone().sub(f[2]);
    return i < 4 ? new THREE.Vector3().crossVectors(a, b).normalize().lerp(new THREE.Vector3(.2, -1, .1).normalize(), .4).normalize() : null;
  });
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // One finer, rounder copy of the model: every edge gets a middle point that follows the curve of the surface.
  function finer(g) {
    const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array), T = Array.from(g.attributes.uv.array), I = g.index.array, mid = {}, out = [];
    const half = (a, b) => {
      const key = a < b ? a + '_' + b : b + '_' + a; if (key in mid) return mid[key];
      const m = [0, 1, 2].map(k => (P[a*3+k] + P[b*3+k]) / 2), n = [0, 1, 2].map(k => N[a*3+k] + N[b*3+k]), l = Math.hypot(...n) || 1, on = c => { const d = [0, 1, 2].reduce((s, k) => s + (m[k] - P[c*3+k]) * N[c*3+k], 0); return [0, 1, 2].map(k => m[k] - d * N[c*3+k]); }, p = on(a), q = on(b);
      for (let k = 0; k < 3; k++) { P.push(m[k] * .4 + (p[k] + q[k]) * .3); N.push(n[k] / l); } for (let k = 0; k < 2; k++) T.push((T[a*2+k] + T[b*2+k]) / 2);
      return mid[key] = P.length / 3 - 1;
    };
    for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i+1], I[i+2]], d = half(a, b), e = half(b, c), f = half(c, a); out.push(a, d, f, d, b, e, f, e, c, d, e, f); }
    return { P:Float32Array.from(P), N:Float32Array.from(N), T:Float32Array.from(T), I:Uint16Array.from(out) };
  }
  // how much each bone moves each point: 0 palm, 1 forearm, then three per finger
  let rest;
  function rig() {
    if (rest) return rest;
    const r = finer(VR.modelkit.geometry('hands', 'hand')), n = r.P.length / 3, w = new Float32Array(n * 17), v = new THREE.Vector3(), line = new THREE.Line3(), q = new THREE.Vector3();
    const cut = BONES.map((f, i) => [0, 1, 2].map(j => { const to = f[j+1].clone().sub(f[j]).normalize(), from = j ? f[j].clone().sub(f[j-1]).normalize() : i < 4 ? f[0].clone().sub(WRIST).normalize() : to; return to.add(from).normalize(); }));
    const far = (a, b) => line.set(a, b).closestPointToPoint(v, true, q).distanceTo(v);
    for (let i = 0; i < n; i++) {
      v.fromArray(r.P, i * 3); const o = i * 17, fore = smooth(24.6 * U, 19.4 * U, -v.z); let best = 0, bd = 9;
      BONES.forEach((f, k) => { const d = Math.min(far(f[0], f[1]), far(f[1], f[2]), far(f[2], f[3])); if (d < bd) { bd = d; best = k; } });
      const f = BONES[best], c = cut[best], a = j => v.clone().sub(f[j]).dot(c[j]) / U;
      let k0 = best < 4 ? smooth(-1.3, 1.5, a(0)) : smooth(-1.5, 3.5, a(0)) * smooth(4.2, 2, bd / U); const k1 = smooth(-1, 1, a(1)), k2 = smooth(-.9, .9, a(2)); k0 *= 1 - fore;
      w[o] = (1 - fore) - k0; w[o+1] = fore; w[o+2+best*3] = k0 * (1 - k1); w[o+3+best*3] = k0 * k1 * (1 - k2); w[o+4+best*3] = k0 * k1 * k2;
    }
    r.w = w; return rest = r;
  }

  const about = (p, q) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  const spin = (axis, deg) => new THREE.Quaternion().setFromAxisAngle(axis, deg * RAD);
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  // matrices of one finger's three bones, in hand space
  function finger(i, a) {
    const f = BONES[i]; let q0, h;
    if (i < 4) { h = axes[i]; q0 = spin(X, -(a[3] || 0)).multiply(spin(h, a[0])); }
    else { const d = f[2].clone().sub(f[1]).normalize(); h = new THREE.Vector3().crossVectors(d, new THREE.Vector3(.6, -.8, 0)).normalize(); q0 = spin(Y, -a[0]).multiply(spin(X, -a[1])); }
    const m = about(f[0], q0), m1 = m.clone().multiply(about(f[1], spin(h, i < 4 ? a[1] : (a[2] || 0) * .6))), m2 = m1.clone().multiply(about(f[2], spin(h, a[2] || 0)));
    return [m, m1, m2];
  }
  const handMatrix = o => { const [p, y, r] = o.turn, e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p * RAD, y * RAD, r * RAD, 'YXZ')); return new THREE.Matrix4().makeTranslation(...o.at).multiply(e).multiply(new THREE.Matrix4().makeTranslation(-PALM.x, -PALM.y, -PALM.z)); };
  const flip = o => Object.assign({}, o, { at:[-o.at[0], o.at[1], o.at[2]], turn:[o.turn[0], -o.turn[1], -o.turn[2]], elbow:[-o.elbow[0], o.elbow[1], o.elbow[2]] });

  // bends the hand into the pose; the result is relative to `at`, so the hand can be moved as one part
  function shape(o) {
    const left = o.side === 'left'; if (left) o = flip(o);
    const r = rig(), H = handMatrix(o), inv = H.clone().invert(), B = [new THREE.Matrix4()];
    const aim = new THREE.Vector3(...o.elbow).applyMatrix4(inv).sub(WRIST).normalize();
    B.push(about(WRIST, new THREE.Quaternion().setFromUnitVectors(FORE, aim))); for (let i = 0; i < 5; i++) B.push(...finger(i, i < 4 ? o.fingers[i] : o.thumb));
    const E = B.map(m => H.clone().multiply(m).elements), n = r.P.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), s = left ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const x = r.P[i*3], y = r.P[i*3+1], z = r.P[i*3+2], a = r.N[i*3], b = r.N[i*3+1], c = r.N[i*3+2]; let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 17; k++) { const w = r.w[i*17+k]; if (!w) continue; const e = E[k];
        px += w * (e[0]*x + e[4]*y + e[8]*z + e[12]); py += w * (e[1]*x + e[5]*y + e[9]*z + e[13]); pz += w * (e[2]*x + e[6]*y + e[10]*z + e[14]);
        nx += w * (e[0]*a + e[4]*b + e[8]*c); ny += w * (e[1]*a + e[5]*b + e[9]*c); nz += w * (e[2]*a + e[6]*b + e[10]*c); }
      const l = Math.hypot(nx, ny, nz) || 1; pos[i*3] = s * (px - o.at[0]); pos[i*3+1] = py - o.at[1]; pos[i*3+2] = pz - o.at[2]; nor[i*3] = s * nx / l; nor[i*3+1] = ny / l; nor[i*3+2] = nz / l;
    }
    const g = new THREE.BufferGeometry(), I = r.I.slice(); if (left) for (let i = 0; i < I.length; i += 3) [I[i+1], I[i+2]] = [I[i+2], I[i+1]];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(r.T, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    return g;
  }
  function create(o) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(shape(o), VR.modelkit.material('hands', { envMapIntensity:.8 }))); g.position.set(...o.at); return g;
  }
  return { create, finger, handMatrix, flip, BONES, RADIUS };
})();
