# Last Bench

Hand cricket, played with your real hand. The camera reads your fingers; your hand and your rival's meet over a school desk, and a tiny stationery match (eraser players, ruler pitch, pencil crowd) plays every ball. Jugnu finds a promise cut into the last bench in 1994: beat V. Bakshi at hand cricket and games period is yours for ever. V. Bakshi is the principal now. Names, characters and art are original.

## Rules
- Both show a number on "show!". Same number: out. Different: the batter scores the number shown. Fingers 1 to 5, thumb alone 6, fist 0.
- Batter shows a fist: steals the bowler's number. Fielder: the bowling side guards one number an over, it pays 1. Both hands, once an innings: the batter scores both, the bowler gets two chances.
- Every rival has a habit (count up, copies you, lies about the number, whistles it, looks at it...). Work it out from the notebook, their eyes or their words. The last one has none and reads yours.
- Stars: win, mission, name the habit. After a match a report card shows what your own numbers gave away.

## Ways to play
- Story: 12 rivals in 4 places. Quick match (random habit, odd or even toss). Detention: bat until out three times, new habit every over.
- Friends on one camera: two players side by side.
- Friends on their own devices: 2 to 4, live pictures and voices, room code or link `#room-ABCD`. With 3 or 4 everyone bats once and the rest bowl together, a wicket is 5 points. Each device promises its number before any is opened, so nobody can peek, and a friend's picture is covered from "show!" until then.
- No camera: buttons or keys 0 to 6, b for both hands. Esc pauses, F3 shows the frame meter.

## Files
- `js/config.js` every number worth tuning, and the quality presets. `js/rules.js` the match, the habits, the report card (no pictures). `js/story.js` rivals, lines, missions.
- `js/cam.js` camera, and when a throw counts (`settle`), `js/fingers.js` the learned numbers, `js/hand.js` poses of the 3D hands.
- `js/stage.js` desk, room, slates and camera moves, `js/rival.js` the person opposite, `js/toys.js` the desk match.
- `js/room.js` friends online, `js/audio.js` sound, `js/main.js` screens and flow.
- `tools/`: `people.py`, `places.py`, `desks.py` models and rooms, `say.py` voices, `music.py` the tune, `fingers.py` training, `sim.mjs` balance.

After a change, raise `?v=` in `index.html`.

## Checks
- `node tools/sim.mjs 1000`: a random player should win about half, one who knows the habit nearly always.
- Page: `?stop` stops the clock (`__lb.step(n)`, `__lb.draw()`), `?tap` buttons, `?fakecam` feeds come from `__lb.cam.feed`, `?level=N&go`, `?all`, `?q=low|medium|high|ultra`, `?peer=127.0.0.1:9000`.
- Finger reading: 96% right on 649 photos it had not learned from, one picture each. In a match open fingers must hold one number for .36 s (.62 s for 6), and a fist is a 0 only after it stayed shut 1.7 s past "show!", because every hand starts as a fist and opens late. Timings are in `js/config.js`.
