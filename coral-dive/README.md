# Coral Dive

Swim an endless, glowing coral reef. Sweep your arms in front of your laptop camera to swim, tilt your phone, or use the keys.

- **Swim:** every stroke pushes you forward; the water slows you back to a gentle kick.
- **Air:** it runs down all the time. Swim into the silver air bubbles above the vents to breathe.
- **Pearls:** follow the glowing lines; chain them for a multiplier. Golden pearls give a little air too.
- **Photos:** when a whale, manta, turtle, shoal or reef fish is near, a frame appears. Hold it in the middle circle until the ring fills to take its picture. Each one goes into your Reef log (8 to find).
- **Ghost nets:** swimming into one tangles you. Keep stroking to cut it free (and save the reef a little).
- **Currents:** ride the streaming lines for free speed.
- **Zones:** Coral Garden, Kelp Forest, The Drop-off (open blue, whales) and the Midnight Reef where everything glows.

## Story

Ten dives for Captain Anu's reef survey boat, on a road map from the Coral Garden to the Midnight Reef. Each dive has a briefing, a glowing survey marker to reach (1 star) and two missions (1 star each). Finishing a dive opens the next one. Stars are saved on the device. Free dive is still the endless swim.

On a phone, the **Tilt on/off** button at the top switches between tilt steering and thumb steering during a dive. The phone controller has the same switch.

## First-person diver

You see your own arms in a black wetsuit, with 3 mm gloves and a dive computer on your left wrist that shows your air. Every stroke swims a breaststroke with both hands.

## Ways to play

| Where | How |
|---|---|
| Computer + webcam | Sweep your arms to swim. Lean left/right to turn, sit up tall to rise, lean in to dive. C recenters. |
| Computer, keys | Arrows or WASD steer, Space swims (tap faster to go faster, hold to keep swimming). |
| Phone alone | Tilt to steer, tap Swim (or the right half of the screen). Left thumb drag steers without tilt. |
| Big screen + phone | Open `#screen` on the TV or laptop, join from the phone with the room code. Tilt the phone to steer and sweep it like a stroke (or tap the circle) to swim. |

`?q=0/1/2` forces the graphics quality. Everything (reef, sea life, water, music) is generated in code; Three.js r170 and PeerJS are vendored in `vendor/`. The webcam tracker (MediaPipe Pose) is shared from `../leg-day-express/vendor/mediapipe/`.

Code: `js/uw.js` underwater shading (absorption, caustics, water colour), `js/world.js` route, zones and reef chunks, `js/geo.js` coral shapes, `js/creatures.js` fish, whale, manta, turtle, jellyfish, `js/fx.js` light rays, surface, particles, `js/items.js` pearls, air, nets, currents, `js/camera.js` webcam swimming, `js/main.js` the game.
