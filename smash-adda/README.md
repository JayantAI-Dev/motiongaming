# Smash Adda

Table tennis with real spin. Mishti (14) plays for Mitali Sangha, an old club in Shyambazar, Kolkata. A builder wants to pull it down; if she wins the City Cup, it stays. 12 matches in 4 places, up to a robot that has never lost a rally.

**Play:** https://jayantai-dev.github.io/motiongaming/smash-adda/

## Ways to play
- **Touch**: Mishti runs to the ball by herself. Swipe anywhere just as the ball reaches the paddle; the swipe sets aim, power and spin. Early goes wide, late goes in the net, no swipe is a miss, and the timing window shrinks level by level. A tap is a soft shot.
- **Mouse**: move the paddle, flick through the ball to hit. Up = topspin, across = sidespin, down = chop.
- **Tilt** (phones, on/off during play): lean the phone to move, flick to hit.
- **Phone as the paddle**: open the game on a laptop or TV, tap *Phone as paddle*, scan the square. Point the top of the phone left or right to move, swing it to hit; it buzzes when you hit. Without a swing the ball is missed. The phone judges its own timing, so the buzz does not wait for the network.
- **Camera**: stand in front of a webcam and play with an empty hand. Video never leaves the device.
- **Play a friend**: each on their own phone or laptop, joined by a link or a 4-letter code.

Each rally starts 25% quicker than the base speed and gains 3% with every hit, up to 60%. Trail colours show the spin: orange top, blue back, purple side. A yellow glow means a high ball you can smash. Perfect hits fill the Josh bar for a Bijli smash. Each match gives up to 3 stars: win, mission, win by 3 points. Stars unlock paddles.

## How it is built
Static files, no build step. Three.js.
- `js/physics.js` ball flight (drag, Magnus lift), bounce with spin, shot solver. `js/game.js` rules, shots, rivals, missions, online sync.
- `js/person.js` people with inverse kinematics, so the racket meets the ball. `js/robot.js` Astra-9.
- `js/world.js` the places: a path-traced picture stretched over its own depth, with a live table, net and people lit by the same scene.
- `js/view.js` camera, your arm, ball, trails. `js/main.js` screens. `js/pad.js` the phone paddle. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback.
- `tools/humans.py` builds `models/*.glb` from MakeHuman assets; `tools/places.py` renders `img/*` with Blender Cycles (`pip install bpy`). They only need to run again if you change people or places.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.9`, `?stop` with `__sa.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Erica One, Bricolage Grotesque: SIL Open Font License (`fonts/OFL.txt`).
