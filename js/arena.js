// Builds the training hall. VR.arena.solids are axis-aligned boxes used for collision.
VR.arena = (() => {
  const solids = [];
  let sun, hemi, floor, hall = [];
  // plain collision box without a look of its own; js/props.js draws the detailed model there
  function hull(scene, x, y, z, w, h, d) {
    const m = box(scene, x, y, z, w, h, d, 0, { material:new THREE.MeshBasicMaterial({ visible:false }), shell:true }); m.receiveShadow = false; return m;
  }
  function box(scene, x, y, z, w, h, d, color, opts = {}) {
    const material = opts.material || new THREE.MeshBasicMaterial({ color:new THREE.Color(color).convertSRGBToLinear(), toneMapped:false });
    const geo = new THREE.BoxGeometry(w, h, d);
    if (material.userData.metres) VR.surfaces.fit(geo, w, h, d, material.userData.metres);
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = !opts.glow && !opts.shell; m.receiveShadow = true; scene.add(m);
    if (!opts.ghost) solids.push({ mesh:m, half:new THREE.Vector3(w/2, h/2, d/2) });
    return m;
  }
  function build(scene, renderer) {
    scene.background = new THREE.Color(0x101634);
    scene.fog = new THREE.Fog(0x101634, 50, 130);
    hemi = new THREE.HemisphereLight(0xbfd6ff, 0x302050, .75); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff2dd, .8); sun.position.set(12, 40, 2); sun.target.position.set(0, 0, -10); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left:-45, right:45, top:45, bottom:-45, far:100 });
    scene.add(sun, sun.target);
    const mats = VR.surfaces.materials(renderer);
    floor = box(scene, 0, -.5, -10, 64, 1, 84, 0x252d52, { material:mats.floor });
    // walls and roof do not cast shadows, so the overhead light fills the whole hall
    box(scene, -32, 6, -10, 1, 12, 84, 0x343d6e, { material:mats.wall, shell:true }); box(scene, 32, 6, -10, 1, 12, 84, 0x343d6e, { material:mats.wall, shell:true });
    box(scene, 0, 6, -52, 64, 12, 1, 0x2c3460, { material:mats.wall, shell:true }); box(scene, 0, 6, 32, 64, 12, 1, 0x2c3460, { material:mats.wall, shell:true });
    // A dark modular ceiling gives the range a finished indoor scale and catches shadows.
    box(scene, 0, 12.35, -10, 64, .7, 84, 0x171e31, { material:mats.ceiling, shell:true });
    const at = { pillars:[], trusses:[], lamps:[-43, -27, -11, 5, 21], benches:[-9, -3, 3, 9] };
    for (let z = -46; z <= 24; z += 14) {
      hull(scene, 0, 11.44, z, 63, .94, .28); at.trusses.push(z);
    }
    // Recessed light panels with restrained emissive faces and local fill light.
    for (const z of at.lamps) {
      const light = new THREE.PointLight(0xb8d8ff, .55, 24, 2);
      light.position.set(0, 10.9, z); scene.add(light);
    }
    for (const x of [-23, 23]) {
      const light = new THREE.PointLight(0xffd9bb, .28, 28, 2);
      light.position.set(x, 9.5, -18); scene.add(light);
    }
    // neon trim, pillars, range markers
    for (const x of [-31.4, 31.4]) { box(scene, x, 4, -10, .15, .25, 82, x < 0 ? 0xff3d9a : 0x36e0ff, { glow:true, ghost:true });
      for (let z = -44; z <= 24; z += 17) { hull(scene, x * .96, 6, z, 1.4, 12, 1.4); at.pillars.push([x * .96, z]); } }
    [[-10,0x36e0ff],[-22,0xffcc4d],[-36,0xff3d9a]].forEach(([z, c]) => box(scene, 0, .03, z, 40, .05, .25, c, { glow:true, ghost:true }));
    box(scene, 0, 9, -51.3, 30, .4, .2, 0x36e0ff, { glow:true, ghost:true });
    // firing line counter and cover
    for (const x of at.benches) hull(scene, x, .55, 0, 3.5, 1.1, .7);
    // stairs and balcony
    for (let i = 0; i < 6; i++) hull(scene, 27, (i+1)*.2, 20 - i*1.2, 5, (i+1)*.4, 1.2);
    hull(scene, 27, 2.25, 9.4, 8, .3, 9);
    VR.props.build(scene, mats, at); VR.procedural.build(scene, mats, at);
    VR.course.build(scene, mats, (...a) => hull(scene, ...a));
    scene.traverse(m => { if (m.isMesh) hall.push([m, m.material]); });
  }
  function graphics(renderer) {
    const c = VR.cfg, size = c.shadows === 'high' ? 2048 : 1024;
    renderer.shadowMap.enabled = true; sun.castShadow = c.shadows !== 'off';
    if (sun.shadow.map && sun.shadow.mapSize.x !== size) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    sun.shadow.mapSize.set(size, size);
    for (const [m, full] of hall) m.material = c.pbr ? full : Array.isArray(full) ? full.map(VR.surfaces.simple) : VR.surfaces.simple(full);
    for (const m of VR.procedural.small) m.visible = c.detail;
    // Filmic tone mapping preserves highlight detail on bright metallic surfaces.
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping || THREE.LinearToneMapping;
    renderer.toneMappingExposure = c.brightness * .94;
    const q = { low:.75, medium:1, high:Math.min(devicePixelRatio, 2) }[c.quality];
    renderer.setPixelRatio(q * c.scale); renderer.setSize(innerWidth, innerHeight, false);
  }
  return { build, graphics, solids, get floor() { return floor; } };
})();
