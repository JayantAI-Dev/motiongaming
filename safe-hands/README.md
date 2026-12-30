# Safe Hands

A goalkeeper game. Lia Fernandes (15) of Mango Lane XI in Goa is the last one to say "not me", so she goes in goal. Her grandfather, Avô Tino, dived too early on the last kick of the 1988 final. It rains all through the Monsoon Cup, so every match is settled by penalties. 12 shootouts on 4 grounds, up to the same last kick.

**Play:** https://jayantai-dev.github.io/motiongaming/safe-hands/

## Ways to play
- **Touch**: swipe towards the ball to dive. A long swipe is a full stretch, a short one is a step. Too early and you are on the ground when a chip floats past, too late and it is in the net.
- **Mouse or arrow keys**: the gloves follow, but they need time to get there.
- **Tilt** (phones, on/off during play): lean the phone to dive, tip it for high and low. Swipes still work.
- **Phone as gloves**: open the game on a laptop or TV, tap *Phone as gloves*, scan the square. Hold the phone at your chest and lean. It buzzes when you save (Android; iPhone browsers have no vibration).
- **Camera**: your two empty hands are the two gloves. Video never leaves the device.

Clean saves are held: she closes both gloves on the ball, pulls it in, lands and gets up with it. Before the kick, mouse, tilt, phone and camera move her on her feet; the full dive opens as the boot meets the ball.

**Reading a kick:** hips turn to the chosen corner during the run-up, eyes may lie. Trail colours: teal curls, orange is power, purple wobbles, yellow is a chip. Saves fill Focus; when it is full the next kick is in slow motion. Parried balls can be kicked again.

**Modes:** Story (stars: survive, mission, let in one fewer than allowed; stars unlock gloves), Endless (3 lives, shots get quicker), Shootout duel (save one, shoot one, against the computer or a friend on their own device; each side judges its own saves).

## How it is built
Static files, no build step. Three.js.
- `js/game.js` kicks, ball flight, hands, saves, rebounds, replays, duels. `js/levels.js` places, story, difficulty, gloves.
- `js/athlete.js` people with inverse kinematics: run-up and kick, moods. `js/keeper.js` the keeper's body: footwork, crouch and push-off, landing, hugging the ball, getting up. `js/view.js` cameras, your gloves, ball, trails. `js/world.js` grounds: a path-traced picture stretched over its own depth, with a live goal, net and people lit by the same scene.
- `js/input.js` touch, mouse, keys, tilt. `js/pad.js` the phone gloves. `js/webcam.js` two hands on camera. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/main.js` screens.
- `tools/people.py` builds `models/*.glb` (uses `../smash-adda/tools/humans.py` and MakeHuman assets); `tools/places.py` renders `img/*` with Blender Cycles (`pip install bpy`). They only need to run again to change people or grounds.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?place=cup`, `?stop` with `__sh.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Bungee, Figtree (`fonts/`), Teko for shirt numbers (`tools/`): SIL Open Font License.
