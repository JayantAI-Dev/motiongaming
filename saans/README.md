# Saans

One breath. One bullet. Revati Negi, the best shot the mountain regiment ever had, lies in one place with one rifle while Dr. Nafisa, the only witness against Seth Mahipal, crosses a snow pass, a storm harbour, an old city on Diwali night and a dam in the fog on her way to the court. Dorje reads the ground on the radio. Somewhere on the other side, a marksman called Parchhai is looking back. 12 missions with a story and stars.

## Play
- **Mouse and keys**: move to aim, hold the right button for the scope, left button fires, Space ducks, R reloads.
- **Touch**: drag to aim, Look, Fire, Duck, Reload. Tilt aiming can be switched on and off during play.
- **Phone as the scope**: the game runs on a laptop or TV, the phone points. Hold to look, Fire, Duck, Reload, and the same tilt switch.
- Looking through the scope is holding your breath: the picture is still for a few seconds, then it shakes. Let go to breathe.
- A shot is loud. The strip on top shows the next train, thunder, fireworks or siren: fire inside it and nobody hears. Otherwise the others wake up.
- A body in sight of a friend is found. Take the man nobody is looking at first.
- Wind pushes the bullet and a walking man moves on while it flies. **Guided** shows where the bullet will land; **Marksman** leaves that to you.
- A light on the far side is a scope looking at you. Duck, or be faster.
- A failed step starts again from that step.
- Stars: finish the mission, and the two tasks on its card.

## Files
- `js/hunt.js` the rules, without pictures. `js/levels.js` missions, people, lines and balance. `js/places.js` the four places, built from code.
- `js/show.js` turns the rules into pictures. `js/geo.js` building parts, `js/world.js` ground, trees, water and vehicles, `js/people.js` poses and walking, `js/rifle.js` the rifle and hands, `js/fx.js` smoke, sparks, snow and fireworks, `js/gfx.js` materials, light, air and the final picture.
- `js/main.js` screens, mission road, HUD. `js/input.js`, `js/pad.js`, `js/motion.js`, `js/net.js`, `js/relay.js` controls and the phone link. `js/audio.js` sound.
- `tools/voice.py` records the radio lines, `tools/sounds.py` makes the music and the extra sounds.

After a change raise `?v=` on every import and `VER` in `js/gfx.js`.

## Tests
- `node tools/sim.mjs .5 6` lets a robot of middling skill play every mission six times without pictures (`HARD=1` for Marksman, a third number for one mission).
- Page: `?stop` (no loop, then `G.tick(dt)`), `?fixres`, `?q=0..2`, `?all` opens everything, `?auto=.8` robot player, `?seed=N`, `?tips`, `?code=ABCD`, `?peer=127.0.0.1:9000`. `G.go(5)` starts mission 5.

## Credits
three.js, PeerJS, qrcode-generator (MIT), Rozha One and Alegreya Sans (OFL, `fonts/`), MakeHuman people and arms (CC0), photo scans from ambientCG and others through MatSynth (CC0), recordings from Freesound through FSD50K (CC0, ids in `../jaanbaaz/tools/sounds.py` and `../hotel-savera/tools/sounds.py`). The voices are a computer voice (Qwen3-TTS, Apache 2.0) that imitates no real person.
