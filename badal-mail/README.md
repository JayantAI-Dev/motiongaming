# Badal Mail

Drive a ninety year old steam train through the hills. *Badal* is Hindi for cloud. Meher (22) takes over her grandfather's engine while Khanna, from the highway company, waits for the line to fail. Twelve runs in four places, three stars in each: arrive, do the mission, be on time.

## Playing

One brass lever does it all: forward is steam, the middle rolls, back brakes. A heavy train needs a long way to stop, so the game is about judging what is ahead.

| | Lever | Whistle | Sand | View |
|---|---|---|---|---|
| Laptop | Up / down or W / S | Space | Shift | C |
| Phone | Right thumb, or tilt (switch on screen) | Left thumb | Left thumb | Button |
| Camera | Right hand high, chest, low | Raise the left hand | | |
| Phone as lever | Slide or tilt | Flick it or tap | Tap | |

- The strip at the top shows the next 440 m: speed for each bend, stations, signals, goats, elephants, rocks, tunnels.
- Too fast in a bend and the train tips, then leaves the rails. You go on from the last station.
- Full steam empties the boiler; half the lever is often enough. On wet or icy rails too much steam makes the wheels spin, and sand helps.
- Goats move for a whistle. Elephants do not like it: stop early and wait.
- Other runs have a red signal, a weak bridge, a full cup of chai, a runaway wagon to couple, snowdrifts, mailbags, a race against a bus and an avalanche.

**Free line**: no end, each station adds time. **Engine shed**: coins buy boiler, brakes and springs, stars unlock five engines. **Drive with a crew**: up to three phones on one big screen: driver, fireman (swing the phone to shovel coal) and guard.

## How the picture is made

| Technique | Here |
|---|---|
| Procedural generation | `tools/land.py` lays an 8 km line over eroded mountains, then cuts, banks, bridges and tunnels; forests and villages are planted in `land.js` and `world.js` |
| Ray-marched clouds | The sea of clouds in the valley is marched live (`land.js`); the sky clouds are marched ahead in `tools/skies.py` |
| Global illumination | Sky light from the same pictures, and open-sky shade worked out for the land ahead of time |
| Volumetric light | Sun shafts, lamp beam, valley haze |
| PBR, dense geometry | Train, stone, steel and rock materials (`gfx.js`, `train.js`, `world.js`) |
| Fluid look | Steam, smoke, spray and snow powder are lit particles, not a simulation (`fx.js`) |

Three quality steps (`?q=0..2`) are picked at the start, and the resolution then follows the frame time.

## Files

`js/line.js` the railway itself · `js/drive.js` rules and physics (no pictures) · `js/levels.js` places, runs, story, balance (`slack`) · `js/land.js` mountains, plants, clouds · `js/world.js` rails, bridges, tunnels, stations · `js/train.js` · `js/show.js` animals, events, weather, cameras · `js/main.js` screens and loop · `js/pad.js`, `js/net.js`, `js/relay.js` phone connection · `js/webcam.js` camera

Every module import carries `?v=1`; raise it everywhere, and `VER` in `gfx.js`, when a file changes.

`tools/*.py` remake the land, skies, faces, textures and models. The models and faces need Blender's `bpy`; the people come from the MakeHuman package.

## Test hooks

`?stop` no drawing loop (then `__bm.step(n, dt, draw)`, `__bm.skim(f)`), `?fixres`, `?level=N&go`, `?all=1`, `?auto=.9` (pace of the self-driver), `?free&place=chai`, `?q=0..2`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), Bevan and Mukta fonts (OFL), MakeHuman people (CC0). Licences are in `vendor/` and `fonts/`.
