# Vallam Kali

A Kerala snake boat race. Ammu (15) stands at the stern of Ponnan, an old village boat that Varkey wants to buy for his resort. Her grandfather, Appooppan, coaches her through twelve races in four waters: the village canal at dawn, the monsoon paddies, a temple night with a thousand lamps, and the Golden Oar final on the great lake.

**Play:** https://jayantai-dev.github.io/motiongaming/vallam-kali/

## How a race works
- A ring closes on the oar with every drum beat. Row at the moment it closes. Perfect strokes drive the boat; early strokes clash; the drum gets quicker towards the finish.
- Steer for lotus flowers, fast currents and floating lamps. Keep away from water hyacinth and other boats' oars. Following a rival's wake gives a small pull.
- Steering swings the nose first; the hull follows where the nose points and keeps turning a little after you let go.
- Boosters on banana-leaf rafts: kanji pot (speed), coconut oil (weed cannot hold you), golden drum (good strokes count as perfect), conch (soaks the boat ahead). Rivals take them too.
- Row through marigold gates, dodge ferry canoes, land six of eight in a drum roll, and take the crew's dares, short missions called out during the race.
- Shells from all of this buy upgrades in the boat shed.
- Good strokes fill the gold bar. When it is full, shout **Aarppo!** and the crew answers **Irro!** and rows harder for five seconds.
- Three stars for each race: finish first, do the mission, keep the crew in time (80% or better). Stars unlock five oars.

## Ways to play
- **Fingers**: left thumb steers, tap the right side to row. **Tilt** (on/off during play): lean the phone to steer, tap anywhere to row.
- **Keyboard**: Space rows, arrows steer, Enter shouts.
- **Phone as an oar**: open the game on a laptop or TV, tap *Row with friends*, scan the square. Up to four phones row in the same boat. Each phone judges its own pull and buzzes by itself, so the buzz does not wait for the network; the boat moves by the crew's average.
- **Camera**: pull both hands down to row, lean to steer, throw both hands up for Aarppo. Video never leaves the device.

## How it is built
Static files, no build step. Three.js.
- `js/race.js` the race: beat, judging, rivals, missions, things on the water. `js/boosts.js` boosters, gates and ferries. `js/levels.js` places, boats, story, upgrades.
- `js/gfx.js` HDR drawing, fog, colour. `js/water.js` a mirror, a live wave and foam simulation, and the river's colour. `js/land.js` banks, palms, houses, stands, lamps.
- `js/boat.js` the boats, `js/crowd.js` rowers and spectators (baked animation, drawn in one go), `js/person.js` Ammu, with inverse kinematics.
- `js/audio.js` drums, song and shouts, all made in code. `js/main.js` screens and cameras. `js/pad.js` the phone oar. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback.
- `tools/` makes the assets: `people.py` and `crowd.py` (MakeHuman data), `plants.py` (Blender Cycles, `pip install bpy`), `skies.py`. They only need to run again if you change people, plants or skies.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.95`, `?stop` with `__vk.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Baloo Chettan 2, Manjari: SIL Open Font License (`fonts/OFL.txt`).
