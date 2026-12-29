# VECTOR RANGE

A 3D browser aim trainer built with Three.js (included in `lib/`).

## Run it
1. Download or clone this project.
2. Double-click `index.html` (use Chrome or Edge on a PC). Nothing to install, no internet needed.

Optional local server: `node tools/serve.js`, then open http://localhost:8000

## Controls
WASD move, Shift sprint, Ctrl or C crouch, Space jump, mouse aim, left click fire,
right click aim down sights (click again to stop; Settings > Controls can change this to hold), 1 main weapon, 2 sidearm, 3 knife, Q last weapon, mouse wheel to cycle,
knife: left click slash, right click stab. R reload, Tab scoreboard, Esc pause.

Use **C** to crouch: in a browser, Ctrl+W closes the tab.

## Files
    index.html          page and load order
    css/style.css       menus and HUD
    js/storage.js       settings and local saving
    js/audio.js         synthesised sounds and music
    js/surfaces.js      metal PBR materials and reflections
    js/props.js         detailed hall models
    js/post.js          floor reflections, bloom and light beams
    js/procedural.js    generated bricks, arches, rubble and cables
    js/arena.js         3D hall, lights
    js/player.js        movement and collision
    js/weapons.js       gun stats and animation
    js/gunkit.js        weapon textures, materials and part shapes
    models/             realistic guns, knife and gloves (see Credits in the game)
    js/models.js        unpacks the files in models/
    js/gloves.js        bends the gloves around each weapon
    js/poses.js         hand position per weapon
    js/gunmodels.js     puts the weapons together
    js/recoil.js        spray patterns
    js/orb.js           target look
    js/targets.js       target spawning and movement
    js/course.js        crate obby and NPC platform
    js/npcs.js          range robots for headshot training
    js/equip.js         weapon draw animations
    js/modes.js         training modes and scoring
    js/crosshair.js     crosshair drawing and presets
    js/ui.js            menus: home, modes, weapons, settings, pause, results
    img/                weapon pictures for the menus
    js/main.js          input, shooting, game loop

## Stages
1. Arena, movement, aiming, shooting - done
2. Six weapons, reload, recoil, sound - done
3. Target types and six training modes - done
4. Crosshair editor, settings, key binding, statistics, saving - done
5. Polish (next): better gun and arena models, separate areas per mode,
   more music, graphs of your progress

## Testing checklist
- [ ] Every screen in the top bar and every settings tab opens
- [ ] Home shows the selected mode, best score and loadout; PLAY starts that mode
- [ ] Modes: each card can be selected and started; the choice is remembered after a reload
- [ ] Pause: Resume, Restart and End session work; results show the score, then Play again and Home work
- [ ] Menus work with Tab, Enter and Esc, and fit a small window
- [ ] Walk, sprint, crouch (toggle and hold), jump, climb the stairs
- [ ] Each of the 6 guns fires, reloads, aims down sights and sounds right
- [ ] Aiming: every gun looks through its own sight with a clear view, only the sniper gets the full-screen scope
- [ ] Aim down sights and scope sensitivity only change the mouse while aiming; scope is for the sniper, the other for every other gun
- [ ] Aim toggles or holds as set in Controls, and switching weapon stops aiming
- [ ] Tracking shows a lit ring and streak timer on target, and OFF TARGET when you slip
- [ ] The crate obby behind the start can be climbed up to the NPC platform
- [ ] NPC Training starts on the platform; one headshot drops a robot with blood from the head, body hits tint it red, falling off puts you back
- [ ] Targets explode when destroyed
- [ ] Shotgun pellets land inside the circle
- [ ] Left click with the knife chains three slashes, right click stabs
- [ ] Every mode card has a working TELEPORT TO button
- [ ] Each of the 6 modes starts, scores, ends with a results screen and appears in Statistics
- [ ] Target size, speed, quantity, frequency and movement options take effect
- [ ] Crosshair changes show in the preview and in game; presets save
- [ ] Sensitivity, FOV, volume, brightness, shadows and resolution take effect
- [ ] Rebound keys work; settings survive a page reload
- [ ] Esc pauses, Resume continues, Tab shows the scoreboard
- [ ] Frame rate stays smooth (if not: Settings, Graphics, LOW)
- [ ] Graphics: low, medium and high change the hall, and each effect switches on and off by itself
- [ ] Credits lists everyone whose work is in the game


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
- All six guns, the Edge knife and the gloves are models by 3D artists, listed on the Credits page.
- Atlas is a minigun: its barrels spin up while you shoot.
- Leather gloves are posed for each weapon, with the fingers closed around the real shape of the grip.


## Loadout, knife and recoil
- Three slots: main weapon, Pip-9 sidearm and Edge knife. You run faster with the knife out.
- Each gun has a fixed spray pattern: accurate first shot, climb, then side-to-side sway. Pull the mouse against it to stay on target.
- Recoil strength is under Weapons (0 turns it off).
