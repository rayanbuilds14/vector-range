// Behind the starting point: a jump course of floating wooden crates that leads up to the NPC platform.
// Sizes here are used for both the look and the collision boxes, so there is nothing to keep in step elsewhere.
VR.course = (() => {
  // the way up: [x, height of the top, z, width, depth, thickness]. A jump gains about 1.1 m and reaches about 3.5 m.
  const STEPS = [
    [5, .8, 12, 1.7, 1.7, .8], [7.8, 1.5, 13.6, 1.5, 1.5], [10.8, 2.2, 12.3, 1.4, 1.4], [13.6, 2.9, 14.2, 1.3, 1.3], [13.2, 3.6, 17.2, 1.4, 1.4], [10, 3.6, 18.4, 1, 1],
    [6.9, 4.2, 17.2, 1.3, 1.3], [3, 4.2, 18.2, 3.6, .45, .3], [-1, 4.9, 17.1, 1.3, 1.3], [-4.2, 4.9, 18.4, 1, 1], [-7.2, 5.5, 17.2, 1.2, 1.2], [-10.2, 5.5, 18.7, 1.3, 1.3]
  ];
  const TOP = 6, DECK = { x0:-15, x1:21, z0:21.5, z1:31.2 };                             // platform
  const START = { x:-12.5, y:TOP, z:26.4, yaw:-Math.PI / 2 };                            // where the teleport puts you: facing the NPCs
  const FIELD = { x0:0, x1:18.6, z0:22.9, z1:30.2 };                                     // where NPCs walk
  const COVER = [[6.5, 24.4], [11.5, 28.6], [15.6, 25.2]];                               // low crates between them

  function build(scene, mats, hull) {
    const b = VR.props.baker(), V = (x, y, z) => new THREE.Vector3(x, y, z), W = [mats.wood, mats.woodB, mats.woodC];
    let n = 0; const plank = () => W[(n = (n * 7 + 3) % 10007) % 11 % 3];
    // crate made of planks with a frame around it; origin = middle of the bottom
    function crate(x, bottom, z, w, h, d) {
      b.origin(x, bottom, z); const f = Math.min(.11, h * .3), t = .035;
      b.slab(mats.woodC, w - .09, h - .09, d - .09, 0, h / 2, 0, { bevel:.004 });
      const rows = Math.max(1, Math.round((h - f) / .2)), k = h / rows;
      for (let i = 0; i < rows; i++) for (const s of [-1, 1]) {
        b.slab(plank(), w - .06, k - .012, t, 0, k * (i + .5), s * (d / 2 - .045), { bevel:.006 }); b.slab(plank(), t, k - .012, d - .06, s * (w / 2 - .045), k * (i + .5), 0, { bevel:.006 });
      }
      const top = Math.max(2, Math.round(d / .2)), q = (d - .02) / top;
      for (let i = 0; i < top; i++) for (const y of [h - t / 2, t / 2]) b.slab(plank(), w - .02, t, q - .01, 0, y, -d / 2 + .01 + q * (i + .5), { bevel:.006 });
      for (const s of [-1, 1]) for (const y of [f / 2 + t, h - f / 2 - t]) { b.slab(mats.woodB, w, f, t, 0, y, s * (d / 2 - t / 2), { bevel:.008 }); b.slab(mats.woodB, t, f, d, s * (w / 2 - t / 2), y, 0, { bevel:.008 }); }
      if (h > .5) for (const u of [-1, 1]) for (const v of [-1, 1]) {
        b.slab(mats.woodV, f, h - .08, t + .006, u * (w / 2 - f / 2), h / 2, v * (d / 2 - t / 2), { bevel:.008 }); b.slab(mats.woodV, t + .006, h - .08, f, u * (w / 2 - t / 2), h / 2, v * (d / 2 - f / 2), { bevel:.008 });
        for (const y of [f / 2 + t, h - f / 2 - t]) b.bolt(u * (w / 2 - f / 2), y, v * (d / 2 + .004), 'z', .014);
      }
      hull(x, bottom + h / 2, z, w, h, d);
    }
    for (const [x, top, z, w, d, h = .95] of STEPS) crate(x, top - h, z, w, h, d);

    // ---- platform ----
    const { x0, x1, z0, z1 } = DECK, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, wide = x1 - x0, deep = z1 - z0, rows = 32, q = deep / rows;
    hull(cx, TOP - .15, cz, wide, .3, deep); b.origin();
    for (let i = 0; i < rows; i++) for (let k = 0, x = x0 - (i * 1.7) % 4; x < x1; k++, x += 4) { const a = Math.max(x0, x), e = Math.min(x1, x + 4); if (e - a > .02) b.slab(plank(), e - a - .008, .05, q - .008, (a + e) / 2, TOP - .025, z0 + q * (i + .5), { bevel:.005 }); }
    for (const z of [z0 + .1, cz, z1 - .1]) b.slab(mats.woodB, wide, .24, .16, cx, TOP - .17, z, { bevel:.015 });
    for (let x = x0 + .1; x <= x1; x += 3.58) b.slab(mats.woodC, .14, .2, deep, x, TOP - .17, cz, { bevel:.015 });
    for (const x of [x0 + .3, x0 + 12, x1 - 12, x1 - .3]) for (const z of [z0 + .3, z1 - .3]) {
      b.slab(mats.woodV, .34, TOP - .29, .34, x, (TOP - .29) / 2, z, { bevel:.02 }); b.slab(mats.dark, .4, .22, .4, x, .11, z, { bevel:.02 }); hull(x, (TOP - .3) / 2, z, .34, TOP - .3, .34);
    }
    // railing: open where the last crate arrives
    const rail = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(len / 2)), along = az === bz;
      for (let i = 0; i <= m; i++) b.slab(mats.woodV, .1, 1.05, .1, ax + (bx - ax) * i / m, TOP + .52, az + (bz - az) * i / m, { bevel:.012 });
      for (const y of [.55, 1.03]) b.slab(mats.woodB, along ? len + .1 : .06, .1, along ? .06 : len + .1, (ax + bx) / 2, TOP + y, (az + bz) / 2, { bevel:.012 });
      hull((ax + bx) / 2, TOP + .54, (az + bz) / 2, along ? len : .1, 1.08, along ? .1 : len);
    };
    rail(x0 + .08, z0 + .08, x0 + 2.6, z0 + .08); rail(x0 + 7.4, z0 + .08, x1 - .08, z0 + .08); rail(x0 + .08, z0 + .08, x0 + .08, z1 - .08);
    // board wall that catches the bullets behind the NPCs
    for (let i = 0; i < 14; i++) b.slab(plank(), .06, .21, deep - .1, x1 - .1, TOP + .11 + i * .22, cz, { bevel:.008 });
    for (let i = 0; i < 6; i++) b.slab(mats.woodV, .12, 3.2, .12, x1 - .19, TOP + 1.6, z0 + .2 + i * (deep - .4) / 5, { bevel:.012 });
    b.slab(mats.cyan, .02, .03, deep - .4, x1 - .27, TOP + 3.16, cz, { bevel:.004 }); hull(x1 - .15, TOP + 1.6, cz, .3, 3.2, deep);
    // firing line
    b.slab(mats.cyan, .05, .012, deep - .5, x0 + 7.2, TOP + .004, cz, { bevel:.002 });
    for (const [x, z] of COVER) crate(x, TOP, z, .9, .8, 1.5);
    b.finish(scene, true);
    const sign = (text, w, x, y, z, turn, color) => VR.props.decal(scene, VR.props.stencil(text, color || '#f4ead6', 1024, 160), w, w * .156, x, y, z, { wall:turn });
    sign('NPC TRAINING', 5, x1 - .275, TOP + 2.45, cz, -Math.PI / 2);
    sign('OBBY  START', 1.25, 5, .4, 12 - .856, Math.PI); sign('NPC TRAINING', 3.4, x0 + 5, TOP - .17, z0 + .015, Math.PI);
  }
  return { build, STEPS, START, FIELD, COVER, TOP, DECK };
})();
