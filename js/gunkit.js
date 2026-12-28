// Toolkit for weapon models: PBR textures (generated on canvas), materials, shaped parts and mesh merging.
// Profiles are drawn side-on as [forward, up] points and extruded to the part's width.
VR.gunkit = (() => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const S = 1024;
  const canvas = fill => { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, S, S); return [c, g]; };
  function tex(c, repeat, colorMap = false) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
    if (colorMap && THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding;
    t.needsUpdate = true;
    return t;
  }
  const grey = v => `rgb(${v},${v},${v})`;
  function speckle(g, n, lo, hi, r) { for (let i = 0; i < n; i++) { g.fillStyle = grey(lo + rand() * (hi - lo) | 0); g.beginPath(); g.arc(rand() * S, rand() * S, r * (.4 + rand()), 0, 7); g.fill(); } }
  function scratches(g, n, color, len) {
    g.strokeStyle = color;
    for (let i = 0; i < n; i++) { const x = rand() * S, y = rand() * S, a = (rand() - .5) * .7, l = rand() * len; g.lineWidth = .4 + rand(); g.globalAlpha = .15 + rand() * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.globalAlpha = 1;
  }
  // height canvas -> tangent space normal map
  function normals(height, strength) {
    const src = height.getContext('2d').getImageData(0, 0, S, S).data, [c, g] = canvas('#000'), out = g.createImageData(S, S);
    const h = (x, y) => src[(((y + S) % S) * S + (x + S) % S) * 4] / 255;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = (h(x - 1, y) - h(x + 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4;
      out.data[i] = (dx / l * .5 + .5) * 255; out.data[i+1] = (dy / l * .5 + .5) * 255; out.data[i+2] = (1 / l * .5 + .5) * 255; out.data[i+3] = 255;
    }
    g.putImageData(out, 0, 0); return c;
  }
  let maps;
  function textures() {
    if (maps) return maps;
    // Layered PBR texture set: base colour, roughness, metalness and tangent-space normals.
    const [wear, w] = canvas(grey(220));
    speckle(w, 500, 206, 234, 3); scratches(w, 220, '#fff', 90); scratches(w, 60, '#888', 55);
    const [brush, b] = canvas(grey(190));
    for (let i = 0; i < 6500; i++) {
      const v = 120 + rand() * 120 | 0;
      b.fillStyle = grey(v); b.globalAlpha = .18 + rand() * .3;
      b.fillRect(rand() * S, rand() * S, 35 + rand() * 180, .5 + rand() * 1.5);
    }
    b.globalAlpha = 1; speckle(b, 240, 85, 165, 3);
    const [metal, mm] = canvas(grey(220));
    speckle(mm, 1500, 150, 245, 4); scratches(mm, 260, '#fff', 75);
    const [stip, st] = canvas(grey(128)); speckle(st, 22000, 65, 205, 2);
    const [chk, k] = canvas(grey(60));
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const cx = x * 32 + (y % 2) * 16 + 8, cy = y * 32 + 16;
      const gr = k.createRadialGradient(cx, cy, 1, cx, cy, 15);
      gr.addColorStop(0, '#fff'); gr.addColorStop(1, grey(60));
      k.fillStyle = gr; k.beginPath(); k.arc(cx, cy, 15, 0, 7); k.fill();
    }
    maps = {
      wear:tex(wear, 3, true), brush:tex(brush, 5), metal:tex(metal, 5),
      stip:tex(normals(stip, 1.8), 9), chk:tex(normals(chk, 2.2), 11),
      brushN:tex(normals(brush, .65), 5)
    };
    return maps;
  }
  let cache = null;
  function materials() {
    if (cache) return cache;
    const t = textures();
    // colours are written as normal sRGB hex and converted, because three r149 treats raw hex as linear light
    const lin = c => new THREE.Color(c).convertSRGBToLinear();
    const M = (color, metalness, roughness, extra) => new THREE.MeshStandardMaterial(Object.assign({ color:lin(color), metalness, roughness, envMapIntensity:1.15 }, extra));
    const N = (k, x = {}) => Object.assign({ map:t.wear, roughnessMap:t.brush, normalMap:t.brushN, normalScale:new THREE.Vector2(k, k) }, x);
    // worn finish: paint rubbed through to primer and metal, with dirt in patches
    const L = (m, worn, o) => VR.surfaces.layered(m, Object.assign({ worn, primer:0x3a3b3e, bare:0xa9acb1, dirt:.18, scale:1.3, grain:3, power:.1 }, o));
    return cache = {
      gunmetal: L(M(0x3d4045, .8, .62, N(.25)), .16, { primer:0x4a4d52 }),
      shell:    L(M(0x26282b, .35, .62, N(.2)), .2),
      steel:    L(M(0x9a9da2, 1, .42, N(.3)), 0, { dirt:.55 }),
      edge:     M(0x5b5e63, .9, .5, N(.25)),
      black:    L(M(0x141517, .55, .6, N(.2)), .17, { bare:0x7d8085, primer:0x1c1d20 }),
      polymer:  M(0x1d1e20, 0, .74, { roughnessMap:t.brush, normalMap:t.stip, normalScale:new THREE.Vector2(.4, .4) }),
      rubber:   M(0x131415, 0, .9, { normalMap:t.chk, normalScale:new THREE.Vector2(.7, .7) }),
      accent:   L(M(0x6d7076, .25, .48, { map:t.wear, roughnessMap:t.brush, normalMap:t.brushN, normalScale:new THREE.Vector2(.1, .1) }), .19),
      glove:    M(0x1f2124, 0, .78, { normalMap:t.stip, normalScale:new THREE.Vector2(.5, .5) }),
      sleeve:   M(0x2b2c2d, 0, .92, { normalMap:t.stip, normalScale:new THREE.Vector2(.6, .6) }),
      armour:   L(M(0x4c4d4f, .1, .5, { map:t.wear, roughnessMap:t.brush, normalMap:t.stip, normalScale:new THREE.Vector2(.1, .1) }), .17, { primer:0x6b717c }),
      glass:    new THREE.MeshStandardMaterial({ color:lin(0x3f8fc0), metalness:.9, roughness:.05, transparent:true, opacity:.28, depthWrite:false }),
      lens:     new THREE.MeshStandardMaterial({ color:lin(0x2a4a7a), metalness:1, roughness:.08, envMapIntensity:2 }),
      glow:     new THREE.MeshBasicMaterial({ color:lin(0xff2a1a) })
    };
  }
  function place(geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  }
  // Outline with rounded corners. r is the corner radius, limited by the edge lengths.
  function path(pts, p, r = .004) {
    const n = pts.length;
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], la = Math.hypot(a[0]-q[0], a[1]-q[1]), lb = Math.hypot(b[0]-q[0], b[1]-q[1]);
      const k = Math.min(r, la * .45, lb * .45), s = [q[0] + (a[0]-q[0]) / la * k, q[1] + (a[1]-q[1]) / la * k], e = [q[0] + (b[0]-q[0]) / lb * k, q[1] + (b[1]-q[1]) / lb * k];
      i ? p.lineTo(s[0], s[1]) : p.moveTo(s[0], s[1]); p.quadraticCurveTo(q[0], q[1], e[0], e[1]);
    });
    p.closePath(); return p;
  }
  // Smooth shading across soft angles, crisp shading across hard edges.
  function crease(geo, angle = .7) {
    const p = geo.attributes.position, n = new Float32Array(p.count * 3), faces = [], at = new Map(), limit = Math.cos(angle), keys = [];
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C);
      const w = B.length() || 1e-12; faces.push([B.x / w, B.y / w, B.z / w, w]);
      for (let k = 0; k < 3; k++) { const key = Math.round(p.getX(i+k) * 2e4) + '_' + Math.round(p.getY(i+k) * 2e4) + '_' + Math.round(p.getZ(i+k) * 2e4); keys.push(key); const l = at.get(key); l ? l.push(i / 3) : at.set(key, [i / 3]); }
    }
    for (let i = 0; i < p.count; i++) {
      const f = faces[i / 3 | 0]; let x = 0, y = 0, z = 0;
      for (const j of at.get(keys[i])) { const g = faces[j]; if (f[0]*g[0] + f[1]*g[1] + f[2]*g[2] >= limit) { x += g[0]*g[3]; y += g[1]*g[3]; z += g[2]*g[3]; } }
      const l = Math.hypot(x, y, z) || 1; n[i*3] = x / l; n[i*3+1] = y / l; n[i*3+2] = z / l;
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return geo;
  }
  // Bevelled side-profile part. Bevel and side faces can take a second (worn edge) material.
  // o.round = corner radius, o.shape(f, y) = width multiplier for sculpted, non-flat sides.
  function profile(parent, pts, width, mat, o = {}) {
    const r = o.round == null ? .004 : o.round, shape = path(pts, new THREE.Shape(), r); (o.holes || []).forEach(h => shape.holes.push(path(h, new THREE.Path(), Math.min(r, .004))));
    const b = Math.min(o.bevel == null ? .005 : o.bevel, width * .3);
    let geo = new THREE.ExtrudeGeometry(shape, { depth:width - 2 * b, bevelEnabled:b > 0, bevelThickness:b, bevelSize:b, bevelOffset:-b, bevelSegments:b > .003 ? 3 : 1, curveSegments:r > .01 ? 6 : 3 });
    geo.translate(0, 0, -(width - 2 * b) / 2); geo.rotateY(Math.PI / 2);
    if (geo.index) geo = geo.toNonIndexed();
    if (o.shape) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * o.shape(-p.getZ(i), p.getY(i))); }
    return place(crease(geo), o.edge ? [mat, o.edge] : mat, parent, o.x || 0, 0, 0);
  }
  // Round part along the barrel axis. stations = [forward, radius] pairs.
  function turned(parent, mat, stations, x, y, seg = 32) {
    const pts = stations.map(([f, r]) => new THREE.Vector2(r, f));
    const geo = new THREE.LatheGeometry(pts, seg); geo.rotateX(-Math.PI / 2);
    return place(geo, mat, parent, x, y, 0);
  }
  const tube = (parent, mat, f0, f1, r, x, y, seg) => turned(parent, mat, [[f0, 0], [f0, r * .85], [f0 + .004, r], [f1 - .004, r], [f1, r * .85], [f1, 0]], x, y, seg);
  // bored muzzle: you can see into the barrel
  const muzzle = (parent, mat, f0, f1, r, x, y) => { turned(parent, mat, [[f0, r], [f1 - .004, r], [f1, r * .85], [f1, r * .55], [f1 - .03, r * .5]], x, y); };
  const box = (parent, mat, w, h, len, x, y, f, rx) => profile(parent, [[f - len/2, y - h/2], [f + len/2, y - h/2], [f + len/2, y + h/2], [f - len/2, y + h/2]], w, mat, { x, bevel:Math.min(w, h, len) * .2 });
  function screw(parent, m, x, y, f, r = .006) {
    const side = Math.sign(x);
    place(new THREE.CylinderGeometry(r, r, .004, 14), m.steel, parent, x, y, -f, 0, 0, Math.PI / 2);
    place(new THREE.BoxGeometry(.0015, r * 1.4, r * .35), m.black, parent, x + side * .0022, y, -f, .6);
  }
  // Picatinny rail with individual teeth
  function rail(parent, m, f0, f1, y, w = .03) {
    box(parent, m.black, w * .7, .008, f1 - f0, 0, y, (f0 + f1) / 2);
    for (let f = f0 + .007; f < f1 - .005; f += .017) box(parent, m.gunmetal, w, .007, .009, 0, y + .007, f);
  }
  // merge all static meshes in a group by material, to keep draw calls low
  function bake(group) {
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert(), bins = new Map();
    group.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
      const groups = Array.isArray(o.material) ? g.groups : [{ start:0, count:g.attributes.position.count, materialIndex:0 }];
      for (const r of groups) {
        const mat = Array.isArray(o.material) ? o.material[r.materialIndex] : o.material;
        if (!bins.has(mat)) bins.set(mat, { position:[], normal:[], uv:[] });
        const bin = bins.get(mat);
        for (const k in bin) { const a = g.attributes[k]; for (let i = r.start * a.itemSize; i < (r.start + r.count) * a.itemSize; i++) bin[k].push(a.array[i]); }
      }
      g.dispose(); o.geometry.dispose();
    });
    group.clear();
    bins.forEach((b, mat) => {
      const g = new THREE.BufferGeometry();
      for (const k in b) g.setAttribute(k, new THREE.Float32BufferAttribute(b[k], k === 'uv' ? 2 : 3));
      group.add(new THREE.Mesh(g, mat));
    });
    return group;
  }
  // studio reflections so metal has something to mirror
  function environment(renderer) {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color:0x55575a, side:THREE.BackSide })));
    const panel = (color, k, w, h, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:new THREE.Color(color).multiplyScalar(k), side:THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); };
    panel(0xffffff, 4, 9, 3, -2, 7, 2); panel(0xffffff, 2.4, 2, 7, -8, 1, -1); panel(0xffffff, 1.4, 2, 6, 8, 0, -3); panel(0xffffff, 1.4, 6, 2, 2, -1, 8); panel(0xffffff, .25, 12, 8, 0, -8, 0);
    return new THREE.PMREMGenerator(renderer).fromScene(s, .03).texture;
  }
  return { materials, path, crease, profile, turned, tube, muzzle, box, screw, rail, bake, place, environment };
})();
