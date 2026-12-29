# Haddi Tapu

Bone Island. A storm throws Ruku, a boat mechanic from Port Blair, onto an island that is on no chart, where the dinosaurs never died out. Topno, the lighthouse keeper, helps over the radio. Rani (a tyrannosaur) hunts by sound, Kalia (horned, black) by movement, and the Three Sisters are raptors that fear fire. Twelve missions, eight on foot and four in an old jeep, three stars each, a survey notebook of twelve pages, four upgrades, and **Bhaag!**, an endless jeep run.

## The rules of the island

| Animal | What it does | What helps |
|---|---|---|
| Rani | Follows sound | Hide in a log, cleft or culvert; throw a stone far away |
| Raptors | Attack from behind, one at a time | Look at them, crouch in long grass, a lit flare |
| Three-horn | Charges in a straight line whoever comes near | Step aside. It breaks gates |
| Kalia | Sees only what moves | Stand completely still. In the jeep, brake when he rams |
| Pteranodons | Dive on open sand | Stay under the palms |

## Playing

| | Walk | Look | Use, hide | Throw, flare | Jeep |
|---|---|---|---|---|---|
| Laptop | W A S D, Shift runs, C crouches | Mouse or arrows | E | Click or F, Q changes | A D steer, Space boost, S brake, F flare, C looks back |
| Phone | Left thumb | Right thumb | Big button | Throw button | Thumb or tilt (switch on screen), Boost, Brake, Flare |
| Webcam | Walk on the spot, bend knees to crouch | Lean | Right hand up | Left hand up | Two fists as a wheel, both hands up for a flare |
| Phone as controller | Scan the code on the laptop | | | | Turn the phone like a wheel |

Glowing arrows show the way (they can be turned off in the pause menu), and sounds that matter also appear as marks and words. Being caught takes you back to the last checkpoint, and the next try is a little easier. Nobody is shown being hurt.

## Files

`js/levels.js` missions, story, notebook, upgrades, endless run · `js/places.js` the land, plants and light of eight places · `js/foot.js` and `js/drive.js` the two ways to play, on the shared `js/base.js` · `js/foes.js` how the animals think · `js/beast.js` skeletons, walking, feet on the ground · `js/game.js` starts missions, home scene · `js/props.js` logs, huts, jeep, lighthouse · `js/world.js`, `js/tree.js` ground, forest, water, weather · `js/hands.js` arms · `js/gfx.js` picture and quality · `js/main.js` screens, saves (`ht-*`), map · `js/input.js`, `js/motion.js`, `js/webcam.js`, `js/pad.js`, `js/net.js`, `js/relay.js` controls · `js/audio.js` sound.

`tools/*.py` make the models, plants, hide and sounds from the sources below. Every module import carries `?v=1`; raise it everywhere, with `VER` in `js/gfx.js`, when a file changes.

## Test hooks

`?stop` no drawing loop (then `__ht.step(n, dt, draw)`), `?level=N`, `?run` endless, `?all` opens everything, `?q=0..2` quality, `?touch`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

`tools/bot.js` is a robot player: load it in a page opened with `?stop&level=N`, then `makeBot(__ht).run(seconds)`. It finishes all twelve missions, so run it after changing a mission.

Not tried yet: a real phone, a real graphics card (frame rate unknown), a real person in front of the webcam.

## Credits

Models from Sketchfab under CC BY 4.0, given new joints, poses, surface detail and colours for this game:
- Rani: "TRex PD", https://sketchfab.com/3d-models/1c7266374504408891d386aad9289079, stegosaur: "Stegosaurus", https://sketchfab.com/3d-models/b2545ed6031e49939b823b1c8435989e, and long-neck: "Brontosaurus", https://sketchfab.com/3d-models/d6f0c59430c346c6adcfb07fb5424756, by PusztaiAndras
- Raptors: "Velociraptor" by tomasibar, https://sketchfab.com/3d-models/b227da6c817043ab9a249dbbd127db67
- Kalia: "CARNOTAURUS DİNOSAUR" by cenkerturhan1, https://sketchfab.com/3d-models/548c9a0575b14deaae1f12ca9a6c31ca
- Three-horn: "Triceratops dinosaur" by wojciechmiedziocha, https://sketchfab.com/3d-models/87527079bad44917ab1b98a456b46c7e
- Duck-bill: "PARASOUROLOPHUS - DINOSAUR" by fahycolm, https://sketchfab.com/3d-models/5b305091794444b4b24d735c47447f65
- Runner: "Blender | Gallimimus" by SkinnyDoesModels, https://sketchfab.com/3d-models/4993970ad48f41af813e65f202acaf41
- Pteranodon: "Pteranodon (Animated)" by oscar.lopez.riviello, https://sketchfab.com/3d-models/7d7683df41d1405283f160e81a5dff1b
- Jeep: "Jeep" by bumstrum, https://sketchfab.com/3d-models/8dd9a0b3faa84aaa813431b44c716a6d

Arms: MakeHuman (CC0). Ground, bark, rock and wall textures: ambientCG, Poly Haven and CGBookCase through MatSynth (CC0). Sounds: Freesound recordings given to the public domain (CC0), through FSD50K; every id is in `tools/sounds.py`. Fonts: Saira Stencil One and Saira Semi Condensed (OFL, `fonts/`). Code: three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express).
