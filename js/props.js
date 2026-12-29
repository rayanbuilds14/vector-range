// Detailed models for the hall: pillars, shooting benches, stairs, balcony, roof structure.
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
    b.slab(mats.stone, 1.16, 12, 1.16, 0, 6, 0, { bevel:.05 });
    for (const [y, h, w] of [[.2, .4, 1.4], [.47, .14, 1.28], [11.5, .3, 1.4], [11.28, .14, 1.28]]) b.slab(mats.slate, w, h, w, 0, y, 0, { bevel:.04 });
    b.slab(mats.dark, 1.2, .22, 1.2, 0, 3.4, 0, { bevel:.02 }); for (const s of [-1, 1]) for (const k of [-.42, .42]) { b.bolt(s * .61, 3.4, k, 'x', .04); b.bolt(k, 3.4, s * .61, 'z', .04); }
  }
  function bench(b) {
    b.slab(mats.slate, 3.4, .12, .64, 0, .06, 0, { bevel:.02 });
    b.slab(mats.stone, 3.3, .9, .56, 0, .55, 0, { bevel:.025 });
    for (const s of [-1, 1]) { b.slab(mats.dark, 3.32, .035, .02, 0, .985, s * .285, { bevel:.004 }); b.slab(mats.cyan, 3.1, .014, .012, 0, .985, s * .297, { bevel:.003 }); }
    b.slab(mats.slate, 3.5, .1, .7, 0, 1.05, 0, { bevel:.022 }); b.slab(mats.rubber, 2.5, .012, .5, 0, 1.103, 0, { bevel:.005 });
  }
  function rail(b, pts, posts = true) {
    for (const [h, r] of [[1.05, .032], [.55, .02]]) for (let i = 0; i + 1 < pts.length; i++) b.bar(mats.yellow, pts[i].clone().add(V(0, h, 0)), pts[i + 1].clone().add(V(0, h, 0)), r, 10);
    if (posts) for (const p of pts) { b.bar(mats.yellow, p, p.clone().add(V(0, 1.05, 0)), .028, 10); b.add(mats.yellow, new THREE.SphereGeometry(.034, 10, 6), p.x, p.y + 1.05, p.z); b.slab(mats.dark, .13, .02, .13, p.x, p.y + .01, p.z, { bevel:.005 }); }
  }
  function stairs(b) {
    for (let i = 0; i < 6; i++) {
      const h = (i + 1) * .4, z = 20 - i * 1.2;
      b.slab(mats.stone, 4.96, h - .06, 1.2, 27, (h - .06) / 2, z, { bevel:.012 }); b.slab(mats.slate, 5.06, .07, 1.25, 27, h - .035, z, { bevel:.018 });
    }
    for (const x of [24.6, 29.4]) rail(b, [0, 1, 2, 3, 4, 5].map(i => V(x, (i + 1) * .4, 20 - i * 1.2)));
  }
  function balcony(b) {
    b.slab(mats.stone, 8, .22, 9, 27, 2.22, 9.4, { bevel:.02 }); b.slab(mats.slate, 8.06, .08, 9.06, 27, 2.36, 9.4, { bevel:.02 });
    for (const z of [5.4, 8, 10.8, 13.4]) { b.slab(mats.dark, 8, .2, .1, 27, 2.03, z); b.slab(mats.dark, 8, .03, .26, 27, 1.93, z, { bevel:.006 }); }
    rail(b, [13.75, 11.5, 9.3, 7.1, 5].map(z => V(23.1, 2.4, z))); rail(b, [23.1, 25.7, 28.3, 30.8].map(x => V(x, 2.4, 5))); rail(b, [23.1, 24.4].map(x => V(x, 2.4, 13.75))); rail(b, [29.6, 30.8].map(x => V(x, 2.4, 13.75)));
    for (const z of [5, 13.75]) b.bar(mats.steel, V(23.1, 3.4, z), V(23.1, 12, z), .025, 8);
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
      // stone plinth and the channel that holds the neon strip
      b.slab(mats.stone, .14, .96, 83, s * 31.44, .48, -10, { bevel:.03 }); b.slab(mats.slate, .2, .09, 83, s * 31.42, 1, -10, { bevel:.025 });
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
      b.slab(mats.dark, 3.2, 1.7, .14, x, 7, z, { bevel:.02 }); for (let i = 0; i < 9; i++) b.slab(mats.dark, 2.9, .14, .03, x, 6.38 + i * .155, z + s * .09, { bevel:.006, rx:s * .6 });
    }
    b.slab(mats.stone, 62, .96, .14, 0, .48, 31.44, { bevel:.03 }); b.slab(mats.slate, 62, .09, .2, 0, 1, 31.42, { bevel:.025 });
  }

  function build(scene, m, arena) {
    mats = m;
    const b = baker(), roof = baker();
    for (const [x, z] of arena.pillars) { b.origin(x, 0, z); pillar(b); contact(scene, x, z, 1.7, 1.7); }
    arena.benches.forEach((x, i) => { b.origin(x, 0, 0); bench(b); contact(scene, x, 0, 3.5, .7); decal(scene, stencil(String(i + 1), '#e8edf5', 160, 160), .34, .34, x - 1.07, .56, .288, { wall:0 }); });
    b.origin(); stairs(b); balcony(b); contact(scene, 27, 17, 5, 7.2);
    arena.trusses.forEach(z => truss(b, z)); arena.lamps.forEach(z => lamp(roof, z)); services(roof);
    b.finish(scene, true); roof.finish(scene, false);
    // painted range distances, measured from the shooting benches
    for (const [z, n] of [[-10, 10], [-22, 22], [-36, 36]]) for (const x of [-22.5, 22.5]) decal(scene, stencil(n + ' M', '#d8dde6'), 3.4, 1.06, x, .008, z);
    for (const x of [-12, -6, 0, 6, 12]) decal(scene, stencil('▮▮▮▮▮▮▮▮', '#c9ced8', 1024, 64), 44, .1, x, .007, -25).rotation.z = Math.PI / 2;
  }
  return { build, baker, decal, stencil };
})();
