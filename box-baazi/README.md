# Box Baazi

Box cricket at 2 am. Night Shift, a team of office workers, plays on the roof of their building after work. The boss wants a car park there. If they win the 2 AM Cup, the turf stays. 12 matches on 4 floodlit turfs: Office Roof, Under the Metro, Society Turf in the rain, and Purana Shahar for the final.

**Play:** https://jayantai-dev.github.io/motiongaming/box-baazi/

## The rules of the box
- The turf is wrapped in nets. The ball stays live off a net, but a catch off the net is not out.
- Far net along the ground is 4, on the full is 6. The glowing DHAMAKA board pays 8 and moves every over.
- 3 wickets end an innings.
- **Josh** fills as you play well. When it is full, your next hit or ball is special.
- You decide the runs. If the throw beats you to the crease, somebody is run out. Leave the crease and miss, and you are stumped.
- The first ball of every over is a magic ball: runs count double, and a wicket also costs 5 runs.
- After a wicket the batting side chooses who comes in. Each player is good at one thing (`TRAIT` and `SKILL` in `js/levels.js`).
- You also choose who bowls each over: Pace, Swing, Spin, Accurate or Disguise (`BOWL` and `BSKILL` in `js/levels.js`). Nobody bowls two in a row.
- **My player**: make your own player on the home screen (8 faces, skin, hair, shirt, name, number, words, batting and bowling skill). They open the batting for Night Shift and Sameer sits out. Saved on the device only (`js/me.js`).
- Some close catches turn into an argument. Check a phone video, shout them down, or bowl it again.

## Ways to play
- On a phone every match and the camera school are played sideways (`want()` in `js/main.js`); the page asks for a turn.
- **Touch**: pick Ground or Lofted, swipe where you want to hit as the ball arrives. Slide a finger before the ball comes, or press ◀ ▶, to move the batter; the feet pick front or back by themselves. RUN and BACK run between the wickets. To bowl, drag the ring and hold the button: the meter runs from spin to fast and back until you let go.
- **Keys**: arrows pick direction and height, W A S D move the batter, Space swings, Shift + Space hits big, R runs, B turns back. Bowling: arrows move the ring, hold Space and let go.
- **Tilt** (phones, on/off during play): lean the phone to move the batter, tip it for front and back foot, swipe or tap to hit. When bowling, tilt moves the ring.
- **Phone as the bat**: open the game on a laptop or TV and scan the square. Swing left, straight or right and the ball goes that way; swing upwards to loft it. A backlift is not taken for a shot. The phone buzzes when bat meets ball. Nothing plays by itself. To bowl, tap where the ball should land and press Spin, Swing or Fast (or hold it and swing your arm over). The batter's feet move by themselves.
- **Friends with a phone each**: one big screen, every phone is its own player (`js/seats.js`). The batter's phone shows only batting, the bowler's only bowling, and the landing spot stays secret until the ball is bowled. Phones on the same team take turns, one over each. A phone that drops out comes back as the same player.
- **Camera**: the bat is wherever your hands are, in the game and drawn in the camera picture, and arrows at its edges show leg side, straight and off side. Batting, stand like a batter with your hands together and swing where the ball should go, upwards to loft it; the hit starts with the first movement of the swing and its direction is read until bat meets ball. Step sideways before the ball to move. The batters run by themselves in this mode. Bowling, one raised open hand places the ring, closing the fist or snapping the fingers locks it, and the other arm bowls: a faster arm is a faster ball. On the game's questions, point at a card and snap to choose it. Video never leaves the device.

Commentary in Hindi or English, or off, on the home screen and in the pause menu.

**Modes:** Story (stars: win, mission, class), Vs match (computer, friend on this screen, friend on their own device), Tournament. The toss is a bat flip: Pahaad or Maidaan.

## How it is built
Static files, no build step. Three.js for drawing.
- `js/match.js` the match: bowling, batting, nets, fielding, running, arguments, scenes, cameras. `js/levels.js` cast, teams, turfs, the 12 matches.
- `js/player.js` people with inverse kinematics. `js/kit.js` shirts. `js/props.js` bat, stumps. `js/world.js` the four turfs. `js/fx.js`, `js/gfx.js` effects and renderer.
- `js/scenery.js` the surroundings: one panorama per turf (`img/<place>.webp`, `-s` for phones), rendered in Blender by `tools/places.py` and graded by `tools/develop.py`. It also lights the players and the wet turf.
- `js/physics.js` stumps and bails, thrown about by Jolt Physics (left out in camera mode on phones, to save memory). `js/effects.js` draws the Effekseer effects in `fx/`.
- `setField()`, `learn()` and `readBall()` in `js/match.js`: the captain moves the field after two shots the same way, bowls at your weaker side, and the computer's batters expect a ball you repeat. They only use what they have seen.
- `tools/wear.mjs` makes the worn turf (`img/wear.webp`), `tools/shrink.mjs` packs the player models.
- `js/replay.js` records each ball and shows sixes, fours and wickets again in slow motion.
- `js/main.js` screens and controls. `js/pad.js` the phone bat. `js/motion.js` reads a swing: which way the tip of the phone travels at its fastest moment, compared with the way the player faces. `js/webcam.js` camera (`vendor/pose_landmarker_full.task` is Google's MediaPipe body model, Apache 2.0; slow computers fall back to the small one). `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/audio.js` one-off sounds, `js/commentary.js` the lines the commentator says; there is no background noise.
- Online, the bowler's device decides the delivery and the batter's device decides the result, so both screens always agree.
- `js/school.js` the camera school (Learn camera play): films, then practice with a coach. Lesson texts are `LESSONS` in `js/commentary.js`, voices `snd/<hi|en>/t_*.mp3`. Films (`vid/`) are shot in the game itself: `tools/lessons.html`, run by `node tools/lessons.mjs <address> vid [film ...]`.
- `tools/crowd.py` mixes the crowd's cheers (`snd/crowd/`) that greet every six, four and wicket.
- `tools/people.py` builds the 12 players and the 8 faces for My player, `tools/pack.py` shrinks them. Only needed to change people.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?place=rain`, `?q=0..2`, `?stop` with `__bb.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Crowd cheers (`snd/crowd/`): real crowds from [Freesound](https://freesound.org), all public domain (CC0), taken from the FSD50K collection: sounds 139971, 264377, 333404, 333421, 346685, 346689, 353185, 365132, 397434, 400587, 403057, 430046. Mixed by `tools/crowd.py`.
- Commentary clips (`snd/`): made with [Chatterbox Multilingual](https://github.com/resemble-ai/chatterbox) (MIT) by `tools/say.py`.
- [Jolt Physics](https://github.com/jrouwe/JoltPhysics), [meshoptimizer](https://github.com/zeux/meshoptimizer), [Effekseer](https://github.com/effekseer/Effekseer): MIT (`vendor/*-LICENSE`). Effects in `fx/`: CC0 samples from Effekseer.
- [Material Maker](https://github.com/RodZill4/material-maker) (paving) and [FastNoise Lite](https://github.com/Auburn/FastNoiseLite) (worn turf): MIT, used only to make the pictures.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Bungee, Teko, Hind: SIL Open Font License (`fonts/`).
- All teams, people and advertisers in the game are made up.
