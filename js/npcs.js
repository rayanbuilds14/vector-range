// Training robots to practise headshots on. Every part is a soft shape turned into triangles once and tied to one bone.
// They face -z, the left side is -x. Hits use simple boxes and a ball for the head.
VR.npcs = (() => {
  const list = [], COUNT = 5, HP = 100;
  const DAMAGE = { pistol:34, smg:27, rifle:40, shotgun:17, sniper:150, heavy:34, knife:100 };   // per bullet or pellet to the body; legs take 70 %
  const SIZE = 1.24;                                                                   // a little taller than the player
  let scene, geo, env, on = false;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ---- shapes: each gives the distance from a point to its surface ----
  const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const egg = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { x -= cx; y -= cy; z -= cz; const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b; };
  const limb = (a, b, r0, r1) => { const d = b.map((v, i) => v - a[i]), l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * d[0] + py * d[1] + pz * d[2]) / l); return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - r0 - (r1 - r0) * t; }; };
  const block = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };
  const blend = (k, ...s) => (x, y, z) => { let d = s[0](x, y, z); for (let i = 1; i < s.length; i++) d = join(d, s[i](x, y, z), k); return d; };
  // surface of a shape inside a box -> triangles, one point per cell the surface passes through
  function mesh(f, lo, hi, cell) {
    const N = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = N, val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
    const at = (i, j, k) => i + nx * (j + ny * k);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
      let n = 0, sx = 0, sy = 0, sz = 0;
      for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
        if (c >> ax & 1) continue; const e = c | 1 << ax, a = val[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))], b = val[at(i + (e & 1), j + (e >> 1 & 1), k + (e >> 2))]; if (a < 0 === b < 0) continue;
        const t = a / (a - b); sx += (c & 1) + (ax === 0 ? t : 0); sy += (c >> 1 & 1) + (ax === 1 ? t : 0); sz += (c >> 2) + (ax === 2 ? t : 0); n++;
      }
      if (n) { id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / n) * cell, lo[1] + (j + sy / n) * cell, lo[2] + (k + sz / n) * cell); }
    }
    for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) {
      const v = val[at(i, j, k)] < 0;
      for (const [o, a, b, c] of [[at(i + 1, j, k), at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j - 1, k)], [at(i, j + 1, k), at(i - 1, j, k - 1), at(i - 1, j, k), at(i, j, k - 1)], [at(i, j, k + 1), at(i - 1, j - 1, k), at(i, j - 1, k), at(i - 1, j, k)]]) {
        if (val[o] < 0 === v) continue; const q = [id[a], id[b], id[c], id[at(i, j, k)]];
        if (v) I.push(q[0], q[1], q[3], q[0], q[3], q[2]); else I.push(q[0], q[3], q[1], q[0], q[2], q[3]);
      }
    }
    // pull the points exactly onto the surface and take the normals from the shape itself
    const M = [], e = cell * .35, g = [0, 0, 0], grad = (x, y, z) => { g[0] = f(x + e, y, z) - f(x - e, y, z); g[1] = f(x, y + e, z) - f(x, y - e, z); g[2] = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(...g) || 1; g[0] /= l; g[1] /= l; g[2] /= l; };
    for (let i = 0; i < P.length; i += 3) { grad(P[i], P[i + 1], P[i + 2]); const d = clamp(f(P[i], P[i + 1], P[i + 2]), -cell * .5, cell * .5); for (let k = 0; k < 3; k++) P[i + k] -= g[k] * d; grad(P[i], P[i + 1], P[i + 2]); M.push(...g); }
    return { P, M, I };
  }

  // ---- skeleton: [name, parent, x, y, z] of each joint ----
  const BONES = [['hips', -1, 0, .95, 0], ['chest', 0, 0, 1.1, 0], ['head', 1, 0, 1.475, .01], ['thighL', 0, -.1, .92, 0], ['shinL', 3, -.115, .5, -.012], ['footL', 4, -.125, .09, .02], ['thighR', 0, .1, .92, 0], ['shinR', 6, .115, .5, -.012], ['footR', 7, .125, .09, .02],
    ['armL', 1, -.215, 1.405, 0], ['foreL', 9, -.25, 1.13, .012], ['armR', 1, .215, 1.405, 0], ['foreR', 11, .25, 1.13, .012]];
  // [bone, kind, shape, low corner, high corner, cell size]. kind: 0 dark frame, 1 painted shell, 2 coloured shell, 3 light, 4 black glass
  // parts on a bone ending in R are mirrored to the left
  function parts() {
    const minus = (a, b) => (x, y, z) => Math.max(a(x, y, z), -b(x, y, z)), above = (f, h, slope = 0) => (x, y, z) => Math.max(f(x, y, z), h + slope * z - y), below = (f, h, slope = 0) => (x, y, z) => Math.max(f(x, y, z), y - h - slope * z);
    const finger = (z, l) => blend(.006, limb([.268, .81, z], [.272, .775, z - .006], .0125, .0115), limb([.272, .775, z - .006], [.262, .775 - l, z - .014], .0115, .009));
    const foot = blend(.04, egg(.13, .05, -.085, .05, .05, .105), egg(.127, .07, .035, .045, .062, .062));
    const torso = blend(.07, egg(0, 1.33, -.008, .172, .135, .122), limb([-.12, 1.41, .004], [.12, 1.41, .004], .072, .072)), pecs = blend(.05, torso, egg(.075, 1.36, -.075, .078, .062, .05), egg(-.075, 1.36, -.075, .078, .062, .05));
    const head = blend(.05, egg(0, 1.715, .012, .084, .104, .108), egg(0, 1.635, -.028, .058, .066, .07)), face = egg(0, 1.683, -.052, .068, .072, .062);
    return [
      // dark frame between the shells
      ['chest', 0, limb([0, 1.4, .012], [0, 1.6, .01], .062, .05), [-.07, 1.38, -.06], [.07, 1.64, .08], .013], ['hips', 0, blend(.05, egg(0, .97, 0, .13, .08, .092), egg(0, 1.09, 0, .108, .13, .083)), [-.15, .87, -.11], [.15, 1.24, .11], .016],
      ['armR', 0, blend(.02, egg(.205, 1.405, 0, .062, .06, .062), limb([.215, 1.4, 0], [.25, 1.13, .012], .036, .033)), [.13, 1.09, -.08], [.3, 1.48, .08], .015], ['foreR', 0, blend(.016, egg(.25, 1.13, .012, .043, .043, .043), limb([.25, 1.13, .012], [.265, .87, -.03], .031, .024)), [.19, .83, -.075], [.31, 1.19, .075], .014],
      ['foreR', 0, blend(.012, egg(.267, .845, -.032, .021, .042, .037), finger(-.062, .035), finger(-.042, .041), finger(-.022, .038), finger(-.003, .03), limb([.255, .85, -.06], [.24, .8, -.075], .0125, .01)), [.215, .7, -.1], [.305, .9, .03], .0085],
      ['thighR', 0, limb([.1, .92, 0], [.115, .5, -.012], .066, .046), [.01, .42, -.09], [.2, 1, .09], .017], ['shinR', 0, blend(.016, egg(.115, .5, -.012, .054, .054, .056), limb([.115, .5, -.012], [.125, .1, .02], .038, .031)), [.045, .05, -.085], [.185, .57, .085], .016], ['footR', 0, below(foot, .05), [.06, -.02, -.21], [.2, .07, .12], .014],
      // painted shells
      ['chest', 1, above(below(pecs, 1.452, .25), 1.215, .16), [-.24, 1.17, -.16], [.24, 1.5, .15], .0135], ['hips', 1, minus(above(below(egg(0, .985, 0, .158, .1, .116), 1.045), .9, 0), limb([.115, .84, -.2], [.115, .84, .2], .07, .07)), [-.18, .87, -.14], [.18, 1.07, .14], .014],
      ['armR', 1, above(egg(.225, 1.41, 0, .078, .078, .083), 1.372, 0), [.13, 1.35, -.1], [.32, 1.51, .1], .0125], ['armR', 1, limb([.226, 1.315, .004], [.243, 1.215, .008], .052, .045), [.16, 1.15, -.06], [.31, 1.38, .07], .0125],
      ['foreR', 1, limb([.254, 1.045, 0], [.263, .925, -.02], .048, .035), [.19, .87, -.07], [.32, 1.11, .06], .0125], ['thighR', 1, limb([.106, .8, -.004], [.114, .625, -.01], .08, .062), [.01, .55, -.1], [.2, .89, .09], .0145],
      ['shinR', 1, blend(.03, limb([.117, .4, -.012], [.124, .2, .012], .058, .045), egg(.12, .36, .028, .047, .085, .045)), [.05, .14, -.085], [.19, .47, .09], .0135], ['footR', 1, above(foot, .042), [.06, .02, -.21], [.2, .15, .12], .0125],
      ['head', 1, minus(head, egg(0, 1.683, -.09, .06, .064, .055)), [-.1, 1.55, -.12], [.1, 1.84, .14], .0095],
      // colour accents, face glass and lights
      ['shinR', 2, egg(.115, .505, -.058, .043, .055, .026), [.06, .43, -.1], [.17, .58, -.02], .0115], ['chest', 2, block(0, 1.36, .118, .085, .085, .03, .025), [-.11, 1.26, .07], [.11, 1.46, .16], .0125], ['head', 2, block(0, 1.765, .03, .012, .06, .1, .012), [-.03, 1.69, -.09], [.03, 1.84, .15], .0095],
      ['head', 4, (x, y, z) => Math.max(face(x, y, z), z + .035), [-.08, 1.6, -.13], [.08, 1.77, -.02], .0095], ['head', 2, egg(.086, 1.69, .012, .012, .034, .034), [.065, 1.645, -.035], [.105, 1.735, .06], .0085, true],
      ['head', 3, blend(.004, limb([.014, 1.694, -.1115], [.042, 1.7, -.098], .0055, .005)), [.0, 1.68, -.125], [.055, 1.715, -.08], .0045, true], ['chest', 3, egg(0, 1.315, -.13, .023, .023, .012), [-.03, 1.285, -.15], [.03, 1.345, -.11], .006]
    ];
  }
  function create() {
    const pos = [], nor = [], idx = [], bone = [], kind = [], NECK = -.055;            // head parts are drawn a little high and moved down onto the neck
    const push = (m, b, k, flip) => {
      const base = pos.length / 3, s = flip ? -1 : 1;
      for (let i = 0; i < m.P.length; i += 3) { pos.push(m.P[i] * s, m.P[i + 1] + (b === 2 ? NECK : 0), m.P[i + 2]); nor.push(m.M[i] * s, m.M[i + 1], m.M[i + 2]); bone.push(b, 0, 0, 0); kind.push(k); }
      for (let i = 0; i < m.I.length; i += 3) flip ? idx.push(base + m.I[i], base + m.I[i + 2], base + m.I[i + 1]) : idx.push(base + m.I[i], base + m.I[i + 1], base + m.I[i + 2]);
    };
    const at = n => BONES.findIndex(b => b[0] === n);
    for (const [b, k, f, lo, hi, cell, twice] of parts()) { const m = mesh(f, lo, hi, cell * 1.22); push(m, at(b), k); if (twice || b.endsWith('R')) push(m, at(b.replace(/R$/, 'L')), k, true); }
    geo = new THREE.BufferGeometry(); const w = new Float32Array(pos.length / 3 * 4); for (let i = 0; i < w.length; i += 4) w[i] = 1;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); geo.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.5);
  }
  // ---- material: painted metal, bare metal at the scratches, rubber, glass and lights in one shader ----
  const lin = c => new THREE.Color(c).convertSRGBToLinear(), ACCENT = [0xff3d9a, 0x36e0ff, 0xffcc4d];   // same colours as the light strips on the walls
  const full = { value:1 }, maps = { wearMap:{ value:null }, grain:{ value:null } };
  function material(accent) {
    const m = new THREE.MeshStandardMaterial({ metalness:1, roughness:1, envMap:env, envMapIntensity:.85, transparent:true }), u = m.userData = { hurt:{ value:0 }, accent:{ value:lin(accent) }, shift:{ value:Math.random() } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, maps, { hurt:u.hurt, accent:u.accent, shift:u.shift, full });
      s.vertexShader = 'attribute float kind; varying float vKind; varying vec3 vRest, vRestN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKind = kind; vRest = position; vRestN = normal;');
      let f = `uniform sampler2D wearMap, grain; uniform float hurt, shift, full; uniform vec3 accent; varying float vKind; varying vec3 vRest, vRestN;
        float shell, tone, bareK, lineK, lightK, glassK, neon; vec3 lay;
        vec3 tri(sampler2D t, float k) { vec3 w = pow(abs(normalize(vRestN)), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = vRest * k + shift; return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
        float cut(float d, float w) { float a = fwidth(d) + 1e-5; return 1. - smoothstep(w, w + a * 1.5, abs(d)); }
        // joints between the panels of the shells
        float panels(vec3 p) {
          float l = 0.; p.x = abs(p.x);
          if (p.y > 1.2 && p.y < 1.46 && p.x < .19) { l = max(l, cut(p.y - 1.27 - p.x * .22, .0016)); if (p.z < 0.) l = max(l, cut(p.x - .002, .0014) * step(1.35, p.y)); l = max(l, cut(p.x - .125 - (p.y - 1.3) * .2, .0014)); }
          if (p.y > 1.505 && p.x < .1) l = max(l, max(cut(p.x - .05, .0011) * step(-.02, p.z), cut(p.y - 1.6, .0011) * step(.0, p.z)));
          if (p.y > .55 && p.y < .88 && p.x < .2) l = max(l, max(cut(p.y - .76, .0014), cut(p.z - .035, .0012) * step(p.y, .76)));
          if (p.y > .14 && p.y < .46) l = max(l, max(cut(p.y - .235, .0014), cut(p.z - .012, .0012) * step(.235, p.y)));
          if (p.y > .86 && p.y < 1.12 && p.x > .2) l = max(l, cut(p.y - .955, .0013));
          return l;
        }
        vec3 bump(vec3 n, vec3 eye, float h) { vec3 sx = dFdx(-eye), sy = dFdy(-eye), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(d) * n - g); }
      ` + s.fragmentShader;
      f = f.replace('#include <map_fragment>', `
        shell = step(.5, vKind) * step(vKind, 2.5); tone = step(1.5, vKind) * step(vKind, 2.5); lightK = step(2.5, vKind) * step(vKind, 3.5); glassK = step(3.5, vKind);
        lay = full > .5 ? tri(wearMap, 1.7) : vec3(1., 0., .5); lineK = shell * panels(vRest);
        bareK = shell * (1. - smoothstep(.27, .3, lay.r));
        float dirt = lay.g * .5 + smoothstep(.3, .0, vRest.y) * .25 * full;
        vec3 paint = mix(vec3(.3, .31, .325), accent * .8, tone) * (.88 + lay.b * .24);
        // two dark bands on the shells, like the markings of a test dummy
        float mark = shell * (1. - tone) * max(step(abs(vRest.y - .655), .012), step(abs(vRest.y - 1.245), .008) * step(.2, abs(vRest.x)));
        neon = max(max(tone, mark), max(lineK, lightK));                             // everything coloured is a light
        diffuseColor.rgb = mix(vec3(.030, .032, .037) * (.7 + lay.b * .7), mix(paint, vec3(.42, .43, .45), bareK), shell);
        diffuseColor.rgb *= (1. - dirt * .55 * (1. - glassK)) * mix(1., .72 + .28 * smoothstep(-.7, .4, normalize(vRestN).y), full);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006, .007, .009), max(glassK, lightK));`);
      f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(mix(.55 + (lay.b - .5) * .3, mix(.36 + (lay.b - .5) * .3, .3, bareK) + lay.g * .3, shell), .06, glassK), .05, 1.); if (full < .5) roughnessFactor = .85;');
      f = f.replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(mix(.55, bareK, shell), 0., max(glassK, lightK)) * full;');
      f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (full > .5) normal = bump(normal, vViewPosition, (tri(grain, 6.).x - .5) * .0011 * (1. - glassK) - neon * .0012 - bareK * .0004 + (1. - shell) * (1. - glassK) * (1. - lightK) * sin(vRest.y * 420.) * .0007 * step(.96, vRest.y) * step(vRest.y, 1.24) * step(abs(vRest.x), .15));');
      f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>');
      // hit: a thin red film over the whole body
      s.fragmentShader = f.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.95, .015, .01), hurt);\n#include <tonemapping_fragment>\n float face = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(accent * (.72 + .28 * face), vec3(1.), lightK * .55) * (1. - hurt * 2.) + vec3(hurt * 2., 0., 0.), neon);');
    };
    m.customProgramCacheKey = () => 'robot'; return m;
  }
  const hidden = new THREE.MeshBasicMaterial({ visible:false });
  let blob;
  function person(n) {
    const root = new THREE.Group(), bones = BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; }), B = {};
    BONES.forEach(([name, parent, x, y, z], i) => { const p = parent < 0 ? [0, 0, 0] : BONES[parent].slice(2); bones[i].position.set(x - p[0], y - p[1], z - p[2]); (parent < 0 ? root : bones[parent]).add(bones[i]); B[name] = bones[i]; });
    root.rotation.order = 'YXZ'; root.updateMatrixWorld(true);
    const skin = new THREE.SkinnedMesh(geo, material(ACCENT[n % ACCENT.length])); root.add(skin); skin.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); skin.castShadow = skin.receiveShadow = true;
    // soft dark patch where the feet meet the floor
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1), new THREE.MeshBasicMaterial({ map:blob, color:0, transparent:true, depthWrite:false })); shade.rotation.x = -Math.PI / 2; shade.visible = false; scene.add(shade);
    const npc = { root, B, skin, shade, boxes:[], alive:false, wait:0, walk:0, crouch:0, dead:0 };
    // hit shapes, placed in standing position and carried along by the bones
    const box = (bone, zone, geo, x, y, z) => { const m = new THREE.Mesh(geo, hidden), at = BONES.find(b => b[0] === bone); m.position.set(x - at[2], y - at[3], z - at[4]); m.userData = { npc, zone }; B[bone].add(m); npc.boxes.push(m); }, cube = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const ball = new THREE.SphereGeometry(1, 14, 10); ball.scale(.1, .132, .128); box('head', 'head', ball, 0, 1.645, .002);
    box('chest', 'body', cube(.38, .3, .28), 0, 1.34, 0); box('hips', 'body', cube(.32, .32, .25), 0, 1.03, 0);
    for (const [s, x] of [['L', -1], ['R', 1]]) {
      box('thigh' + s, 'leg', cube(.17, .42, .18), x * .11, .7, 0); box('shin' + s, 'leg', cube(.13, .42, .15), x * .12, .3, 0); box('foot' + s, 'leg', cube(.12, .12, .3), x * .127, .06, -.04);
      box('arm' + s, 'body', cube(.14, .34, .15), x * .235, 1.3, 0); box('fore' + s, 'body', cube(.12, .4, .13), x * .26, .95, -.01);
    }
    root.scale.setScalar(SIZE); root.visible = false; scene.add(root); return npc;
  }

  // ---- blood: drops fly out of the head, fall, and leave flat spots on the platform that shrink away ----
  const DROPS = 220, SPOTS = 90, drops = [], spots = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Vd = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let dropMesh, spotMesh, puffs = [];
  function makeBlood() {
    const red = new THREE.MeshStandardMaterial({ color:lin(0x8a0508), roughness:.18, metalness:0, envMap:env, envMapIntensity:1.2 }), c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    dropMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), red, DROPS);
    g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 40 + Math.sin(a * 5) * 5 + Math.sin(a * 9 + 1) * 5; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } g.fill(); for (let i = 0; i < 9; i++) { const a = i * 2.4; g.beginPath(); g.arc(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54, 2 + i % 4, 0, 7); g.fill(); }
    spotMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color:lin(0x6e0406), roughness:.15, envMap:env, map:new THREE.CanvasTexture(c), alphaTest:.5, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3 }), SPOTS);
    for (const m of [dropMesh, spotMesh]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
    const mist = document.createElement('canvas'); mist.width = mist.height = 64; const h = mist.getContext('2d'), k = h.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,.9)'); k.addColorStop(.5, 'rgba(255,255,255,.35)'); k.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = k; h.fillRect(0, 0, 64, 64);
    blob = new THREE.CanvasTexture(mist);
    for (let i = 0; i < 12; i++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map:blob, color:lin(0x9c0709), transparent:true, depthWrite:false })); p.visible = false; p.userData = { life:0, v:new THREE.Vector3() }; scene.add(p); puffs.push(p); }
  }
  // way = direction of the bullet: most of it leaves at the back of the head
  function spurt(from, way, count, power) {
    for (let i = 0; i < count; i++) { if (drops.length >= DROPS) drops.shift(); const back = Math.random() < .25 ? -.45 : 1, s = power * rnd(.35, 1.5) * back; drops.push({ p:from.clone(), v:new THREE.Vector3(way.x * s + rnd(-1, 1) * power * .32, way.y * s + rnd(-.3, 1.1) * power * .4, way.z * s + rnd(-1, 1) * power * .32), r:.006 + Math.pow(Math.random(), 3) * .017, life:2 }); }
  }
  function bleed(npc, way) {
    if (!VR.cfg.effectsOn) return; npc.B.head.updateWorldMatrix(true, false); const at = npc.B.head.localToWorld(new THREE.Vector3(0, .17, 0)); spurt(at, way, 70, 3.4); npc.drip = .6; npc.way = way.clone();
    let n = 4; for (const p of puffs) if (!p.visible && n-- > 0) { p.visible = true; p.position.copy(at).addScaledVector(way, .12); p.userData.life = 1; p.userData.v.copy(way).multiplyScalar(rnd(.4, 1.6)).add(Vp.set(rnd(-.4, .4), rnd(0, .5), rnd(-.4, .4))); }
  }
  function flow(dt) {
    const D = VR.course.DECK, floor = VR.course.TOP;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.v.y -= 11 * dt; d.v.multiplyScalar(1 - dt * .5); d.p.addScaledVector(d.v, dt); d.life -= dt; const over = d.p.x > D.x0 && d.p.x < D.x1 && d.p.z > D.z0 && d.p.z < D.z1;
      if (over && d.p.y <= floor && d.p.y > floor - .4) { if (spots.length >= SPOTS) spots.shift(); spots.push({ x:d.p.x, z:d.p.z, r:d.r * rnd(5, 9), a:rnd(0, 6), life:4 }); drops.splice(i, 1); } else if (d.life <= 0) drops.splice(i, 1);
    }
    drops.forEach((d, i) => { const l = d.v.length(); dropMesh.setMatrixAt(i, M4.compose(d.p, Q.setFromUnitVectors(Z, Vd.copy(d.v).divideScalar(l || 1)), Vs.set(d.r, d.r, d.r * (1 + l * .3)))); }); dropMesh.count = drops.length; dropMesh.instanceMatrix.needsUpdate = true;
    for (let i = spots.length - 1; i >= 0; i--) if ((spots[i].life -= dt) <= 0) spots.splice(i, 1);
    spots.forEach((o, i) => { const k = o.r * 2 * Math.min(1, (4 - o.life) * 14) * ease(0, .8, o.life); spotMesh.setMatrixAt(i, M4.compose(Vp.set(o.x, floor + .003 + i * .00002, o.z), Q.setFromAxisAngle(Vd.set(0, 1, 0), o.a), Vs.set(k, 1, k))); }); spotMesh.count = spots.length; spotMesh.instanceMatrix.needsUpdate = true;
    for (const p of puffs) if (p.visible) { const u = p.userData; u.life -= dt * 3.2; p.position.addScaledVector(u.v, dt); p.scale.setScalar(.12 + (1 - u.life) * .42); p.material.opacity = Math.max(0, u.life) * .6; if (u.life <= 0) p.visible = false; }
  }

  function place(npc) {
    const F = VR.course.FIELD, clear = (x, z) => list.every(o => o === npc || !o.root.visible || Math.hypot(o.root.position.x - x, (o.root.position.z - z)) > 1.7) && VR.course.COVER.every(([a, b]) => Math.abs(a - x) > .85 || Math.abs(b - z) > 1.2);
    let x, z, i = 0; do { x = rnd(F.x0, F.x1); z = rnd(F.z0, F.z1); } while (!clear(x, z) && ++i < 60);
    npc.root.position.set(x, VR.course.TOP, z); npc.root.rotation.set(0, 0, 0); npc.root.visible = true;
    Object.assign(npc, { alive:true, hp:HP, age:0, dead:0, flinch:0, crouch:0, walk:0, speed:0, kind:['stand', 'strafe', 'strafe', 'crouch'][Math.random() * 4 | 0], goal:z, rest:rnd(.3, 1.2), low:0, beat:rnd(0, 6), pace:rnd(1.5, 2.6), twist:0, tint:0, drip:0, slump:rnd(-1, 1) });
    fade(npc, 0); animate(npc, 0);
  }
  const fade = (npc, k) => { npc.skin.material.opacity = k; npc.skin.castShadow = k > .5; npc.shade.material.opacity = k * .62; npc.shade.visible = k > 0; };
  function animate(npc, dt) {
    const { B, root } = npc, P = VR.player.pos, r = root.position;
    if (npc.alive) {
      root.rotation.y = Math.atan2(r.x - P.x, r.z - P.z);
      const t = npc.age, c = ease(0, 1, npc.crouch), drop = c * .34, bend = Math.acos(clamp(1 - drop / .84, -1, 1)), step = npc.walk, amp = clamp(Math.abs(npc.speed) / 2.2) * .36;
      // sideways walking swings the legs across, walking towards you swings them forward
      npc.shade.position.set(r.x, r.y + .006, r.z); npc.shade.rotation.z = root.rotation.y;
      const cs = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y), side = -sn * Math.sign(npc.speed), ahead = -cs * Math.sign(npc.speed);
      const swing = Math.sin(step) * amp, lift = k => Math.max(0, k) * amp * 1.5;
      let low = 0;
      for (const [s, k] of [['L', 1], ['R', -1]]) {
        const up = lift(Math.cos(step) * k * Math.sign(npc.speed || 1)), a = bend + swing * k * ahead + up * .7, b = -2 * bend - up * 1.4, o = swing * k * side * .8;
        B['thigh' + s].rotation.set(a, 0, o); B['shin' + s].rotation.x = b; B['foot' + s].rotation.set(-a - b, 0, -o);
        // how far this ankle hangs below the hips; the lower foot stands on the floor
        const n = B['shin' + s].position, f = B['foot' + s].position; low = Math.min(low, (B['thigh' + s].position.y + n.y * Math.cos(a) - n.z * Math.sin(a)) + f.y * Math.cos(a + b) - f.z * Math.sin(a + b));
      }
      B.hips.position.y = .09 - low;
      // arms hang loosely and swing against the legs
      for (const [s, k] of [['L', -1], ['R', 1]]) { B['arm' + s].rotation.set(swing * k * .7 + .04 + c * .35 + Math.sin(t * 1.3 + npc.beat) * .02, 0, k * (.07 + c * .1 + amp * .12) + side * amp * .15); B['fore' + s].rotation.set(.22 + amp * .8 + c * .5 + Math.max(0, swing * k) * .4, 0, -k * .05); }
      const f = npc.flinch * npc.flinch, look = Math.atan2(P.y + VR.player.height - (r.y + 1.5 - drop), Math.max(1, Math.hypot(P.x - r.x, P.z - r.z)));
      B.chest.rotation.set(look * .6 - bend * .12 - .03 + f * .28 + Math.sin(t * 1.7 + npc.beat) * .008, f * npc.twist * .5, -side * amp * .12); B.head.rotation.set(look * .3 + bend * .12 + f * .25, Math.sin(t * .6 + npc.beat) * .05, side * amp * .1);
    } else {
      // knees give way, then the body tips over backwards and comes to rest
      const d = npc.dead, k = clamp(d / .62), fall = k * k * (1.6 - .6 * k), knee = ease(0, .3, d) * (1 - ease(.35, .7, d) * .7), head = npc.byHead ? ease(0, .07, d) : ease(0, .2, d) * .5, bump = d > .62 ? Math.exp(-(d - .62) * 9) * Math.abs(Math.sin((d - .62) * 17)) * .06 : 0;
      root.rotation.x = 1.5 * fall - bump; root.rotation.z = npc.twist * .22 * fall; r.y = VR.course.TOP + .125 * fall; B.hips.position.y = .95 - .16 * knee;
      for (const s of ['L', 'R']) { const a = (s === 'L' ? .75 : .5) * knee; B['thigh' + s].rotation.set(a, 0, (s === 'L' ? -.16 : .2) * fall); B['shin' + s].rotation.x = -a * 1.7; B['foot' + s].rotation.x = a * .6 - .5 * fall; }
      for (const [s, k] of [['L', -1], ['R', 1]]) { const loose = ease(.05, .55, d); B['arm' + s].rotation.set(.5 * head * (1 - fall) - .25 * loose, 0, k * (.1 + (.75 + .3 * npc.slump * k) * loose)); B['fore' + s].rotation.set(.22 + .35 * (1 - loose) * head + .25 * loose, 0, -k * .1 * loose); }
      npc.shade.material.opacity *= 1 - fall * .6;
      B.chest.rotation.set(.3 * head * (1 - fall) + .05, npc.twist * .25 * fall, npc.twist * .12 * fall); B.head.rotation.set(.55 * head * (1 - fall * .6), npc.twist * .5 * fall, 0); if (dt) fade(npc, 1 - ease(1.05, 1.5, d));
    }
  }
  function update(dt) {
    full.value = VR.cfg.pbr ? 1 : 0; if (on || drops.length || spots.length) flow(dt);
    if (!on) return; const F = VR.course.FIELD;
    for (const npc of list) {
      // red film: comes at once, lasts a moment and is gone
      npc.tint = Math.max(0, npc.tint - dt * 2.2); npc.skin.material.userData.hurt.value = .07 * ease(0, .7, npc.tint);
      if (npc.drip > 0) { npc.drip -= dt; if (npc.root.visible && Math.random() < dt * 45) { npc.B.head.updateWorldMatrix(true, false); spurt(npc.B.head.localToWorld(Vp.set(0, .17, 0)), npc.way, 2, .8); } }
      if (!npc.root.visible) { if ((npc.wait -= dt) <= 0) place(npc); continue; }
      if (!npc.alive) { npc.dead += dt; animate(npc, dt); if (npc.dead > 1.5) { npc.root.visible = npc.shade.visible = false; npc.wait = rnd(.2, .7) / VR.cfg.tRate; } continue; }
      npc.age += dt; if (npc.age < .4) fade(npc, ease(0, .3, npc.age)); npc.flinch = Math.max(0, npc.flinch - dt * 4);
      const z = npc.root.position.z; let want = 0;
      if (npc.kind === 'strafe') {
        if (Math.abs(npc.goal - z) > .08) want = Math.sign(npc.goal - z) * npc.pace * VR.cfg.tSpeed;
        else if ((npc.rest -= dt) <= 0) { npc.rest = rnd(.15, 1.1); npc.goal = clamp(z + rnd(1.2, 3.8) * (Math.random() < .5 ? -1 : 1), F.z0, F.z1); }
        // stop in front of cover and other people
        if (want) { const nz = z + Math.sign(want) * .65, x = npc.root.position.x; if (VR.course.COVER.some(([a, b]) => Math.abs(a - x) < .8 && Math.abs(b - nz) < .85) || list.some(o => o !== npc && o.root.visible && Math.abs(o.root.position.x - x) < .7 && Math.abs(o.root.position.z - nz) < .45)) { npc.goal = z; want = 0; } }
      } else if (npc.kind === 'crouch' && (npc.rest -= dt) <= 0) { npc.low = npc.low ? 0 : 1; npc.rest = rnd(.9, 2.2); }
      npc.speed += (want - npc.speed) * (1 - Math.exp(-9 * dt)); npc.root.position.z = clamp(z + npc.speed * dt, F.z0, F.z1); npc.walk += Math.abs(npc.speed) * dt * 4.2;
      npc.crouch += clamp(npc.low - npc.crouch, -dt * 3.4, dt * 3.4); animate(npc, dt);
    }
  }
  // returns 'head', 'kill' or 'hit'
  function hurt(npc, zone, gun, pellets = 1, way) {
    if (!npc.alive) return null;
    npc.hp -= zone === 'head' ? (gun === 'shotgun' ? 50 * pellets : HP) : DAMAGE[gun] * pellets * (zone === 'leg' ? .7 : 1); npc.flinch = 1; npc.twist = rnd(-1, 1); if (zone !== 'head') npc.tint = 1;
    if (npc.hp > 0) return 'hit';
    npc.alive = false; npc.dead = 0; npc.byHead = zone === 'head'; if (npc.byHead) { npc.tint = 0; bleed(npc, way || new THREE.Vector3(0, 0, 1)); } return npc.byHead ? 'head' : 'kill';
  }
  const boxes = () => { const o = []; if (on) for (const n of list) if (n.alive) o.push(...n.boxes); return o; };
  function init(s, e) { scene = s; env = e; const l = VR.surfaces.layers; maps.wearMap.value = l.wear; maps.grain.value = l.grain; makeBlood(); create(); for (let i = 0; i < COUNT; i++) list.push(person(i)); }
  // NPCs are only there in the free range and in their own mode
  function show(yes) { on = yes; for (const n of list) { n.root.visible = n.shade.visible = n.alive = false; n.wait = n.drip = 0; } drops.length = spots.length = 0; if (dropMesh) flow(0); for (const p of puffs) p.visible = false; if (yes) update(0); }
  return { init, update, hurt, boxes, show, list, get on() { return on; } };
})();
