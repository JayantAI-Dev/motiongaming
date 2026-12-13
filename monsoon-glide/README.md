# Monsoon Glide

Fly a paper glider over a rain-soaked Indian city at dusk, then unlock the desert, the backwaters, the beach, the Himalayas and the ghats of Varanasi. It never ends: see how far you can go.

- **Steer:** tilt the phone like a steering wheel (hold it sideways). Tip the top away to dive and gain speed, pull it back to climb. No tilt? Slide a thumb anywhere.
- **Desktop:** arrow keys / WASD, or steer with the mouse.
- **Camera (computers):** pick *Fly with your camera* (computer or phone, front camera) and steer with your wrist. Hold one hand up flat like a little plane: roll your wrist right or left to turn, tip your fingers up to climb and down to dive (moving the whole hand does nothing). Press **C** in flight to reset level to how your hand is now. Hand tracking runs on your computer (MediaPipe Hand Landmarker: model in `vendor/mediapipe/`, engine shared from `../leg-day-express/vendor/mediapipe/`); no video leaves it.
- **Big screen + phone:** pick *Big screen + phone* on a laptop or TV, then on the phone tap *Join a big screen* and type the 4-letter code (`#screen` opens the room directly, `#join-CODE` joins it).

## How to play

- Follow the glowing sky lanterns. Grab them in a row for a score multiplier.
- The rain soaks your paper and makes it heavy. Fly through the glowing chai steam rising from rooftops to dry off and get lifted.
- Avoid rooftops, water tanks, strings of wedding lights and kites (and their sharp manja strings). Three hits and the glider is crumpled. A golden page mends a crease.
- Close calls earn bonus points. It gets faster the farther you fly.

## Missions

Every flight gets three missions picked from a pool (grab lanterns, fly a distance, lantern streaks, chai steams, close shaves, no-hit stretches, skimming low, golden pages). Each one done gives +300 points and +10 toward the plane unlocks; all three give +500 more. They get harder as you finish more. The HUD shows the missions and how close the next sky or plane is, and a banner pops up the moment something unlocks.

## Skies and places

Monsoon Dusk is open from the start. Each other sky unlocks with a challenge (best single flight) and has its own place to fly over:

| Sky | Place | Unlock |
| --- | --- | --- |
| Monsoon Dusk | The rainy city: rooftops, water tanks, wedding lights | Open |
| Golden Sunset | Kerala backwaters: river, palms, houseboats, paddy fields | Fly 800 m |
| Starry Night | Thar desert: moonlit dunes, camps, a fort, hot-air balloons | 40 lanterns in one flight |
| Goa Beach | Sea, sand, palms, beach shacks, a lighthouse | 15 lanterns in a row |
| Misty Dawn | Himalayan valley: pines, tea terraces, prayer flags | Ride 6 chai steams |
| Diwali Night | Varanasi ghats: diyas on the Ganga, fireworks | Fly 2,500 m |

## Planes

| Plane | Handling | Unlock |
| --- | --- | --- |
| Newspaper Dart | Balanced | Open |
| Notebook Swallow | Floats longer, wide turns | Open |
| Patang Glider | Super nimble, sinks a bit faster | Open |
| Origami Crane | Light and quick | 150 lanterns in total |
| Golden Jet | Fastest of all | 400 lanterns in total |

## Tech

Three.js r170 (vendored), everything else generated in code: the city and each landscape are built in chunks along an endless flight line with instanced meshes, the ground outside the city is one height function shared by JS (collisions) and GLSL (the mesh), the facades, sky, clouds, far skyline, rain, lens drops and lightning are shaders, and all sound is Web Audio. `?q=0/1/2` sets quality (phones default to 1, with adaptive resolution). PeerJS prefix `monsoonglide-v1-`.
