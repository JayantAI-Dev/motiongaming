# Midnight Juice Truck

Kiki (12) and her grandfather Nanu run Chaand Juice Co., a teal truck that opens only after dark and follows the night festivals across India. Nanu tosses fruit high from the truck; Kiki slices it in the air and the juice flies into the glass. Don Bhinbhin, the mosquito king, and his gang want every glass. (This game was Bandar Bazaar; `../bandar-bazaar/` redirects here.)

- 12 nights on a road map: Mumbai (Marine Drive), Varanasi (Dev Deepawali), Jaipur (Sankranti rooftops), Kolkata (Durga Puja). Each night: fill N glasses before the clock runs out, a mission, and a third star for not losing a heart. The last night of each city wins a truck sticker. Don Bhinbhin is the boss of night 12: slice his glowing belly when he dives.
- Rules: 2 hearts. Anything with a red ring (mosquito, fly, bee, beetle, rotten mango) spoils the glass and costs a heart. A full glass adds 3 seconds; combos add seconds; Perfect slices (through the middle) give extra juice; a streak raises the multiplier to x4. Fruit rain now and then.
- Power fruits (coloured ring): zapper racket (fries every bug on screen, then your knife zaps bugs for 5 s), jamun (slow motion), golden mango (double juice and points), green mirchi (wide fire knife).
- Night Shift: endless, one minute on the clock, best score saved.
- Hands: mouse or fingers, phone tilt (on/off during play), both hands on a webcam (MediaPipe Pose, loaded from `leg-day-express/vendor/mediapipe/`), or a big screen (`#screen`) with up to 4 phones (`#join-CODE`) swung like swords. Phones buzz on each cut.

Files: `js/world.js` (the painted city panoramas, water, lanterns, fireworks, the truck awning), `js/fruit.js` (fruit, bugs, stencil-capped cut faces), `js/don.js` (the boss), `js/fx.js` (juice, knife trails, seeds, bees, lightning, knives), `js/game.js`, `js/levels.js`, `js/main.js`, `js/input.js`, `js/camera.js`, `js/net.js` + `js/relay.js` (PeerJS with an MQTT fallback).

Test hooks: `?stop` (step by hand with `__bb.step(n, dt)`), `?level=N&go`, `?endless`, `?all=1`, `?q=0|1|2`, `?peer=127.0.0.1:9000`, `?relay=ws://…`. Set `__bb.game.G.auto = true` for an autopilot knife.
