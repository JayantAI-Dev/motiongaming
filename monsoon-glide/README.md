# Monsoon Glide

Fly a paper glider over a rain-soaked Indian city at dusk. It never ends: see how far you can go.

- **Steer:** tilt the phone like a steering wheel (hold it sideways). Tip the top away to dive and gain speed, pull it back to climb. No tilt? Slide a thumb anywhere.
- **Desktop:** arrow keys / WASD, or steer with the mouse.
- **Big screen + phone:** pick *Big screen + phone* on a laptop or TV, then on the phone tap *Join a big screen* and type the 4-letter code (`#screen` opens the room directly, `#join-CODE` joins it).

## How to play

- Follow the glowing sky lanterns. Grab them in a row for a score multiplier.
- The rain soaks your paper and makes it heavy. Fly through the glowing chai steam rising from rooftops to dry off and get lifted.
- Avoid rooftops, water tanks, strings of wedding lights and kites (and their sharp manja strings). Three hits and the glider is crumpled. A golden page mends a crease.
- Close calls earn bonus points. It gets faster the farther you fly.

## Tech

Three.js r170 (vendored), everything else generated in code: the city is built in chunks along an endless flight line with instanced meshes, the facades, sky, clouds, far skyline, rain, lens drops and lightning are shaders, and all sound is Web Audio. `?q=0/1/2` sets quality (phones default to 1, with adaptive resolution). PeerJS prefix `monsoonglide-v1-`.
