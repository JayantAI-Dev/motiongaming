# Saans: game plan

Goal: a realistic, cinematic sniper game in an open Himalayan valley, at 60 FPS in 1080p on a MacBook.

## Rules
- 60 FPS at 1920 x 1080 on a MacBook, with Low, Medium, High and Ultra.
- The engine, missions, controls (keyboard, touch, phone, tilt on and off) and saves keep working.
- Extend what is there. A rewrite needs Jayant's yes.
- Tunable values live in `js/config/`.
- Only original or CC0 assets, listed in `CREDITS.md`.
- Every step: run the game, read the console, compare the four spots, write the frame time below. `tools/roam.mjs` and `tools/sim.mjs` stay green.

## What is there now
- **Engine:** three.js r170, WebGL2, plain ES modules, no build step.
- **Physics:** no engine. Own rules: ground heights on a 2 m grid, turned boxes for walls and props, rays for bullets and sight (`vale.js`, `roam.js`, `hunt.js`). The rules move in fixed steps of 1/60 s and the picture is drawn in between. Bullets (`shot.js`, numbers in `config/ballistics.js`) leave at 620 m/s and have drop, drag, wind, fixed small steps, penetration and ricochet. The scope is zeroed at 120 m. Tests: `tools/shot.mjs`. Falling men are posed, vehicles follow a line.
- **Assets:** WebP textures, MP3 sound, GLB people, own `.bin` meshes, the rest made in code. 35 MB.
- **Picture chain:** two sun shadow maps, water mirror (half size), scene in half float with 4x MSAA, ray marched fog (half size), ambient occlusion with blur (full size), bloom, then one last pass for exposure, film curve, colour, rain, scope and grain (`gfx.js`).
- **Main loop:** `loop()` in `main.js`, `tick()`, then `valley.js`: rules, events, HUD, world, picture, sound. In play the resolution drops by itself when frames are slow (`g.pace`).
- **Quality:** Low, Medium, High, Ultra in `js/config/quality.js`, chosen under Settings, Picture, or with `?q=high`. Phones start on Low, computers on High.

## Debug tools
- **F3** shows FPS, frame time, script time, draw calls, triangles, textures and moving bodies.
- **F4** goes through Road, Forest, Village and Scope, then back to the mission, which waits meanwhile. Set in `js/config/spots.js`. Code in `js/debug.js`, loaded on first use.
- **F6** draws what the rules see (`js/lines.js`): bullet paths, solid shapes near you (green can be shot through), hit zones.
- `G.dbg.time()` times a whole frame, `G.dbg.costs()` what each part costs.

## Baseline
MacBook Air M4 (10 GPU cores), 1920 x 1080, High (`q2`), fixed resolution, light "day". Pictures in `tools/baseline/`.

| Spot | Frame, cool | Frame, warm | About FPS | Draw calls | Triangles | Textures | Bodies |
|---|---|---|---|---|---|---|---|
| Road | 25.9 ms | 29.2 ms | 34 to 39 | 436 to 961 | 3.2 to 6.8 M | 119 | 4 |
| Forest | 26.8 ms | 31.2 ms | 32 to 37 | 452 to 1015 | 3.5 to 7.4 M | 119 | 4 |
| Village | 23.5 ms | 26.8 ms | 37 to 43 | 374 to 720 | 3.0 to 5.2 M | 119 | 4 |
| Scope | 24.7 ms | 28.5 ms | 35 to 40 | 328 to 786 | 3.0 to 6.5 M | 119 | 4 |

How it was measured: each frame is read back so the graphics card has really finished. That adds a little, and FPS is worked out from it, not seen on screen. The MacBook Air has no fan, so it slows as it warms: "warm" is after minutes of load. Calls and triangles are lower in frames that reuse the mirror and the wide shadow. 60 FPS needs 16.7 ms.

### The five biggest costs
Ground and anti-aliasing were compared in blocks, the rest frame by frame (noise about 0.5 ms). Parts overlap and do not add up.

| | Cost | Why | Plan |
|---|---|---|---|
| 1 | Ground, 4.6 to 6.3 ms | Many texture reads for every pixel, also far away and under grass | Read less far away, mix fewer layers, draw front to back |
| 2 | 4x MSAA, 4.0 to 6.0 ms | Four samples in half float on every edge of grass and needles | 2x on Medium and High (saves 1.7 to 3.4 ms), or TAA/SMAA if it looks as good |
| 3 | Grass, 4.5 to 6.2 ms | Blades overlap, and many are smaller than a pixel | Fewer, wider blades with distance, smooth fades |
| 4 | Ambient occlusion, 1.5 to 2.6 ms | Runs at full size on High | Half size with an edge-aware upscale |
| 5 | Shadows 1.1 to 2.0 ms, trees 1.5 to 2.0 ms | Near trees are drawn again for every shadow and mirror pass | Simpler trees in shadows, share cascades, better LODs |

Next: people (1.3 to 2.1), fog (0.8 to 1.7), mirror (0.2 to 1.8). Pixels matter most: half as many save 8 to 9 ms. So presets change resolution first.

## Visuals
Presets in `js/config/quality.js`: Low (phones), Medium (60 FPS on a MacBook), High (60 FPS at 1080p is the target), Ultra (no promise).

| Step | Work | Files | Risk |
|---|---|---|---|
| 0 | Presets and menu, costs 1, 2 and 4 | `gfx.js`, `land.js`, `main.js`, config | Thin needles may flicker with less MSAA |
| 1 | Light: sun and sky that agree, ambient from the sky, film curve, steady cascades, contact shadows under jeep, bodies, props | `gfx.js`, `trail.js`, `walk.js` | Every look needs a new balance, enemies must stay readable |
| 2 | Air: height fog, blue haze, valley mist, moving clouds with shadows, light shafts | `gfx.js`, `trail.js` | Fog hides enemies: sight in the rules must match |
| 3 | Ground: triplanar rock, blend by slope and height, detail normals, no tiling, ruts, pebbles, soft road edge | `land.js`, `vale.js` | Already the biggest cost |
| 4 | Plants: variety, flowers, ferns, bushes, logs, real wind, bending, translucency, fades | `land.js`, `trees.js`, `vale.js` | Things that hide the player must also hide in the rules |
| 5 | Water: depth colour, flow, foam | `land.js`, `gfx.js` | Mirror cost |
| 6 | Jeep: paint, glass, rubber, dirt, panels, interior | `geo.js`, `models/` | Hit boxes must still fit |
| 7 | Hands and rifle: finger placement, skin, glove, sleeve, wood, metal | `rifle.js`, `people.js` | Hands must also fit later weapons |
| 8 | Post: bloom, edges, light grading | `gfx.js` | Nothing that blurs enemies |
| 9 | Dawn, noon, dusk, night, and clear, fog, rain, snow with wet surfaces | `trail.js`, `gfx.js`, `land.js` | Missions keep their set look; time and weather are free in open walk |

## Physics
**First (done, `step.js`, test `tools/step.mjs`):** a fixed step of 1/60 s with drawing in between (`main.js`, `valley.js`, `roam.js`). Phones, slow motion and the test robot use the same step.

**Rapier or our own rules?** Jayant said yes on 2027-01-02. Rapier 0.21 moves falling bodies, crates and barrels (`js/bodies.js`); everything else stays with our rules. 1.7 MB to load, about 0.1 s to start during loading, about 1 ms a step with eight bodies falling at once. Without it the game still works: people fall by the old animation and crates stand still.

| | Own rules | Rapier |
|---|---|---|
| Walking, sight, bullets, enemy paths | Works, tuned, tested by robots | Would replace what works |
| Ragdolls with joint limits | Much new, fragile code | What it is made for |
| Barrels, crates, stacks, debris | Simple cases only | Good |
| Jeep on springs | Possible | Possible |
| Download | Nothing | A WebAssembly file; the "compat" build puts it inside one script, which is larger. Measure before adding |
| Licence | Ours | Apache 2.0 |
| Build step | None | None with the compat build |

**Recommendation: both, with a clear border.** Our rules keep the player, bullets, sight and enemies, so missions and tests stay the same. Rapier, loaded only in the valley, moves loose things: ragdolls, barrels, crates, debris and the jeep once it is hit. If it fails to load, today's poses stay.
To check before adding it: file size, load time on a phone, and time per step with 8 ragdolls and 40 crates (goal: under 2 ms).

| Step | Work | Files | Needs Rapier | Risk |
|---|---|---|---|---|
| 1 | Bullets: drop, drag, wind, swept hits, penetration, ricochet | new `shot.js`, `config/ballistics.js` (done), `roam.js`, `hunt.js` | No | Changes aiming: scope marks and range help must arrive together |
| 2 | Impacts for eight materials, pooled (done) | `fx.js`, `marks.js`, `config/impacts.js`, `audio.js` | No | Boxes need a material |
| 3 | Ragdolls | `people.js`, new `loose.js` | Yes | Bone limits, bodies on slopes |
| 4 | Jeep: springs, glass, tyres, smoke, fire, explosion | `roam.js`, `geo.js`, `loose.js` | Partly | Missions that stop the jeep must still work |
| 5 | Barrels, crates, fences, bottles, lamps, explosions | `vale.js`, `loose.js` | Partly | Moved cover must also change sight and paths |
| 6 | Player: momentum, slopes, stamina, vaulting, steps, falls (done, test `tools/body.mjs`) | `roam.js`, `config/player.js` | No | Phone sticks must stay easy |

Debug view for paths, colliders and hit zones. Tests for drop, wind and penetration in `tools/`.

## Weapons
- `js/config/weapons.js` and `attachments.js` hold all numbers. A new gun is one entry and one model. Names are fictional.
- `js/arms.js` works out the final numbers from gun and attachments; `roam.js` and `hunt.js` only read them. Today's rifle becomes the first entry and must feel the same.
- Order: weapon system with today's rifle; recoil, sway, lag and bob on springs; breath; optics and marks; more guns; attachments; throwables; workbench; layered sound with delay and echo.
- Breath is the heart of it: sound dims, heart slows, aim settles, and holding too long costs.
- Unlocks come from missions and places in the valley. Saves only gain fields, old saves open as before.
- Risks: a real picture in the scope draws the world twice, so the rest is drawn cheaply while aiming. Thermal must not break the fog mission. The phone needs one simple way to change guns.

## Polish
Menu for presets, workbench on phone and screen, sound mix, a long session on a real phone, final frame times.

## Risks for everything
- High needs about 10 ms less than today while the picture gets richer. Costs 1, 2 and 4 come first, and a step that breaks the budget moves to Ultra.
- A MacBook Air slows when warm, so the warm number counts.
- The older long shots (`hunt.js`) share the picture and bullets: test them too.
- The files are dense, so each step is its own commit.

## Log
| Date | Step | Road | Forest | Village | Scope |
|---|---|---|---|---|---|
| 2026-12-31 | Baseline (warm) | 29.2 | 31.2 | 26.8 | 28.5 |
| 2026-12-31 | Same build, measured again | 30.0 | 32.9 | 23.9 | 29.1 |
| 2026-12-31 | Step 0: presets, 2x MSAA, half-size contact shade, ground reads only what shows, dark lamps skipped (High) | 22.0 | 24.0 | 21.4 | 24.3 |
| 2026-12-31 | Step 1, light: sky light in the shade, shade under all that stands, short contact shadows, jeep level with the slope, bridge bags on the ground | 24.2 | 26.6 | 22.0 | 23.9 |
| 2026-12-31 | Step 2, air: blue haze, mist on the valley floor, sunlight in the air follows the shadows, moving clouds | 25.2 | 28.6 | 23.3 | 24.8 |
| 2026-12-31 | Step 3, ground: fine rock with layers, wheel tracks, small stones, grass in the middle, torn road edge | 25.0 | 28.3 | 25.4 | 26.9 |
| 2026-12-31 | Step 4, plants: ferns, flowers, small stones, logs, patchy grass, sway from the real wind, trees that fade between shapes. Fewer blades far away pay for part of it. Low: 17.3 / 18.4 / 16.1 / 14.1 | 26.2 | 30.0 | 25.2 | 27.3 |
| 2026-12-31 | Step 5, water: ripples that follow current and wind, depth colour, thin foam at the shore and in the rapids, wet banks. The four spots show no water: at the lake 17.3, at the river 19.0 | 25.7 | 25.5 | 25.0 | 26.1 |
| 2026-12-31 | Step 6, jeep: panels, dust, mud and scratches fixed to the body, clear glass with seats and crew inside, tyre tread, wheels that turn | 26.8 | 26.6 | 24.4 | 25.7 |
| 2026-12-31 | Step 7, hands and rifle: fingers fitted to the stock, round walnut stock with cut grip, blued steel, skin and glove | 25.5 | 26.4 | 25.6 | 21.5 |
| 2026-12-31 | Step 8, post: scene drawn at 77% on High and rebuilt to 1080p, scope draws only its circle, softer glow, light grading, far land and trees skipped when out of view. Steady load, a new way of measuring | 15.1 | 16.7 | 12.7 | 12.5 |
| 2026-12-31 | Time of day and weather: five hours, clear, fog, rain, snow or changing, chosen in the free walk (numbers: rain) | 14.1 | 15.8 | | |
| 2026-12-31 | Weapons: six guns and their pieces as data, recoil and lag on springs, breath and heart, workbench, open sights, heat glass, glint, laser, setting the distance | 14.9 | 16.6 | 12.8 | 12.6 |
| 2026-12-31 | Knife, grenade, smoke, decoy, explosions with cover, cars that burst, burn and blow up | 14.3 | 16.8 | 12.7 | 11.8 |
| 2026-12-31 | Rail fences, bottles and pots that break | 14.6 | 16.4 | 12.5 | 11.9 |
| 2026-12-31 | The country beside the glass, blurred (High and Ultra) | 14.6 | 16.4 | 12.5 | 12.8 |
| 2027-01-02 | Falling bodies, 55 loose crates and barrels (Rapier) | 14.7 | 16.5 | 12.7 | 13.5 |
| 2027-01-02 | After a recording from play: people, cars and the player keep out of each other (`apart.js`, `config/crowd.js`), no shots through cars, calmer run, guns to collect (`config/finds.js`), gun bar, endings (`ending.js`) | 14.8 | 16.5 | 12.7 | 13.1 |
| 2027-01-02 | People keep to the ground: no way over walls, sandbags or crates, ways are worked out at load (`vale.js`), guards cross the bridge, they turn and speed up like people (`FEET`, `GAIT` in `config/crowd.js`), doorways in the dam towers | 14.5 | 16.4 | 12.5 | 13.1 |

The step 8 numbers are medians under steady load, settings measured in turns. The old way (16 frames after a pause) gives 21.1, 22.9, 19.0 and 18.6, because the chip is still slow after the pause. In the new way the picture before step 8 took 19.1, 20.9, 16.4 and 15.9.

The other presets after step 0, each in its own size for a 1200 x 675 window at 2x: Low 1333 x 750, 12.8 to 16.4 ms. Medium 1620 x 911, 15.1 to 21.2 ms. Ultra 2400 x 1350, 33.6 to 36.7 ms. High still needs 5 to 8 ms less; next candidates are grass, trees in shadows, and the mirror when no water is in view.
