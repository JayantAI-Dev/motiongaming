# Masala Karts

Arcade kart racing for a TV or laptop, with each phone as a steering wheel. Eight karts on the grid; up to four of them are you and your friends, the rest are computer drivers.

- **Big screen + phones:** open the game on the TV or laptop and pick *Big screen + phones* (or open `#screen`). A 4-letter code appears. On each phone open the game, tap *Join a big screen* and type the code (or open `#join-CODE`). Pick a racer and tap *Start race*. 2 players get a top/bottom split screen, 3 or 4 get quarters.
- **One phone:** *Play on this phone*. Hold it sideways and tilt it like a wheel. No tilt sensor? Drag sideways in the middle of the screen.
- **Keyboard:** *Play here*, 1 or 2 players. Player 1: W A S D, Space drift, E item. Player 2: arrows, Right Shift drift, Enter item.

## How to play

- The kart accelerates by itself. Tilt the phone to steer. BRAKE slows you down (and reverses).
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

Best single-player time per track is saved on the device.

## Code

Three.js r170 (vendored), no build step. `js/track.js` (spline track, terrain, scenery, gems, pads, ramps), `js/kart.js` (karts and drivers), `js/race.js` (physics, AI, items, laps), `js/main.js` (screens, split screen, phone controller), `js/net.js` + `js/relay.js` (PeerJS link with an MQTT relay fallback), `js/tilt.js`, `js/audio.js` (tones only), `js/fx.js` (particles).

URL options: `?q=0|1|2` graphics quality, `?laps=N`, `?peer=host:port` local PeerJS server, `?relay=ws://…` local MQTT broker. Bump the `?v=` on module imports when releasing so phones don't run a stale copy.
