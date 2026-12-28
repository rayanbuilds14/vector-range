# VECTOR RANGE

A 3D browser aim trainer built with Three.js (included in `lib/`).

## Run it
1. Download or clone this project.
2. Double-click `index.html` (use Chrome or Edge on a PC). Nothing to install, no internet needed.

Optional local server: `node tools/serve.js`, then open http://localhost:8000

## Controls
WASD move, Shift sprint, Ctrl or C crouch, Space jump, mouse aim, left click fire,
right click aim down sights, R reload, E start a mode on a pad, Tab scoreboard, Esc pause.

Use **C** to crouch: in a browser, Ctrl+W closes the tab.

## Files
    index.html          page and load order
    css/style.css       menus and HUD
    js/storage.js       settings and local saving
    js/audio.js         synthesised sounds and music
    js/arena.js         3D hall, lights, platforms, mode pads
    js/player.js        movement and collision
    js/weapons.js       gun stats and animation
    js/gunkit.js        weapon textures, materials and part shapes
    js/gunmodels.js     the six weapon models
    js/targets.js       target spawning and movement
    js/modes.js         training modes and scoring
    js/crosshair.js     crosshair drawing and presets
    js/ui.js            menus
    js/main.js          input, shooting, game loop

## Stages
1. Arena, movement, aiming, shooting - done
2. Six weapons, reload, recoil, sound - done
3. Target types and five training modes - done
4. Crosshair editor, settings, key binding, statistics, saving - done
5. Polish (next): better gun and arena models, separate areas per mode,
   more music, graphs of your progress

## Testing checklist
- [ ] Every menu tab opens
- [ ] Walk, sprint, crouch (toggle and hold), jump, climb the stairs, ride a platform
- [ ] Each of the 6 guns fires, reloads, aims down sights and sounds right
- [ ] Each of the 5 modes starts, scores, ends and appears in Statistics
- [ ] Target size, speed, quantity, frequency and movement options take effect
- [ ] Crosshair changes show in the preview and in game; presets save
- [ ] Sensitivity, FOV, volume, brightness, shadows and resolution take effect
- [ ] Rebound keys work; settings survive a page reload
- [ ] Esc pauses, Resume continues, Tab shows the scoreboard
- [ ] Frame rate stays smooth (if not: Settings, Quality low, Shadows off)


## Movement, recoil and surface polish update
- Smoothed acceleration, braking and crouch-height transitions with frame-rate-independent easing.
- Added subtle movement bob and cleaner camera response.
- Added stylized arcade camera feedback on firing with a smooth return (not a real-weapon simulation).
- Reduced the artificial floor grid and added separate roughness and micro-relief maps for arena surfaces.


## Poly Haven wall texture
- Applied the supplied herringbone concrete 4K base-colour texture to all four main arena wall meshes.
- Added a browser-compatible 2K height-derived bump map for subtle tile relief.
- Kept a procedural fallback while local texture images load.
- The original `.blend` and EXR source maps are not required at runtime; the browser uses the optimized JPG and PNG assets.


## Full Poly Haven concrete surface update
- The supplied herringbone concrete colour texture is now applied to all arena walls, the floor and the ceiling.
- Each surface has its own UV repeat scale to keep the pattern size consistent with the larger geometry.
- The supplied height map adds restrained surface relief across all three surface types.
- A colour-only fallback is used if the height map cannot load.


## Extra texture detail and infinite-ammo practice update
- Increased the herringbone texture tiling density on walls, floor and ceiling.
- Increased height-map relief for more visible tile edges and concrete grain.
- Added surface-specific roughness variation to walls, floor and ceiling.
- Enabled infinite magazine ammo for uninterrupted aim practice; the ammo counter stays full and reload input no longer starts a reload.
