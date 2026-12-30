# Takkar

Bike races with fists on Indian roads. Zoya, a mechanic, rides her uncle's old Buddhu 350 against Rudra's gang to win back the garage and his bike Toofan, while Inspector Damini waits behind the hoardings. 12 races with missions and stars on 4 roads (Konkan coast, Thar desert, monsoon ghats, Ladakh pass), then the endless Long Haul. Names, characters, art and music are original.

## Play
- The bike pulls by itself. Steer, brake, hit, kick, turbo.
- Keys: arrows or WASD, Space hits, X kicks, Shift is turbo, C changes the camera, Esc pauses.
- Touch: left thumb steers (or tilt, switched on and off during the race), right thumb has the buttons.
- Camera: two fists as a handlebar, one hand up hits, both hands up kick, turbo fires when Josh is full.
- Phones: up to 4 as controllers on a split screen, plus a keyboard rider. Left thumb steers from anywhere on the left half, right thumb has the buttons; upright or sideways, tilt is a switch. Riders in a shared race get a helping hand (`help` in `js/race.js`): calmer steering, a nudge round traffic, no broken bikes.
- Hit a rider as they swing and their weapon is yours. A kick into traffic does more than the kick. A stopped bike near the police is an arrested bike.
- Fallen riders get up and run back to their bikes. Nobody is seriously hurt.

## Files
- `js/race.js` the rules, without pictures. `js/levels.js` places, races and balance. `js/line.js` the road.
- `js/show.js` riders, traffic, animals and cameras. `js/bikes.js` bikes and rider poses. `js/world.js` road, signs, towns. `js/land.js` ground, plants, sea. `js/gfx.js` sky, air, final picture.
- `js/main.js` screens, map, garage, split screen. `js/input.js`, `js/pad.js`, `js/webcam.js`, `js/net.js` controls. `js/audio.js`, `js/music.js` sound.
- `tools/` makes the maps, skies and models (Python, Blender's bpy). `node tools/sim.mjs 8` rides every race with three kinds of rider to check the balance.

After a change, raise `?v=` on every import and `VER` in `js/gfx.js`.

## Test hooks
`?stop` stops the loop (`__tk.step(n, dt, draw)` steps it), `?fixres` keeps the resolution, `?q=0..2` quality, `?level=N`, `&go` starts it, `?all=1` opens everything, `?auto=.95` rides by itself, `?peer=host:port` and `?code=ABCD` for a local PeerJS server.

Fonts: Bungee, Modak, Mukta (SIL Open Font License, `fonts/OFL.txt`).
