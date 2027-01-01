# Credits and sources

Only original work or CC0 assets go into this game (code libraries and fonts under their own open licences). Add a line here in the same commit as the asset.

| What | Where | Source | Licence |
|---|---|---|---|
| three.js r170 | `vendor/three.module.min.js`, `vendor/jsm` | threejs.org | MIT |
| PeerJS | `vendor/peerjs.min.js` | peerjs.com | MIT |
| qrcode-generator | `vendor/qrcode.js` | Kazuhiko Arase | MIT |
| Rozha One, Alegreya Sans | `fonts/` | Google Fonts | OFL |
| People and arms | `models/*.glb`, `models/arm.bin` | MakeHuman | CC0 |
| Photo scans on ground, walls, wood, cloth | `img/` | ambientCG and others through MatSynth | CC0 |
| Recorded sounds | `snd/` | Freesound through FSD50K, ids in `../jaanbaaz/tools/sounds.py` and `../hotel-savera/tools/sounds.py` | CC0 |
| Voices | `snd/` | computer voice (Qwen3-TTS), imitates no real person | Apache 2.0 |
| Rifle, houses, trees, valley, story | `js/` | made for this game in code | original |

New since the engine plan: Rapier 0.21 (`vendor/rapier.mjs`, package `@dimforge/rapier3d-compat`), the physics library by Dimforge, Apache License 2.0, text in `vendor/RAPIER-LICENSE`. The loose crates and barrels use the models that were in the game already.

Ferns, flowers, small stones and fallen logs (`js/under.js`) are original shapes made by code. The ferns use the leaf picture `img/plants.webp` that was in the game already.

The surface of the jeep and the lorry, the seats, the steering wheel and the people inside (`js/jeep.js`) are original and made by code.

The rifle's stock, wood grain and metal (`js/rifle.js`, `js/config/hands.js`) are original and made by code. The arm model is still the CC0 one listed above.

The marks of bullets (`js/marks.js`), the sounds of bullets in earth, wood, rock, water and snow, and the steps on planks, metal and snow (`js/audio.js`) are original and made by code.

The six guns, their attachments, the knife, what one throws and the cases in the valley (`js/guns.js`, `js/tosses.js`, `js/walk.js`), and the rail fences, bottles and pots (`js/wood.js`) are original shapes made by code. Their names are invented. Their shots are layered from sounds the game already had.
