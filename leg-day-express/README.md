# Leg Day Express

(First released as "Bus No. 11"; the old `bus-no-11/` link redirects here.)

"Going by bus number 11" is Indian slang for going on your own two legs. In Leg Day Express your legs are the bus: a three-lane city runner that only moves when you do.

## Play

- **Run on this phone**: hold the phone at your chest with both hands, screen facing you, and jog on the spot.
- **Big screen + phone** (`#screen`): the laptop or TV shows the game and a 4-letter code; the phone joins with the code (`#join-CODE`) and becomes the controller and step counter.
- **🎮 Normal mode** (desktop and phone, "Play with: Normal"): a classic runner. The runner runs by itself; arrows/WASD/Space on a computer, swipes on a phone. Steps are not counted. Also the fallback when the camera can't start.
- **Walk mode**: a plain step counter with the screen kept on.

## Story: My Legs Are the Bus

Ravi keeps missing Bus No. 11, so he runs everywhere, and the city starts to notice. Six chapters told as phone chats (`js/story.js`): reach school before the bell, collect Papa's tiffins, run for Coach Mehta without crashing, gather marigolds for the pandal, race the No. 11 bus to the depot (it stops at bus stops), and the junior city marathon. Each chapter gives up to 3 stars (finish, one crash or less, 40 coins); the next unlocks when you finish one. Progress: localStorage `b11-story`.

## Moves

| You do | The runner |
|---|---|
| Walk / jog / run on the spot | runs; your steps per minute set the speed (walk ≈ 6 m/s, jog ≈ 10, sprint up to 14) |
| Lean or tilt the phone left / right | switches lane |
| Hop (or tip the top of the phone toward you) | jumps |
| Tip the top of the phone away | ducks |
| Swipe on the screen | same moves, always works |

## Course

Three districts, 600 m each, in a loop: **Bazaar Lane** (shops, signs, bunting), **Sea Face** (promenade and palms), **Garden Road** (trees and gulmohar). Obstacles: hurdles and pipes to jump, banners to duck, fruit carts, cows, wrong-side autos and the parked No. 11 bus to dodge. Coins, plus power-ups: magnet, double coins, shield, spring shoes.

Nothing solid can be run through. Hit a bus, auto, cart, cow or cyclist and the runner is knocked down, then stands blocked until you switch lanes; trip on a hurdle and you fall forward (the hurdle falls over); pipes must be jumped and banners ducked. Moving into the side of something bumps you back. Autos brake when they hit you, cows wander across lanes, the milkman cycles ahead of you.

Free run workouts: 3, 5 or 10 minutes (a crash costs time) or Endless (3 hearts).

## Fitness

Steps are saved on the device that senses them (localStorage `b11-days`): the player picks a daily goal (3k to 15k presets or a custom number, `meta.goal`, default 10,000) and 20 stars fill it, a badge every 1,000 (10 badges, counted each time you earn them), a streak for days with 1,000+ steps, and a 7-day chart. Five runner outfits unlock with badges. Calories (0.04 kcal/step) and distance (0.75 m/step) are rough estimates.

Browsers cannot count steps while the screen is off or the page is in the background, so the game keeps the screen awake while it runs.

## Code

`js/world.js` street segments and districts, `js/tex.js` painted textures, `js/runner.js` the runner, `js/obstacles.js` obstacles/coins/power-ups and course rows, `js/motion.js` pedometer and gestures, `js/fitness.js` step log, `js/audio.js` tones and a beat that follows your cadence, `js/net.js` PeerJS room (prefix `busno11-v1-`). `?q=0/1/2` sets quality; `?peer=host:port` uses a local PeerJS server for testing.

## Stamina and snacks

Running drains a stamina meter (a full bar lasts about 700 m at a jog, less when sprinting; crashes cost a little). The HUD shows the percentage and a state (Fresh, Warming up, Tired, Exhausted, Catching breath, Water break). As stamina drops the runner slumps, swings its arms less and slows down. Standing still refills it: the runner catches its breath, puts its hands on its knees when exhausted, then sips from a water bottle. In keyboard mode the runner takes a water break by itself when it runs out. Snacks on the road refill it: 💧 water (+22), 🍌 banana (+32), 🧃 electrolytes (+35 and slower tiring for 12 s) and ⚡ glucose (+45 plus a 5-second speed rush). More snacks show up when you're tired.

## Jumping

A jump peaks at about 2.2 m and lasts about 0.9 s. Barriers and pipes count as cleared above 62% of their height, and low blockers (carts, cows, cyclists) can be hopped over. Autos and buses still need a lane change.

## Share card

`js/share.js` draws a 1080×1350 card of today's steps, goal, km, kcal, streak and badges. On phones it opens the share sheet with the picture (WhatsApp and others); elsewhere it saves the picture and opens WhatsApp with the text. Buttons are on the results screen and in Your steps.

## Runner

Open 🏃 Runner on the home screen to type your own name and pick a male or female runner (and outfit). The story uses your name and he/she to match; it asks for a name the first time you open it.

## Pairing a phone with the big screen

The phone first tries a direct WebRTC link (PeerJS). If that doesn't open within a few seconds, for example because the phone is on mobile data or the Wi-Fi keeps devices apart, it also tries a backup link through a free public MQTT broker (`js/relay.js`, broker.emqx.io, then broker.hivemq.com). Only the room code, steps and button presses go over it. For testing: `?peer=host:port` points at a local PeerJS server and `?relay=ws://host:port` at a local MQTT broker.

## Camera mode (computers)

On a computer, "Play with: 📷 Camera" (the default) turns the webcam into the controller. On a phone the chips are 📷 Camera (default, phone stood upright about 1 to 1.5 m away; `b11-ctl-m`), 📱 Hold phone (motion sensors) and 🎮 Normal. In Big screen mode the joined phone can tap "Use this phone's camera" to watch you instead of being held, sending steps, lanes, hops and arm poses to the screen. The preview is a tall 3:4 box with a body outline and Shoulders/Hips/Knees checks. MediaPipe Pose Landmarker (lite model, vendored in `vendor/mediapipe/`, Apache 2.0) runs on the device in a background thread (`js/pose-worker.js`, GPU then CPU; `?main=1` forces the old on-page path), reading the newest camera frame at about 480 px so the game never waits for it. Waist up is enough; knees in view track best. `js/camera.js`:
- run: only the legs: knees or ankles taking turns to rise, or, waist up, the whole body bouncing with each step (hips and shoulders rising together; arm waving or leaning never counts). Two steps start the runner; stop and it stops within about half a second (no auto-jog in camera mode)
- lanes: lean left or right (shoulder tilt plus sideways shift), one lane per lean; the centre slowly follows where you are
- with only head and shoulders in view, the bob of jogging on the spot counts the steps
- jump: shoulders pop up (hop); duck: shoulders drop, and the runner tucks into a forward roll
- the runner leans as you lean
- arms: raise a hand and the runner raises the same hand
Points MediaPipe guesses outside the picture are ignored. Arrow keys still work; no camera falls back to Normal mode.

Module imports carry `?v=N`; on each release bump it in index.html (also `window.LDE_V`), every import, and `version.json`. A page that finds a newer `version.json` (on load, or when its tab comes back into view) reloads itself, unless a run is in progress.


## Live sky (time of day and weather)

The road follows the player's clock (dawn, morning, noon, evening, dusk, night, using today's sunrise and sunset where known) and, once location is allowed, the real weather where they are: clear, cloudy, drizzle, rain, storm (silent lightning) or fog. `js/weather.js` asks Open-Meteo (free, no key) with coordinates rounded to 2 decimals and caches the answer for 20 minutes (`lde-wx`). Location is asked once from a home-screen strip (`lde-wx-ok`); without it the sky follows the clock only. "🌤 Sky" on the home screen switches between Live and a hand-picked time and weather (`lde-sky`). `world.setSky(time, wx)` sets the sky shader (clouds, stars, lightning flash), fog, lights, rain streaks, wet roads, lamp light pools and lit windows and shop signs after dark.

## Run with a friend (online, from anywhere)

"👥 Run with a friend" on the home screen opens a room (`js/duo.js`): pick a team step goal (1,000 to 10,000), then invite by WhatsApp or link (`#run-CODE`) or share the 4-letter code. The friend plays on their own device, anywhere, with any controls. Both press Start together; each sees the other's see-through runner with a name tag at their real distance, a shared team bar (you + friend), and who is ahead. The run ends for both when the team goal is reached; steps also count toward each player's own day. The link uses the same pairing as the big screen (PeerJS direct, MQTT relay fallback). A dropped guest rejoins by itself. Normal mode doesn't add steps.

## Dressed for the weather, and the look

People on the pavement follow the temperature and weather (live, or the Sky picker's Cold / Mild / Hot): below 16 °C they wear hoodies, sweaters, track pants, beanies and scarves (and the runner pulls on long sleeves); from 33 °C, caps; in rain most carry umbrellas and the rest put hoods up and hurry (`runner.setWear`). Graphics: on computers a bloom glow on lamps, signs and lit windows plus a light colour grade and vignette (turns itself off if the frame rate drops; `?fx=0/1`); wet, shiny roads with puddles and splash rings in the rain; drifting clouds.

## Painted look

The home, loading and story screens used to show watercolour posters; they were removed in v44 because they clashed with the 3D game.


Painted pieces from Gemini in `img/` (WebP): the dawn coastal panorama painted into the sky (tinted per time of day, faded by cloud), a painted apartment block and a chai stall front mixed in with the street's buildings. The 3D is cel-shaded (`js/toon.js`: `MeshToonMaterial` with a soft three-band ramp; wet road and puddles stay glossy). On computers a screen pass adds soft brown ink lines, watercolour blotches and paper grain (part of the glow pass, so it turns off with it); phones get a faint paper-grain sheet instead. Since v43 the cel shading, ink lines and paper grain are off by default (soft shading reads better next to the new runners); `?toon=1` turns them back on.

## Runners from the drawings (v43)

The male and female runners, and the people on the pavement, are 3D models built from the two Gemini runner drawings (front-on, full body). They were made with a headless Blender script, not an image-to-3D service: the drawing's outline is traced into rounded body parts (measured across each limb), fused into one mesh, painted with the drawing from the front and a matching painted back (hair over the head, bib and zip painted out), and given a skeleton whose bones match the game's joints, so the existing run, jump, roll, drink and fall moves drive them as before.

- `models/male.glb`, `models/female.glb`: skinned meshes (about 16k triangles), bones `pelvis torso head shL elL wrL shR elR wrR hipL knL anL hipR knR anR` (+ `tail1 tail2` for the ponytail), every bone pointing up with no rest rotation.
- `models/*-front.webp`, `*-back.webp`: the painting; `male-plain.webp` is the front without the race bib, used by pedestrians.
- `models/*-mask.webp`: recolour mask (R top, G shorts, B bare arms and legs) so outfits, weather sleeves and track pants recolour the painting while keeping its shading.
- `js/figure.js` loads them and makes copies; `js/runner.js` uses them when they loaded (12 s limit) and falls back to the old built-in runner otherwise. `?old=1` forces the old runner.

## Street props from CAD (v45)

Parked scooters, the auto-rickshaw obstacle and the street lamps are rounded models built in code with build123d (the `render` skill) instead of stacked boxes; see `tools/props/`. `?props=0` shows the old boxes.

## v49: street detail, planted feet, open-source helpers
- Shops are real recesses (back wall of goods 1.45 m in, side walls, ceiling, shutter box); six kinds of shop
  interiors painted in `tex.js shopInt()`, lit from inside and glowing warmly at night.
- Road (512x1024), footpath tiles and building fronts (512 px) redrawn sharper; a zebra crossing with signals and a
  roadside shrine every 7th bazaar segment (`world.js junction()`).
- Gait: feet are placed by two-bone IK (`runner.js legIK`), so the stance foot stays planted while the body passes
  over it; hips ride the stance leg and fly a short arc between steps. Landings bend the knees, dip the camera
  (skipped with reduced motion) and kick up dust.
- Open source used: [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT): models packed with `gltfpack -cc -noq -kn -km -ke -kv`,
  decoded by `vendor/jsm/libs/meshopt_decoder.module.js` (about half the download). [FastNoise Lite](https://github.com/Auburn/FastNoiseLite) (MIT):
  `vendor/FastNoiseLite.min.js` for natural wear on the road texture. Licences in `vendor/`.
- Repack after a Blender rebuild: `npx gltfpack -i male.glb -o models/male.glb -cc -noq -kn -km -ke -kv`
  (keep `-noq`: the props' geometry is merged into the street as plain floats).
