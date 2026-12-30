# Garuda Squadron

Jet dogfights where your phone is the flight stick. Somebody stole the monsoon. Tara (19) takes an old jet out of a hangar that has been closed for ten years, with Jojo on her wing and Wing Commander Rao on the radio, and goes to get it back from the Sarpa Company. Twelve missions in four skies: the Himadri Range at first light, the Neel Islands at noon, the Lal Canyons before dark, and midnight above the Monsoon Wall.

**Play:** https://jayantai-dev.github.io/motiongaming/garuda-squadron/

## How a fight works
- The jet banks first and turns after, and pulls tighter when you pull up in a bank.
- **Guns** never run out: hold SHOOT, Space or the left mouse button. On a phone the right side of the sky fires too. Aim at the small gold ring ahead of the target, not at the target.
- **Missiles** need a lock: keep the target in the big circle until the box turns red.
- **Roll** when the word ROLL appears. Late is best: a perfect dodge slows time and fills the wing gauge.
- **Turn** flips the jet round. **Boost** and **brake** decide who sits behind whom.
- Hits, rings and dodges fill sixteen feathers under the jet. When all are gold, **Garuda Strike** sends a flight of golden missiles.
- Rings appear for repairs, missiles and the wing gauge.
- Bosses: Cobra, the rival ace who has a trick when you follow too close; Kaliya, a ship with five heads; Ajgar, a snake that flies and breaks ring by ring; Takshak, a flying fortress with guns, engines and a heart.
- Three stars for each mission: finish it, do the extra task, come home with half your armour. Stars unlock five jets; feathers buy upgrades in the hangar. Losing a mission makes the next try a little easier.
- **Endless patrol**: waves until you fall.

## Ways to play
- **Phone alone**: left thumb flies, or switch **Tilt** on (it can be switched during play).
- **Phone as the stick**: open the game on a laptop or TV, tap *Phone as the stick*, scan the square. Lean to bank, pull back to climb. A second phone becomes the gunner in the same jet, with a sight of its own.
- **Keyboard**: arrows fly, Space guns, F missile, E and Q roll, Shift boost, X brake, C turn round, G Garuda Strike. **Mouse**: move to fly, left button guns, right button missile.
- **Camera**: right palm flat like a jet; roll the wrist to bank, tip the fingers up to climb. The other hand fires: fist for guns, open palm for a missile. Video never leaves the device.

## How it is built
Static files, no build step. Three.js.
- `js/fight.js` flight, weapons, enemy pilots, bosses. `js/levels.js` places, people, jets, missions (each mission is a small script).
- `js/gfx.js` HDR drawing, sky, haze, colour. `js/land.js` 16 km of ground and sea from a height map, finer near the camera. `js/clouds.js` clouds lit by the sun. `js/fx.js` fire, smoke, sparks, trails, tracers. `js/craft.js` models and paint.
- `js/main.js` screens, map, cameras, heads-up display. `js/audio.js` music and sounds, all made in code: a film score with drums, bass, strings and a horn, no looping noise and no plucked strings. `js/input.js`, `js/motion.js`, `js/palm.js` controls. `js/pad.js` the phone stick. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback.
- `tools/` makes the assets: `land.py` (ground, rivers, baked sun), `skies.py`, `puffs.py` (clouds and explosions), `models.py` (jets and bosses, Blender through `pip install bpy`), `crew.py` (portraits). They only need to run again if you change those pictures or models.

Test hooks: `?level=N` (0 is patrol), `?go`, `?all=1`, `?auto=1` (flies itself; `.35` flies like a beginner), `?stop` with `__gs.step(n)`, `?q=0..2`, `?peer=127.0.0.1:9000`. Bump the `?v=` numbers in the imports with every change.

## Credits
- Portraits: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Hands: Apache 2.0 (shared with Monsoon Glide).
- Fonts: Rajdhani, Saira Semi Condensed: SIL Open Font License (`fonts/`).
