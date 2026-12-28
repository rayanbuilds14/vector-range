# Vector Range

3D browser aim trainer (FPS target practice). Plain JavaScript and a vendored Three.js: no build step, no npm packages, no test suite.

## Run
- `node tools/serve.js`, then open http://localhost:8000 (`.claude/launch.json` has the same server as `vector-range`).
- Double-clicking `index.html` must keep working too, so stay with classic `<script>` tags. ES modules and `fetch` fail on `file://`.

## Architecture
- Every file attaches to the global `VR` object (`VR.player`, `VR.weapons`, ...), usually as an IIFE returning its public API.
- Script order in `index.html` matters: `storage.js` creates `VR`, and `main.js` runs last.
- `js/main.js`: renderer, input, pointer lock, shooting, HUD, game loop. The gun renders in its own scene on top of the world.
- `js/surfaces.js`: metal PBR materials for the hall, prop finishes and the reflection map. `layered(mat, {worn, ...})` adds bare metal, primer, paint and dirt layers to any standard material; guns use it too.
- `js/props.js`: detailed hall models, merged into one mesh per material. Looks only: collision and bullets use the invisible `hull()` boxes in `arena.js`, so change both together.
- `js/arena.js`: hall, lights, mode pads. `solids` holds the axis-aligned collision boxes.
- `js/player.js`: movement and collision.
- `js/weapons.js`: gun stats (`LIST`) and view-model animation. `gunmodels.js` builds the six guns from `gunkit.js` parts and materials. The guns are one family of short, thick carbines (shared `quad`, `stock`, `port`) in black and grey only; `LIST.color` just tints the tracers.
- `js/hands.js`: sculpts gloved hands from posed finger bones (`gripPose`, `supportPose`, `pistolSupportPose`) and adds the forearms. A gun picks its left-hand pose with `hold`.
- `js/recoil.js`: spray pattern per gun (`PATTERN`, in degrees). `view()` moves the camera, `bullet()` is the extra angle between crosshair and bullet.
- Loadout slots are `primary` (`VR.cfg.gun`), `sidearm` (pistol) and `knife`. Switch with `VR.weapons.select(slot)`; `LIST` entries with a `slot` are not offered as main weapons.
- `js/orb.js`: look of the targets (shaders for the glitch orb, spikes, X and break effect). Only the body sphere is hit-tested.
- `js/targets.js`: target spawning and movement. `js/modes.js`: training modes (`LIST`) and scoring.
- `js/storage.js`: `VR.defaults` and saving to localStorage under `vectorRange`. New settings need a default here.
- `js/ui.js`, `js/crosshair.js`, `js/audio.js`: menus, crosshair, synthesised sound. In `audio.js`, add an effect to `SOUNDS` and play it with `VR.audio.fx(name)`; gunshots are keyed by weapon id.

## Gotchas
- three r149 treats raw hex colours as linear light, so they look washed out. In gun materials, go through `lin()` in `gunkit.js`.
- Hall textures are generated in code because image files cannot be used as WebGL textures on `file://`. Don't switch to loading image files without embedding them.
- `VR.surfaces.fit` scales box UVs to metres. Boxes using `mats.wall`, `mats.floor` or `mats.ceiling` get it automatically through `box()` in `arena.js`.
- `lib/three.min.js` is Three.js r149, which uses `outputEncoding` / `sRGBEncoding`. Check that an API exists before using it, and don't edit this file.
- Ammo is infinite on purpose: `reload()` just refills the magazine.

## Checking changes
Run the game and go through the relevant items in the README testing checklist. Check the browser console for errors.
