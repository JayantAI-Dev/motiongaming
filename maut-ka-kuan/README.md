# Maut Ka Kuan

A well of death show for one to four riders. *Maut ka kuan* is the wooden well at Indian fairs where motorbikes ride round the inside of the wall. Billu (19) sells peanuts at the fair. When Shabnam, queen of the wall, breaks her wrist, Billu rides in her place: twelve shows at four fairs, against Tony and his steel cage. Nobody is hurt; a fall ends in the straw.

## Playing

| | Up / down the wall | Gas | Stunt (hold) | Grab a note |
|---|---|---|---|---|
| Laptop | Right / left or D / A | Up or W (down brakes) | Space | Enter, Shift or F |
| Phone | Left thumb, or tilt (switch on screen) | Right thumb | Right thumb | Right thumb |
| Camera | Two fists turned like a handlebar, or lean | By itself | Both hands up | One hand up |
| Phone as handlebar | Turn it | Right thumb | Left thumb | Right thumb |

- **Speed holds you up.** The tyres stick when v²/r pushes the bike hard enough into the wood. Too slow and it slides, too fast for too long and your eyes go dark.
- **Showing off costs speed.** From the second step a stunt closes the throttle. Hold to go up the ladder (Salaam, Azaad, Side Saddle, Lie Back, The Falcon), steer against the wobble, let go to be paid. The same stunt again and again pays less.
- **Notes** hang over the rim. High ones pay more, matching the height pays half as much again, and grabbing during a stunt pays double.
- The strip at the top is the wall laid flat, one lap ahead: notes, bad boards, other riders.
- Later shows add wet boards, missing boards, power cuts, requests from the crowd, Chacha's car, Tony, and riding hand in hand with Shabnam (hold Grab next to her).

A third of the takings buys engine, tyres and seat upgrades; stars unlock bikes. A lost show gets a little steadier next time. The **All-Night Show** (endless, three falls) opens after three shows. **Ride with friends**: up to four phones on one split screen, or phones and a keyboard; the most money wins.

## How the picture is made

| Technique | Here |
|---|---|
| Global illumination | Light baked per fair in Blender Cycles (`tools/bake.py`) |
| Dense geometry, PBR | Bike, car and helmet from `tools/machines.py`, riders from `tools/people.py`, worn wood with live reflections of the fair |
| Volumetric light | Lamp cones with drifting dust and screen-space shafts |
| Ray-marched clouds | Marched once in `tools/skies.py`, stored in the sky pictures |
| Procedural | Boards, paint, tent, bulbs and big wheel are built in `js/arena.js` |
| Fluid simulation | Not used. Smoke and dust are particles; tyres draw live marks on the wood |
| FFT ocean, ray-traced water | Not used: there is no sea here |

Three quality steps (`?q=0..2`) are picked at the start, and the resolution then follows the frame time.

## Files

`js/ride.js` rules and physics, no pictures · `js/well.js` shape of the well (keep in step with `tools/bake.py`) · `js/levels.js` fairs, shows, story, bikes, balance · `js/arena.js` well, tent, crowd · `js/show.js` machines, notes, cameras · `js/machine.js`, `js/person.js` bike, car, poses · `js/dials.js` speed, balance, strip · `js/main.js` screens and loop · `js/pad.js`, `js/net.js`, `js/relay.js` phone controller · `js/webcam.js`, `js/motion.js` body and tilt · `js/audio.js` sounds, `js/music.js` written tunes in Khamaj, Desh, Kirwani and Bhairavi.

Every module import carries `?v=1`; raise it everywhere (and `VER` in `js/gfx.js`) when a file changes.

## Test hooks

`?stop` no drawing loop (then `__mk.step(n, dt, draw)`), `?fixres`, `?level=N&go` (0 for the All-Night Show), `?all=1`, `?auto=.9`, `?q=0..2`, `?peer=127.0.0.1:9000`, `?code=ABCD`.

## Credits

three.js, PeerJS, qrcode-generator (MIT), MediaPipe Pose (Apache 2.0, shared with Leg Day Express), Yatra One and Mukta fonts (OFL), MakeHuman people (CC0). Licences are in `vendor/` and `fonts/`.
