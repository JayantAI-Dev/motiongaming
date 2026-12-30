# Masala Karts

Arcade kart racing for a TV or laptop, with each phone as a steering wheel. Eight karts on the grid; up to four of them are you and your friends, the rest are computer drivers.

- **Big screen + phones:** open the game on the TV or laptop and pick *Big screen + phones* (or open `#screen`). A 4-letter code appears. On each phone open the game, tap *Join a big screen* and type the code (or open `#join-CODE`). Pick a racer and tap *Start race*. 2 players get a top/bottom split screen, 3 or 4 get quarters.
- **One phone:** *Play on this phone*. Hold it sideways and tilt it like a wheel. No tilt sensor? Drag sideways in the middle of the screen.
- **Camera (webcam):** *Steer with your camera* on a laptop or desktop. Hold up one hand and turn it like a steering wheel; only that hand is followed, so other hands in view are ignored. Fist = drive, tip your fist forward at the wrist for full speed, punch toward the screen twice quickly for a boost, open your hand to drift (close it again for the turbo); items fire by themselves a second after you get one. Two players can share one webcam, one hand each: the left half of the picture is P1, the right half P2. On the big screen, *Add a camera driver* in the lobby lets people at the computer race the phone players. Hand tracking runs on the computer (MediaPipe, shared with Leg Day Express and Monsoon Glide); no video leaves it.
- **Keyboard:** *Play here*, 1 or 2 players. Player 1: W A S D, Space drift, E item. Player 2: arrows, Right Shift drift, Enter item.

## How to play

- The kart accelerates by itself. A phone joined to a big screen steers with big ◀ ▶ buttons (upright or sideways), or by tilt if you switch it on; tap DRIFT while turning and let go of the turn for the turbo. BRAKE slows you down (and reverses).
- **Drift:** hold DRIFT while turning. Sparks turn teal, then pink; let go for a mini turbo.
- **Rocket start:** hold the gas as the lights count down (keyboard).
- **Boost pads** (teal chevrons) and **ramps** speed you up. Land a ramp jump for a small boost.
- **Items** come from the glowing gems: 🌶️ Chilli Turbo, 🥥 Coconut (thrown ahead), 🥛 Lassi Spill (dropped behind), 🧨 Firecracker (hunts the kart one place ahead), 🛡️ Rangoli Shield (blocks one hit). Karts further back get better items.
- Phones vibrate on bumps, hits, items, boosts and laps (Android; iPhones don't allow vibration from web pages).

## Tracks

| Track | Setting |
| --- | --- |
| Marine Loop | Seaside circuit at golden hour: beach, palms, hill town, grandstand |
| Bazaar Nights | Night race through a lit-up city with festival light strings and street lamps |
| Tea Hills | Up and over hilly tea gardens on a clear afternoon |

Best single-player time per track is saved on the device.

## Code

Three.js r170 (vendored), no build step. `js/track.js` (spline track, terrain, scenery, gems, pads, ramps), `js/kart.js` (karts and drivers), `js/race.js` (physics, AI, items, laps), `js/main.js` (screens, split screen, phone controller), `js/net.js` + `js/relay.js` (PeerJS link with an MQTT relay fallback), `js/tilt.js`, `js/audio.js` (tones only), `js/fx.js` (particles).

Graphics: multisampled HDR rendering, bloom, colour grading with a vignette, speed streaks on boosts, tyre marks, shadows, glossy karts with lights, and automatic resolution scaling to keep the frame rate up (`?fixres` turns it off).

URL options: `?q=0|1|2` graphics quality, `?laps=N`, `?peer=host:port` local PeerJS server, `?relay=ws://…` local MQTT broker. Bump the `?v=` on module imports when releasing so phones don't run a stale copy.
