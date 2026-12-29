# Vector Range

3D browser aim trainer (FPS target practice). Plain JavaScript and a vendored Three.js: no build step, no npm packages, no test suite.

## Run
- `node tools/serve.js`, then open http://localhost:8000 (`.claude/launch.json` has the same server as `vector-range`).
- Double-clicking `index.html` must keep working too, so stay with classic `<script>` tags. ES modules and `fetch` fail on `file://`.

## Architecture
- Every file attaches to the global `VR` object (`VR.player`, `VR.weapons`, ...), usually as an IIFE returning its public API.
- Script order in `index.html` matters: `storage.js` creates `VR`, and `main.js` runs last.
- `js/main.js`: renderer, input, pointer lock, shooting, HUD, game loop. The gun renders in its own scene on top of the world.
- `js/surfaces.js`: PBR materials for the hall (brick walls with plaster remains, polished flagstone floor, stone blocks), prop finishes and the reflection map. `layered(mat, {worn, ...})` adds bare metal, primer, paint and dirt layers to any standard material.
- `js/props.js`: detailed hall models, merged into one mesh per material. Looks only: collision and bullets use the invisible `hull()` boxes in `arena.js`, so change both together.
- `js/credits.js`: the list on the Credits page. Every outside model, texture or sound needs an entry there.
- `js/post.js`: floor reflections, bloom and light beams, switched by `reflect`, `glow` and `beams` in the settings. `LAMPS` must match the lamp positions in `arena.js`.
- Graphics page: switches live in `VR.cfg` (`pbr`, `glow`, `reflect`, `beams`, `detail`, `shadows`, `quality`), presets in `VR.graphics` in `storage.js`. `arena.graphics()` applies them; with `pbr` off the hall uses plain Lambert copies from `VR.surfaces.simple()`.
- `js/procedural.js`: generated detail for the hall (raised bricks that follow the grid of the wall texture, arches, rubble, cables). Looks only, fixed seed.
- `js/arena.js`: hall, lights. `solids` holds the axis-aligned collision boxes.
- `js/course.js`: behind the start, the obby of floating crates (`STEPS`) and the wooden NPC platform (`TOP`, `DECK`, `FIELD`, `START`). It makes its own collision boxes, so look and collision cannot drift apart. A jump gains about 1.1 m.
- `js/npcs.js`: the range robots on the platform (`SIZE` = height). `parts()` lists the shapes, each with a kind: 0 dark frame, 1 painted shell, 2 neon shell, 3 light, 4 black glass; they become one skinned mesh on `BONES`. `material()` adds wear, panel lines and neon in the wall light colours (`ACCENT`). Hits use the invisible `boxes` (head, body, leg); `DAMAGE` is per weapon. A headshot always drops them with blood from the head (shotgun pellets: 50 each); body and leg hits put a faint red film over the robot. Shown only in the free range and in modes with `npc:true`.
- `js/player.js`: movement and collision.
- `js/weapons.js`: gun stats (`LIST`) and view-model animation. `LIST.color` just tints the tracers.
- `models/*.js`: realistic models by outside artists (credited in `js/credits.js`) as text: 16-bit positions per part plus colour, normal and roughness/metal pictures as data URLs, so they also load on `file://`. Generated files, don't edit by hand. `js/models.js` (`VR.modelkit`) unpacks them.
- `js/gunmodels.js`: `REAL` lists every gun with its muzzle, sight and optic positions and, for the minigun, the hip position and the axis its barrels (`spin` part) turn around. `gunkit.js` builds the open sight and the reflection map. `SIZE` scales guns and hands together.
- `js/gloves.js`: gives the glove model finger bones and bends it into a pose; the left hand is the mirrored right hand. `js/poses.js` has one pose per hand and weapon (palm position, hand turn, elbow, finger angles). After moving or replacing a gun, its pose needs refitting.
- `js/equip.js`: how a weapon is taken out: spring motion, hands and moving parts per gun (`ACTION`), times (`TIME`) and when it may shoot (`READY`). `weapons.js` applies it, also the knife draw in `moveKnife` and the old weapon dropping away.
- `js/recoil.js`: spray pattern per gun (`PATTERN`, in degrees). `view()` moves the camera, `bullet()` is the extra angle between crosshair and bullet. Moving makes the kick and spread much worse: `unsteady()` in `main.js`.
- Loadout slots are `primary` (`VR.cfg.gun`), `sidearm` (pistol) and `knife`. Switch with `VR.weapons.select(slot)`; `LIST` entries with a `slot` are not offered as main weapons.
- `js/orb.js`: look of the targets (shaders for the glitch orb and spikes) and `blast()`, the explosion when one is destroyed. There is no hit marker. Only the body sphere is hit-tested.
- `js/targets.js`: target spawning and movement. `js/modes.js`: training modes (`LIST`) and scoring.
- `js/storage.js`: `VR.defaults` and saving to localStorage under `vectorRange`. New settings need a default here.
- `js/ui.js`: all menus. Each screen is a function in `PAGES` (home, modes, weapons, crosshair, stats, settings, pause, results) opened with `VR.ui.show(name)`; `show('play')` gives pause during a session and home otherwise. Settings tabs are in `TABS`. Menu art and the "trains" text per mode are in `EXTRA`; a new mode works without an entry. `VR.cfg.mode` is the last picked mode (`'range'` = free range), `VR.cfg.best` the best score per mode id.
- `css/style.css`: the HUD uses px, the menus use rem so they scale with the window. Avoid `backdrop-filter`: it is slow over the 3D view.
- `img/*.png`: weapon pictures for the menus, named by weapon id. After changing a gun model, open `/tools/weapon-images.html` on the local server and save them again.
- `js/crosshair.js`, `js/audio.js`: crosshair, synthesised sound. In `audio.js`, add an effect to `SOUNDS` and play it with `VR.audio.fx(name)`; gunshots are keyed by weapon id.

- Knife attacks: `CUTS` in `weapons.js` holds each swing as keyframes of the hand; left click chains three slashes. `w.draw` counts down from 1 to 0 while a weapon is taken out.
- Gun wear (bare edges, rust, dust, dents) is added in code by `worn()` in `models.js` on top of the artists' textures; off when `pbr` is off.
- Guns mirror the hall: `mirrorHall()` in `main.js` takes a picture of it from the start point (`VR.post.probe`) and `mirrors()` in `models.js` turns it with the view. Neon lines on the guns are painted by the shader from `NEON` in `models.js`. `post.render` draws the gun together with the hall so it blooms; `reflect` and `glow` switch these too.
- Shotgun: the crosshair is a circle (`ring` in `crosshair.js`) that shows exactly where pellets can land, so it must keep using `spreadNow()`.

## Gotchas
- three r149 treats raw hex colours as linear light, so they look washed out. In gun materials, go through `lin()` in `gunkit.js`.
- Hall textures are generated in code because image files cannot be used as WebGL textures on `file://`. Don't switch to loading image files without embedding them.
- `VR.surfaces.fit` scales box UVs to metres. Boxes using `mats.wall`, `mats.floor` or `mats.ceiling` get it automatically through `box()` in `arena.js`.
- `lib/three.min.js` is Three.js r149, which uses `outputEncoding` / `sRGBEncoding`. Check that an API exists before using it, and don't edit this file.
- Aiming: `eye` and `sight` in `gunmodels.js` place a gun's own sight in the middle of the screen. Open sights have clear glass and show the player's crosshair (`reticle`). A gun without `eye` (the sniper) uses the full-screen scope from `index.html`.
- Ammo is infinite on purpose: `reload()` just refills the magazine, and the HUD always shows ∞ / ∞.
- Tracking mode: `trackScore()` in `main.js` keeps `stats.streak` and `stats.longest`; the ring is `#track` in the HUD and `VR.orb.lock()` draws the cage around the target.

## Checking changes
Run the game and go through the relevant items in the README testing checklist. Check the browser console for errors.
