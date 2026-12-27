# Lehar Rush

Jet ski racing for one to four riders. *Lehar* is Hindi for wave. Nila (17) and her aunt Mausi pull an old red ski, Jwala, off the sea floor and race it for the Lehar Cup, because the winner decides what happens to the harbour. Twelve races in four places, a mission and three stars in each.

## Playing

| | Steer | Turbo | Trick | Brake |
|---|---|---|---|---|
| Laptop | Left / right or A / D | Shift or up | Space | Down |
| Phone | Left thumb, or tilt (switch on screen) | Right thumb | Right thumb | Right thumb |
| Camera | Two fists turned like a handlebar, or lean | One hand up | Both hands up | |
| Phone as handlebar | Turn it | Right thumb | Flick it or tap | Left thumb |

Buoy gates, tricks, rival wakes and the inside of the giant wave fill the turbo. Pearls buy engine, hull and tank upgrades in the workshop; stars unlock skis. A race you lose gets a little easier next time.

**Race with friends**: open the game on a laptop, scan the square with up to four phones, split screen. One rider can use the keyboard.

## How the picture is made

The look follows a list of film techniques. In a browser on a phone some are replaced by cheaper versions with a similar look:

| Technique | Here |
|---|---|
| FFT ocean | Spectrum waves, computed ahead as a seamless loop, with a surf wave shape on top (`ocean.js`) |
| Ray-traced water | A mirrored second view, bent view of the sea floor, and light patterns on the sand |
| Fluid simulation | A small live wave and foam grid that follows the leading rider (`ocean.js`, `show.js`) |
| Ray-marched clouds | Marched once in `tools/skies.py`, stored in the sky pictures |
| Global illumination | Sky light from the same pictures and painted ambient shade |
| Volumetric light | Screen-space sun shafts |
| PBR, dense geometry, procedural places | Live: `world.js`, `craft.js`, `gfx.js` |

Three quality steps (`?q=0..2`) are picked at the start, and the resolution then follows the frame time.

## Files

`js/race.js` rules, physics and rivals (no pictures) · `js/levels.js` places and races · `js/course.js` track shape · `js/world.js` islands, town, crowd · `js/show.js` skis, cameras, spray · `js/main.js` screens and loop · `js/pad.js`, `js/net.js`, `js/relay.js` phone controller · `js/webcam.js`, `js/motion.js` body and tilt · `js/audio.js` sounds, all made in code.

Every module import carries `?v=1`; raise it everywhere when a file changes.

`tools/skies.py`, `textures.py`, `shapes.py`, `faces.py` remake the pictures and shapes. `faces.py` needs Blender's `bpy` and the MakeHuman package.

## Test hooks

`?stop` no drawing loop (then `__lr.step(n, dt, draw)`, `__lr.skim(f)`), `?fixres`, `?level=N&go`, `?all=1`, `?auto=1`, `?q=0..2`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), Bungee and Mukta fonts (OFL), MakeHuman people (CC0). Licences are in `vendor/` and `fonts/`.
