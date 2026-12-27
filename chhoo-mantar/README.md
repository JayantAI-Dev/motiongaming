# Chhoo Mantar

Wand duels for one or two players. Maun, a magician who hates noise, steals every voice in the city. Spoken spells are gone. Meher has never spoken, she signs and draws, so she is the only one left who can cast. Dadi Jugnu teaches her the old drawn runes and she wins the voices back, one night at a time.

## Playing

Draw a rune in one go and let go to cast it.

| Rune | Shape | Beats |
|---|---|---|
| Aag (fire) | Λ | Ice |
| Paani (water) | one wave | Fire |
| Barf (ice) | a line down | Water |
| Bijli (bolt) | Z | Vine |
| Patthar (stone) | circle | Bolt |
| Bel (vine) | U | Stone |

- **Read, then draw.** You see the rival's rune while they draw it. Cast what beats it and the spell turns round, faster and stronger. They can turn it back too.
- **Same against same** is a Takkar: the beams lock and whoever scribbles or shakes harder wins.
- **Tap** for a ward when there is no time. It costs magic; at the last moment it costs nothing.
- Neat runes hit harder. A full gold ring gives Chhoo Mantar: five runes in a row, all yours.
- Later nights add shells that need the right rune, ink blots that come in waves, runes that change half way, and lies.

| | Draw | Ward | Chhoo Mantar |
|---|---|---|---|
| Touch | Finger, or hold and wave the phone (switch on screen) | Tap | Ring button |
| Laptop | Mouse, or keys 1 to 6 | Click or Space | Enter |
| Phone as wand | Hold the thumb down and draw in the air | Tap | Button on the phone |
| Camera | Right hand draws while the left hand is up | Bring your hands together | Both hands up |

Friends: a device each with a room code, two phones on one big screen, or one keyboard (Q W E A S D and U I O J K L).

## How the picture is made

| Technique | Here |
|---|---|
| Global illumination | The four places are path-traced in Blender Cycles (`tools/places.py`) with colour, normal and depth maps, so spells light them live |
| Dense geometry, PBR | Eleven magicians from `tools/mages.py`, worn stone and brass in the places |
| Volumetric light | Exact glow of up to four spell lights through the air, plus lamp shafts |
| Fluid simulation | Magic smoke is a live fluid (`js/fluid.js`) stirred by wands and spells |
| Water | Mirrored view with ripple rings, not ray traced |
| Procedural | Spells, runes, ink blots and wards are built in code |
| Ray-marched clouds, FFT ocean | Not used: no scene needs them |

Quality steps `?q=0..2` are picked at the start, then the resolution follows the frame time.

## Files

`js/duel.js` rules, no pictures · `js/levels.js` nights, story, wands, balance · `js/runes.js` shape reading · `js/view.js` camera and what you see · `js/world.js` places and reflections · `js/fx.js` spells and particles · `js/fluid.js` smoke · `js/post.js` HDR, bloom, glow in air · `js/fighter.js` body movement · `js/wand.js` wands · `js/audio.js`, `js/music.js` sound and ragas · `js/input.js` touch, mouse, wave, keys · `js/webcam.js` camera · `js/pad.js` phone as wand · `js/net.js`, `js/relay.js` pairing · `js/main.js` screens and flow

Every module import carries `?v=1`; raise it everywhere when a file changes.

## Testing

`?stop` with `__cm.step(frames, dt, draw)` steps by hand · `?level=N&go` · `?all=1` opens everything · `?auto=.9` plays by itself at that skill · `?place=yantra` · `?q=0..2` · `?peer=127.0.0.1:9000&code=TEST` uses a local PeerJS server · `__cm.api` has the screens and actions.

Models: MakeHuman base mesh and clothes data (CC0). Fonts: Rozha One, Hind (OFL). three.js and PeerJS in `vendor/` keep their own licences; MediaPipe loads only when the camera is chosen.
