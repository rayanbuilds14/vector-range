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
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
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
  // ---- shader layers added on top of the standard material ----
  let detailMap, wearMap;
  const include = (s, name, code) => s.replace('#include <' + name + '>', code);
  // Fine grain close up, from its own small-scale normal map.
  const normalWithGrain = () => THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += (texture2D(detailN, vUv * grainScale).xy * 2. - 1.) * grainPower;');
  // Hall walls, floor and roof: large stains, polished and dull patches from the aoMap (r shadow, g stain, b gloss).
  function weather(shader) {
    shader.uniforms.detailN = { value:detailMap }; shader.uniforms.grainScale = { value:9 }; shader.uniforms.grainPower = { value:.16 };
    let f = 'uniform sampler2D detailN; uniform float grainScale, grainPower;\nvec3 big;\n' + shader.fragmentShader;
    f = include(f, 'map_fragment', `#include <map_fragment>
      big = texture2D(aoMap, vUv2).rgb;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.46, .42, .37), big.g * .75) * (.86 + big.b * .28);`);
    f = include(f, 'roughnessmap_fragment', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + (.5 - big.b) * .34 + big.g * .16, .08, 1.);`);
    f = include(f, 'metalnessmap_fragment', `#include <metalnessmap_fragment>
      metalnessFactor *= 1. - big.g * .45;`);
    shader.fragmentShader = include(f, 'normal_fragment_maps', normalWithGrain());
  }
  // Layered finish: bare metal, then primer, then paint, then dirt. wearMap: r = how well the paint holds, g = dirt.
  // o.worn = how much paint is gone (0 none, .5 most, 2 all of it).
  function layered(mat, o) {
    o = Object.assign({ worn:.2, bare:0xa9afb8, primer:0x5b3a2c, dirt:.45, scale:1, grain:7, power:.14, polish:.36 }, o);
    const lin = c => new THREE.Color(c).convertSRGBToLinear(), u = { wearMap:{ value:wearMap }, detailN:{ value:detailMap }, worn:{ value:o.worn }, dirtK:{ value:o.dirt }, polish:{ value:o.polish }, bare:{ value:lin(o.bare) }, primer:{ value:lin(o.primer) }, wearScale:{ value:o.scale }, grainScale:{ value:o.grain }, grainPower:{ value:o.power } };
    mat.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, u);
      let f = 'uniform sampler2D wearMap, detailN; uniform float worn, dirtK, polish, wearScale, grainScale, grainPower; uniform vec3 bare, primer;\nfloat coat, under, soil;\n' + shader.fragmentShader;
      f = include(f, 'map_fragment', `#include <map_fragment>
        vec3 lay = texture2D(wearMap, vUv * wearScale).rgb;
        coat = smoothstep(worn, worn + .025, lay.r); under = smoothstep(worn - .05, worn - .03, lay.r); soil = lay.g * dirtK;
        diffuseColor.rgb = mix(mix(bare * (.8 + lay.b * .4), primer, under), diffuseColor.rgb * (.9 + lay.b * .2), coat) * (1. - soil * .6);`);
      f = include(f, 'roughnessmap_fragment', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(mix(polish + (lay.b - .5) * .3, .8, under), roughnessFactor + (lay.b - .5) * .16, coat) + soil * .3, .06, 1.);`);
      f = include(f, 'metalnessmap_fragment', `#include <metalnessmap_fragment>
        metalnessFactor = mix(1. - under, metalnessFactor, coat) * (1. - soil * .5);`);
      shader.fragmentShader = include(f, 'normal_fragment_maps', normalWithGrain());
    };
    return mat;
  }
  function makeLayers(scratch) {
    const n = S * S, a = makeNoise(7, 7, 7), b = makeNoise(4, 4, 5), c = makeNoise(24, 24, 4), wear = new Uint8ClampedArray(n * 4), bump = new Uint8ClampedArray(n * 4), m = S - 1;
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) {
      const j = i * 4, q = (y + (S >> 2) & m) * S + (x + (S >> 1) & m);
      wear[j] = clamp(.12 + a[i] * .95 - scratch[q] * .42) * 255; wear[j+1] = smooth(.45, .95, b[i]) * (.4 + c[i] * .8) * 255; wear[j+2] = c[q] * 255;
      const dx = c[y * S + (x - 1 & m)] - c[y * S + (x + 1 & m)] + (scratch[y * S + (x + 1 & m)] - scratch[y * S + (x - 1 & m)]) * .5, dy = c[(y + 1 & m) * S + x] - c[(y - 1 & m) * S + x];
      bump[j] = (dx * 3 + .5) * 255; bump[j+1] = (dy * 3 + .5) * 255; bump[j+2] = 255; wear[j+3] = bump[j+3] = 255;
    }
    wearMap = texture(wear); detailMap = texture(bump);
  }
  // even coat of paint with slight orange peel and rain-like dust marks; the colour comes from the material
  function paintMaps() {
    return build(2, (u, v, i, p) => {
      const n = noise[i], q = (i * 7) % (S * S);
      p.h = (n - .5) * .5 + (noise[q] - .5) * .02; tint(p, .9 + (n - .5) * .16, 1, 1, 1);
      p.rough = clamp(.5 + (n - .5) * .24); p.metal = 0;
    });
  }
  function stripes() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; g.fillStyle = '#e0a91c'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#1b1c20';
    for (let i = -8; i < 16; i += 2) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 576, 512); g.lineTo(i * 64 + 512, 512); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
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
      // rust runs down from the top bolts and out of the seams
      const run = Math.max((1 - smooth(.012, .045, off(px, 2))) * smooth(1.5, .1, py) * (py > .09 ? 1 : 0), smooth(.05, .012, ex) * .8), rust = clamp(run * smooth(.42, .8, n + (br - .5) * .3) * .9 + ring * smooth(.5, .7, n) * .7);
      p.h = -6 * seam + bolt * 5 + (n - .5) * 1.4 + (br - .5) * .16 - sc * .25;
      tint(p, (.66 + tone[col] * .11 + (br - .5) * .1 + sc * .12 + bolt * .06) * (1 - grime * .42) * (1 - seam * .75), .97, 1, 1.04);
      p.r += (.36 - p.r) * rust; p.g += (.2 - p.g) * rust; p.b += (.12 - p.b) * rust;
      p.rough = clamp(rust * .4 + .36 + (n - .5) * .2 + (br - .5) * .16 + tone[col] * .1 + grime * .32 + seam * .3 - sc * .08, .16, .95);
      p.metal = clamp(1 - grime * .4 - seam * .5 - rust * .85);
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
      const dirt = clamp((1 - lug) * (.12 + n2 * .16) + smooth(.09, 0, edge) * .4);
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
  // Covers a whole surface once: r = darker corners, g = stains, b = polished or dull patches. Hides the tile repeat.
  function occlusion(corner) {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), step = S / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = Math.min(x, N - 1 - x) / N, f = Math.min(y, N - 1 - y) / N;
      const v = (1 - corner * Math.exp(-e * 22)) * (1 - corner * Math.exp(-f * 9)) * .94, j = (y * N + x) * 4, q = (y * step | 0) * S + (x * step | 0), q2 = (q + (S >> 1) * S + (S >> 2)) % (S * S);
      img.data[j] = clamp(v) * 255; img.data[j+1] = smooth(.52, .86, noise[q]) * 255; img.data[j+2] = noise[q2] * 255; img.data[j+3] = 255;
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
    makeLayers(scratch);
    // finishes for the hall props. "Edge" versions have more paint knocked off and sit on the bevels.
    const lin = c => new THREE.Color(c).convertSRGBToLinear(), base = paintMaps();
    const paint = (color, worn, o = {}) => {
      const m = base.clone(); m.color = lin(color); if (o.map) m.map = o.map; if (o.rough) m.roughness = o.rough; m.userData.metres = o.metres || 2; m.normalScale.set(.6, .6);
      return layered(m, Object.assign({ worn }, o));
    };
    for (const [k, c] of [['violet', 0x5f5a8f], ['blue', 0x45597f], ['orange', 0xc2602f], ['green', 0x3a8569]]) { mats[k] = paint(c, .2); mats[k + 'Edge'] = paint(c, .5, { dirt:.2 }); }
    Object.assign(mats, {
      yellow:paint(0xe3ae2a, .26), red:paint(0xa8322a, .16), duct:paint(0xaab2bd, .12, { rough:.9 }), dark:paint(0x3c4452, .2, { bare:0x7e858f }),
      hazard:paint(0xffffff, .3, { map:stripes(), metres:.8, scale:.4, grain:3 }), steel:paint(0xffffff, 2, { dirt:.5 }), tread:paint(0xffffff, 2, { bare:0x858c96, dirt:.8, polish:.42 }),
      rubber:paint(0x24262c, 0, { rough:1.7, dirt:.7 }), black:paint(0x17191f, .05, { rough:1.3 }),
      cyan:new THREE.MeshBasicMaterial({ color:lin(0x36e0ff) }), lamp:new THREE.MeshBasicMaterial({ color:0xeaf4ff, toneMapped:false })
    });
    const env = reflections(renderer), power = { wall:1.45, floor:1.1, ceiling:.9, dark:.8, rubber:.5, black:.6 };
    for (const k in mats) if (mats[k].isMeshStandardMaterial) { mats[k].envMap = env; mats[k].envMapIntensity = power[k] || 1; }
    mats.wall.aoMap = occlusion(.6); mats.floor.aoMap = occlusion(.4); mats.ceiling.aoMap = occlusion(.45);
    for (const k of ['wall', 'floor', 'ceiling']) mats[k].onBeforeCompile = weather;
    noise = null;
    return mats;
  }
  // Scale a box's UVs to real size, keeping the original 0..1 set as uv2 for the occlusion map.
  function fit(geo, w, h, d, metres) {
    const uv = geo.attributes.uv; geo.setAttribute('uv2', uv.clone());
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const f = faces[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] / metres, uv.getY(i) * f[1] / metres); }
  }
  return { materials, fit, layered };
})();
