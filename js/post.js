// Extra light effects around the normal drawing of the hall: planar reflections in the polished floor,
// bloom around everything that glows, and light beams under the ceiling lamps. Each has its own switch in the settings.
// The hall is drawn exactly as before, only into textures that the effects are then built from.
VR.post = (() => {
  const LAMPS = [-43, -27, -11, 5, 21];                                               // same z positions as in arena.js
  const uni = { mirror:{ value:null }, mirrorM:{ value:new THREE.Matrix4() }, mirrorK:{ value:0 } };
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), stage = new THREE.Scene(), flat = new THREE.Camera(), size = new THREE.Vector2(), view = new THREE.PerspectiveCamera();
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.frustumCulled = false; stage.add(quad);
  view.matrixAutoUpdate = false;
  let rt = null, w = 0, h = 0;

  // A texture that receives the same tone mapped sRGB picture as the screen would.
  // isXRRenderTarget makes three r149 use the screen's shaders; RGBA8 stops the graphics card from converting to sRGB twice.
  function screenLike(tw, th, o = {}) {
    const r = new THREE.WebGLRenderTarget(tw, th, Object.assign({ encoding:THREE.sRGBEncoding }, o));
    r.isXRRenderTarget = true; r.texture.internalFormat = 'RGBA8'; return r;
  }
  function resize(renderer) {
    renderer.getDrawingBufferSize(size); if (rt && size.x === w && size.y === h) return;
    if (rt) for (const k in rt) rt[k].dispose();
    w = size.x; h = size.y; const part = n => [Math.max(1, Math.ceil(w / n)), Math.max(1, Math.ceil(h / n))], small = n => new THREE.WebGLRenderTarget(...part(n), { depthBuffer:false });
    rt = { main:screenLike(w, h, { samples:4 }), mirror:screenLike(...part(3), { generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter }), near:small(4), near2:small(4), far:small(12), far2:small(12) };
    rt.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    uni.mirror.value = rt.mirror.texture;
  }
  const pass = (fragment, uniforms) => new THREE.ShaderMaterial({ uniforms, depthTest:false, depthWrite:false, toneMapped:false, vertexShader:'varying vec2 uv2; void main() { uv2 = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader:'varying vec2 uv2;\n' + fragment });
  // rgb = the glowing parts of the picture, a = light scattered on the way to the eye
  const gather = pass(`
    uniform sampler2D color, depth; uniform mat4 back; uniform vec3 eye; uniform vec2 texel; uniform float time, glow, beams;
    float beam(vec3 p, float z0) {
      float drop = 11.3 - p.y, x = abs(p.x) / (4.3 + drop * .5), z = abs(p.z - z0) / (.8 + drop * .3);
      float dust = .8 + .2 * sin(p.x * 1.3 + time * .31 + sin(p.y * 1.7 - time * .2) * 1.4) * sin(p.z * 1.6 + p.y * .9 + time * .17);
      float slats = .35 + .65 * smoothstep(-.35, .55, sin(p.x / (4.3 + drop * .5) * 11.));                    // the lamp grille cuts the light into shafts
      return (1. - smoothstep(.75, 1., x)) * (1. - smoothstep(.35, 1., z)) * exp(-drop * .14) * dust * slats;
    }
    void main() {
      vec3 c = vec3(0.);
      if (glow > 0.) for (int i = 0; i < 4; i++) { vec3 s = texture2D(color, uv2 + texel * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb; float m = max(s.r, max(s.g, s.b)); c += s * smoothstep(.72, .98, m) * .25; }
      float light = 0.;
      if (beams > 0.) {
        vec4 q = back * vec4(uv2 * 2. - 1., texture2D(depth, uv2).r * 2. - 1., 1.); vec3 ray = q.xyz / q.w - eye; float far = length(ray); ray /= far; ray += step(abs(ray), vec3(1e-4)) * 1e-4;
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        for (int k = 0; k < 5; k++) {
          float z0 = k == 0 ? ${LAMPS[0]}. : k == 1 ? ${LAMPS[1]}. : k == 2 ? ${LAMPS[2]}. : k == 3 ? ${LAMPS[3]}. : ${LAMPS[4]}.;
          vec3 a = (vec3(-10., 0., z0 - 4.2) - eye) / ray, b = (vec3(10., 11.3, z0 + 4.2) - eye) / ray, lo = min(a, b), hi = max(a, b);
          float t0 = max(0., max(lo.x, max(lo.y, lo.z))), t1 = min(far, min(hi.x, min(hi.y, hi.z))); if (t1 <= t0) continue;
          float d = (t1 - t0) / 5.; for (int i = 0; i < 5; i++) light += beam(eye + ray * (t0 + d * (float(i) + jitter)), z0) * d;
        }
        light = 1. - exp(-light * .3);
      }
      gl_FragColor = vec4(c, light);
    }`, { color:{ value:null }, depth:{ value:null }, back:{ value:new THREE.Matrix4() }, eye:{ value:new THREE.Vector3() }, texel:{ value:new THREE.Vector2() }, time:{ value:0 }, glow:{ value:1 }, beams:{ value:1 } });
  const blur = pass(`uniform sampler2D color; uniform vec2 dir;
    void main() { vec4 c = texture2D(color, uv2) * .227; c += (texture2D(color, uv2 + dir * 1.385) + texture2D(color, uv2 - dir * 1.385)) * .316; c += (texture2D(color, uv2 + dir * 3.231) + texture2D(color, uv2 - dir * 3.231)) * .0705; gl_FragColor = c; }`, { color:{ value:null }, dir:{ value:new THREE.Vector2() } });
  const finish = pass(`uniform sampler2D color, near, far; 
    void main() {
      vec3 c = texture2D(color, uv2).rgb; vec4 n = texture2D(near, uv2); vec3 g = n.rgb * .9 + texture2D(far, uv2).rgb * 1.9 + vec3(.80, .90, 1.) * n.a * .62;
      c += g * (1. - c * .85); c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
      gl_FragColor = vec4(c, 1.);
    }`, { color:{ value:null }, near:{ value:null }, far:{ value:null } });
  function run(renderer, mat, target) { quad.material = mat; renderer.setRenderTarget(target); renderer.render(stage, flat); }
  function soften(renderer, from, to) {
    for (const [a, b, x, y] of [[from, to, 1, 0], [to, from, 0, 1]]) { blur.uniforms.color.value = a.texture; blur.uniforms.dir.value.set(x / a.width, y / a.height); run(renderer, blur, b); }
  }

  // the hall seen from below the floor, as a mirror would show it
  function reflect(renderer, scene, camera, floor) {
    camera.updateMatrixWorld();
    view.matrix.copy(camera.matrixWorld).premultiply(new THREE.Matrix4().makeScale(1, -1, 1)).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    view.projectionMatrix.copy(camera.projectionMatrix); view.projectionMatrixInverse.copy(camera.projectionMatrixInverse); view.updateMatrixWorld(true);
    uni.mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(view.projectionMatrix).multiply(view.matrixWorldInverse);
    const hide = [floor, ...VR.procedural.small, ...VR.npcs.list.map(n => n.root)].filter(m => m.visible); for (const m of hide) m.visible = false;
    renderer.setRenderTarget(rt.mirror); renderer.clear(); renderer.render(scene, view); for (const m of hide) m.visible = true;
  }
  // adds the reflection to the floor material: stronger at shallow angles, broken up by the relief, blurred where the stone is rough
  function floorShader(shader) {
    Object.assign(shader.uniforms, uni);
    shader.vertexShader = 'uniform mat4 mirrorM; varying vec4 vMirror;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vMirror = mirrorM * modelMatrix * vec4(transformed, 1.);');
    shader.fragmentShader = 'uniform sampler2D mirror; uniform float mirrorK; varying vec4 vMirror;\n' + shader.fragmentShader.replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
      if (mirrorK > 0.) {
        float gloss = clamp(1. - roughnessFactor * 1.15, 0., 1.), facing = clamp(dot(normalize(vViewPosition), geometryNormal), 0., 1.);
        vec3 seen = texture2D(mirror, vMirror.xy / vMirror.w + (normal - geometryNormal).xy * .05, roughnessFactor * 4.).rgb;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, pow(seen, vec3(2.2)), (.07 + .75 * pow(1. - facing, 3.)) * gloss * mirrorK);
      }`);
  }
  // gun = { scene, camera } or null. The gun is squeezed into the very front of the depth range, so it never clips into walls
  // and still gets the bloom, while the light beams stay behind it
  function drawGun(renderer, gun) { if (!gun) return; const gl = renderer.getContext(); gl.depthRange(0, .015); renderer.render(gun.scene, gun.camera); gl.depthRange(0, 1); }
  function render(renderer, scene, camera, time, gun) {
    const c = VR.cfg, post = c.glow || c.beams, mirror = c.reflect && c.pbr, floor = VR.arena.floor;   // the plain floor has no gloss to mirror with
    uni.mirrorK.value = mirror ? 1 : 0;
    if (!post && !mirror) { renderer.clear(); renderer.render(scene, camera); drawGun(renderer, gun); return; }
    resize(renderer);
    if (mirror) { reflect(renderer, scene, camera, floor); renderer.shadowMap.autoUpdate = false; }   // shadows are already up to date
    renderer.setRenderTarget(post ? rt.main : null); renderer.clear(); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = true; drawGun(renderer, gun);
    if (!post) return;
    const g = gather.uniforms; g.color.value = rt.main.texture; g.depth.value = rt.main.depthTexture; g.texel.value.set(1 / w, 1 / h); g.time.value = time; g.glow.value = +c.glow; g.beams.value = +c.beams;
    g.back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); g.eye.value.setFromMatrixPosition(camera.matrixWorld);
    run(renderer, gather, rt.near); soften(renderer, rt.near, rt.near2);
    blur.uniforms.color.value = rt.near.texture; blur.uniforms.dir.value.set(1 / rt.near.width, 1 / rt.near.height); run(renderer, blur, rt.far); soften(renderer, rt.far, rt.far2); soften(renderer, rt.far, rt.far2);
    const f = finish.uniforms; f.color.value = rt.main.texture; f.near.value = rt.near.texture; f.far.value = rt.far.texture; run(renderer, finish, null);
  }
  // picture of the hall in all directions, taken from one spot, for the metal of the guns to mirror
  let cube = null, maker = null, made = null;
  function probe(renderer, scene, at) {
    if (!cube) { cube = new THREE.CubeCamera(.1, 120, new THREE.WebGLCubeRenderTarget(256, { type:THREE.HalfFloatType, generateMipmaps:false })); maker = new THREE.PMREMGenerator(renderer); }
    const k = uni.mirrorK.value; uni.mirrorK.value = 0; cube.position.copy(at); renderer.clear(); cube.update(renderer, scene); uni.mirrorK.value = k;
    const old = made; made = maker.fromCubemap(cube.renderTarget.texture); if (old) old.dispose(); return made.texture;
  }
  return { render, floorShader, probe };
})();
