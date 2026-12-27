# Tota One

One small green helicopter against the fire season. In the old tale a parrot (tota) carried water in its feathers to a burning forest, drop by drop. Meher (26) flies a helicopter that Bhairu Kaka painted like that parrot. Ranger Savitri calls the fires on the radio, Rohan flies the second helicopter, and nobody can end the season except the rain. Twelve missions in four places: Neelam Lake, Hathi Van, Lal Ghati and Kaali Raat.

**Play:** https://jayantai-dev.github.io/motiongaming/tota-one/

## How it plays
- **Fly**: forward, back, turn. Height looks after itself.
- **LOW** brings you down. Above water the bucket fills by itself. Above people the basket goes down and they climb in, four at a time.
- **DROP** pours. The bucket swings, so water keeps the speed and swing it had. The ring on the ground shows where it will land.
- **The fire is alive**: a grid of ground that catches, burns and goes cold. It runs with the wind and uphill, grass goes fast, trees burn longer, wet ground does not catch, and a strong wind throws sparks ahead. The yellow arrow on the round map is the wind. Wet the ground in front of the fire, not behind it.
- Low above flames the engine heats up. Too hot, and it loses power until it cools.
- Missions: guard villages and a temple, bring people out, open a path for elephants and buses, cool gas tanks, stop a walking fire whirl, work beside a second helicopter, hold until the rain.
- Three stars each: win, a special task, and keeping enough of the forest. Stars unlock paints, seeds buy upgrades in Kaka's shed. Each loss makes the next try a little easier.
- **Red season**: endless. New fires, turning wind, until a quarter of the forest is gone.

## Ways to play
- **Phone alone**: left thumb flies, LOW and DROP on the right. **Tilt** can be switched on and off during play.
- **Phone as the stick**: open the game on a laptop or TV, tap *Phone as the stick*, scan the square. Tip forward to fly, lean to turn. A second phone is the crew chief: it pours, and leaning it swings the bucket.
- **Keyboard**: arrows, Shift to go low, Space to drop, Esc to pause.
- **Camera**: right palm flat, fingers down to fly forward, roll to turn. Show the other palm to go low, make it a fist to drop. Video never leaves the device.

## How it is built
Static files, no build step. Three.js.
- `js/fire.js` the fire. `js/heli.js` flight, bucket and falling water. `js/game.js` one mission: people, herd, buses, tanks, houses, whirls, winning and losing, and the autopilot. `js/levels.js` places, people, missions.
- `js/gfx.js` HDR drawing, sky, haze, sunbeams. `js/land.js` ground and water: water reflects by marching a ray over the height map. `js/forest.js` about 70,000 trees (near ones are models, far ones pictures taken at the start). `js/fx.js` flames, smoke, water, sparks. `js/shared.js` the picture of the fire that ground, trees and houses read, and the light it throws. `js/craft.js` models and paint.
- `js/main.js` screens, map, cameras, heads-up display. `js/audio.js` all sound and music, made in code. `js/input.js`, `js/motion.js`, `js/palm.js` controls. `js/pad.js` the phone. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback.
- `tools/` makes the assets: `land.py` (erosion, rivers, baked sun), `skies.py` (clouds by ray marching), `flames.py` (a small fluid simulation, 64 frames), `leaves.py`, `models.py` and `crew.py` (Blender through `pip install bpy`). Some use helpers from `garuda-squadron/tools`, `lehar-rush/tools` and `vallam-kali/tools`. Run them only to change those assets.

Test hooks: `?level=N` (0 is the red season), `?go`, `?all=1`, `?auto=1` (flies itself), `?stop` with `__to.step(n, dt, draw)`, `?q=0..2`, `?peer=127.0.0.1:9000`. Bump the `?v=` numbers in the imports and `VER` in `js/gfx.js` with every change.

## Credits
- Portraits: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Hands: Apache 2.0 (shared with Monsoon Glide and Leg Day Express).
- Fonts: Big Shoulders Display, Hind: SIL Open Font License (`fonts/`).
