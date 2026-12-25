# Chai Rush

Tilt to pour, shake to mix. Tara (17) takes over her aunt Shanta Maushi's chai stall while her aunt's arm is in plaster, and has to keep up with the whole street, a train platform, a wet hill road and the great Chai Mela, where Mr. Sethi's QuikCup machine is waiting. 12 shifts in 4 places.

**Play:** https://jayantai-dev.github.io/motiongaming/chai-rush/

## How it plays
Customers walk up and order. Pour each glass up to its own line and stop: the ring turns green when you should. Bars above their heads show how long they will wait; three angry people close the stall.
- **Cutting** is half a glass, **full** nearly to the top, **masala** needs a shake after pouring, the **long pour** needs a high kettle to foam.
- Fill a whole order without stopping the stream for a bonus. A streak raises the pay. 10 good glasses in a row start **Kadak mode**: 8 seconds of double pay with a kettle that stops itself.
- The kettle runs low; shake it to brew more. On the hill, wind pushes the stream sideways.
- Up to 3 stars per shift: reach the goal, do the mission, let nobody leave angry. Stars unlock 5 kettles. Endless rush keeps a best score.

## Ways to play
- **Finger**: hold under a glass to pour, slide up to lift the kettle, tap Shake.
- **Mouse or keys**: hold the button and move up to lift; or ← → to pick a glass, Space to pour, ↑ to lift, S to shake.
- **Tilt** (phones, on/off during play): lean to move, tip away from you to pour, shake to mix.
- **Phone as the kettle**: open the game on a laptop or TV, tap *Phone as kettle*, scan the square. Point the phone at a glass, tip it to pour, shake it to mix; it buzzes with every glass (Android; iPhone browsers only allow a light tick).
- **Camera**: lift your hand above your shoulder to pour, shake it side to side to mix. Video never leaves the device.

## How it is built
Static files, no build step. Three.js.
- `js/game.js` one shift: customers, orders, the stream landing, money, streaks. No drawing in it. `js/levels.js` story, shifts, tips, kettles.
- `js/cust.js` people with inverse kinematics: walking, waiting, getting cross, taking the glass and drinking. `js/props.js` kettle, glasses, stream, steam, coins.
- `js/world.js` the places: two path-traced pictures (street and stall), each stretched over its own depth, with live people between them, lit by the same scene. `js/view.js` camera and Tara's arm.
- `js/main.js` screens. `js/input.js` finger, mouse, keys, tilt. `js/pad.js` the phone kettle. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/webcam.js` hand tracking.
- `tools/people.py` builds `models/*.glb` from MakeHuman assets; `tools/places.py` renders `img/*` with Blender Cycles (`pip install bpy`), about 6 minutes a place. Bump `?v=` in the imports after changing a module.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.9`, `?place=mela`, `?endless`, `?stop` with `__cr.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Yatra One, Mukta: SIL Open Font License (`fonts/`).
