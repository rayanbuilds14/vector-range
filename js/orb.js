// Look of the targets: a dark glitch orb with a jagged glowing rim, a pink X, ice spikes and floating shards.
// Only the round body (radius .5) can be hit. Everything else is decoration.
VR.orb = (() => {
  const time = { value:0 }, SETS = 4, sets = [];
  const rnd = (a, b) => a + Math.random() * (b - a), lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  const pink = lin(0xff4fc8);
  const HEAD = 'uniform float time, seed;\nfloat rand(float n) { return fract(sin(n * 91.345 + seed) * 47453.5453); }\n';
  const shader = (vertex, fragment, more) => new THREE.ShaderMaterial(Object.assign({ uniforms:{ time, seed:{ value:rnd(0, 50) } }, vertexShader:HEAD + vertex, fragmentShader:HEAD + fragment }, more));
  function geometry(attrs) {
    const g = new THREE.BufferGeometry();
    for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    return g;
  }

  // ---- shared shapes ----
  const body = new THREE.SphereGeometry(.5, 40, 28), halo = new THREE.PlaneGeometry(2.1, 2.1);
  // four bars with a gap in the middle
  const cross = (() => {
    const pos = [];
    for (let i = 0; i < 4; i++) {
      const b = new THREE.BoxGeometry(.155, .04, .02).toNonIndexed(); b.translate(.145, 0, .485); b.rotateZ(Math.PI / 4 + i * Math.PI / 2);
      pos.push(...b.attributes.position.array);
    }
    return geometry({ position:[pos, 3] });
  })();
  // torn edge around the body: teeth whose length jumps about
  const rim = (() => {
    const pos = [], info = [], N = 46, at = (a, r) => [Math.cos(a) * r, Math.sin(a) * r, .06];
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, w = Math.PI * 2 / N;
      pos.push(...at(a - w * .35, .47), ...at(a + w * 1.35, .47), ...at(a + w * rnd(.1, .9), .5)); info.push(0, i, 0, i, 1, i);
    }
    return geometry({ position:[pos, 3], info:[info, 2] });
  })();
  // spikes: "along" runs from 0 at the base to 1 at the tip, "dir" is where the spike points
  const spikes = (() => {
    const pos = [], dir = [], info = [], N = 7, SIDES = 5, RINGS = 5;
    for (let i = 0; i < N; i++) {
      const a = (i + rnd(-.25, .25)) / N * Math.PI * 2, d = new THREE.Vector3(Math.cos(a), Math.sin(a), rnd(-.35, .2)).normalize();
      const u = new THREE.Vector3(0, 0, 1).cross(d).normalize(), v = d.clone().cross(u);
      const at = (ring, side) => { const l = ring / RINGS, r = .19 * Math.pow(1 - l, 1.9), b = side / SIDES * Math.PI * 2; return [d.clone().multiplyScalar(.42).addScaledVector(u, Math.cos(b) * r).addScaledVector(v, Math.sin(b) * r), l]; };
      for (let r = 0; r < RINGS; r++) for (let s = 0; s < SIDES; s++)
        for (const [p, l] of [at(r, s), at(r, s + 1), at(r + 1, s), at(r + 1, s), at(r, s + 1), at(r + 1, s + 1)]) { pos.push(p.x, p.y, p.z); dir.push(d.x, d.y, d.z); info.push(l, i); }
    }
    return geometry({ position:[pos, 3], dir:[dir, 3], info:[info, 2] });
  })();
  const shards = (() => {
    const pos = [], mid = [], info = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd(0, 6.28), c = [Math.cos(a) * rnd(.62, .9), Math.sin(a) * rnd(.62, .9), rnd(-.2, .4)], g = new THREE.TetrahedronGeometry(rnd(.025, .06)), p = g.attributes.position;
      for (let j = 0; j < p.count; j++) { pos.push(p.getX(j), p.getY(j), p.getZ(j)); mid.push(...c); info.push(0, i); }
    }
    return geometry({ position:[pos, 3], mid:[mid, 3], info:[info, 2] });
  })();
  // wire ball shown when a target breaks: a thin bar along every edge of an icosahedron
  const wire = (() => {
    const e = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(.6, 0)).attributes.position, pos = [], y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < e.count; i += 2) {
      const a = new THREE.Vector3().fromBufferAttribute(e, i), b = new THREE.Vector3().fromBufferAttribute(e, i + 1), d = b.clone().sub(a);
      const bar = new THREE.CylinderGeometry(.009, .009, d.length(), 4, 1, true).toNonIndexed();
      bar.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(y, d.normalize())); bar.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      pos.push(...bar.attributes.position.array);
    }
    return geometry({ position:[pos, 3] });
  })();
  // ---- explosion: the shell cracks into plates that fly apart, with streaks of light, a flash and a ring ----
  const debris = (() => {
    const pos = [], mid = [], info = [], v = new THREE.Vector3(), add = (tri, m, kind, k) => { for (const p of tri) { pos.push(p.x - m.x, p.y - m.y, p.z - m.z); mid.push(m.x, m.y, m.z); info.push(kind, k); } };
    const ico = new THREE.IcosahedronGeometry(.5, 2).attributes.position;
    for (let i = 0, n = 0; i < ico.count; i += 3, n++) {
      const t = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(ico, i + j)), m = t[0].clone().add(t[1]).add(t[2]).divideScalar(3), tip = m.clone().multiplyScalar(.72), kind = n % 9 === 0 ? 2 : n % 4 === 0 ? 1 : 0;
      add(t, m, kind, n); for (let j = 0; j < 3; j++) add([t[j], tip, t[(j + 1) % 3]], m, kind, n);
    }
    for (let i = 0; i < 34; i++) {
      const d = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), u = v.set(d.y, -d.x, .3).cross(d).normalize().clone().multiplyScalar(rnd(.012, .026)), m = d.clone().multiplyScalar(.35), l = rnd(.25, .6);
      add([m.clone().add(u), m.clone().sub(u), m.clone().addScaledVector(d, l)], m, i % 3 ? 4 : 3, 400 + i);
    }
    return geometry({ position:[pos, 3], mid:[mid, 3], info:[info, 2] });
  })();
  const BLAST = .62, sheet = new THREE.PlaneGeometry(3.6, 3.6);                          // seconds
  function blast() {
    const age = { value:0 }, root = new THREE.Group(), mat = (v, f, more) => { const m = shader('uniform float age;\n' + v, 'uniform float age;\n' + f, Object.assign({ transparent:true, depthWrite:false, side:THREE.DoubleSide }, more)); m.uniforms.age = age; return m; };
    const pieces = new THREE.Mesh(debris, mat(`
      attribute vec3 mid; attribute vec2 info; varying float kind, heat;
      void main() {
        float k = rand(info.y), k2 = rand(info.y + 7.7), out1 = 1. - pow(1. - age, 3.2), a = age * (6. + k * 16.), c = cos(a), s = sin(a); kind = info.x;
        vec3 ax = normalize(vec3(k - .5, k2 - .5, .35)), p = position; heat = 1. - smoothstep(.0, .3, age);
        bool streak = kind > 2.5;
        if (!streak) p = p * c + cross(ax, p) * s + ax * dot(ax, p) * (1. - c);
        float far = streak ? 2.2 + k * 3.4 : 1. + k * k * 4.2;
        // the pieces jump sideways now and then, like a broken picture
        float jump = step(.8, rand(floor(age * 16.) + info.y * 3.)) * step(.08, age);
        vec3 at = mid * (1. + far * out1) + vec3((k2 - .5) * .5 * jump, -age * age * .55 * (streak ? 0. : 1.), 0.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at + p * (streak ? 1.3 * (1. - age) : (1.15 - k * .4) * (1. - smoothstep(.45, 1., age))), 1.);
      }`, `
      varying float kind, heat;
      void main() {
        vec3 c = kind < .5 ? vec3(.02, .035, .42) : kind < 1.5 ? vec3(.07, .55, 1.) : kind < 2.5 ? vec3(1., .09, .62) : kind < 3.5 ? vec3(1., .25, .8) : vec3(.4, .9, 1.);
        gl_FragColor = vec4(mix(c, vec3(1.), heat * heat * .45), 1. - smoothstep(.6, 1., age));
        #include <encodings_fragment>
      }`, { depthWrite:true }));
    const light = new THREE.Mesh(sheet, mat(`
      varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
      varying vec2 q;
      void main() {
        float r = length(q), a = atan(q.y, q.x), jag = (rand(floor(a * 9.) + floor(age * 24.)) - .5) * .05;
        float R = .16 + .74 * (1. - pow(1. - age, 2.6)), ring = smoothstep(.03 * (1. - age) + .005, 0., abs(r - R + jag)) * pow(1. - age, 1.6);
        float flash = pow(max(0., 1. - r * (1.6 + age * 3.)), 2.2) * pow(max(0., 1. - age * 4.), 1.5);
        float bars = step(.86, rand(floor(q.y * 26.) + floor(age * 22.) * 5.)) * step(abs(q.x), .75 * (1. - age)) * step(r, .8) * pow(1. - age, 3.) * .55;
        vec3 c = vec3(.12, .5, 1.) * ring * .7 + mix(vec3(.12, .4, 1.), vec3(.9, .95, 1.), flash * flash) * flash * .95 + mix(vec3(1., .1, .65), vec3(.1, .7, 1.), step(0., sin(q.y * 80.))) * bars;
        gl_FragColor = vec4(c, 1.);
        #include <encodings_fragment>
      }`, { blending:THREE.AdditiveBlending }));
    pieces.frustumCulled = light.frustumCulled = false; root.add(pieces, light);
    return { root, light, set:t => { age.value = t; }, dispose() { pieces.material.dispose(); light.material.dispose(); } };
  }

  // ---- materials ----
  // four versions with their own rhythm, so targets do not glitch in step
  function materials() {
    const extra = { transparent:true, depthWrite:false, side:THREE.DoubleSide };
    return {
      body:shader(`
        varying vec3 n, eye, p;
        void main() { p = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; eye = -m.xyz; gl_Position = projectionMatrix * m; }`, `
        varying vec3 n, eye, p;
        void main() {
          float edge = 1. - max(0., dot(normalize(n), normalize(eye)));
          float a = atan(p.y, p.x), beat = floor(time * 11.);
          float jag = rand(floor(a * 7.) + beat) * .6 + rand(floor(a * 17.) - beat) * .4;
          vec3 c = mix(vec3(.004, .003, .04), vec3(.012, .02, .3), smoothstep(.1, .8, edge));
          c = mix(c, vec3(.03, .3, 1.), smoothstep(.5, 1., edge) * .55);
          c = mix(c, vec3(.75, .5, 1.), smoothstep(.0, .05, edge - .72 - jag * .16));
          gl_FragColor = vec4(c, 1.);
          #include <encodings_fragment>
        }`),
      halo:shader(`
        varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, `
        varying vec2 q;
        void main() {
          float r = length(q), g = pow(max(0., 1. - r), 1.7) * (.5 + .07 * sin(time * 3. + seed));
          gl_FragColor = vec4(vec3(.03, .22, 1.) * g * 2.2, 1.);
          #include <encodings_fragment>
        }`, Object.assign({}, extra, { blending:THREE.AdditiveBlending })),
      rim:shader(`
        attribute vec2 info; varying float l;
        void main() {
          l = info.x; float k = rand(info.y + floor(time * 9. + rand(info.y) * 4.) * 7.3);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position * vec3(vec2(1. + l * (.26 * pow(k, 4.) - .015)), 1.), 1.);
        }`, `
        varying float l;
        void main() { gl_FragColor = vec4(mix(vec3(.03, .04, .45), vec3(.75, .5, 1.), smoothstep(.45, .8, l)), 1.);
          #include <encodings_fragment>
        }`, { side:THREE.DoubleSide }),
      spikes:shader(`
        attribute vec3 dir; attribute vec2 info; varying float l;
        void main() {
          l = info.x; float t = time * 1.6 + rand(info.y) * 9., step = floor(t);
          float len = mix(rand(info.y + step * 3.1), rand(info.y + (step + 1.) * 3.1), smoothstep(.0, .3, fract(t)));
          len = .15 + .85 * len * len;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position + dir * l * len, 1.);
        }`, `
        varying float l;
        void main() { gl_FragColor = vec4(mix(vec3(.02, .06, .5), vec3(.35, .85, 1.), smoothstep(.0, .4, l)), 1. - l * .25);
          #include <encodings_fragment>
        }`, extra),
      shards:shader(`
        attribute vec3 mid; attribute vec2 info;
        void main() {
          float t = time * .7 + rand(info.y) * 6.28, c = cos(t * 2.), s = sin(t * 2.);
          vec3 p = position; p.xy = mat2(c, s, -s, c) * p.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + mid * (1. + .14 * sin(t)), 1.);
        }`, `
        void main() { gl_FragColor = vec4(.05, .28, .95, 1.);
          #include <encodings_fragment>
        }`),
      cross:new THREE.MeshBasicMaterial({ color:pink, toneMapped:false, fog:false })
    };
  }

  // returns the mesh that can be hit, with the decoration attached to it
  function create() {
    if (!sets.length) for (let i = 0; i < SETS; i++) sets.push(materials());
    const m = sets[Math.floor(Math.random() * SETS)], root = new THREE.Mesh(body, m.body), turn = rnd(0, 6.28), parts = {};
    for (const [k, g] of [['halo', halo], ['rim', rim], ['spikes', spikes], ['shards', shards], ['cross', cross]]) {
      const x = parts[k] = new THREE.Mesh(g, m[k]); x.frustumCulled = false; root.add(x);
    }
    parts.spikes.rotation.z = turn; parts.shards.rotation.z = -turn;
    root.userData = { parts, turn, way:Math.random() < .5 ? -1 : 1 };
    return root;
  }
  // slow turn of the X with short snaps in between
  function animate(root, age) {
    const { parts, turn, way } = root.userData, s = age * .7 + turn, snap = Math.floor(s) + Math.min(1, (s % 1) * 5);
    parts.cross.rotation.z = way * (age * .25 + snap * .55);
    parts.spikes.rotation.z = turn + way * age * .2;
  }
  // the X grows with damage, from 0 (fresh) to 1 (about to break)
  const hurt = (root, amount) => root.userData.parts.cross.scale.set(1 + amount, 1 + amount, 1);
  // bright cage around a target that is being tracked
  const cage = new THREE.MeshBasicMaterial({ color:lin(0xffffff), toneMapped:false, fog:false });
  function lock(root, on, streak = 0) {
    const u = root.userData; if (!u.cage) { if (!on) return; u.cage = new THREE.Mesh(wire, cage); u.cage.scale.setScalar(1.12); root.add(u.cage); }
    u.cage.visible = on; if (on) u.cage.rotation.set(streak * 1.3, streak * 2.1, 0);
  }
  const tick = dt => { time.value = (time.value + dt) % 600; };
  return { create, animate, hurt, lock, tick, blast, BLAST };
})();
