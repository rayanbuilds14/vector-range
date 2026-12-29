// Procedural geometry for the hall: raised bricks, stone arches, rubble and hanging cables.
// Every shape is generated here from a fixed random seed, so the hall looks the same each time.
// Looks only, like props.js: everything stays close to the walls or up high, so nothing needs collision.
VR.procedural = (() => {
  const small = [];                                                                   // too fine to notice in the floor reflection
  let seed = 41;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, span = (a, b) => a + rand() * (b - a), oneOf = a => a[rand() * a.length | 0];
  const lin = c => new THREE.Color(c).convertSRGBToLinear();
  const BRICK = [0x8a4a38, 0x74432f, 0x5f3c31, 0x96604a, 0x4c3834].map(lin), STONE = [0x8b857b, 0x77726a, 0x9a9287, 0x69655f].map(lin);

  // box with cut edges and knocked-off corners. chip = how much the corners vary
  // open = leave out the back, for bricks that sit in a wall
  function chunk(w, h, d, cut, chip, open) {
    const H = [w / 2, h / 2, d / 2], at = {}, tri = [], pt = (sx, sy, sz, ax) => {
      const k = [sx, sy, sz], id = k.join() + ax;
      if (!at[id]) { const c = k.join(); at[c] = at[c] || cut * (1 + rand() * chip); at[id] = k.map((s, i) => s * (H[i] - (i === ax ? 0 : Math.min(at[c], H[i] * .7)))); }
      return at[id];
    };
    const face = p => { for (let i = 1; i + 1 < p.length; i++) tri.push([p[0], p[i], p[i + 1]]); };
    const S = (ax, s, u, v) => { const k = [0, 0, 0]; k[ax] = s; k[(ax + 1) % 3] = u; k[(ax + 2) % 3] = v; return k; };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => pt(...S(ax, s, u, v), ax)));
      const b = (ax + 1) % 3; for (const t of [-1, 1]) face([S(ax, s, t, -1), S(ax, s, t, 1)].map(k => pt(...k, ax)).concat([S(ax, s, t, 1), S(ax, s, t, -1)].map(k => pt(...k, b))));
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face([0, 1, 2].map(ax => pt(x, y, z, ax)));
    return solid(open ? tri.filter(t => t[0][2] + t[1][2] + t[2][2] > 0) : tri);
  }
  // broken rock: a ball squashed and dented by random planes
  function rock() {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, cuts = [], v = new THREE.Vector3(), tri = [];
    for (let i = 0; i < 11; i++) cuts.push([new THREE.Vector3(span(-1, 1), span(-1, 1), span(-1, 1)).normalize(), span(.5, .85)]);
    const all = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k); } all.push([v.x, v.y * .75, v.z]); }
    for (let i = 0; i < all.length; i += 3) tri.push([all[i], all[i + 1], all[i + 2]]);
    return solid(tri);
  }
  // triangles around the origin -> flat shaded geometry with texture coordinates in metres
  function solid(tri) {
    const pos = [], nor = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let t of tri) {
      const normal = () => { a.set(...t[0]); b.set(...t[1]).sub(a); c.set(...t[2]).sub(a); b.cross(c); };
      normal(); if (b.lengthSq() < 1e-14) continue;
      a.set(t[0][0] + t[1][0] + t[2][0], t[0][1] + t[1][1] + t[2][1], t[0][2] + t[1][2] + t[2][2]); if (a.dot(b) < 0) { t = [t[0], t[2], t[1]]; b.negate(); }
      b.normalize(); const x = Math.abs(b.x), y = Math.abs(b.y), z = Math.abs(b.z), [i, j] = y > x && y > z ? [0, 2] : x > z ? [2, 1] : [0, 1];
      for (const q of t) { pos.push(...q); nor.push(b.x, b.y, b.z); uv.push(q[i] / 2, q[j] / 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  }
  // many copies of a few shapes, drawn in one go per shape
  function scatter(scene, shapes, mat, items) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    shapes.forEach((geo, n) => {
      const mine = items.filter((_, i) => i % shapes.length === n), mesh = new THREE.InstancedMesh(geo, mat, mine.length);
      mine.forEach((o, i) => { M.compose(p.set(...o.at), q.setFromEuler(e.set(...(o.turn || [0, 0, 0]))), s.set(...(o.size || [1, 1, 1]))); mesh.setMatrixAt(i, M); mesh.setColorAt(i, o.color.clone().multiplyScalar(span(.75, 1.15))); });
      mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); small.push(mesh);
    });
  }

  // The four walls: along = position from the left end as you face the wall, matching the brick texture.
  const WALLS = [
    { len:84, turn:Math.PI / 2, at:(u, y, out) => [-31.5 + out, y, 32 - u] }, { len:84, turn:Math.PI / 2, at:(u, y, out) => [31.5 - out, y, -52 + u] },
    { len:64, turn:0, at:(u, y, out) => [-32 + u, y, -51.5 + out] }, { len:64, turn:0, at:(u, y, out) => [32 - u, y, 31.5 - out] }
  ];
  function raisedBricks(scene, mat) {
    const list = [];
    WALLS.forEach((w, n) => {
      for (let i = 0; i < (w.len > 70 ? 620 : 420); i++) {
        // small groups, so it reads as an uneven wall and not as noise
        const row = 13 + rand() * 128 | 0, col = 4 + rand() * (w.len * 4 - 8) | 0;
        for (let k = 0, m = 1 + rand() * 3 | 0; k < m; k++) {
          const r = row + (rand() * 3 | 0), u = (col + (rand() * 3 | 0) + (r % 2 ? .5 : 0)) * .25, y = (r + .5) / 12;
          if (n === 2 && y < 5) continue;                                              // bullet trap
          list.push({ at:w.at(u, y, span(-.035, -.006)), turn:[0, w.turn, 0], color:oneOf(BRICK) });
        }
      }
    });
    scatter(scene, [0, 1, 2].map(() => chunk(.238, .072, .11, .004, 1.6, true)), mat, list);
  }
  // shallow stone arches between the pillars of the side walls
  function arches(scene, mat, pillars) {
    const zs = [...new Set(pillars.map(p => p[1]))].sort((a, b) => a - b), tri = [], R = 11.2, half = 7.3, base = Math.asin(half / R), n = 25;
    for (const s of [-1, 1]) for (let b = 0; b + 1 < zs.length; b++) {
      const mid = (zs[b] + zs[b + 1]) / 2, cy = 8.75 - R;
      for (let i = 0; i < n; i++) {
        const key = i === n >> 1, a0 = -base + i / n * base * 2 + .0012, a1 = -base + (i + 1) / n * base * 2 - .0012, r0 = R - .62 - (key ? .14 : 0), r1 = R + (key ? .1 : span(-.02, .03)), out = (key ? .2 : .13) + span(-.012, .018), c = .016;
        const q = (a, r, o) => [s * (31.5 - o), cy + Math.cos(a) * r, mid + Math.sin(a) * r], e = c / R;
        const front = [q(a0 + e, r0 + c, out), q(a1 - e, r0 + c, out), q(a1 - e, r1 - c, out), q(a0 + e, r1 - c, out)], rim = [q(a0, r0, out - c), q(a1, r0, out - c), q(a1, r1, out - c), q(a0, r1, out - c)], back = [q(a0, r0, 0), q(a1, r0, 0), q(a1, r1, 0), q(a0, r1, 0)], m = q((a0 + a1) / 2, (r0 + r1) / 2, out / 2);
        const add = (...p) => { for (let k = 1; k + 1 < p.length; k++) tri.push({ m, t:[p[0], p[k], p[k + 1]] }); };
        add(...front); for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; add(front[k], front[l], rim[l], rim[k]); add(rim[k], rim[l], back[l], back[k]); }
      }
        }
    // solid() works around the origin, so move each stone there and back
    const pos = [], nor = [], uv = []; for (const { m, t } of tri) { const g = solid([t.map(p => p.map((v, k) => v - m[k]))]); if (!g.attributes.position.count) continue; for (let i = 0; i < 9; i++) pos.push(g.attributes.position.array[i] + m[i % 3]); nor.push(...g.attributes.normal.array); for (let i = 0; i < 3; i++) uv.push(pos[pos.length - 9 + i * 3 + 2] / 2, pos[pos.length - 9 + i * 3 + 1] / 2 + m[2] * .37); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh);
  }
  // heaps of broken brick and stone at the foot of the walls, highest in the middle
  function rubble(scene, mat) {
    const bricks = [], rocks = [];
    for (const [x, z, r] of [[-30.6, 30.4, 1.7], [-30.7, -18, 1.3], [30.7, -36, 1.4], [-30.8, -38, 1.1], [30.8, -17, 1], [-30.6, 3, .9], [-30.4, -50.4, 1.5], [30.4, -50.4, 1.5]]) {
      for (let i = 0; i < 75 * r; i++) {
        const a = rand() * Math.PI * 2, d = Math.pow(rand(), .75), px = x + Math.cos(a) * d * r * .75, pz = z + Math.sin(a) * d * r * 1.25; if (Math.abs(px) > 31.2 || pz > 31.1 || pz < -51.1) continue;
        const y = .03 + Math.max(0, 1 - d) * r * .3 * rand(), turn = [span(-.5, .5), rand() * 6.3, span(-.5, .5)];
        if (rand() < .42) bricks.push({ at:[px, y + .02, pz], turn, size:[span(.45, 1), 1, 1], color:oneOf(BRICK) });
        else { const k = .025 + Math.pow(rand(), 3) * .13; rocks.push({ at:[px, y, pz], turn, size:[k * span(.8, 1.4), k, k * span(.8, 1.3)], color:oneOf(rand() < .35 ? BRICK : STONE) }); }
      }
    }
    scatter(scene, [0, 1, 2].map(() => chunk(.24, .075, .11, .007, 3)), mat, bricks); scatter(scene, [0, 1, 2, 3].map(rock), mat, rocks);
  }
  // cables sagging between the roof beams
  function cables(scene, mat, trusses) {
    for (const x of [-26, -19.5, 19.5, 26]) for (let i = 0; i + 1 < trusses.length; i++) {
      if (rand() < .3) continue;
      const z0 = trusses[i], z1 = trusses[i + 1], sag = span(.35, 1.1), side = span(-.5, .5), pts = [];
      for (let k = 0; k <= 14; k++) { const t = k / 14, c = (Math.cosh((t - .5) * 3) - Math.cosh(1.5)) / (Math.cosh(1.5) - 1); pts.push(new THREE.Vector3(x + side * t, 11 + c * sag, z0 + (z1 - z0) * t)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, .022, 6), mat); m.receiveShadow = false; scene.add(m); small.push(m);
    }
  }
  function build(scene, mats, at) { raisedBricks(scene, mats.rubble); arches(scene, mats.stoneCut, at.pillars); rubble(scene, mats.rubble); cables(scene, mats.black, at.trusses); }
  return { build, small };
})();
