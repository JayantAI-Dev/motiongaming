# Paatal

A lost temple under the forest. Ten years ago a village river went dry; Dada went down after it and never came back. Veer follows his chalk arrows, with his sister Tara on the radio and Bakshi's men behind him with dynamite. Four quarters of a golden sun open the last door, and what lies behind it is not gold. 12 levels in 4 places (Root Gate, Drowned Stairs, Furnace, Golden Heart). Names, characters, art and music are original.

## Play
- Run, jump, roll. Hands catch ledges, ropes, vines and lines by themselves.
- Keys: arrows or WASD, Space jumps, Shift rolls, Esc pauses.
- Touch: left thumb runs (or tilt, switched on and off during play: he runs by himself, hold the left side to stop), right thumb jumps and rolls.
- Camera: fists up to run, lean to steer, both hands up to jump, duck to roll, reach up hand after hand to climb, drop the hands to let go of a rope.
- Phone as controller for a big screen: stick, Jump, Roll, or flick the phone up to jump.
- Three hearts. A lit fire heals one and is where you come back. After 4 and 9 deaths the level gets a little gentler.
- Stars: get out, find the hidden gold idol, and the level's own goal. Your best run comes back as a light that runs ahead of you.

## Files
- `js/build.js` the words a level is written in, `js/levels.js` story and levels, `js/rules.js` everything that happens (120 steps a second, no pictures), `js/steer.js` stick to direction.
- `js/shell.js`, `js/world.js`, `js/stone.js`, `js/places.js` turn a level into halls, walls, pools and plants. `js/lights.js` and `light/` the light. `js/gfx.js` the final picture.
- `js/hero.js` Veer, `js/show.js` moving things, chalk arrows and the camera, `js/fx.js` dust and sparks, `js/main.js` screens and play, `js/audio.js` sound and music.
- `js/input.js`, `js/webcam.js`, `js/pad.js`, `js/net.js` ways to control him.

After a change, raise `?v=` on every import and `VER` in `js/gfx.js`. After moving anything in a level, bake its light again: `RAYS=160 python3 tools/bake.py light N` (about 20 seconds each).

## Graphics
Used: light path traced ahead of time into a grid of air (colour, direction, sun and torch parts), live sun shadows in two distances, marched hazy light beams, screen-space reflections in water, contact shadows (SSAO), eyes that adjust to dark halls, glowing lava, waterfalls, bloom and film tone. Not used: FFT ocean, clouds and live ray tracing, which a temple indoors does not need.

## Checks
- `node tools/sim.mjs all 3` a perfect robot, `node tools/human.mjs all 5 .4` a player who reacts late and misjudges, `node tools/idols.mjs` can every idol be reached and left again.
- Page: `?stop` stops the loop (`__pt.frame(dt)` steps it), `?fixres`, `?q=0..2`, `?level=N`, `?all=1` opens everything, `?auto` plays by itself, `?tips` shows hints again, `?peer=host:port` and `?code=ABCD` for a local PeerJS server.

## Credits
Models from Sketchfab: Guardian Lion (artsmia, CC0), Ancient Singha Stone Statue (Sakchai.Sompila), Elephant statue (Anthony.Ackermans), Column base, Gujurat, Western India (nebulousflynn), Mini sphinx lion and Big Boulder (3dhdscan), Medium sized Rock for Game Engines (ChrisRE), Set of 4 Concrete rubble chunks (matousekfoto), Tree Stump with big Roots (RodoxDE), Hindu Temple Bell (rushat_saiyush), all CC BY 4.0, simplified and recoloured. Stone textures: MatSynth (CC0). People: MakeHuman (CC0). Sounds: Freesound through FSD50K (CC0). Fonts: Amita, Hind (SIL Open Font License, `fonts/`).
