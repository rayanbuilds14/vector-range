// Unpacks the realistic models in models/*.js. Those files hold the shape of every part and one set of textures per model,
// written as text so they also load when index.html is opened by double-click. Forward is -z, up is y, sizes in metres.
VR.modelkit = (() => {
  const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  const geos = {}, mats = {}, loading = [];
  function geometry(id, part) {
    const key = id + part; if (geos[key]) return geos[key];
    const d = VR.models[id].parts[part], q = new Uint16Array(bytes(d.p)), n = new Int8Array(bytes(d.n)), p = new Float32Array(q.length), g = new THREE.BufferGeometry();
    for (let i = 0; i < q.length; i++) p[i] = d.lo[i % 3] + q[i] / 65535 * d.size[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, v => v / 127), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(d.u)), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(d.i)), 1));
    return geos[key] = g;
  }
  function texture(src, colour) {
    const img = new Image(), t = new THREE.Texture(img); loading.push(new Promise(done => { img.onload = () => { t.needsUpdate = true; done(t); }; img.onerror = () => done(null); })); img.src = src;
    t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (colour) t.encoding = THREE.sRGBEncoding; return t;
  }
  // Years of use on top of the artists' own textures: finish rubbed off at the edges, scratches, rust around bare spots,
  // dust in the hollows, dents and greasy fingerprints. Every layer changes colour, roughness, metalness and relief together.
  const wear = { value:1 }, maps = { wearMap:{ value:null }, grain:{ value:null } };
  // What the metal mirrors: a picture of the real hall, turned along with your view. look = view direction, hall = 0 studio light, 1 hall
  const look = { value:new THREE.Matrix3() }, hall = { value:0 }, neonK = { value:1 };
  // Neon line on both sides of a gun: [bottom, top, from, to] in metres (up, then along the barrel), colour. It follows the surface.
  const NEON = { pistol:[.0245, .0275, -.09, .005, 0x36e0ff], smg:[.052, .057, -.2, .03, 0x36e0ff], rifle:[.004, .009, -.21, .03, 0xff3d9a], shotgun:[-.002, .003, -.2, .0, 0xff3d9a], sniper:[-.018, -.013, -.36, .06, 0x36e0ff], heavy:[-.1, -.09, -.33, .02, 0xffcc4d], knife:null };
  function mirrors(s) {
    s.uniforms.look = look; s.uniforms.hall = hall;
    const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(/inverseTransformDirection\( (\w+), viewMatrix \)/g, 'look * inverseTransformDirection( $1, viewMatrix )').replace(/envMapColor\.rgb \* envMapIntensity/g, 'envMapColor.rgb * envMapIntensity * (1. + hall * 1.6)');
    s.fragmentShader = 'uniform mat3 look; uniform float hall;\n' + s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', chunk);
  }
  // amount: above 0 = more bare metal, below 0 = less. flat = plain material without its own metal picture
  function worn(m, amount = 0, flat = false, line = null) {
    const band = { value:new THREE.Vector4(1, 1, 1, 1) }, neon = { value:new THREE.Color(0) }; if (line) { band.value.set(line[0], line[1], line[2], line[3]); neon.value.set(line[4]).convertSRGBToLinear(); }
    m.onBeforeCompile = s => {
      mirrors(s); Object.assign(s.uniforms, { band, neon, neonK });
      const l = VR.surfaces.layers; if (!l.wear) return; maps.wearMap.value = l.wear; maps.grain.value = l.grain; Object.assign(s.uniforms, maps, { wearK:wear, wearMore:{ value:amount } });
      s.vertexShader = 'varying vec3 vAt, vAtN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAt = position; vAtN = normal;');
      let f = `uniform sampler2D wearMap, grain; uniform float wearK, wearMore, neonK; uniform vec4 band; uniform vec3 neon; varying vec3 vAt, vAtN; vec3 big, fine; float bareK = 0., rustK = 0., dustK = 0., scuffK = 0., edgeK = 0.;
        vec3 tri(sampler2D t, float k, float o) { vec3 w = pow(abs(normalize(vAtN)), vec3(4.)); w /= w.x + w.y + w.z; vec3 p = vAt * k + o; return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
        vec3 dent(vec3 n, vec3 eye, float h) { vec3 sx = dFdx(-eye), sy = dFdy(-eye), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b)); }
      ` + s.fragmentShader;
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        if (wearK > 0.) {
          big = tri(wearMap, 3.1, .13); fine = tri(wearMap, 11., .57); float metal = ${flat ? '1.' : 'smoothstep(.25, .6, texture2D(metalnessMap, vUv).b)'};
          // how sharply the surface bends here: outer edges lose their finish first
          vec3 n = normalize(vNormal); edgeK = smoothstep(60., 380., length(fwidth(n)) / max(length(fwidth(vViewPosition)), 1e-6));
          float gone = .335 + wearMore + edgeK * .3 - (big.r * .45 + fine.r * .55) ; bareK = metal * smoothstep(-.005, .03, gone); rustK = metal * smoothstep(-.075, -.01, gone) * (1. - bareK) * smoothstep(.35, .7, big.g + fine.b * .3);
          scuffK = (1. - metal) * smoothstep(-.01, .05, gone); dustK = clamp(big.g * .75 + (1. - fine.b) * .2 - edgeK * .3, 0., 1.);
          vec3 c = diffuseColor.rgb; c *= .78 + fine.b * .4;
          c = mix(c, vec3(.15, .062, .024) * (.6 + fine.b * .8), rustK * .75);
          c = mix(c, vec3(.47, .455, .43) * (.65 + fine.b * .55), bareK);
          c = mix(c, c * 1.5 + vec3(.05, .043, .034), scuffK * .8);
          diffuseColor.rgb = mix(c, vec3(.13, .108, .08), dustK * .3);
        }`);
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if (wearK > 0.) { roughnessFactor += (fine.b - .5) * .3 + (big.b - .5) * .16; roughnessFactor = clamp(mix(mix(roughnessFactor, .24 + fine.b * .22, bareK), .85, max(max(rustK * .9, scuffK * .6), dustK * .45)), .08, 1.); }');
      f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if (wearK > 0.) metalnessFactor = mix(metalnessFactor, 1., bareK) * (1. - rustK * .8) * (1. - dustK * .3);');
      // polished metal shows the hall more clearly
      if (!flat) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, max(.09, roughnessFactor * .62), hall * metalnessFactor * (1. - rustK) * (1. - dustK * .5));');
      f = f.replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
        if (band.x < band.y) {
          float a = fwidth(vAt.y) + 1e-6, b = fwidth(vAt.z) + 1e-6, side = smoothstep(.45, .7, abs(normalize(vAtN).x));
          float on = smoothstep(band.x - a, band.x + a, vAt.y) * (1. - smoothstep(band.y - a, band.y + a, vAt.y)) * smoothstep(band.z - b, band.z + b, vAt.z) * (1. - smoothstep(band.w - b, band.w + b, vAt.z)) * side;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, neon, on * neonK * (1. - bareK * .85));
        }`);
      s.fragmentShader = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (wearK > 0.) normal = dent(normal, vViewPosition, (tri(grain, 16., .3).x - .5) * .00022 - bareK * .00012 - scuffK * .0001 + rustK * (fine.b - .5) * .0004);');
    };
    m.customProgramCacheKey = () => flat ? 'worn-flat' : 'worn'; return m;
  }
  // o: extra material settings, like a tint or more shine
  function material(id, o = {}) {
    if (mats[id]) return mats[id];
    const d = VR.models[id], orm = texture(d.orm);
    const m = new THREE.MeshStandardMaterial(Object.assign({ map:texture(d.color, true), normalMap:texture(d.normal), normalScale:new THREE.Vector2(1, -1), roughnessMap:orm, metalnessMap:orm, roughness:1, metalness:1, envMapIntensity:1.3 }, o));
    if (id === 'hands') { m.onBeforeCompile = mirrors; m.customProgramCacheKey = () => 'mirrors'; }
    return mats[id] = id === 'hands' ? m : worn(m, id === 'pistol' ? -.075 : 0, false, NEON[id]);
  }
  const mesh = (id, part, o) => new THREE.Mesh(geometry(id, part), material(id, o));
  // gives every texture asked for so far, once its picture is loaded
  const ready = () => Promise.all(loading).then(l => l.filter(Boolean));
  return { geometry, material, mesh, ready, wear, worn, look, hall, neonK };
})();
