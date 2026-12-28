// Builds the training hall. VR.arena.solids are axis-aligned boxes used for collision.
VR.arena = (() => {
  const solids = [], platforms = [], pads = [];
  let sun, hemi;
  function box(scene, x, y, z, w, h, d, color, opts = {}) {
    const material = opts.material || new THREE.MeshStandardMaterial({ color, roughness:.7, metalness:.15, emissive: opts.glow ? color : 0 });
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
    box(scene, 0, -.5, -10, 64, 1, 84, 0x252d52, { material:mats.floor });
    // walls and roof do not cast shadows, so the overhead light fills the whole hall
    box(scene, -32, 6, -10, 1, 12, 84, 0x343d6e, { material:mats.wall, shell:true }); box(scene, 32, 6, -10, 1, 12, 84, 0x343d6e, { material:mats.wall, shell:true });
    box(scene, 0, 6, -52, 64, 12, 1, 0x2c3460, { material:mats.wall, shell:true }); box(scene, 0, 6, 32, 64, 12, 1, 0x2c3460, { material:mats.wall, shell:true });
    // A dark modular ceiling gives the range a finished indoor scale and catches shadows.
    box(scene, 0, 12.35, -10, 64, .7, 84, 0x171e31, { material:mats.ceiling, shell:true });
    for (let z = -46; z <= 24; z += 14) {
      box(scene, 0, 11.9, z, 63, .22, .32, 0x303a52, { material:mats.trim });
    }
    // Recessed light panels with restrained emissive faces and local fill light.
    for (const z of [-43, -27, -11, 5, 21]) {
      box(scene, 0, 11.92, z, 8, .055, 1.15, 0xc9e6ff, { glow:true, ghost:true });
      const light = new THREE.PointLight(0xb8d8ff, .55, 24, 2);
      light.position.set(0, 10.9, z); scene.add(light);
    }
    for (const x of [-23, 23]) {
      const light = new THREE.PointLight(0xffd9bb, .28, 28, 2);
      light.position.set(x, 9.5, -18); scene.add(light);
    }
    // Wall panel joints and structural ribs add scale without cluttering sightlines.
    for (let z = -45; z <= 25; z += 14) {
      box(scene, -31.43, 6, z, .12, 11.5, .16, 0x29334b, { material:mats.trim, ghost:true });
      box(scene, 31.43, 6, z, .12, 11.5, .16, 0x29334b, { material:mats.trim, ghost:true });
    }
    // neon trim, pillars, range markers
    for (const x of [-31.4, 31.4]) { box(scene, x, 4, -10, .15, .25, 82, x < 0 ? 0xff3d9a : 0x36e0ff, { glow:true, ghost:true });
      for (let z = -44; z <= 24; z += 17) box(scene, x * .96, 6, z, 1.4, 12, 1.4, 0x6b4de6); }
    [[-10,0x36e0ff],[-22,0xffcc4d],[-36,0xff3d9a]].forEach(([z, c]) => box(scene, 0, .03, z, 40, .05, .25, c, { glow:true, ghost:true }));
    box(scene, 0, 9, -51.3, 30, .4, .2, 0x36e0ff, { glow:true, ghost:true });
    // firing line counter and cover
    for (const x of [-9, -3, 3, 9]) box(scene, x, .55, 0, 3.5, 1.1, .7, 0x4a57a0);
    for (const [x, z, c] of [[-20,-6,0xff7a3d],[20,-6,0x2fd39a],[-17,14,0x2fd39a],[18,13,0xff7a3d]]) box(scene, x, 1, z, 3, 2, 3, c);
    // stairs and balcony
    for (let i = 0; i < 6; i++) box(scene, 27, (i+1)*.2, 20 - i*1.2, 5, (i+1)*.4, 1.2, 0x505ca8);
    box(scene, 27, 2.25, 9.4, 8, .3, 9, 0x6b4de6);
    // moving platforms
    for (const [x, y, z, range, speed] of [[-14,1.2,-20,6,.6],[14,3,-32,7,.45],[0,5,-44,12,.3]]) {
      const m = box(scene, x, y, z, 5, .4, 3, 0xffcc4d);
      platforms.push({ mesh:m, x, range, speed, dx:0 });
    }
    // mode pads (press E to start)
    ['flick','tracking','reaction','precision','multi'].forEach((id, i) => {
      const x = -12 + i * 6, c = [0x36e0ff,0x2fd39a,0xffcc4d,0xff3d9a,0x9b7bff][i];
      box(scene, x, .06, 14, 2.4, .1, 2.4, c, { glow:true, ghost:true });
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center';
      g.fillText(id.toUpperCase(), 128, 44);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(cv) }));
      s.position.set(x, 2.6, 14); s.scale.set(3.2, .8, 1); scene.add(s);
      pads.push({ id, x, z:14 });
    });
  }
  function update(t) {
    for (const p of platforms) { const nx = p.x + Math.sin(t * p.speed) * p.range; p.dx = nx - p.mesh.position.x; p.mesh.position.x = nx; }
  }
  function graphics(renderer) {
    const c = VR.cfg, size = c.shadows === 'high' ? 2048 : 1024;
    renderer.shadowMap.enabled = true; sun.castShadow = c.shadows !== 'off';
    if (sun.shadow.map && sun.shadow.mapSize.x !== size) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    sun.shadow.mapSize.set(size, size);
    // Filmic tone mapping preserves highlight detail on bright metallic surfaces.
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping || THREE.LinearToneMapping;
    renderer.toneMappingExposure = c.brightness * .94;
    const q = { low:.75, medium:1, high:Math.min(devicePixelRatio, 2) }[c.quality];
    renderer.setPixelRatio(q * c.scale); renderer.setSize(innerWidth, innerHeight, false);
  }
  return { build, update, graphics, solids, platforms, pads };
})();
