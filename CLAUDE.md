# Vector Range

3D browser aim trainer (FPS target practice). Plain JavaScript and a vendored Three.js: no build step, no npm packages, no test suite.

## Run
- `node tools/serve.js`, then open http://localhost:8000 (`.claude/launch.json` has the same server as `vector-range`).
- Double-clicking `index.html` must keep working too, so stay with classic `<script>` tags. ES modules and `fetch` fail on `file://`.

## Architecture
- Every file attaches to the global `VR` object (`VR.player`, `VR.weapons`, ...), usually as an IIFE returning its public API.
- Script order in `index.html` matters: `storage.js` creates `VR`, and `main.js` runs last.
- `js/main.js`: renderer, input, pointer lock, shooting, HUD, game loop. The gun renders in its own scene on top of the world.
- `js/arena.js`: hall, lights, textures, mode pads. `solids` holds the axis-aligned collision boxes.
- `js/player.js`: movement and collision.
- `js/weapons.js`: gun stats (`LIST`) and view-model animation. `gunmodels.js` and `gunkit.js` build the meshes and materials.
- `js/targets.js`: target spawning and movement. `js/modes.js`: training modes (`LIST`) and scoring.
- `js/storage.js`: `VR.defaults` and saving to localStorage under `vectorRange`. New settings need a default here.
- `js/ui.js`, `js/crosshair.js`, `js/audio.js`: menus, crosshair, synthesised sound.

## Gotchas
- `js/arena.js` line 55 is a ~1.4 MB base64 texture. Never read or print that line: use Read with offset/limit or `cut -c1-200`. It is embedded so the texture loads on `file://`.
- `lib/three.min.js` is Three.js r149, which uses `outputEncoding` / `sRGBEncoding`. Check that an API exists before using it, and don't edit this file.
- Ammo is infinite on purpose: `reload()` just refills the magazine.

## Checking changes
Run the game and go through the relevant items in the README testing checklist. Check the browser console for errors.
