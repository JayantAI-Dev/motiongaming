# Royal Archer

Kesar is a potter's daughter from Mitti Dhani, the village under the fort of Amargarh. Her teacher, Bhairon Baba, was the king's archer until he lost his sight. Every Diwali one burning arrow must light the Great Lamp above the city, and only the winner of the royal contest may shoot it. 12 contests in 4 places: the potters' village, Suraj Mahal court, the lake at sunset, and the fort on Diwali night.

**Play:** https://jayantai-dev.github.io/motiongaming/royal-archer/

## Ways to play
- **Touch**: hold to pull the string, slide to aim, let go to shoot.
- **Mouse**: move to aim, hold the button to draw, let go to shoot.
- **Keys**: arrow keys to aim, hold Space to draw, let go to shoot.
- **Tilt** (phones, on/off during play): turn the phone to aim, hold the screen to draw.
- **Phone as the bow**: open the game on a laptop or TV, choose *Phone as the bow* and scan the square. Point the phone to aim, hold its screen to draw, let go to shoot. It buzzes on the string and on the hit (Android; iPhone browsers have little or no vibration).
- **Camera**: bring both fists together, pull one back past your shoulder, then fling it open. Moving slowly never shoots. Video never leaves the device.

Wait for full draw: a weak pull drops short. The ring shrinks as she steadies and grows again if you hold too long. The wind arrow shows which way the arrow will drift.

**Modes:** Story (stars: win, mission, high score; stars unlock five bows), Endless (smash thrown pots before they land; aim at the pot itself, three drops end it), Duel (five arrows each, against the computer or a friend on their own device).

## How it is built
Static files, no build step. Three.js.
- `js/game.js` arrows, wind, contests, rivals. `js/levels.js` the 12 contests and the story. `js/props.js` boards, pots, shields, boats, ring, lanterns, fire bowls, wheels.
- `js/archer.js` the people: standing, drawing and loosing with inverse kinematics. `js/bow.js` bows and arrows. `js/crowd.js` the watching crowd. `js/view.js` cameras. `js/gfx.js` light, bloom and colour. `js/fort.js` places with baked light. `js/water.js`, `js/fx.js` lake, flames, sparks, fireworks.
- `js/input.js` touch, mouse, keys, tilt. `js/pad.js` the phone bow. `js/webcam.js` hands on camera. `js/net.js`, `js/relay.js` PeerJS with a relay fallback. `js/main.js` screens.
- `tools/`: `textures.py`, `forts.py` (with `build.py`) and `skies.py` make the places and bake their light in Blender Cycles (`pip install bpy`, 5 to 15 minutes each). `people.py` and `crowd.py` make `models/`. `shots.js` takes the menu pictures. Run them again only to change the art.
- Every js import carries `?v=1`: raise it everywhere (and `VER` in `js/gfx.js`) on each change.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.8`, `?place=night`, `?stop` with `__ra.step(n)`, `?q=0..2`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Rozha One, Anek Latin (`fonts/`): SIL Open Font License.
