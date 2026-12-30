# Savera

Seven first-person horror stories, told on the night radio by Kabir of Raat FM. Each one happens in its own place, has a beginning, a middle and an end, and one way out. *Savera* is Hindi for morning. (The folder keeps its old name, `hotel-savera`: the game began as one hotel.)

It has jump scares and flickering light. The first screen says so, and offers a gentle version.

| | Story | Who walks there | Way out |
|---|---|---|---|
| 1 | Hotel Savera, a hill road | Roshni, Babu, the cook, Mr Pinto | Down from the third floor to the car park, find your car, drive out |
| 2 | Samudra Rani, a ghost ship | The Captain | Lifeboat, before she sinks again |
| 3 | Patient Thirteen, a closed hospital | Sister Agnes | Your own file, and the front doors |
| 4 | The Last Train | The ticket examiner, the passengers | Pull the brake before the broken bridge |
| 5 | Nine Lamps, a coal mine | Number Nine | The cage, before the roof comes down |
| 6 | The Bride of Chandni, a desert haveli | The bride | The gate, without looking back |
| 7 | Savera, the hotel again | Everybody from the hotel | Ring the dawn bell |

A story has two to four parts, and the game goes on from the part you reached.

The first story goes from top to bottom: room 302 on the third floor, the ground floor, the kitchens, the car park below.

## Playing

The way to the next step is always shown: glowing arrows on the floor lead along the real route, round corners and through doors, and the marker points at the next corner with the distance on foot. Under the goal stand the step ("Step 2 of 5") and one line on how to do it. The floor arrows can be switched off in the settings.

| | Walk | Aim | Torch | Wind it | Run |
|---|---|---|---|---|---|
| Laptop | W A S D | Mouse, or left / right | F or Space | Hold R, or roll the wheel | Shift |
| Phone | Left thumb | Right thumb, or tilt (switch on screen) | Torch button | Hold WIND | Push the left thumb past the ring |
| Phone as torch | Thumb pad | Point the phone at the screen | Button | Shake it | |
| Camera | Second hand up | First hand raised | Hand down puts it out | Shake the hand | |

Pointing the torch at a thing and holding it there does everything: picks up, lights, turns valves, opens, and gets you into a locker or an empty berth. The torch runs down and has to be wound, and winding is noisy.

**Everybody has one rule**, shown on the card before the story and as a warning when they are near:

| | | |
|---|---|---|
| Babu, the bellboy | Moves only in the dark | Keep the light on him |
| Roshni, the bride | Comes to light | Torch off when you hear anklets |
| The Captain, the ticket examiner | Walk their rounds, run when they see you | Break their sight, then hide in a locker or berth |
| Sister Agnes | Comes while you look at her | Turn away until she leaves |
| The passengers | Woken by light or running | Torch off, stand still |
| Number Nine, the cook | Blind, hear steps, winding, machines | Stand still |
| The bride of Chandni | Follows behind and calls | Do not turn around |
| Mr Pinto | Runs at you | Hold the beam on his face |

Stars: get out alive, find the note in every part, never be caught. Three candles a part; a part you lose gets a little easier. The four hotel floors also have an endless night shift.

With **Phone as torch** the callers ring the phone in your hand, and the whispers come out of it.

Settings: gentle scares, calm movement (no bob, sway, shake or flicker), brighter picture, floor arrows, sound. Every sound that matters also shows as words with an arrow.

## How the picture is made

| Technique | Here |
|---|---|
| Global illumination | Path traced ahead in Blender's Cycles (`tools/places.py`) as separate grey light maps for moon, lamps and dawn, coloured and mixed live so that lamps can fail and lightning can strike |
| Volumetric light | Marched live: the torch beam and the moon through the windows, in dusty air (`gfx.js`) |
| PBR | Scanned and drawn surfaces with normals and roughness (`tools/textures.py`) |
| Ray-traced water | Replaced by a mirrored second view on wet and polished floors |
| Fluid simulation | A small live ripple pool for the flooded kitchen and the ship's hold, where the water rises |
| Dense geometry, procedural places | Rooms, rock, furniture and sheets built by `tools/places.py`, `props.py`, `props2.py`, `mesh.py` |
| FFT ocean, ray-marched clouds | Not used. The fog at sea, the country rushing past the train and the desert sky are drawn in the window (`hotel.js`) |

Three quality steps (`?q=0..2`) are picked at the start, and the resolution then follows the frame time.

## Files

`js/night.js` rules, ghosts, stages, `guide()` finds the way for the arrows (no pictures) · `js/grid.js` walls, doors, paths, sight · `js/levels.js` places, stories, everybody's rule · `js/lines.js` everything that is said · `js/hotel.js` places on screen, windows · `js/gfx.js` light, dust, mirror, final picture · `js/show.js` camera, hand, floor arrows, scares, the drive out, dawn · `js/ghosts.js` the ten · `js/audio.js` sound in space · `js/input.js`, `js/motion.js` controls · `js/pad.js`, `js/net.js`, `js/relay.js` phone as torch · `js/webcam.js` camera · `js/main.js` screens and loop

Every module import carries `?v=3` and the pictures follow `VER`; raise both when a file changes.

`tools/`: `places.py --bake` (floors and light, needs `bpy`), `props.py`, `props2.py` (furniture for each place), `textures.py`, `ghosts.py`, `sounds.py`, `voice.py` remake the content. `node tools/sim.mjs [stories] [log]` lets a robot (`bot.mjs`) play the stories without pictures and reports wins, time and catches. `node tools/sim.mjs arrows` walks along the floor arrows only and checks that they reach every step of every story.

## Test hooks

`?stop` no drawing loop (then `G.step(n, dt, draw)`, `G.start(story, part)`), `?fixres`, `?level=N&part=N`, `?all`, `?auto=skill` robot player, `?q=0..2`, `?seed=N`, `?nocall`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), IM Fell English and Alegreya Sans fonts (OFL), MakeHuman people (CC0), photo scans from ambientCG and Texture Haven through MatSynth (CC0), recordings from Freesound through FSD50K (CC0, ids in `tools/sounds.py`). Kabir, the callers and the whispers are a computer voice (Chatterbox, MIT).
