// Detailed models for the hall: pillars, shooting benches, containers, stairs, balcony, platforms, roof structure.
// They are only for looks. Collision uses the plain boxes in arena.js, so sizes here must match those boxes.
VR.props = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
  let mats;

  // ---- baker: collects triangles per material and ends up with one mesh for each ----
  function baker() {
    const bins = new Map(), base = M4(), at = M4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const place = (x, y, z, rx = 0, ry = 0, rz = 0) => at.compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V(1, 1, 1)).premultiply(base);
    const bin = mat => { if (!bins.has(mat)) bins.set(mat, { p:[], n:[] }); return bins.get(mat); };
    const nm = new THREE.Matrix3(), a = V(), b = V(), c = V(), n = V();
    // pts and normals are arrays of Vector3, three per triangle
    function push(mat, pts, normals) {
      const o = bin(mat); nm.getNormalMatrix(at);
      for (let i = 0; i < pts.length; i++) { a.copy(pts[i]).applyMatrix4(at); n.copy(normals[i]).applyMatrix3(nm).normalize(); o.p.push(a.x, a.y, a.z); o.n.push(n.x, n.y, n.z); }
    }
    // box with bevelled edges. edge = material of the bevels, so paint can be worn off there
    function slab(mat, w, h, d, x, y, z, o = {}) {
      const H = [w / 2, h / 2, d / 2], k = Math.min(o.bevel == null ? .015 : o.bevel, H[0] * .8, H[1] * .8, H[2] * .8), I = H.map(v => v - k);
      place(x, y, z, o.rx, o.ry, o.rz);
      const at3 = (axis, s, u, v) => { const r = [0, 0, 0], i = (axis + 1) % 3, j = (axis + 2) % 3; r[axis] = s * H[axis]; r[i] = u * I[i]; r[j] = v * I[j]; return V(...r); };
      const N = (axis, s) => { const r = [0, 0, 0]; r[axis] = s; return V(...r); };
      const F = [[], []], E = [[], []];
      const tri = (T, p, m) => { const f = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), s = m[0].clone().add(m[1]).add(m[2]); const i = f.dot(s) < 0 ? [0, 2, 1] : [0, 1, 2]; for (const j of i) { T[0].push(p[j]); T[1].push(m[j]); } };
      for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
        const p = [at3(ax, s, -1, -1), at3(ax, s, 1, -1), at3(ax, s, 1, 1), at3(ax, s, -1, 1)], m = N(ax, s);
        tri(F, [p[0], p[1], p[2]], [m, m, m]); tri(F, [p[0], p[2], p[3]], [m, m, m]);
        // bevel shared with the next axis; normals blend, so it reads as a rounded edge
        const bx = (ax + 1) % 3;
        for (const t of [-1, 1]) {
          const u = N(bx, t), e0 = at3(ax, s, t, -1), e1 = at3(ax, s, t, 1), g0 = at3(bx, t, -1, s), g1 = at3(bx, t, 1, s);
          tri(E, [e0, e1, g1], [m, m, u]); tri(E, [e0, g1, g0], [m, u, u]);
        }
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(E, [at3(0, sx, sy, sz), at3(1, sy, sz, sx), at3(2, sz, sx, sy)], [N(0, sx), N(1, sy), N(2, sz)]);
      push(mat, F[0], F[1]); push(o.edge || mat, E[0], E[1]);
    }
    // any three.js geometry
    function add(mat, geo, x, y, z, rx, ry, rz) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, m = g.attributes.normal, P = [], N = [];
      for (let i = 0; i < p.count; i++) { P.push(V().fromBufferAttribute(p, i)); N.push(V().fromBufferAttribute(m, i)); }
      place(x, y, z, rx, ry, rz); push(mat, P, N); g.dispose(); geo.dispose();
    }
    // round bar between two points
    function bar(mat, p0, p1, r, seg = 10, open = false) {
      const d = p1.clone().sub(p0), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1, open);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
      add(mat, g, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
    }
    // hex bolt head facing along an axis: 'x', 'y' or 'z'
    const bolt = (x, y, z, axis, r = .024) => add(mats.steel, new THREE.CylinderGeometry(r * .86, r, .018, 6), x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
    // texture coordinates are laid out in metres from the direction each triangle faces
    function finish(parent, shadows) {
      bins.forEach((o, mat) => {
        const g = new THREE.BufferGeometry(), uv = [], m = mat.userData.metres || 2;
        for (let i = 0; i < o.p.length; i += 9) {
          a.fromArray(o.p, i); b.fromArray(o.p, i + 3).sub(a); c.fromArray(o.p, i + 6).sub(a); b.cross(c);
          const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), [u, v] = y > x && y > z ? [0, 2] : x > z ? [2, 1] : [0, 1];
          for (let j = 0; j < 9; j += 3) uv.push(o.p[i + j + u] / m, o.p[i + j + v] / m);
        }
        g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        const mesh = new THREE.Mesh(g, mat); mesh.castShadow = shadows && !mat.isMeshBasicMaterial; mesh.receiveShadow = true; parent.add(mesh);
      });
    }
    const origin = (x = 0, y = 0, z = 0, ry = 0) => base.compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1));
    return { slab, add, bar, bolt, finish, origin };
  }

  // ---- flat decals ----
  function decal(scene, map, w, d, x, y, z, o = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial(Object.assign({ map, transparent:true, depthWrite:false, roughness:.8, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }, o.mat)));
    m.position.set(x, y, z); m.rotation.set(o.wall == null ? -Math.PI / 2 : 0, o.wall || 0, 0); m.receiveShadow = true; m.renderOrder = o.order || 1; scene.add(m); return m;
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  // sprayed lettering with worn gaps
  function stencil(text, color, w = 512, h = 160) {
    const [c, g] = canvas(w, h); g.fillStyle = color; g.font = `900 ${h * .72}px "Arial Narrow", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2, w * .96);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { g.globalAlpha = Math.random() * .8; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() ** 3 * 7, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  // soft dark patch that grounds an object on the floor
  let shade;
  function contact(scene, x, z, w, d) {
    if (!shade) {
      const [c, g] = canvas(128, 128), img = g.createImageData(128, 128), s = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) img.data[(y * 128 + x) * 4 + 3] = 190 * s(Math.min(x, 127 - x) / 30) * s(Math.min(y, 127 - y) / 30);
      g.putImageData(img, 0, 0); shade = new THREE.MeshBasicMaterial({ map:new THREE.CanvasTexture(c), transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w + .9, d + .9), shade); m.rotation.x = -Math.PI / 2; m.position.set(x, .006, z); scene.add(m);
  }

  // ---- models. b = baker, origin already set to the middle of the object at floor level ----
  function pillar(b) {
    const P = mats.violet, E = mats.violetEdge;
    b.slab(P, 1.02, 12, 1.02, 0, 6, 0, { edge:E });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.slab(P, .26, 12, .26, x * .57, 6, z * .57, { edge:E, bevel:.02 });
    b.slab(mats.hazard, 1.08, .55, 1.08, 0, 1.35, 0);
    b.slab(mats.dark, 1.62, .1, 1.62, 0, .05, 0); b.slab(mats.steel, 1.5, .34, 1.5, 0, .27, 0, { bevel:.03 });
    for (const y of [.27, 3.4, 6.6, 9.8]) {
      if (y > 1) b.slab(mats.dark, 1.46, .3, 1.46, 0, y, 0, { bevel:.02 });
      const r = y > 1 ? .735 : .755;
      for (const s of [-1, 1]) for (const k of [-.5, 0, .5]) { b.bolt(s * r, y, k, 'x', .035); b.bolt(k, y, s * r, 'z', .035); }
    }
  }
  function bench(b) {
    b.slab(mats.dark, 3.2, .14, .5, 0, .07, 0);
    b.slab(mats.blue, 3.3, .86, .54, 0, .57, 0, { edge:mats.blueEdge, bevel:.02 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.slab(mats.dark, .1, 1.02, .1, x * 1.69, .51, z * .29, { bevel:.012 });
    for (const s of [-1, 1]) {
      for (const x of [-1.07, 0, 1.07]) {
        b.slab(mats.blue, .98, .6, .035, x, .55, s * .275, { edge:mats.blueEdge, bevel:.014 });
        for (const u of [-.43, .43]) for (const v of [-.24, .24]) b.bolt(x + u, .55 + v, s * .297, 'z', .016);
      }
      for (let i = 0; i < 5; i++) b.slab(mats.black, .5, .022, .012, 0, .47 + i * .042, s * .296, { bevel:.004, rx:s * .5 });
      b.slab(mats.cyan, 3.1, .018, .012, 0, 1.012, s * .312, { bevel:.003 });
    }
    b.slab(mats.steel, 3.5, .06, .7, 0, 1.06, 0, { bevel:.014 }); b.slab(mats.rubber, 2.5, .016, .5, 0, 1.095, 0, { bevel:.006 });
    for (const x of [-1.5, 1.5]) for (const z of [-.25, .25]) b.bolt(x, 1.096, z, 'y', .02);
  }
  // shipping container with corrugated sides and a locked door
  function container(b, P, E) {
    b.slab(P, 2.84, 1.84, 2.84, 0, 1, 0, { edge:E });
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      b.slab(P, .17, 1.9, .17, x * 1.415, 1, z * 1.415, { edge:E, bevel:.02 });
      for (const y of [.1, 1.9]) b.slab(mats.steel, .22, .2, .22, x * 1.4, y, z * 1.4, { bevel:.02 });
    }
    for (const y of [.09, 1.91]) for (const s of [-1, 1]) { b.slab(P, 2.7, .16, .13, 0, y, s * 1.43, { edge:E }); b.slab(P, .13, .16, 2.7, s * 1.43, y, 0, { edge:E }); }
    for (let i = 0; i < 9; i++) {
      const k = -1.16 + i * .29;
      for (const s of [-1, 1]) b.slab(P, .06, 1.62, .15, s * 1.44, 1, k, { edge:E, bevel:.03 });
      b.slab(P, .15, 1.62, .06, k, 1, -1.44, { edge:E, bevel:.03 }); b.slab(P, .15, .04, 2.6, k, 1.93, 0, { edge:E, bevel:.02 });
    }
    // door side
    b.slab(mats.black, .03, 1.62, .03, 0, 1, 1.425);
    for (const s of [-1, 1]) {
      b.slab(P, 1.24, 1.56, .05, s * .65, 1, 1.435, { edge:E, bevel:.018 });
      for (const x of [.3, .95]) {
        b.bar(mats.steel, V(s * x, .2, 1.49), V(s * x, 1.8, 1.49), .02, 8);
        for (const y of [.3, .95, 1.7]) b.slab(mats.dark, .1, .06, .05, s * x, y, 1.47, { bevel:.01 });
        b.slab(mats.steel, .26, .035, .025, s * (x - .1), .86, 1.51, { bevel:.008 });
      }
      for (const y of [.35, 1, 1.65]) b.slab(mats.steel, .1, .13, .06, s * 1.29, y, 1.46, { bevel:.01 });
    }
  }
  function rail(b, pts, posts = true) {
    for (const [h, r] of [[1.05, .032], [.55, .02]]) for (let i = 0; i + 1 < pts.length; i++) b.bar(mats.yellow, pts[i].clone().add(V(0, h, 0)), pts[i + 1].clone().add(V(0, h, 0)), r, 10);
    if (posts) for (const p of pts) { b.bar(mats.yellow, p, p.clone().add(V(0, 1.05, 0)), .028, 10); b.add(mats.yellow, new THREE.SphereGeometry(.034, 10, 6), p.x, p.y + 1.05, p.z); b.slab(mats.dark, .13, .02, .13, p.x, p.y + .01, p.z, { bevel:.005 }); }
  }
  function stairs(b) {
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * .4, z = 20 - i * 1.2;
      b.slab(mats.blue, 4.96, h - .05, 1.2, 27, (h - .05) / 2, z, { edge:mats.blueEdge, bevel:.012 });
      b.slab(mats.tread, 5, .05, 1.24, 27, h - .025, z, { bevel:.01 }); b.slab(mats.hazard, 4.9, .012, .09, 27, h + .001, z + .55, { bevel:.004 });
      b.slab(mats.black, 4.6, .16, .02, 27, h - .2, z + .605, { bevel:.006 });
    }
    for (const x of [24.6, 29.4]) rail(b, [0, 1, 2, 3, 4, 5].map(i => V(x, (i + 1) * .4, 20 - i * 1.2)));
  }
  function balcony(b) {
    b.slab(mats.violet, 8, .24, 9, 27, 2.24, 9.4, { edge:mats.violetEdge, bevel:.02 }); b.slab(mats.tread, 7.9, .05, 8.9, 27, 2.375, 9.4, { bevel:.01 });
    for (const z of [5.4, 8, 10.8, 13.4]) { b.slab(mats.dark, 8, .2, .1, 27, 2.03, z); b.slab(mats.dark, 8, .03, .26, 27, 1.93, z, { bevel:.006 }); }
    b.slab(mats.hazard, .03, .14, 8.9, 22.99, 2.24, 9.4, { bevel:.008 });
    rail(b, [13.75, 11.5, 9.3, 7.1, 5].map(z => V(23.1, 2.4, z))); rail(b, [23.1, 25.7, 28.3, 30.8].map(x => V(x, 2.4, 5))); rail(b, [23.1, 24.4].map(x => V(x, 2.4, 13.75))); rail(b, [29.6, 30.8].map(x => V(x, 2.4, 13.75)));
    for (const z of [5, 13.75]) b.bar(mats.steel, V(23.1, 3.4, z), V(23.1, 12, z), .025, 8);
  }
  // moving platform, built around its own centre and attached to the collision box
  function platform(mesh) {
    const b = baker();
    b.slab(mats.dark, 4.84, .2, 2.84, 0, -.02, 0, { bevel:.03 }); b.slab(mats.tread, 4.7, .05, 2.7, 0, .175, 0, { bevel:.01 });
    for (const s of [-1, 1]) { b.slab(mats.hazard, 5, .3, .12, 0, .05, s * 1.44, { bevel:.02 }); b.slab(mats.hazard, .12, .3, 2.76, s * 2.44, .05, 0, { bevel:.02 }); b.slab(mats.cyan, 4.6, .03, .015, 0, -.14, s * 1.49, { bevel:.004 }); }
    for (const x of [-1.7, 1.7]) for (const z of [-.8, .8]) { b.add(mats.steel, new THREE.CylinderGeometry(.3, .22, .2, 18), x, -.2, z); b.add(mats.cyan, new THREE.CylinderGeometry(.17, .17, .02, 18), x, -.305, z); }
    b.finish(mesh, true);
  }
  function pad(b, x, z, glow) {
    b.slab(mats.dark, 2.7, .08, 2.7, x, .04, z, { bevel:.03 }); b.slab(mats.tread, 2, .04, 2, x, .085, z, { bevel:.01 });
    for (const s of [-1, 1]) { b.slab(glow, 2.4, .05, .16, x, .085, z + s * 1.12, { bevel:.01 }); b.slab(glow, .16, .05, 2.08, x + s * 1.12, .085, z, { bevel:.01 }); for (const k of [-1, 1]) b.bolt(x + s * 1.27, .082, z + k * 1.27, 'y', .03); }
    b.add(glow, new THREE.TorusGeometry(.62, .035, 6, 40), x, .105, z, Math.PI / 2);
  }

  // ---- roof and walls ----
  function truss(b, z) {
    const top = 11.86, low = 11.02;
    for (const s of [-1, 1]) { b.slab(mats.dark, 63, .1, .07, 0, top, z + s * .09, { bevel:.01 }); b.slab(mats.dark, 63, .1, .07, 0, low, z + s * .09, { bevel:.01 }); }
    for (let i = 0; i < 36; i++) { const x = -31.5 + i * 1.75, u = i % 2; b.bar(mats.dark, V(x, u ? top : low, z), V(x + 1.75, u ? low : top, z), .035, 6, true); if (u) b.slab(mats.steel, .3, .18, .22, x, top - .05, z, { bevel:.01 }); }
  }
  function lamp(b, z) {
    b.slab(mats.dark, 8.4, .16, 1.5, 0, 11.42, z, { bevel:.04 }); for (const s of [-1, 1]) b.slab(mats.steel, 8.3, .12, .05, 0, 11.31, z + s * .7, { bevel:.012 });
    for (const x of [-4.1, -2.05, 0, 2.05, 4.1]) b.slab(mats.steel, .05, .1, 1.36, x, 11.31, z, { bevel:.01 });
    for (const s of [-1, 1]) b.slab(mats.lamp, 8.1, .06, .5, 0, 11.33, z + s * .33, { bevel:.02 });
    for (const x of [-3.4, 3.4]) b.bar(mats.steel, V(x, 11.45, z), V(x, 12, z), .012, 6, true);
  }
  function services(b) {
    for (const s of [-1, 1]) {
      // air duct with joint rings, straps and outlets
      const x = s * 15, y = 10.45;
      b.bar(mats.duct, V(x, y, -51), V(x, y, 31), .46, 24, true);
      for (let z = -50; z <= 30; z += 2) b.bar(mats.steel, V(x, y, z - .03), V(x, y, z + .03), .485, 24);
      for (let z = -46; z <= 24; z += 14) { b.bar(mats.dark, V(x - .4, y, z), V(x - .4, 11.8, z), .012, 6, true); b.bar(mats.dark, V(x + .4, y, z), V(x + .4, 11.8, z), .012, 6, true); }
      for (let z = -39; z <= 24; z += 14) { b.slab(mats.duct, .5, .3, 1.3, x, y - .5, z, { bevel:.02 }); for (let i = 0; i < 6; i++) b.slab(mats.black, .44, .02, .12, x, y - .655, z - .5 + i * .2, { bevel:.004, rx:.5 }); }
      // cable tray
      const c = s * 23; b.slab(mats.steel, .5, .02, 82, c, 11.2, -10, { bevel:.004 }); for (const k of [-1, 1]) b.slab(mats.steel, .02, .1, 82, c + k * .25, 11.24, -10, { bevel:.004 });
      for (let i = 0; i < 5; i++) b.bar(i % 2 ? mats.rubber : mats.black, V(c - .16 + i * .08, 11.245, -51), V(c - .16 + i * .08, 11.245, 31), .032, 7, true);
      // pipes on the wall
      const w = s * 31.2;
      b.bar(mats.red, V(w, 9.7, -51), V(w, 9.7, 31), .085, 14, true); b.bar(mats.steel, V(w + s * .05, 9.4, -51), V(w + s * .05, 9.4, 31), .05, 10, true); b.bar(mats.steel, V(w + s * .05, 9.22, -51), V(w + s * .05, 9.22, 31), .05, 10, true);
      for (let z = -49; z <= 30; z += 3.5) { b.slab(mats.dark, .14, .75, .07, s * 31.42, 9.47, z, { bevel:.01 }); b.bar(mats.steel, V(w, 9.7, z - .06), V(w, 9.7, z + .06), .105, 14); }
      // kick plate and the channel that holds the neon strip
      b.slab(mats.dark, .07, .55, 83, s * 31.46, .275, -10, { bevel:.02 }); b.slab(mats.steel, .1, .05, 83, s * 31.45, .57, -10, { bevel:.012 });
      for (const k of [-1, 1]) b.slab(mats.dark, .16, .07, 82.2, s * 31.4, 4 + k * .17, -10, { bevel:.012 });
      // switch boxes with conduits
      for (const z of [-35.5, -1.5, 15.5]) {
        b.slab(mats.duct, .26, .95, .7, s * 31.36, 1.75, z, { bevel:.02 }); b.slab(mats.duct, .03, .82, .58, s * 31.22, 1.75, z, { bevel:.01 }); b.slab(mats.black, .03, .12, .035, s * 31.2, 1.75, z + .2, { bevel:.006 });
        for (const k of [-.18, .18]) b.bar(mats.steel, V(s * 31.38, 2.2, z + k), V(s * 31.38, 9.2, z + k), .024, 8, true);
      }
    }
    // rubber bullet trap on the far wall
    for (let i = 0; i < 26; i++) {
      const x = -27.5 + i * 2.2;
      for (const y of [1.5, 3.55]) { b.slab(mats.rubber, 2.1, 1.95, .16, x, y, -51.42, { bevel:.05 }); for (const u of [-.9, .9]) for (const v of [-.82, .82]) b.bolt(x + u, y + v, -51.335, 'z', .03); }
    }
    for (const y of [.42, 4.62]) b.slab(mats.steel, 57.6, .14, .22, 0, y, -51.4, { bevel:.02 });
    // louvred vents high on both end walls
    for (const [z, s] of [[-51.42, 1], [31.42, -1]]) for (const x of [-22, 22]) {
      b.slab(mats.dark, 3.2, 1.7, .14, x, 7, z, { bevel:.02 }); for (let i = 0; i < 9; i++) b.slab(mats.duct, 2.9, .14, .03, x, 6.38 + i * .155, z + s * .09, { bevel:.006, rx:s * .6 });
    }
    b.slab(mats.dark, 57, .5, .07, 0, .28, 31.46, { bevel:.02 });
  }

  function build(scene, m, arena) {
    mats = m;
    const b = baker(), roof = baker();
    for (const [x, z] of arena.pillars) { b.origin(x, 0, z); pillar(b); contact(scene, x, z, 1.7, 1.7); }
    arena.benches.forEach((x, i) => { b.origin(x, 0, 0); bench(b); contact(scene, x, 0, 3.5, .7); decal(scene, stencil(String(i + 1), '#e8edf5', 160, 160), .34, .34, x - 1.07, .56, .296, { wall:0 }); });
    arena.crates.forEach(([x, z, kind, turn, tag]) => {
      b.origin(x, 0, z, turn); container(b, mats[kind], mats[kind + 'Edge']); contact(scene, x, z, 3, 3);
      for (const a of [turn + Math.PI / 2, turn - Math.PI / 2]) decal(scene, stencil(tag, '#f2f0e8'), 1.5, .47, x + Math.sin(a) * 1.476, 1.3, z + Math.cos(a) * 1.476, { wall:a });
    });
    b.origin(); stairs(b); balcony(b); contact(scene, 27, 17, 5, 7.2);
    arena.pads.forEach(p => { pad(b, p.x, p.z, p.glow); contact(scene, p.x, p.z, 2.7, 2.7); });
    arena.trusses.forEach(z => truss(b, z)); arena.lamps.forEach(z => lamp(roof, z)); services(roof);
    b.finish(scene, true); roof.finish(scene, false);
    arena.platforms.forEach(p => platform(p.mesh));
    // painted range distances, measured from the shooting benches
    for (const [z, n] of [[-10, 10], [-22, 22], [-36, 36]]) for (const x of [-22.5, 22.5]) decal(scene, stencil(n + ' M', '#d8dde6'), 3.4, 1.06, x, .008, z);
    for (const x of [-12, -6, 0, 6, 12]) decal(scene, stencil('▮▮▮▮▮▮▮▮', '#c9ced8', 1024, 64), 44, .1, x, .007, -25).rotation.z = Math.PI / 2;
  }
  return { build };
})();
