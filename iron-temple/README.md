# Iron Temple

A realistic gym game. Walk around a warehouse gym (mirror wall, city windows, racks, cable towers, treadmills, other people training) and train like you would for real: pick a weight, do your set, rest, repeat.

## Modes
- **The Program**: 12 sessions with Coach Bala (`js/levels.js`): First day, Chest, Back, Shoulders, Biceps, Triceps, Legs, Cardio intervals, Push, Pull, Full body, Test Day. Stars: 1 for finishing every set, +1 per mission (perfect reps, form %, rest time, no failed reps, weight targets, volume, treadmill time). Next session opens with any star. `it-stars`.
- **Open gym**: walk anywhere (WASD / stick, drag to look), walk up to a station and press E / Use to train any exercise, unlimited sets.

## How a set works
- p goes 0 to 1 through the lifting part of a rep. Counted at the top after the bottom was reached; half reps don't count.
- **Keys / touch**: hold Space (or the button) to lift, let go to lower. Let go right at the top for a perfect rep. Strength drains per rep from your 1-rep max (`repsAt`, Epley); heavy sets slow down and can fail (spotter). Rest recovers strength (rest clock runs 3x).
- **Camera**: MediaPipe Pose (loaded from `../leg-day-express/vendor/mediapipe/`, keep it there). Each exercise has a `track` signal (elbow angle, hands height, hands apart, body height) with a self-adjusting range (`js/camera.js`). Treadmill steps from knees/ankles, arm pumps as fallback.
- **Phone in hand**: orientation change for curls/raises/flys, accelerometer displacement for presses/pulls/squats, pedometer for the treadmill (`js/motion.js`). Buzzes per rep. The HUD Camera/Motion button switches to keys/touch mid-session.
- Finishing an exercise with form ≥ 75% raises its 1RM by 2.5% (`it-rm`). PRs in `it-pr`.

## Code
- `js/athlete.js`: jointed body + two-bone IK (hands on bars/handles, feet on the floor).
- `js/exercises.js`: 20 exercises, pose families, camera views, coaching tips.
- `js/equip.js`, `js/gym.js` (room, lights, mirror Reflector, stations, walk grid + A*), `js/stage.js` (renderer, bloom, gear, camera), `js/main.js` (game), `js/audio.js`.
- `?q=0/1/2` quality, `?level=N` jump into a session, `?all` unlocks the map. Test hooks on `window.__it` (`sim(n, dt, bot)` runs the logic without drawing). Bump every `?v=N` import on each release.
