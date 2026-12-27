# Hotel Savera

A first-person horror game for one night guard with one hand-wound torch. *Savera* is Hindi for morning. The hotel in Kohraghati closed after a landslide in 1979, but four of its people never checked out, and Mr Pinto the manager still advertises for a guard. Twelve nights on four floors, three stars in each, and one dawn at the end.

It has jump scares and flickering light. The first screen says so, and offers a gentle version.

## Playing

| | Walk | Aim | Torch | Wind it | Run |
|---|---|---|---|---|---|
| Laptop | W A S D | Mouse, or left / right | F or Space | Hold R, or roll the wheel | Shift |
| Phone | Left thumb | Right thumb, or tilt (switch on screen) | Torch button | Hold WIND | Push the left thumb past the ring |
| Phone as torch | Thumb pad | Point the phone at the screen | Button | Shake it | |
| Camera | Second hand up | First hand raised | Hand down puts it out | Shake the hand | |

Pointing the torch at a thing and holding it there does everything: picks up, lights, latches, opens. The torch runs down and has to be wound, and winding is noisy.

**The four who stayed** want opposite things from you, and later nights bring two at once:

| | | |
|---|---|---|
| Babu, the bellboy | Moves only in the dark | Keep the light on him |
| Roshni, the bride | Comes to light | Torch off when you hear anklets |
| The Khansama, the cook | Blind, hears steps and winding | Stand still |
| Mr Pinto, the manager | Runs at you | Hold the beam on his face |

On nights 3, 6, 9 and 12 you find what each of them is waiting for, and they can leave.

Stars: last the night, find the hidden letter, never be caught. Three candles a night; a night you lose gets a little easier. Each floor also has an endless shift.

With **Phone as torch** Mr Pinto rings the phone in your hand, and the whispers come out of it.

Settings: gentle scares, calm movement (no bob, shake or flicker), brighter picture, sound. Every sound that matters also shows as words with an arrow.

## How the picture is made

| Technique | Here |
|---|---|
| Global illumination | Path traced ahead in Blender's Cycles (`tools/places.py`) as separate grey light maps for moon, lamps and dawn, coloured and mixed live so that lamps can fail and lightning can strike |
| Volumetric light | Marched live: the torch beam and the moon through the windows, in dusty air (`gfx.js`) |
| PBR | Scanned and drawn surfaces with normals and roughness (`tools/textures.py`) |
| Ray-traced water | Replaced by a mirrored second view on wet and polished floors |
| Fluid simulation | A small live ripple pool for the flooded kitchen |
| Dense geometry, procedural places | Rooms, furniture and sheets built by `tools/places.py`, `props.py`, `mesh.py` |
| FFT ocean, ray-marched clouds | Not used: there is no sea or open sky in the hotel |

Three quality steps (`?q=0..2`) are picked at the start, and the resolution then follows the frame time.

## Files

`js/night.js` rules, ghosts, stages (no pictures) · `js/grid.js` walls, doors, paths, sight · `js/levels.js` floors, nights, lines, letters · `js/hotel.js` floors on screen · `js/gfx.js` light, dust, mirror, final picture · `js/show.js` camera, hand, scares, dawn · `js/ghosts.js` the four · `js/audio.js` sound in space · `js/input.js`, `js/motion.js` controls · `js/pad.js`, `js/net.js`, `js/relay.js` phone as torch · `js/webcam.js` camera · `js/main.js` screens and loop

Every module import carries `?v=1` and the pictures follow `VER`; raise both when a file changes.

`tools/`: `places.py --bake` (floors and light, needs `bpy`), `props.py`, `textures.py`, `ghosts.py`, `sounds.py`, `voice.py` remake the content. `node tools/sim.mjs [nights] [log]` lets a robot guard (`bot.mjs`) play the nights without pictures and reports wins, time and catches.

## Test hooks

`?stop` no drawing loop (then `G.step(n, dt, draw)`, `G.start(night)`), `?fixres`, `?level=N`, `?all`, `?auto=skill` robot guard, `?q=0..2`, `?seed=N`, `?nocall`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), IM Fell English and Alegreya Sans fonts (OFL), MakeHuman people (CC0), photo scans from ambientCG and Texture Haven through MatSynth (CC0), recordings from Freesound through FSD50K (CC0, ids in `tools/sounds.py`). Mr Pinto and the whispers are a computer voice (Chatterbox, MIT).
