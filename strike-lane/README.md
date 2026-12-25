# Strike Lane

Ten-pin bowling after midnight. Juhi mops the floor at Appu's little alley, Strike Lane. The first time she plays, a ball ends up in Roy's trophy car. The deal: win the Midnight League, or polish his shoes for a year. 12 nights in 4 alleys, from Appu's place to the live final at Roy Arena.

**Play:** https://jayantai-dev.github.io/motiongaming/strike-lane/

## Ways to play
- **Touch**: pull the ball down to swing back (she walks and swings with your finger), then flick up. Flick speed is ball speed, the slant is the aim, a curl at the end is hook. Slide sideways first to move her.
- **Mouse** works the same. **Keys**: arrows move and aim, A and D set the hook, hold Space for power.
- **Tilt** (phones, on/off during play): lean to move, flick to throw.
- **Phone as the ball**: open the game on a laptop or TV, tap *Phone as the ball*, scan the square. Hold the phone firmly, swing your arm like a bowler, twist your wrist for hook. Nothing moves unless you swing.
- **Camera**: swing your empty arm back, then up. Video never leaves the device.
- **Friends**: up to 4 around one screen (each can use their own phone as the ball), or a friend on their own device with a link.

**Modes:** Story (stars: win, mission, score), Ten frames (your best is kept), friends over 3, 5 or 10 frames. Stars unlock balls that really differ in weight, speed and hook. Bumpers can be switched on in the pause menu.

**Reading a lane:** every alley is oiled differently. The ball slides on the oil, then bites. Aim a little beside the front pin, not at it.

## How it is built
Static files, no build step. Three.js for drawing, Rapier for physics.
- `js/physics.js` ball, pins, gutters and oil: pins have the size, weight and balance of real ones, 240 steps a second, the same throw always gives the same result. `js/game.js` turns, rivals, the four kinds of night. `js/score.js` scoring. `js/levels.js` places, story, balls.
- `js/bowler.js` people with inverse kinematics; `bowl(t)` is the whole approach and throw as a function of time, so your hand can play it back and forth. `js/view.js` cameras. `js/world.js` the alley, lane mirror, pin machine, score screens. `js/gfx.js` renderer.
- `js/input.js` touch, mouse, keys, tilt. `js/pad.js` the phone ball. `js/webcam.js` camera arm. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/main.js` screens.
- `tools/places.py` models the alleys and bakes their light with Blender Cycles (`pip install bpy pyoidn`), `tools/textures.py` paints the textures, `tools/people.py` builds the bowlers (uses `../smash-adda/tools/humans.py`). They only need to run again to change people or alleys.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?place=arena`, `?q=0..2`, `?stop` with `__sl.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. Rapier (Dimforge): Apache 2.0, `vendor/RAPIER-LICENSE`. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Shrikhand, Hanken Grotesk: SIL Open Font License (`fonts/`).
