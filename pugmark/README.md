# Pugmark

A wildlife photo game in an Indian forest. The phone is the camera. Follow pugmarks and alarm calls, stay low and downwind, wait for the animal to do something worth a picture, hold the shutter until the ring turns gold and let go.

**Story.** Ira has Dadaji's old camera and Savitri Tai, the forest guard, as a guide. Over 12 outings in four places (Bada Maidan, Moti Jheel, Bansivan, Chand Kund) they gather the pictures that prove a tigress lives in Kesarvan, catch poachers on film, and find her cubs. Each outing has a goal, a bonus and a harder rule, one paw (star) each. Paws unlock longer lenses. Free safari asks for one animal after another and pays in film. The best picture of every animal goes into the album.

**Danger.** You see your own arms, Dadaji's camera and your boots, and the animals can hurt you. Each one warns first and is survived in its own way:
- Tiger, leopard, sloth bear: stand up, look at it, shout with the shutter button. Turning away, crouching or running brings the pounce. A leopard also follows you in some outings: the compass and a growl tell you to turn round.
- Boar, elephant: it runs in a straight line and cannot turn late. Step aside on NOW, or stand behind a tree. The elephant's first charge is a bluff; back away after it.
- Crocodile: ripples come closer when you linger at the edge of the lake. Step back.

If one gets you, tap the shutter fast to push it off. Tai chases it away and ties a bandage. Three hearts an outing; at zero Tai carries you to the jeep and you try again (the animals are a little more patient after each failed try). Nobody dies.

**Controls**
- Touch: left thumb walks, right thumb looks. Raise, Crouch, zoom slider, shutter. Tilt can be switched on and off during play.
- Keys: W A S D, mouse or arrows, C crouch, E raise, Z and X zoom, Space for the shutter, Esc pause.
- Phone as the camera for a big screen: scan the code; moving the phone aims, the picture you took appears on the phone.
- Webcam: walk on the spot, lean to turn, hands to the face to raise the camera, hold still to shoot. Uses the MediaPipe files in `../leg-day-express/vendor/mediapipe`. No video leaves the computer.

## How it works
| File | What |
|---|---|
| `js/gfx.js` | Renderer: shared air and shade for every material, marched light beams, god rays, lens blur, bloom, `probe()` (is this point visible in the finished frame?) |
| `js/beast.js`, `js/birds.js` | Animals: skeletons, poses, leg IK, shell fur; birds, the peacock's fan, small birds and butterflies |
| `js/tree.js`, `js/world.js`, `js/places.js`, `js/ruin.js` | Trees grown in code with distant impostors, ground, grass, mirror water, rain, the four places, ruins and the camp |
| `js/wild.js` | Senses (sight, noise, scent on the wind), plans, flight, pugmarks, poachers |
| `js/danger.js` | Attacks: when they start, how each is survived, the struggle, hearts |
| `js/hands.js` | First-person arms (IK, finger poses in `POSE`), the camera built from parts, strap, legs |
| `js/photo.js` | Scores a picture: size, place in the frame, face, sharpness, light, moment, and how much is hidden by leaves in the drawn frame |
| `js/levels.js` | The 12 outings, lenses, Free safari |
| `js/game.js`, `js/main.js` | One outing; screens, HUD, saving |
| `js/net.js`, `js/relay.js`, `js/pad.js`, `js/webcam.js`, `js/motion.js` | Phone link, phone pad, webcam, sensors |
| `tools/*.py` | How the models and textures were made from the sources below |

Tuning: `DANGER` in `js/danger.js` (distance, patience, speed and hearts lost for each animal), `stalk` and `danger` in `js/levels.js`, `SENSE` in `js/wild.js` (how nervous each animal is), `film`, `min` and `plan` in `js/levels.js`, the weights in `judge()`.

Test hooks: `?stop` with `__pm.step(n, dt, draw)` and `__pm.draw()`, `?level=N`, `?free`, `?all=1` (everything open), `?q=0..2`, `?touch`, `?peer=127.0.0.1:9000`, `?code=ABCD`, `?join=ABCD`. `tools/bot.js` is a robot photographer: load it in a page opened with `?stop` and call `bot(1)`; it also defends itself (`{careless: 1}` does not).

In software rendering a flat brown triangle can show under a crouching camera that stands on exact whole-number coordinates. It is an artefact of clipping there; place test cameras at 4.3, not 4.

Imports carry `?v=2` and `gfx.js` has `VER`. Raise both on every change.

## Credits
Animal models, all from Sketchfab under CC BY 4.0, reshaped, re-rigged and repainted for this game:
- Tiger and leopard: "Free strong lioness - 4k" by Pebegou, https://sketchfab.com/3d-models/84d56e6cfcf247cb8fe468312f371677
- Chital and sambar: "Deer" by Huargenn, https://sketchfab.com/3d-models/5d6c6d1918b64f75b76f321e8bc7a0ee
- Elephant: "Asian Female Elephant" by VapTor, https://sketchfab.com/3d-models/4745c4a7b42c467c91851c17de3c8fbe
- Wild boar: "Boar" by polynudj, https://sketchfab.com/3d-models/fdd9a3b960994ee3938f3ae45c2bcb37
- Mugger: "crocodile" by victory_mirosya, https://sketchfab.com/3d-models/49c9823cddcd4d1fb2ecae8395a46bd0
- Macaque: "Realsitic Monkey" by TdoubleU8, https://sketchfab.com/3d-models/50e4b1da03494429b1265fc095f2c530
- Sloth bear: "Strong Bear" by Pebegou, https://sketchfab.com/3d-models/1d1bb459a39a428282ce4cb46bdc3ed5
- Peacock: "Peacock" by cesarvonc, https://sketchfab.com/3d-models/77ebfe2aa4084e239bebb760bc848363
- Kingfisher: "White-throated Kingfisher" by RISDNaturelab, https://sketchfab.com/3d-models/eb654151f2d54b3a89169af96da09f89
- Owls: "Great Horned Owl", https://sketchfab.com/3d-models/6e64e602bc7447afacdf63669128f367, and "Common Barn Owl", https://sketchfab.com/3d-models/19c989a6681145bc999c332699eb852e, by cmp_innovation_studio
- Termite mound: "Termite Mound" by chaitanyak, https://sketchfab.com/3d-models/1479964b7e2a4190b107a0d2e0bc2cf8

Arms and hands: shaped from the MakeHuman base mesh and data (CC0) by `tools/hands.py`.

Ground, bark and stone textures: CC0, from ambientCG, Poly Haven and CGBookCase through the MatSynth collection. Fonts: Yatra One and Anek Latin (SIL Open Font License, in `fonts/`). Code libraries: three.js, PeerJS and qrcode-generator (MIT). Trees, plants, birds' feathers, people, ruins, sound: made in code for this game.
