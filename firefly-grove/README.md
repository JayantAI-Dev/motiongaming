# Firefly Grove

A calm night-forest adventure. The forest's moon has gone out and the grove has fallen asleep. You are Jugnu, a little lantern spirit, and a swarm of fireflies follows your wand.

- Sweep through glowing firefly clouds to gather them (blue ones are rare).
- At each glade, trace the glowing shape (spiral, leaf, star, wave, ring, crescent) over a sleeper: the Old Banyan, the lotus pond, the sleeping deer, the frozen falls, the mushroom ring and the Moon Tree. The closer you follow the line, the more fully it wakes.
- Gloom moths eat fireflies. Flick the wand to scatter them, or shake it for a flash that clears them all but costs some fireflies.
- No dying and no timer. 12 glades on a road map, up to 3 stars each, and each glade gives one piece of the moon back.

## Controls

| Mode | How |
|---|---|
| Phone alone | Tilt the phone (toggle tilt off during play to steer with your finger). Jolt = flick, shake = flash |
| Laptop camera | Raise a hand: your fireflies follow it. Flick or shake your hand. Uses MediaPipe Pose from `../leg-day-express/vendor/mediapipe`, nothing leaves the device |
| Normal | Mouse or finger; arrow keys; F or Space = flash |
| Big screen + phones | `#screen` on the laptop or TV, then each phone opens `#join-CODE` (up to 4 phones, each with its own firefly colour) |

## Code

- `js/scene.js` renderer, bloom, sky, the twelve-piece moon
- `js/forest.js` path, ground, trees, ferns, glowing mushrooms, flowers that open as the grove wakes, mist, moonlight shafts
- `js/sleepers.js` the six sleepers and their wake animations
- `js/swarm.js` all fireflies (one additive point cloud), `js/moths.js`, `js/trace.js` shapes and wand trails
- `js/wand.js` wand smoothing, flick and shake gestures, phone tilt as a pointer; `js/camera.js` hand tracking
- `js/levels.js` the 12 glades, missions and saved stars (`fg-stars`); `js/audio.js` tones-only music that grows as the forest wakes
- `js/net.js` + `js/relay.js` phone pairing (PeerJS prefix `fireflygrove-v1-`, MQTT fallback)
- Test hooks: `window.__fg` (`openIntro(i)`, `step(dt)`, `G`, `P`, `tracer.ahead()`), `?all=1` unlocks every glade, `?q=0/1/2` quality, `?peer=host:port` local PeerJS server.

All imports use `?v=1`: bump every one together on each release.
