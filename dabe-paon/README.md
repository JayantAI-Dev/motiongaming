# Dabe Paon

A museum heist for one or two players. *Dabe paon* is Hindi for "on tiptoe". Billi's grandmother Nani was the best lockmaker in the city, but her hands shake now. Seth Daulatram's museum is full of treasures taken from villages, so Billi goes in at night, with Nani whispering in her ear from a van, and brings them home one by one. Twelve heists in four wings, three stars in each (bring it out, never be seen, the mission of the night), then **Every night**, which goes on until you are caught.

## Playing

| | Walk | Run | Use | Coin | Safe dial |
|---|---|---|---|---|---|
| Laptop | Arrows or WASD | Shift | Space | Click the floor, or hold Q | Left / right, or drag it |
| Phone | Left thumb, or tilt (switch on screen) | Right thumb | Right thumb | Hold to aim, let go | Finger round the dial |
| Camera | Lift a hand and move it | Reach far | Other hand up | Q or click | Two fists turned like a wheel |
| Phone as Billi's hands | Left thumb or tilt | Button | Button | Hold and let go | Hold the screen and twist the phone |

G throws gulal, the colour powder that shows hidden beams. P or Escape pauses.

- **Light is the rule.** The eye on screen opens with the light that really falls on Billi. Guards see what is in their torch, and further when you stand in moonlight or lamplight.
- **Sound.** Carpet is silent, wood creaks, running carries. Rings on the floor show how far a noise goes; amber rings are guards behind a wall.
- **Guards know only what they saw or heard.** They walk to where the noise was, look into a few corners and give up. Captain Thapar has sharper eyes.
- **Statues.** Climb on an empty plinth and keep your balance until the guard has finished staring.
- **Safes.** Turn until one deep click, stop, turn the other way. **Scales.** Pour sand until the needle stands up; the sand still in the air counts too.
- Being caught puts you back at the last safe point.

**Play with a friend**: open the game on a laptop and scan the square. One phone can be Billi's hands. Another can be Nani: she sees the plan with every guard on it, cuts the lights in a room and makes telephones ring.

## How the picture is made

The look follows a list of film techniques, made to fit a phone's browser:

| Technique | Here |
|---|---|
| Global illumination | Moonlight and lamplight are path traced once in Blender (`tools/build.py`) and stored as two separate sets, so lamps can go out while you play. The same pictures tell the rules how bright each spot is (`js/lux.js`) |
| Volumetric light | Marched live through dusty air: moon shafts, torches, camera eyes (`js/gfx.js`) |
| Ray tracing | Polished floors show a mirrored second view; torch beams are traced against the plan of the building (`Beams` in `js/world.js`) |
| Fluid simulation | A small live flow carries dust and gulal round whoever walks through it (`js/fluid.js`) |
| PBR, dense geometry, procedural places | Every prop, wall and floor is made by code in `tools/` (about 250,000 to 330,000 points a wing) |

Not used, because they do not suit an indoor game: the ocean and cloud techniques. Three quality steps (`?q=0..2`) are picked at the start and the resolution then follows the frame time.

## Files

`js/heist.js` rules (no pictures) · `js/hands.js` safe dial and scale · `js/levels.js` story and heists · `js/nights.js`, `js/nightlist.js` endless mode · `js/places.js` plans of the four wings · `js/grid.js` walls, sight, paths · `js/world.js` building, walls that open towards you, beams · `js/people.js` how people move · `js/show.js` a heist on screen · `js/closeup.js` dial and scale up close · `js/main.js` screens and loop · `js/pad.js`, `js/net.js`, `js/relay.js` phones · `js/webcam.js`, `js/motion.js`, `js/input.js` body, tilt, keys · `js/audio.js` sounds, all made in code · `js/bot.js` a careful robot thief for tests.

`tools/check.mjs` proves that every heist can be done without being seen (run it after changing `levels.js`, `places.js` or the light). `tools/nights.mjs` finds the nights for the endless mode. `tools/build.py PLACE` builds and lights a wing (Blender as a Python module, about 8 minutes without a GPU), `tools/people.py` the people, `tools/textures.py` surfaces and paintings.

Test hooks: `?level=N&go`, `?all=1` (everything open, nothing saved), `?auto=1` (the robot thief plays), `?night=N`, `?stop` (step with `__dp.step(n)`), `?peer=host:port&code=ABCD`.

Every module import carries `?v=1`; raise it everywhere, and `VER` in `js/gfx.js`, when a file changes.

## Credits

three.js, PeerJS, qrcode-generator and fflate (MIT, licences in `vendor/`), MediaPipe pose tracking (Apache 2.0, shared with Leg Day Express), people built on MakeHuman's CC0 body data, fonts Rozha One and Mukta (SIL Open Font License, in `fonts/`).
