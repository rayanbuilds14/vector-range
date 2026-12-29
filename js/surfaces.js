// PBR surfaces for the hall, stone and painted metal: base colour, normal, roughness and metalness maps plus hall reflections.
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
  // Walls also keep patches of old plaster on top of the bricks.
  function weather(shader, plaster) {
    shader.uniforms.detailN = { value:detailMap }; shader.uniforms.grainScale = { value:9 }; shader.uniforms.grainPower = { value:.16 };
    let f = 'uniform sampler2D detailN; uniform float grainScale, grainPower;\nvec3 big; float coat = 0., rim = 0.;\n' + shader.fragmentShader;
    f = include(f, 'map_fragment', `#include <map_fragment>
      big = texture2D(aoMap, vUv2).rgb;
      diffuseColor.rgb *= mix(vec3(1.), vec3(.46, .42, .37), big.g * .75) * (.86 + big.b * .28);${plaster ? `
      float cover = texture2D(aoMap, vUv2 * vec2(5., 1.4) + .37).b + (texture2D(detailN, vUv * .9).x - .5) * .2 + (texture2D(detailN, vUv * 3.1).y - .5) * .05;
      coat = smoothstep(.69, .72, cover); rim = smoothstep(.62, .69, cover) * (1. - coat);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1. - rim * .45), vec3(.30, .285, .255) * (.72 + big.r * .3 + (cover - .69) * .5), coat);` : ''}`);
    f = include(f, 'roughnessmap_fragment', `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor + (.5 - big.b) * .34 + big.g * .16, .08, 1.);${plaster ? ' roughnessFactor = mix(roughnessFactor, .58, coat);' : ''}`);
    f = include(f, 'metalnessmap_fragment', `#include <metalnessmap_fragment>
      metalnessFactor *= 1. - big.g * .45;`);
    shader.fragmentShader = include(f, 'normal_fragment_maps', normalWithGrain().replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1. - coat * .88);'));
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
  function timber(upright) {
    const fine = makeNoise(3, 180, 3), broad = makeNoise(2, 14, 4);
    return build(1.5, (u, v, i, p) => {
      const j = upright ? (i % S) * S + (i / S | 0) : i, f = fine[j], b = broad[j], ring = Math.abs(Math.sin(b * 7 * Math.PI)), t = .56 + (b - .5) * .13 + (f - .5) * .2 - (1 - ring) ** 4 * .07, dirt = smooth(.6, .95, noise[i]) * .16;
      p.h = (f - .5) * .9 + ring * .25; p.r = t * .84 - dirt; p.g = t * .65 - dirt; p.b = t * .46 - dirt * .8; p.rough = clamp(.74 + (f - .5) * .3 + dirt); p.metal = 0;
    });
  }
  const tint = (p, v, r, g, b) => { p.r = v * r; p.g = v * g; p.b = v * b; };

  // repeatable random number per brick or stone
  const pick = (a, b, k = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };
  // 3 m tile: old brickwork in running bond with recessed mortar, chipped edges and a sealed, slightly shiny face.
  const BRICKS = [[.43, .235, .18], [.37, .215, .175], [.30, .19, .165], [.47, .29, .215], [.24, .175, .165]];
  function wall(grit) {
    const cols = 12, rows = 36;
    return build(3, (u, v, i, p) => {
      const row = v * rows | 0, x = u * cols + (row % 2) * .5, col = (x | 0) % cols, fx = (x - (x | 0)) * .25, fy = (v * rows - row) / 12, n = noise[i], g = grit[i];
      const edge = Math.min(fx, .25 - fx, fy, 1 / 12 - fy) + (g - .5) * .006, face = smooth(.0035, .0105, edge), a = pick(row, col), b = pick(row, col, 1), c = BRICKS[pick(row, col, 2) * BRICKS.length | 0];
      const chip = face * smooth(.62, .8, g * .6 + n * .5) , salt = smooth(.6, .95, n) * .22, k = (.82 + a * .34 + (g - .5) * .34) * (1 - chip * .22);
      p.h = face * (8 + (b - .5) * 5 + (fx - .125) * (a - .5) * 22) + (g - .5) * 2.6 - chip * 2.2;
      const m = .37 + (g - .5) * .2;
      p.r = m * 1.02 + (c[0] * k - m * 1.02) * face; p.g = m * .97 + (c[1] * k - m * .97) * face; p.b = m * .9 + (c[2] * k - m * .9) * face;
      p.r += (.55 - p.r) * salt; p.g += (.52 - p.g) * salt; p.b += (.48 - p.b) * salt;
      p.rough = clamp(.86 - face * (.44 - a * .12) + (g - .5) * .3 + chip * .25 + salt * .4, .2, 1); p.metal = 0;
    }, { normalScale:new THREE.Vector2(1.1, 1.1) });
  }
  // blocks of dressed stone. cuts = joint positions per row (0..1), h = size of the tile in metres
  function blocks(metres, cuts, grit, look) {
    const rows = cuts.length;
    return build(metres, (u, v, i, p) => {
      const row = v * rows | 0, c = cuts[row]; let k = 0; while (k < c.length && u >= c[k]) k++;
      const lo = k ? c[k-1] : c[c.length-1] - 1, hi = k < c.length ? c[k] : c[0] + 1, id = k % c.length, fy = v * rows - row, n = noise[i], g = grit[i], n2 = noise[(i + (id * 71 + row * 37) * 997) % (S * S)];
      const edge = Math.min(u - lo, hi - u, fy / rows, (1 - fy) / rows) * metres + (g - .5) * look.rag, face = smooth(look.gap, look.gap + look.bevel, edge), a = pick(row, id, 3), b = pick(row, id, 4);
      const vein = smooth(.035, .0, Math.abs(n2 - .5)) * look.vein, t = look.tone * (.8 + a * .4 + (n2 - .5) * .34 + (g - .5) * look.grain) * (1 + vein * .5) * (.38 + face * .62);
      p.h = face * (look.depth + (b - .5) * look.depth * .5) + (n2 - .5) * look.rough3d + (g - .5) * look.rough3d * .6;
      tint(p, t, 1.03 + b * .05, .99, .9 + a * .06);
      p.rough = clamp(look.rough + (1 - face) * .5 + (g - .5) * .22 + (n2 - .5) * .3 - vein * .1, .1, 1); p.metal = 0;
    });
  }
  // Covers a whole surface once: r = darker corners, g = stains, b = polished or dull patches. Hides the tile repeat.
  function occlusion(corner) {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), step = S / N, t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = Math.min(x, N - 1 - x) / N, f = Math.min(y, N - 1 - y) / N;
      const v = (1 - corner * Math.exp(-e * 22)) * (1 - corner * Math.exp(-f * 9)) * .94, j = (y * N + x) * 4, q = (y * step | 0) * S + (x * step | 0), q2 = (q + (S >> 1) * S + (S >> 2)) % (S * S);
      img.data[j] = clamp(v) * 255; img.data[j+1] = smooth(.52, .86, noise[q]) * 255; img.data[j+2] = noise[q2] * 255; img.data[j+3] = 255;
    }
    g.putImageData(img, 0, 0); return t;
  }
  // Blurred picture of the hall (light panels, neon strips, walls) for the metal to reflect.
  function reflections(renderer) {
    const s = new THREE.Scene(), add = (color, k, w, h, d, x, y, z, side) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color:new THREE.Color(color).multiplyScalar(k), side:side || THREE.FrontSide }));
      m.position.set(x, y, z); s.add(m);
    };
    add(0x9a8f85, .36, 64, 14, 84, 0, 3, 0, THREE.BackSide);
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
    const grit = makeNoise(48, 48, 5), scratch = scratches(260, .22);
    mats = {
      wall:wall(grit),
      // polished flagstones, 4 m tile
      floor:blocks(4, [[.05, .33, .58, .8], [.17, .42, .7, .93], [.02, .28, .5, .77], [.13, .39, .66, .87]], grit, { tone:.33, gap:.004, bevel:.012, depth:3, rag:.004, rough3d:.8, rough:.13, grain:.14, vein:.3 }),
      ceiling:blocks(4, [[.0001, .5], [.25, .75], [.0001, .5], [.25, .75]], grit, { tone:.38, gap:.006, bevel:.03, depth:14, rag:.01, rough3d:3, rough:.62, grain:.3, vein:.15 }),
      // hewn blocks for pillars, benches and stairs; slate = the same stone polished and without joints
      stone:blocks(2, [[.1, .6], [.35, .85], [.12, .55], [.38, .8]], grit, { tone:.42, gap:.005, bevel:.022, depth:9, rag:.008, rough3d:3, rough:.45, grain:.34, vein:.25 }),
      slate:blocks(2, [[.5]], grit, { tone:.2, gap:-1, bevel:.01, depth:0, rag:0, rough3d:.7, rough:.2, grain:.16, vein:.6 }),
      // plain rough stone without joints: rubble is pale, because each piece brings its own colour
      rubble:blocks(2, [[.5]], grit, { tone:.8, gap:-1, bevel:.01, depth:0, rag:0, rough3d:5, rough:.6, grain:.5, vein:.1 })
    };
    mats.stoneCut = mats.rubble.clone(); mats.stoneCut.color.setRGB(.24, .225, .205); mats.stoneCut.userData.metres = 2;
    makeLayers(scratch);
    // finishes for the hall props. "Edge" versions have more paint knocked off and sit on the bevels.
    const lin = c => new THREE.Color(c).convertSRGBToLinear(), base = paintMaps();
    const paint = (color, worn, o = {}) => {
      const m = base.clone(); m.color = lin(color); if (o.map) m.map = o.map; m.roughness = o.rough || .52; m.userData.metres = o.metres || 2; m.normalScale.set(.35, .35);
      return layered(m, Object.assign({ worn, dirt:.16, power:.06, polish:.24 }, o));
    };
    // sawn timber: grain runs along u, woodV has it upright for posts. B and C are darker boards.
    mats.wood = timber(); mats.woodV = timber(true); for (const [k, c] of [['woodB', 0xd6c3ad], ['woodC', 0xb09a86]]) { mats[k] = mats.wood.clone(); mats[k].color = lin(c); mats[k].userData.metres = 1.5; }
    Object.assign(mats, {
      yellow:paint(0xd99a1c, .12), red:paint(0xa02a22, .08), duct:paint(0x8f959d, .05, { rough:.6 }), dark:paint(0x2a2d33, .1, { bare:0x7e858f }), steel:paint(0xffffff, 2, { dirt:.2 }),
      rubber:paint(0x24262c, 0, { rough:1.5, dirt:.4 }), black:paint(0x17191f, .05, { rough:1.3 }),
      cyan:new THREE.MeshBasicMaterial({ color:lin(0x36e0ff) }), lamp:new THREE.MeshBasicMaterial({ color:0xeaf4ff, toneMapped:false })
    });
    const env = reflections(renderer), power = { wall:.8, floor:1.7, ceiling:.7, stone:.9, slate:1.5, rubber:.5, black:.7 };
    for (const k in mats) if (mats[k].isMeshStandardMaterial) { mats[k].envMap = env; mats[k].envMapIntensity = power[k] || 1; }
    mats.wall.aoMap = occlusion(.6); mats.floor.aoMap = occlusion(.4); mats.ceiling.aoMap = occlusion(.45);
    for (const k of ['wall', 'floor', 'ceiling']) mats[k].onBeforeCompile = s => weather(s, k === 'wall');
    if (VR.post) { mats.floor.onBeforeCompile = s => { weather(s); VR.post.floorShader(s); }; mats.floor.customProgramCacheKey = () => 'mirror'; }
    mats.wall.customProgramCacheKey = () => 'plaster';
    noise = null;
    return mats;
  }
  // PBR switched off: the same colours without relief, reflections and wear layers
  function simple(m) {
    if (!m.isMeshStandardMaterial) return m;
    return m.userData.simple || (m.userData.simple = new THREE.MeshLambertMaterial({ map:m.map, color:m.color, transparent:m.transparent, opacity:m.opacity, alphaTest:m.alphaTest, side:m.side, vertexColors:m.vertexColors, polygonOffset:m.polygonOffset, polygonOffsetFactor:m.polygonOffsetFactor, polygonOffsetUnits:m.polygonOffsetUnits }));
  }
  // Scale a box's UVs to real size, keeping the original 0..1 set as uv2 for the occlusion map.
  function fit(geo, w, h, d, metres) {
    const uv = geo.attributes.uv; geo.setAttribute('uv2', uv.clone());
    const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) { const f = faces[i >> 2]; uv.setXY(i, uv.getX(i) * f[0] / metres, uv.getY(i) * f[1] / metres); }
  }
  return { materials, simple, fit, layered, get layers() { return { wear:wearMap, grain:detailMap }; } };
})();
