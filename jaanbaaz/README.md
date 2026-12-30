# Jaanbaaz

First-person hostage rescue. Captain Avni Rathod and Bhaloo go in where Kaala Bichhoo's gang holds people: an airport at dawn, a palace in the middle of a wedding, a metro line at night, an island fort in a storm. Kick the door, clear the room, cut the people free and bring every one of them home. 12 missions with a story and three stars each, then an endless drill in each place. The gang, the places and the people are invented. No blood; whoever gives up is cuffed, and the bosses are taken alive.

## Play
- **Keys and mouse**: W A S D walks, Shift runs, the mouse aims and fires, right button aims down the sight (and leans round a corner by itself when that opens the view), E opens doors, frees and cuffs, F looks under a door, G throws a flashbang, R reloads, C ducks, H dresses a wound standing up.
- **Touch**: left thumb walks, right thumb aims, FIRE. Tilt aiming can be switched on and off during play. Auto fire (Settings) never fires at a hostage.
- **Phone as rifle**: the game runs on a laptop or TV, the phone aims and fires. A second phone aims Bhaloo's rifle.
- **Camera**: one raised hand aims, both raised walks, both down ducks.
- The rifle climbs, and fired from the hip it scatters: aim down the sight, short bursts. Rounds are limited; take magazines from men who are down.
- Wounds do not heal by themselves. Duck out of sight and keep still: a field dressing goes on (two carried, one more with each step).
- Gunmen work from cover, step out to fire, walk round you while another keeps you busy, call to each other, and stay down while rounds pass close to them. A light flares on a man's rifle just before he fires: hit him first or get behind something. A small blue mark is a hostage. Hands up means do not fire: cuff him.
- Orange arrows on the floor show the way. When a step fails it starts again, a little easier.
- Stars: everyone home; nobody went down; the task on the mission card.

## Files
- `js/raid.js` the rules, without pictures. `js/levels.js` places, enemies, missions and balance. `js/grid.js` walls, sight and ways through a place. `js/lines.js` everything that is said.
- `js/show.js` turns the rules into pictures. `js/world.js` the places, `js/people.js` poses, faces and walking, `js/hands.js` Avni's arms and rifle, `js/gfx.js` materials, air, mirror floors and the final picture.
- `js/main.js` screens, mission map, HUD, bomb wires. `js/input.js`, `js/pad.js`, `js/webcam.js`, `js/net.js` controls. `js/audio.js` sound.
- `tools/plan.py` floor plans, `tools/places.py --bake` builds a place and its light with Blender's `bpy` (about 15 to 30 minutes a place on 4 cores, `--fast` for a look), `props*.py`, `gear.py`, `people.py`, `textures.py`, `signs.mjs`, `sounds.py`, `music.py`, `voice.py`, `pictures.cjs` (mission pictures) remake the rest.

After a change raise `?v=` on every import and `VER` in `js/gfx.js`.

## Tests
- `node tools/sim.mjs all 6` lets a robot play every mission six times without pictures. `node tools/sim.mjs arrows` checks that the floor arrows reach every step of every mission.
- Page: `?stop` (no loop, then `G.step(n, dt, draw)`, `G.skip()` finishes a step), `?fixres`, `?q=0..2`, `?level=N&step=N` (`level=0&place=air|mahal|metro|fort` is the drill), `?all` opens everything, `?auto=.8` robot player, `?seed=N`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits
three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), Saira fonts (OFL, `fonts/`), MakeHuman people and arms (CC0), photo scans from ambientCG and others through MatSynth (CC0), recordings from Freesound through FSD50K (CC0, ids in `tools/sounds.py` and `../hotel-savera/tools/sounds.py`). The voices are a computer voice (Chatterbox, MIT).
