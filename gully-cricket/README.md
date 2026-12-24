# Gully Cricket

Street cricket where your phone is the bat. Live: https://jayantai-dev.github.io/motiongaming/gully-cricket/

- **Story**: Golu (No. 11, Nanaji's taped bat) is new in Shanti Nagar. 12 matches in 4 places (Colony Gully, Terrace, Maidan, Sea-face Beach) on the road to the Sea-face Cup against Bunty's Lal Bagh Lions. Each match has a mission; stars = win / mission / timing 80%+ (bowling: bowl them out or give away half). Saved in `localStorage` `gc-stars`.
- **Controls** (picked before each match):
  - **Phone**: on a laptop/TV the page opens a room; on the phone tap "Use this phone as the bat" (or open `#join-CODE`). Batting: swing the phone; Tilt aim ON = lean to aim, OFF = Leg/Straight/Off + tap. The phone works out its own timing against the ball's arrival and **buzzes the instant the ball meets the bat** (Android vibrate, iOS 18 switch haptic). Bowling: drag the ring on the mini pitch, then swing your arm over (or hold and let go). The speed meter decides the ball: slow = spin, middle = swing, full = fast. On a phone alone, the phone is both screen and bat.
  - **Camera**: empty hands, MediaPipe Pose (model shared with `leg-day-express/vendor/mediapipe`). Swing hands across to bat; raise a hand to place the ring and swing over to bowl.
  - **Buttons / keys**: ←/→ pick the shot direction (fine leg … point), ↑ lofted / ↓ ground, A/D move the batter across the crease, Space swing, Shift+Space big hit. Bowling: arrows or drag = ring, hold Space and let go (longer hold = faster ball).
- **Code**: `js/match.js` (ball physics, contact, fielding, place rules, AI), `js/kids.js` (rigged kids + procedural animation), `js/world.js` (the 4 places), `js/levels.js`, `js/main.js` (screens, HUD, input), `js/pad.js` (phone pad), `js/net.js` + `js/relay.js` (PeerJS with MQTT relay fallback), `js/motion.js`, `js/webcam.js`, `js/audio.js` (sound effects only).
- **Models**: `models/*.glb` are metaball sculpts made in headless Blender (`pip install bpy`) with `tools/kids.py` and rigged with `tools/rig.py` (11 bones that point up at rest).
- **Test hooks**: `?stop` (no render loop), `window.__gc.step(n)`, `?auto` (computer swings for you), `?all=1` (unlock all), `?peer=host:port` local PeerJS, `?relay=` local MQTT broker.

## Vs and tournament
- **Vs match**: play the computer or a friend (take turns on one screen), 1, 2 or 4 overs, 2 wickets each, with a coin toss.
- **Tournament**: quarter-final, semi-final and final against stronger teams on different grounds (saved in `gc-tour`).
- **Friend, own phone**: online match, each player on their own device. One creates a match (4-letter code), the other joins. Both devices replay every ball from the same seed (fixed 60 Hz steps), the creator's score is final.
- After every over a card shows the score, that over's balls and what is needed, then the next over starts.
