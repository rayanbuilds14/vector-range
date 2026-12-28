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
    speckle(w, 1900, 175, 248, 4); scratches(w, 420, '#fff', 90); scratches(w, 230, '#555', 55);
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
      wear:tex(wear, 5, true), brush:tex(brush, 5), metal:tex(metal, 5),
      stip:tex(normals(stip, 1.8), 9), chk:tex(normals(chk, 2.2), 11),
      brushN:tex(normals(brush, .65), 5)
    };
    return maps;
  }
  const cache = {};
  function materials(accent) {
    if (cache[accent]) return cache[accent];
    const t = textures();
    const M = (color, metalness, roughness, extra) => new THREE.MeshPhysicalMaterial(Object.assign({
      color, metalness, roughness, envMapIntensity:1.35,
      clearcoat:metalness > .35 ? .16 : .035, clearcoatRoughness:.42
    }, extra));
    const metal = {
      map:t.wear, metalnessMap:t.metal, roughnessMap:t.brush,
      normalMap:t.brushN, normalScale:new THREE.Vector2(.42, .42)
    };
    const tint = new THREE.Color(accent).multiplyScalar(.75);
    return cache[accent] = {
      gunmetal: M(0x4a505c, .85, .55, metal),
      steel:    M(0xaab2c0, .95, .42, metal),
      edge:     M(0x8b93a3, .9, .45, metal),
      black:    M(0x15171c, .7, .5, metal),
      polymer:  M(0x2c303a, .04, .68, { map:t.wear, roughnessMap:t.brush, normalMap:t.stip, normalScale:new THREE.Vector2(.8, .8) }),
      tan:      M(0x4d473c, .03, .72, { map:t.wear, roughnessMap:t.brush, normalMap:t.stip }),
      rubber:   M(0x16181d, 0, .88, { roughnessMap:t.brush, normalMap:t.chk }),
      accent:   M(tint, .6, .4, metal),
      brass:    M(0xc9a24a, .92, .32, { map:t.wear, metalnessMap:t.metal, roughnessMap:t.brush, normalMap:t.brushN }),
      glove:    M(0x23262e, 0, .8, { normalMap:t.stip }),
      sleeve:   M(0x222838, 0, .9, { normalMap:t.chk, normalScale:new THREE.Vector2(.4, .4) }),
      glass:    new THREE.MeshStandardMaterial({ color:0x6fd8ff, metalness:.9, roughness:.05, transparent:true, opacity:.22, depthWrite:false }),
      glow:     new THREE.MeshBasicMaterial({ color:accent })
    };
  }
  function place(geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
  }
  const path = (pts, p) => { pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
  // Bevelled side-profile part. Bevel and side faces can take a second (worn edge) material.
  function profile(parent, pts, width, mat, o = {}) {
    const shape = path(pts, new THREE.Shape()); (o.holes || []).forEach(h => shape.holes.push(path(h, new THREE.Path())));
    const b = Math.min(o.bevel == null ? .006 : o.bevel, width * .3);
    const geo = new THREE.ExtrudeGeometry(shape, { depth:width - 2 * b, bevelEnabled:b > 0, bevelThickness:b, bevelSize:b, bevelOffset:-b, bevelSegments:2 });
    geo.translate(0, 0, -(width - 2 * b) / 2); geo.rotateY(Math.PI / 2);
    return place(geo, o.edge ? [mat, o.edge] : mat, parent, o.x || 0, 0, 0);
  }
  // Round part along the barrel axis. stations = [forward, radius] pairs.
  function turned(parent, mat, stations, x, y, seg = 24) {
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
  // gloved hand wrapped around a grip, with a forearm heading out of frame
  function hand(m, side, support) {
    const g = new THREE.Group();
    const cap = (mat, r, len, x, y, z, rx, ry, rz) => place(new THREE.CapsuleGeometry(r, len, 4, 12), mat, g, x, y, z, rx, ry, rz);
    if (support) {   // cupped under a fore-end
      cap(m.glove, .028, .045, -.012, -.028, 0, Math.PI / 2);
      for (let i = 0; i < 4; i++) { cap(m.glove, .011, .045, .022, -.014, -.036 + i * .024, 0, 0, -.45); cap(m.glove, .01, .02, .037, .018, -.036 + i * .024, 0, 0, .15); }
      cap(m.glove, .013, .04, -.04, .004, -.005, Math.PI / 2.4);
    } else {
      cap(m.glove, .027, .05, side * .014, -.012, .022, -.3);
      for (let i = 0; i < 3; i++) { const y = .002 - i * .025; cap(m.glove, .0115, .036, 0, y, -.037 + i * .008, 0, 0, Math.PI / 2); cap(m.glove, .011, .03, -.031, y, -.018 + i * .008, Math.PI / 2); }
      cap(m.glove, .011, .055, -.036, .03, -.005, Math.PI / 2.2);
    }
    const from = new THREE.Vector3(support ? -.02 : side * .02, -.045, .045), to = new THREE.Vector3(support ? -.3 : .13, -.4, .46);
    const dir = to.clone().sub(from), arm = (mat, r0, r1, a, b) => {
      const s = place(new THREE.CylinderGeometry(r1, r0, dir.length() * (b - a), 16), mat, g);
      s.position.copy(from).addScaledVector(dir, (a + b) / 2); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    };
    arm(m.glove, .029, .036, 0, .24); arm(m.black, .041, .041, .24, .31); arm(m.sleeve, .042, .066, .31, 1);
    return g;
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
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ color:0x333c5c, side:THREE.BackSide })));
    const panel = (color, k, w, h, x, y, z) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color:new THREE.Color(color).multiplyScalar(k), side:THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p); };
    panel(0xffffff, 3.5, 9, 3, -2, 7, 2); panel(0xbfe8ff, 2.5, 2, 7, -8, 1, -1); panel(0xff77c0, 1.6, 2, 6, 8, 0, -3); panel(0xffe2b0, 1.4, 6, 2, 2, -1, 8); panel(0x6a5a80, 1, 12, 8, 0, -8, 0);
    return new THREE.PMREMGenerator(renderer).fromScene(s, .03).texture;
  }
  return { materials, profile, turned, tube, muzzle, box, screw, rail, hand, bake, place, environment };
})();
