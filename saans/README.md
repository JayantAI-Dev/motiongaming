# Saans

One breath. One bullet. Revati Negi, the best shot the mountain regiment ever had, lies in one place with one rifle while Dr. Nafisa, the only witness against Seth Mahipal, crosses a snow pass, a storm harbour, an old city on Diwali night and a dam in the fog on her way to the court. Dorje reads the ground on the radio. Somewhere on the other side, a marksman called Parchhai is looking back. 12 missions with a story and stars.

Home again, Revati has a whole valley to win back: Zorang, 800 metres of village, forest, river, lake, station, mast and fort, open from the first step. 8 missions with a story and stars, and a free walk with seven camps. The 12 earlier missions, each fought from one spot, are under **Long shots**.

## Play in the valley
- **Mouse and keys**: WASD walks, Shift runs (and holds the breath in the glass), Space jumps and vaults, C low, Z flat, E uses, right button or Q for the glass, wheel zooms in the glass and changes guns outside it, 1 to 6 or T change guns (the bar at the lower right shows them), G throws, V uses the knife, left button fires, R reloads, M opens the map. In the glass, [ and ] set the distance the sight is made for.
- **Weapons** opens the workbench: six guns, their pieces, what you throw (grenade, smoke or decoy), and three sets to save. Pieces come from missions, stars and six cases hidden in the valley.
- **Touch**: left thumb walks (push far to run), right thumb looks round, buttons for Look, Fire, Low, Reload and Use. Tilt aiming can be switched on and off during play.
- **Phone as the controller**: a stick to walk, point the phone to look round (point far to one side to keep turning), the same tilt switch.
- Long grass hides who is low. Running is heard, shots are heard far away, and the train covers both. The arcs round the middle show who is noticing you.

## Play the long shots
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
- `js/vale.js` the ground, buildings, paths and sight lines of the valley, `js/roam.js` its rules, `js/trail.js` its missions and lines, all without pictures. `js/land.js` draws the land, grass, trees and water, `js/walk.js` the walk through it, `js/chart.js` the map, `js/valley.js` its screens and HUD.
- `js/show.js` turns the rules into pictures. `js/geo.js` building parts, `js/world.js` ground, trees, water and vehicles, `js/people.js` poses and walking, `js/rifle.js` the rifle and hands, `js/fx.js` smoke, sparks, snow and fireworks, `js/gfx.js` materials, light, air and the final picture.
- `js/main.js` screens, mission road, HUD. `js/input.js`, `js/pad.js`, `js/motion.js`, `js/net.js`, `js/relay.js` controls and the phone link. `js/audio.js` sound.
- `tools/voice.py` records the radio lines, `tools/sounds.py` makes the music and the extra sounds.

After a change raise `?v=` on every import and `VER` in `js/gfx.js`.

## Tests
- `node tools/sim.mjs .5 6` lets a robot of middling skill play every mission six times without pictures (`HARD=1` for Marksman, a third number for one mission).
- `node tools/crowd.mjs` checks that people, cars and the player stay out of each other, `node tools/take.mjs` that every gun in the valley can be reached and taken.
- `node tools/steps.mjs 60` watches every step people take: nobody stands on walls, goes through them, floats, slides sideways or spins (a second number for one mission).
- `node tools/roam.mjs .7 2` does the same for the valley (a third number for one mission, 0 is the free walk).
- Page: `?stop` (no loop, then `G.tick(dt)`), `?fixres`, `?q=0..2`, `?all` opens everything, `?auto=.8` robot player, `?seed=N`, `?tips`, `?code=ABCD`, `?peer=127.0.0.1:9000`. `G.go(5)` starts long shot 5, `G.roam(5)` valley mission 5.

## Plan and debug keys
What comes next, the frame times and the rules are in [GAME_PLAN.md](GAME_PLAN.md). F3 shows the numbers, F4 goes through four fixed camera spots and back, F6 shows bullet paths, solid shapes and hit zones. Tests: `node tools/shot.mjs` (bullets), `tools/step.mjs` (fixed step), `tools/body.mjs` (player).

## Credits
Every source with its licence is in [CREDITS.md](CREDITS.md).

three.js, PeerJS, qrcode-generator (MIT), Rozha One and Alegreya Sans (OFL, `fonts/`), MakeHuman people and arms (CC0), photo scans from ambientCG and others through MatSynth (CC0), recordings from Freesound through FSD50K (CC0, ids in `../jaanbaaz/tools/sounds.py` and `../hotel-savera/tools/sounds.py`). The voices are a computer voice (Qwen3-TTS, Apache 2.0) that imitates no real person.
