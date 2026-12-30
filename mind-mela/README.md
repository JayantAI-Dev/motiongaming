# Mind Mela

A brain-training fair. Mind Mela stands on the white salt desert of Kutch for one full-moon night, as long as somebody remembers it. Tara's Naani, who ran it for forty years, is starting to forget, and a masked man called Bhool is taking the memories that are left. Win at the stalls, light twelve lamps, and find out who he is.

**Play:** https://jayantai-dev.github.io/motiongaming/mind-mela/

## The stalls
| Stall | Trains | What you do |
|---|---|---|
| Three Cups | Focus | Follow the ruby while Gulab slides the cups |
| Odd Puppet Out | Focus | One puppet dances to its own steps |
| Bell Song | Memory | Ring the bells back in the same order |
| Mirror Shawl | Memory | Touch the mirrors that lit up, even after the shawl turns |
| Moti's Scale | Quick maths | Which side is heavier? Three weighings |
| Sky Lanterns | Quick maths | Pick lanterns that add up to the slate |
| Balloon Burst | Reaction | Burst only what the rule says |
| Genie's Lamp | Reaction | React to the blue genie, ignore everything else |

## Ways to play
- **Touch** or **mouse**: tap the thing you want. On a keyboard, arrows move the light and Space picks.
- **Tilt** (phones, on/off during play): lean the phone to move the light, tap to pick. On the scale just lean. For the genie, shake.
- **Phone as a wand**: open the game on a laptop or TV, choose *Phone*, scan the square, point and tap. Up to four wands on one screen.
- **Camera**: raise one hand to move the light and hold it still to pick. Video never leaves the device.

**Modes:** Story (12 nights in 4 places; stars for enough right answers, a mission, and a near-perfect night), Endless night (three mistakes and it is over), All stalls (practice one, move up 8 levels, see how you do in memory, focus, maths and reaction), With friends (one big screen, or everyone on their own device with the same puzzles at the same moment).

## How it is built
Static files, no build step. Three.js.
- `js/levels.js` places, stalls, story, difficulty. `js/stalls.js` the eight stalls. `js/game.js` rounds, scoring, players.
- `js/stage.js` the stage: a path-traced picture stretched over its own depth, live props and people lit by the same scene. `js/person.js` people with inverse kinematics and moods. `js/props.js` materials and shapes.
- `js/input.js` touch, mouse, keys, tilt. `js/pad.js` the phone wand. `js/webcam.js` the raised hand. `js/net.js`, `js/relay.js` PeerJS with an MQTT fallback. `js/audio.js` all sound is made in the browser. `js/main.js` screens and friends mode.
- `tools/people.py` builds `models/*.glb` (uses `../smash-adda/tools/humans.py` and MakeHuman assets), `tools/cloth.py` paints the embroidery, `tools/places.py` renders `img/*` with Blender Cycles (`pip install bpy`). They only need to run again to change people or places.

Test hooks: `?level=N`, `?go`, `?all=1`, `?auto=.9`, `?stall=cups&d=.5`, `?place=fog`, `?stop` with `__mm.step(n)`, `?peer=127.0.0.1:9000`.

## Credits
- People: made from [MakeHuman](https://static.makehumancommunity.org/about/license.html) core assets, CC0.
- Three.js, PeerJS, qrcode-generator (Kazuhiko Arase): MIT. MediaPipe Pose: Apache 2.0 (shared with Leg Day Express).
- Fonts: Rakkas, Anek Latin: SIL Open Font License.
