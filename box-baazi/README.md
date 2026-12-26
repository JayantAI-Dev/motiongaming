# Box Baazi

Box cricket at 2 am. Night Shift, a team of office workers, plays on the roof of their building after work. The boss wants a car park there. If they win the 2 AM Cup, the turf stays. 12 matches on 4 floodlit turfs: Office Roof, Under the Metro, Society Turf in the rain, and Purana Shahar for the final.

**Play:** https://jayantai-dev.github.io/motiongaming/box-baazi/

## The rules of the box
- The turf is wrapped in nets. The ball stays live off a net, and a fielder can catch it off the net.
- Far net along the ground is 4, on the full is 6. The glowing DHAMAKA board pays 8 and moves every over.
- 3 wickets end an innings.
- **Josh** fills as you play well. When it is full, your next hit or ball is special.
- Some close catches turn into an argument. Check a phone video, shout them down, or bowl it again.

## Ways to play
- **Touch**: pick Ground or Lofted, swipe where you want to hit as the ball arrives. To bowl, drag the ring and hold the button: a short hold is spin, a long one is fast.
- **Keys**: arrows pick direction and height, A and D move the batter, Space swings, Shift + Space hits big. Bowling: arrows move the ring, hold Space and let go.
- **Tilt** (phones, on/off during play): swing the phone.
- **Phone as the bat**: open the game on a laptop or TV and scan the square. The phone buzzes when bat meets ball. Nothing plays by itself.
- **Camera**: swing empty hands. Video never leaves the device.

**Modes:** Story (stars: win, mission, class), Vs match (computer, friend on this screen, friend on their own device), Tournament. The toss is a bat flip: Pahaad or Maidaan.

## How it is built
Static files, no build step. Three.js for drawing.
- `js/match.js` the match: bowling, batting, nets, fielding, running, arguments, scenes, cameras. `js/levels.js` cast, teams, turfs, the 12 matches.
- `js/player.js` people with inverse kinematics. `js/kit.js` shirts. `js/props.js` bat, stumps. `js/world.js` the four turfs. `js/fx.js`, `js/gfx.js` effects and renderer.
- `js/main.js` screens and controls. `js/pad.js` the phone bat. `js/webcam.js` camera. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/audio.js` one-off sounds and commentary; there is no background noise.
- Online, the bowler's device decides the delivery and the batter's device decides the result, so both screens always agree.
- `tools/people.py` builds the 12 players, `tools/pack.py` shrinks them. Only needed to change people.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?place=rain`, `?q=0..2`, `?stop` with `__bb.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Bungee, Teko, Hind: SIL Open Font License (`fonts/`).
- All teams, people and advertisers in the game are made up.
