# Himalayan Snowboard

Carve down a Himalayan mountain at sunrise: powder spray, prayer-flag gates, kickers, yaks, blue poppies, and an avalanche at your back.

## Runs
- **Mountain runs**: a road map of 12 fixed runs (`js/levels.js`) from the summit to the monastery. Stars: 1 for the finish, 2 for the points target, 3 for the run's challenge (poppies, every gate, a spin, no crashes, a time). Finishing a run opens the next; stars are in localStorage `hs-stars`. Runs 9 and 12 have the avalanche.
- **Avalanche run**: endless. The avalanche speeds up over time; crashes and slow carving let it catch you.

## Controls
- **Camera** (computers, default): lean your body left/right to carve, crouch or lean in to tuck, hop or throw both hands up to jump, lean in the air to spin. C recentres. Body tracking is MediaPipe Pose, loaded from `../leg-day-express/vendor/mediapipe/` (don't delete it there). Nothing leaves the device.
- **Phone alone**: tilt like a steering wheel, tap or JUMP to jump, hold TUCK (or tip the phone away). The phone button in the HUD turns tilt on or off mid-run (off = drag to steer).
- **Big screen + phone**: `#screen` on the laptop/TV shows a room code; the phone opens `#join-CODE` and becomes the controller (tilt + TUCK + JUMP, buzzes on crashes). PeerJS prefix `himalayansnow-v1-`, MQTT relay topic `himalayansnow/v1/`.
- **Keys**: arrows / WASD, Space to jump, Esc to pause.

## Code
- `js/world.js`: the run's height function (shared by physics and meshes), terrain chunks, snow material with sparkle, sunrise sky, far peaks, sea of clouds.
- `js/props.js`: forests, chortens, flag gates, poppies, kickers (they add to `ground()`), logs, rocks, yaks, and the course builder.
- `js/rider.js`, `js/fx.js` (powder, track, ice crystals, avalanche cloud), `js/audio.js` (tones only, no noise), `js/camera.js`, `js/tilt.js`, `js/net.js`, `js/relay.js`, `js/main.js`.
- `?q=0/1/2` quality, `?fixres` turns off dynamic resolution. Bump every `?v=N` import on each release.
