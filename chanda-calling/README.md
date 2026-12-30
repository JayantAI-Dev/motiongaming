# Chanda Calling

A moon mission in the browser. Nani's little robot Chikoo was lost on the Moon 31 years ago; last night he called her kitchen radio. Aaru and Tashi go to find him: 12 missions in 4 places, each with three stars, plus an endless Supply Run.

- **Lander:** little fuel, moon gravity, keep the falling number green, land in the ring, dock with the ship.
- **Rover:** auto-drives on touch, tilt, phone and camera. Jump craters, hop on jets, watch the battery. Emergencies: falling rocks (red rings), sun storms (hide in rock shadows), a canyon falling in, a leaking suit, a dark cave.
- **Controls:** thumbs, a tilt on/off button, keys (arrows, Space, Shift), webcam (steering-wheel fists or leaning, one hand up = engine or boost, both = hop), or a phone as the controls for a big screen. A second phone can work the engine.
- Crystals buy parts in the workshop, stars unlock paint.

## Files

- `js/levels.js` places, missions, story, prices. `js/sim.js` all rules, no pictures (also the computer player used for tests). `js/land.js` builds the terrain, baked sun shadows and bounced light in about a second. `js/ground.js` draws it (nested grids, moon dust, wheel tracks, rocks, light shafts). `js/gfx.js` renderer, sky, Earth, final picture. `js/models.js` baked models and people. `js/show.js` turns the rules into pictures, and the cameras. `js/fx.js` dust and sparks. `js/audio.js` all sound. `js/main.js` screens. `js/input.js`, `js/motion.js`, `js/webcam.js`, `js/pad.js`, `js/net.js`, `js/relay.js` controls.
- `tools/models.py` (Blender, models), `tools/faces.py` (portraits), `tools/pictures.py` (textures).
- Raise `?v=` on every import and `VER` in `js/gfx.js` when anything changes.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?q=0..2`, `?stop` with `__cc.step(n)` and `__cc.skim(f)`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

Three.js, PeerJS, qrcode-generator: MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express). Fonts Krona One and Hind: SIL Open Font License. Earth picture: NASA Blue Marble. People made from MakeHuman data (CC0). Everything else was made for this game.
