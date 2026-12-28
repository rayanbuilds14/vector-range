// Metal PBR surfaces for the hall: base colour, normal, roughness and metalness maps plus hall reflections.
// Maps are generated in code, so they also work when index.html is opened directly via file://.
VR.surfaces = (() => {
  let S = 1024, noise;
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Tileable layered noise, size S x S, values 0..1. cx and cy are the lattice cells across the tile.
  function makeNoise(cx, cy, octaves) {
    const out = new Float32Array(S * S);
    let amp = 1, total = 0;
    for (let o = 0; o < octaves; o++, cx *= 2, cy *= 2, amp *= .55) {
      const grid = Float32Array.from({ length:cx * cy }, rand); total += amp;
      for (let y = 0; y < S; y++) {
        const fy = y / S * cy, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), r0 = y0 * cx, r1 = (y0 + 1) % cy * cx;
        for (let x = 0; x < S; x++) {
          const fx = x / S * cx, x0 = fx | 0, x1 = (x0 + 1) % cx, tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
          const a = grid[r0 + x0] + (grid[r0 + x1] - grid[r0 + x0]) * sx, b = grid[r1 + x0] + (grid[r1 + x1] - grid[r1 + x0]) * sx;
          out[y * S + x] += (a + (b - a) * sy) * amp;
        }
      }
    }
    for (let i = 0; i < out.length; i++) out[i] = clamp((out[i] / total - .5) * 1.7 + .5);
    return out;
  }
  // Fine scratches as a 0..1 mask. Drawn at wrapped offsets so they tile.
  function scratches(count, maxLen) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.strokeStyle = '#fff';
    for (let i = 0; i < count; i++) {
      const x = rand() * S, y = rand() * S, a = rand() * Math.PI * 2, l = (.1 + rand() * rand()) * maxLen * S, bend = (rand() - .5) * l * .25;
      g.globalAlpha = .15 + rand() * .6; g.lineWidth = (.5 + rand() * .8) * S / 1024;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.beginPath(); g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      }
    }
    const d = g.getImageData(0, 0, S, S).data, out = new Float32Array(S * S);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255;
    return out;
  }
  function texture(data, srgb) {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S); img.data.set(data); g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  }
  // shade(u, v, i, p) fills p with: h height in mm, r/g/b colour 0..1 (sRGB), rough, metal.
  // metres = real size covered by one tile, so the relief has the correct slope.
  function build(metres, shade, extra) {
    const n = S * S, height = new Float32Array(n), col = new Uint8ClampedArray(n * 4), orm = new Uint8ClampedArray(n * 4), nor = new Uint8ClampedArray(n * 4), p = {};
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      shade(x / S, y / S, i, p); height[i] = p.h; const j = i * 4;
      col[j] = p.r * 255; col[j+1] = p.g * 255; col[j+2] = p.b * 255;
      orm[j] = 255; orm[j+1] = p.rough * 255; orm[j+2] = p.metal * 255;
      col[j+3] = orm[j+3] = nor[j+3] = 255;
    }
    const slope = S / (metres * 1000) / 2, m = S - 1;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const dx = (height[y * S + (x - 1 & m)] - height[y * S + (x + 1 & m)]) * slope, dy = (height[(y + 1 & m) * S + x] - height[(y - 1 & m) * S + x]) * slope, l = Math.hypot(dx, dy, 1), j = i * 4;
      nor[j] = (dx / l * .5 + .5) * 255; nor[j+1] = (dy / l * .5 + .5) * 255; nor[j+2] = (1 / l * .5 + .5) * 255;
    }
    const data = texture(orm);
    const mat = new THREE.MeshStandardMaterial(Object.assign({ map:texture(col, true), normalMap:texture(nor), roughnessMap:data, metalnessMap:data, roughness:1, metalness:1 }, extra));
    mat.userData.metres = metres;
    return mat;
  }
  const tint = (p, v, r, g, b) => { p.r = v * r; p.g = v * g; p.b = v * b; };

  // 4 m tile: tall bolted steel panels, 2 m x 4 m, with vertical brushing.
  function wall(brush, scratch) {
    const tone = [-.3, .3];
    return build(4, (u, v, i, p) => {
      const uu = u * 2, col = uu | 0;
      const px = (uu - col) * 2, py = v * 4;                       // metres inside the panel
      const ex = Math.min(px, 2 - px), ey = Math.min(py, 4 - py), edge = Math.min(ex, ey);
      const seam = 1 - smooth(.008, .02, edge), n = noise[i], sc = scratch[i], br = brush[i];
      // bolts sit 9 cm in from the edges, about every 60 cm
      const off = (q, len) => { const gap = (len - .18) / Math.round((len - .18) / .6); return Math.abs(((q - .09) / gap + .5) % 1 - .5) * gap; };
      const dBolt = Math.min(Math.hypot(off(px, 2), ey - .09), Math.hypot(off(py, 4), ex - .09));
      const bolt = 1 - smooth(.019, .025, dBolt), ring = (1 - smooth(.028, .05, dBolt)) * (1 - bolt);
      const grime = clamp(smooth(.16, 0, edge) * (.3 + n * .9) * .75 + ring * .6 + smooth(.55, 1, n) * .14);
      p.h = -6 * seam + bolt * 5 + (n - .5) * 1.4 + (br - .5) * .16 - sc * .25;
      tint(p, (.66 + tone[col] * .11 + (br - .5) * .1 + sc * .12 + bolt * .06) * (1 - grime * .42) * (1 - seam * .75), .97, 1, 1.04);
      p.rough = clamp(.36 + (n - .5) * .2 + (br - .5) * .16 + tone[col] * .1 + grime * .32 + seam * .3 - sc * .08, .16, .95);
      p.metal = clamp(1 - grime * .4 - seam * .5);
    });
  }
  // 2 m tile: tread plate with raised, worn-bright lugs and one welded joint per tile.
  function floor(scratch) {
    const cells = 28, k = Math.SQRT1_2;
    return build(2, (u, v, i, p) => {
      const cx = u * cells, cy = v * cells, ix = cx | 0, iy = cy | 0, fx = cx - ix - .5, fy = cy - iy - .5;
      const s = (ix + iy) % 2 ? 1 : -1, a = (fx + fy * s) * k, b = (fy - fx * s) * k;
      const lug = 1 - smooth(.62, 1, Math.hypot(a / .5, b / .15));
      const ex = Math.min(u, 1 - u) * 2, ey = Math.min(v, 1 - v) * 2, edge = Math.min(ex, ey);
      const seam = 1 - smooth(.004, .011, edge), n = noise[i], n2 = noise[(i * 1 + (S >> 1) * S + (S >> 2)) % (S * S)], sc = scratch[i];
      const dirt = clamp((1 - lug) * smooth(.5, .95, n) * .5 + smooth(.09, 0, edge) * .4);
      p.h = lug * 1.7 - seam * 3 + (n2 - .5) * .7 - sc * .15;
      tint(p, (.5 + lug * .16 + (n2 - .5) * .13 + sc * .13) * (1 - dirt * .45) * (1 - seam * .7), 1, 1, 1.02);
      p.rough = clamp(.42 - lug * .12 + (n2 - .5) * .24 + dirt * .34 + seam * .3 - sc * .06, .18, .95);
      p.metal = clamp(1 - dirt * .45 - seam * .4);
    }, { normalScale:new THREE.Vector2(.9, .9) });
  }
  // 4 m tile: dark ribbed roof decking.
  function ceiling(brush) {
    return build(4, (u, v, i, p) => {
      const r = u * 10 % 1, rib = smooth(.08, .2, r) * (1 - smooth(.5, .62, r)), lap = 1 - smooth(.004, .014, Math.min(v, 1 - v) * 4), n = noise[i], br = brush[i];
      const dirt = clamp((1 - rib) * (.2 + n * .5) + lap * .5);
      p.h = rib * 38 - lap * 4 + (n - .5) * 1.5;
      tint(p, (.5 + rib * .08 + (br - .5) * .06) * (1 - dirt * .4), .96, 1, 1.05);
      p.rough = clamp(.44 + (n - .5) * .22 + dirt * .25, .2, .95); p.metal = clamp(1 - dirt * .35);
    });
  }
  // Large soft stains and darker corners over a whole surface. Hides the tile repeat and grounds the room.
  function occlusion(corner) {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), step = S / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = Math.min(x, N - 1 - x) / N, f = Math.min(y, N - 1 - y) / N;
      const v = (1 - corner * Math.exp(-e * 22)) * (1 - corner * Math.exp(-f * 9)) * (.72 + noise[(y * step | 0) * S + (x * step | 0)] * .4), j = (y * N + x) * 4;
      img.data[j] = img.data[j+1] = img.data[j+2] = clamp(v) * 255; img.data[j+3] = 255;
    }
    g.putImageData(img, 0, 0); return new THREE.CanvasTexture(c);
  }
  // Blurred picture of the hall (light panels, neon strips, walls) for the metal to reflect.
  function reflections(renderer) {
    const s = new THREE.Scene(), add = (color, k, w, h, d, x, y, z, side) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color:new THREE.Color(color).multiplyScalar(k), side:side || THREE.FrontSide }));
      m.position.set(x, y, z); s.add(m);
    };
    add(0x8d97a8, .42, 64, 14, 84, 0, 3, 0, THREE.BackSide);
    add(0x4a4f58, .5, 63, .2, 83, 0, -3.8, 0);
    for (const z of [-33, -17, -1, 15, 31]) { add(0xeaf4ff, 9, 9, .2, 2, 0, 9.6, z); for (const x of [-20, 20]) add(0xfff0dc, 5, 6, .2, 1.6, x, 9.6, z); }
    add(0xff3d9a, 2.2, .2, .5, 80, -31.5, 1, 0); add(0x36e0ff, 2.2, .2, .5, 80, 31.5, 1, 0);
    const gen = new THREE.PMREMGenerator(renderer), env = gen.fromScene(s, .02).texture;
    gen.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return env;
  }

  let mats;
  function materials(renderer) {
    if (mats) return mats;
    S = VR.cfg.quality === 'low' ? 512 : 1024;
    noise = makeNoise(5, 5, 6);
    const brush = makeNoise(256, 4, 2), scratch = scratches(260, .22);
    mats = { wall:wall(brush, scratch), floor:floor(scratch), ceiling:ceiling(brush) };
    mats.trim = new THREE.MeshStandardMaterial({ color:0x59616e, roughness:.38, metalness:.95 });
    const env = reflections(renderer), power = { wall:1.45, floor:1.1, ceiling:.9, trim:1 };
    for (const k in mats) { mats[k].envMap = env; mats[k].envMapIntensity = power[k]; }
    mats.wall.aoMap = occlusion(.6); mats.floor.aoMap = occlusion(.4); mats.ceiling.aoMap = occlusion(.45);
    noise = null;
    return mats;
  }
  // Scale a box's UVs to real size, keeping the original 0..1 set as uv2 for the occlusion map.
  function fit(geo, w, h, d, metres) {
    const uv = geo.attributes.uv; geo.setAttribute('uv2', uv.clone());
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const f = faces[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] / metres, uv.getY(i) * f[1] / metres); }
  }
  return { materials, fit };
})();
