# Big Loha

You are the arms of Loha, a 62-metre shipyard robot. Anju (19) drives him from his head, her grandmother Ammamma, who built him, talks on the radio, and very large sea creatures are throwing things at the port of Sagarpet. Somebody is hurting them down there. Twelve missions in four places with three stars each, a boss in every place, six coats of paint, and an endless Night Watch.

## Playing

| Ring | What to do |
|---|---|
| Yellow | Catch it, then throw it back. A monster with a yellow mark is open: double damage |
| Orange, spiky | Catch and throw at once, it bursts after about three seconds |
| Six sides | Shield. At the last moment it bounces back; held too long it overheats |
| Green | Something fragile: set it down on the water |
| Red | Grab the arm, then follow the arrows to heave |

When a boss goes down, swing it round in circles and let go. The distance counts. Full power drops the anchor.

| | Hands | Throw | Shield | Anchor |
|---|---|---|---|---|
| Laptop | Mouse or arrows / WASD | Click or Space | Shift or right button | E |
| Phone | Finger, or tilt (switch on screen) | THROW, tap or flick | SHIELD | ANCHOR |
| Camera | Your own two hands | Swing an arm | Both hands together | Both hands high |
| Phone as an arm | Point it | Flick it | SHIELD | ANCHOR |

THROW reads LOWER while he holds something fragile. Open the game on a laptop and scan the square for the phone; with two phones each is one arm. A mission you lose gets a little easier next time.

## How the picture is made

| Technique | Here |
|---|---|
| FFT ocean | Spectrum waves computed ahead as a loop, with the great wave added on top (`ocean.js`) |
| Ray-traced water | A mirrored second view, and a bent view of the sea floor |
| Fluid simulation | A small live wave and foam grid around his legs |
| Ray-marched clouds | Marched once in `tools/skies.py`, stored in the sky pictures |
| Global illumination | Sky light from the same pictures, with baked shade on the models |
| Volumetric light | Screen-space sun shafts |
| PBR, dense geometry, procedural places | Live: `loha.js`, `beasts.js`, `city.js`, `gfx.js` |

Quality is picked at the start (`?q=0..2`), and the resolution then follows the frame time.

## Files

`js/fight.js` rules, no pictures · `js/levels.js` places, missions, story · `js/stage.js` puts the rules on screen · `js/loha.js` robot and arm bending · `js/beasts.js` monsters · `js/city.js` city, harbour, boats · `js/fx.js` spray, sparks, fire · `js/main.js` screens and loop · `js/input.js`, `js/motion.js`, `js/webcam.js` controls · `js/pad.js`, `js/net.js`, `js/relay.js` phone as an arm · `js/audio.js` sounds and score, all made in code.

Every module import carries `?v=1`; raise it everywhere when a file changes.

`tools/*.py` remake the models and pictures. They need Blender's `bpy`; `faces.py` also needs the MakeHuman package and `../smash-adda/tools/humans.py`.

## Test hooks

`?stop` no drawing loop (then `__bl.step(n, dt, draw)`), `?fixres`, `?level=N&go` (0 is endless), `?all=1`, `?auto=0..1` plays by itself at that skill, `?q=0..2`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), Saira fonts (OFL), MakeHuman people (CC0). Licences are in `vendor/` and `fonts/`.
