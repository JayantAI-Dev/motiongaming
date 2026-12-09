# Lantern Run

**Story:** on a Class 8 trip to the Kalapahar caves the lights fail. Everyone gets out except your best friend Kabir, who ran ahead. You take the candle from the shrine at the gate and go in after him, following his chalk notes (the collectibles).

Carry one small flame through five caves full of wind. The big screen shows the cave in first-person 3D; your phone is the candle.

- **Player 1 (candle):** hold the phone flat like a candle dish. Tilt forward to walk, sideways to step. Sudden moves make the flame gutter; holding still lets it grow back.
- **Player 2 (hands, optional):** hold the phone flat and still to cup the flame. Cupping blocks most of the wind and scares moths away.
- **One phone, no TV:** pick *Play on this phone* and hold it sideways. Drag your left thumb on the left side to walk, and drag your right thumb on the right side to look all around (walking follows where you look). Hold **Shield** when the wind blows. *Gyro look* lets you look around by turning the phone. On a computer, drag with the mouse to look.
- **No phone:** W/S walk, A/D step, J jolt, Space cup, Enter start, Q switches quality.

Power-ups lie on the cave floor: **beeswax** (fresh candle and brighter light), **flint** (relights the flame once if it dies), **firefly jar** (moths keep away for 25s). Anything you pass within a couple of metres floats to your candle; labels on screen point to the ones ahead. Each cave opens with a short scene in the cave itself: Kabir, a 3D character carrying a lit match, acts it out while subtitles run in film bars. Cave 1 opens with a Gemini clip of Kabir (vid/kabir-run.mp4). In play he stays 15 to 23 m ahead, a small light to follow; if you get close only his light shows, and he slips past sealed doors instead of waiting. In the last cave his candle glows by the exit. A scene can play a film clip instead (for example made with Gemini/Veo): put an mp4 in `vid/` and list it in `CLIPS` in `js/story.js` (keys: run, chalk, selfie, shout, sit, cheer). Keep clips small: 960x540, muted, CRF about 30. Each note shows a small picture of his face. Each cave hides **3 of Kabir's notes** off to the sides. A progress bar shows the metres left to daylight, with wall candles, doors, cave-ins and creatures marked. Clearing a cave gives up to 3 stars: one for finishing, one if the flame never died, one for all relics.

Challenges: **brazier doors** (caves 1, 2, 4, 5) stay shut until you stand by each brazier and hold the flame still to light it; **cave-ins** (caves 3, 5) bring the roof down behind you, so keep walking, but steadily, as the shaking hurts the flame.

Creatures: **bat swarms** fly down the tunnel at head height and **rats** run along the floor. The screen says which way to step.

Hazards, one new per cave: drafts (1–2), ledges (3), roof drips (4), moths (5). Wall candles are checkpoints and give a fresh candle; glowing embers relight a flame that has gone out.

## How it is built

- `js/game.js` big screen: Three.js scene, game rules, HUD, room host.
- `js/story.js` story text; `js/critters.js` bats and rats.
- `js/extras.js` power-ups, diary pages, brazier doors and cave-ins.
- `js/world.js` cave generation from `js/levels.js`; `js/textures.js` makes the rock textures in code; `js/fx.js` flame shader, dust, moths, drops, final screen pass; `js/audio.js` sound made in code.
- `js/pad.js` phone controller; `js/net.js` PeerJS room link (same approach as The Cure Signal, prefix `lanternrun-v1-`).
- `vendor/` Three.js r170 and PeerJS 1.5.4 (MIT), served locally.
- Open `#solo` for keyboard play, `#screen` for the big screen, `#join-ABCD` on a phone. `?q=0` low quality, `?q=1` normal, `?q=2` sharper shadows.
