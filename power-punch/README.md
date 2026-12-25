# Power Punch

First-person boxing where you throw the punches: with a phone in your fist, your own hands in front of a camera, a finger, or the keys. Kayal (17) carries ice at Kasimedu harbour in Chennai. She finds red gloves in a rice tin, and nobody will say whose they were.

- **Fights**: 12 bouts in 4 places (Ice House, harbour, old cinema, National Arena). Stars: win, mission, finish with half your health. Every loss makes the next try a little easier, so nobody stays stuck.
- **Workout**: Master Anbu holds the pads and calls combinations. 3, 6 or 10 minutes in rounds of 90 seconds with 30 seconds to breathe, and a flat-out last 12 seconds. Minutes, punches and days in a row are kept on the device. Calories are only shown for phone and camera play and are a rough figure (7.8 MET, 60 kg).
- **Rules**: gloves shut = hook, gloves wide = straight, gloves low = head shots. Slip straights and uppercuts, duck hooks, never duck an uppercut. An orange glove breaks a block. A late block is a parry. A full power bar makes the next cross, hook or uppercut a Power Punch.

## Controls

| | Punch | Defend |
|---|---|---|
| Touch | tap a side: straight, swipe in: hook, swipe up: uppercut | swipe out: slip, swipe down: duck, hold: block |
| Tilt | as touch | lean to slip, dip the top to duck |
| Keys | A D straight, Q E hook, Z C uppercut | arrows slip and duck, up or Space block |
| Phone as a fist (`#join-CODE`, one or two phones) | punch | tip to slip, drop to duck, hold still at the chin to block |
| Camera | punch | lean, bend the knees, fists at the chin |

## Files

`js/fight.js` rules and opponents' minds, `js/levels.js` every number about an opponent plus the story, `js/fighter.js` the boxers' animation, `js/view.js` camera, your arms and effects, `js/world.js` places, `js/workout.js` pad work, `js/pad.js` punch detection on the phone, `js/webcam.js` punch detection on camera, `js/input.js` touch, mouse, keys and tilt.

Places are path-traced in Blender (`tools/places.py`), people come from MakeHuman CC0 assets (`tools/people.py`). Bump `?v=` in every import on each release.

## Test hooks

`?stop` with `__pp.step(n)`, `?level=N&go`, `?work=3`, `?all=1`, `?auto=.8` (plays itself), `?place=dock`, `?code=ABCD`, `?peer=127.0.0.1:9000`.

Fonts: Alfa Slab One and Mukta (OFL). three.js and PeerJS (MIT).
