# Bandar Bazaar

A fruit-slicing juice game set in Jaipur. Tara runs Nani's juice cart in Johari Bazaar. Maharaja Moti's monkeys throw the fruit; Tara slices it with Nani's brass knife, Chamki, and the juice flies into the customers' glasses.

- Every place is at night: the fruit glows, the city is lit by bulbs, lanterns and diyas.
- Flies, bees, beetles and rotten fruit come in between the fruit. Cutting one costs one of your 2 hearts. A missed fruit only breaks your streak.
- A countdown runs every day: combos add seconds and every served glass adds 4. Six clean cuts in a row raise the multiplier (up to x4). Now and then a fruit rain pours good fruit only.
- 12 days on a road map (Johari Bazaar night market, Galta Ji, Nahargarh Fort, the Teej mela), each with an order goal, a mission and a third star for not losing a heart. Moti is the boss of day 12.
- Mela Marathon: one minute on the clock, kept alive by serving glasses; best score saved.
- Hands: mouse or fingers, phone tilt (on/off during play), both hands on a webcam (MediaPipe Pose, loaded from `leg-day-express/vendor/mediapipe/`), or a big screen (`#screen`) with up to 4 phones (`#join-CODE`) swung like swords. Phones buzz on each cut.

Files: `js/fruit.js` (fruit, skins, stencil-capped cut faces), `js/fx.js` (juice, knife trails, seeds, bees, knives), `js/monkey.js`, `js/world.js` (places, cart, jars), `js/game.js`, `js/levels.js`, `js/main.js`, `js/input.js`, `js/camera.js`, `js/net.js` + `js/relay.js` (PeerJS with an MQTT fallback).

Test hooks: `?stop` (step by hand with `__bb.step(n, dt)`), `?level=N&go`, `?endless`, `?all=1`, `?q=0|1|2`, `?peer=127.0.0.1:9000`, `?relay=ws://…`. Set `__bb.game.G.auto = true` for an autopilot knife.
