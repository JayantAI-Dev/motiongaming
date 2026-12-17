# Tiny Turbo

RC car racing around the house. Nanu built Chhotu from an old radio, a toy motor and a lot of tape; race Rex and his friends through four places (living room, kitchen, backyard, rooftop) for the Terrace Cup.

- **Modes:** phone tilt (hold sideways like a wheel, Tilt on/off button during play), `#screen` big screen + up to 4 phones joining with `#join-CODE` (each phone picks any car the screen's Garage has unlocked and names it; names float over the cars), webcam (one raised hand steers, lift it high to boost; MediaPipe Pose from `../leg-day-express/vendor/mediapipe/`), and keys (← → steer, Space drift, Shift/X boost, ↓ brake, R back on track).
- **Road map:** 12 races (`js/levels.js`), each with a mission. Stars: top three (unlocks the next race), the mission, first place. Finishing a place gives Chhotu a part (spoiler, grippy tyres, bigger battery).
- **Code:** `path.js` racing line (relaxed Catmull-Rom, ramps), `track.js` mat/barriers/ramps/pads/patches, `places.js` the four rooms, `car.js` car models, `race.js` physics + computer drivers, `fx.js` particles and skid marks, `audio.js` tones only.
- **Test hooks:** `window.__tt` (`startRace(i)`, `step(dt)`, `G.race.autoHuman = 0.95` drives your car), `?all=1` unlocks every race, `?q=0/1/2` quality, `?fixres`.
