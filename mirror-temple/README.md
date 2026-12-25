# Mirror Temple

Light puzzles in a sleeping temple. Turn the mirrors, bend the beam and open every lotus. When the last one opens, the chamber wakes: lamps light, colour runs out from the sun disc over the door, and the door slides open.

Play: https://jayantai-dev.github.io/motiongaming/mirror-temple/

## Story

Naina follows her Baba's notebook into a temple that went dark three hundred years ago. Moru, a brass peacock and the temple's last servant, wakes up and helps her. 24 puzzles in four chambers:

| Chamber | What is new |
|---|---|
| The Banyan Court | mirrors, glass mirrors that share the light, rusted mirrors that no longer turn |
| The Moon Well | moon rings (light goes in one and out of its twin), stone cobras that must stay in the dark |
| The Hall of Colours | prisms, lotuses that want one colour, coloured glass balls |
| The Star Sanctum | gems that hold gates open, and everything together |

Three stars each: open the door, do the chamber's mission (touch the sun coin, never wake a cobra, or no hints), and use few turns. **Endless** makes new puzzles for ever; every turn burns a drop of oil and every door fills the lamp up again.

## Controls

- **Touch:** tap a mirror for one notch, or hold and drag round it. **Twist: on** lets you hold a mirror and turn the phone.
- **Mouse and keys:** click, drag or wheel. Arrow keys or WASD, Tab for the next mirror, H hint, R reset.
- **Big screen + phone:** hold the phone screen and turn the phone like a dial. Every notch buzzes (Android). Swipe for the next mirror.
- **Hands on a webcam:** one raised hand points, two raised hands hold the mirror like a wheel. Video stays on the device.

## How it works

- `js/optics.js` is the only place that knows how light travels. The game, the puzzle maker and the checker share it.
- `js/maker.js` lays a finished light path, then turns the mirrors away. `node tools/check.mjs` tries every position the light can reach and proves that each story puzzle has exactly one answer.
- `js/view.js` draws a path-traced picture of the chamber (asleep and awake) over its own depth, with colour and surface direction kept apart, so the beams really light the stone. `tools/places.py` builds the chambers in Blender Cycles (`pip install bpy OpenEXR pillow`); the camera numbers in both files must match.
- `js/pieces.js` builds the mirrors, lotuses, cobras and Moru in code. `js/game.js` is one chamber in play.

Testing: `?stop` with `__mt.step(n)`, `?level=N`, `?deep=N`, `?all=1`, `?auto=1` (solves by itself), `?q=0..1`, `?peer=127.0.0.1:9000`.

Fonts: Rozha One and Mukta (OFL). Three.js and PeerJS (MIT).
