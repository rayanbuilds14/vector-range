# VECTOR RANGE

A 3D browser aim trainer built with Three.js (included in `lib/`).

## Run it
1. Download or clone this project.
2. Double-click `index.html` (use Chrome or Edge on a PC). Nothing to install, no internet needed.

Optional local server: `node tools/serve.js`, then open http://localhost:8000

## Controls
WASD move, Shift sprint, Ctrl or C crouch, Space jump, mouse aim, left click fire,
right click aim down sights (click again to stop; Settings > Controls can change this to hold), 1 main weapon, 2 sidearm, 3 knife, Q last weapon, mouse wheel to cycle,
knife: left click slash, right click stab. R reload, E start a mode on a pad, Tab scoreboard, Esc pause.

Use **C** to crouch: in a browser, Ctrl+W closes the tab.

## Files
    index.html          page and load order
    css/style.css       menus and HUD
    js/storage.js       settings and local saving
    js/audio.js         synthesised sounds and music
    js/surfaces.js      metal PBR materials and reflections
    js/props.js         detailed hall models
    js/arena.js         3D hall, lights, platforms, mode pads
    js/player.js        movement and collision
    js/weapons.js       gun stats and animation
    js/gunkit.js        weapon textures, materials and part shapes
    js/hands.js         sculpted first-person hands and arms
    js/gunmodels.js     the six weapon models
    js/recoil.js        spray patterns
    js/orb.js           target look
    js/targets.js       target spawning and movement
    js/modes.js         training modes and scoring
    js/crosshair.js     crosshair drawing and presets
    js/ui.js            menus: home, modes, weapons, settings, pause, results
    img/                weapon pictures for the menus
    js/main.js          input, shooting, game loop

## Stages
1. Arena, movement, aiming, shooting - done
2. Six weapons, reload, recoil, sound - done
3. Target types and five training modes - done
4. Crosshair editor, settings, key binding, statistics, saving - done
5. Polish (next): better gun and arena models, separate areas per mode,
   more music, graphs of your progress

## Testing checklist
- [ ] Every screen in the top bar and every settings tab opens
- [ ] Home shows the selected mode, best score and loadout; PLAY starts that mode
- [ ] Modes: each card can be selected and started; the choice is remembered after a reload
- [ ] Walking onto a coloured pad in the free range and pressing E starts its mode
- [ ] Pause: Resume, Restart and End session work; results show the score, then Play again and Home work
- [ ] Menus work with Tab, Enter and Esc, and fit a small window
- [ ] Walk, sprint, crouch (toggle and hold), jump, climb the stairs, ride a platform
- [ ] Each of the 6 guns fires, reloads, aims down sights and sounds right
- [ ] Aim toggles or holds as set in Controls, and switching weapon stops aiming
- [ ] Tracking shows a lit ring and streak timer on target, and OFF TARGET when you slip
- [ ] Each of the 5 modes starts, scores, ends with a results screen and appears in Statistics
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


## Infinite-ammo practice update
- Enabled infinite magazine ammo for uninterrupted aim practice; the ammo counter stays full and reload input no longer starts a reload.


## Metal PBR surfaces
- Walls are bolted brushed-steel panels, the floor is worn tread plate and the roof is ribbed metal decking.
- Each has colour, normal, roughness and metalness maps generated in code at real-world scale, plus baked-style corner shading.
- The metal reflects a blurred version of the hall's light panels and neon strips.
- Quality Low uses half-size maps (applies after a page reload).


## Gun and hand models
- All six guns rebuilt with rounded, smooth-shaded parts, layered panels, detailed magazines, optics, stocks and muzzles.
- New sculpted hands wrap around each grip, with a separate support-hand hold for the pistol, long guns and foregrips.


## Loadout, knife and recoil
- Three slots: main weapon, Pip-9 sidearm and Edge knife. You run faster with the knife out.
- Each gun has a fixed spray pattern: accurate first shot, climb, then side-to-side sway. Pull the mouse against it to stay on target.
- Recoil strength is under Weapons (0 turns it off).
