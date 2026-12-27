# Reel Raja

Cast, tempt and fight giant fish on four waters, then let every one go. Bansi (18) wants to find Raja, the fish that broke Dadi's rod, before Captain Dhanraj nets the moon pool.

Play: https://jayantai-dev.github.io/motiongaming/reel-raja/

## How it plays
1. **Cast** at a ring on the water. On the ring, more and bigger fish come.
2. **Tempt**: each kind of fish wants one lure and one way of moving it (let it hang, slow and steady, hops, darts).
3. **Strike** when it bites, not when it only nibbles.
4. **Fight**: reel while it rests, let it run, pull against its side runs, lift when it dives, lower the rod when it leaps, pump when it sulks. The dial is the pull on the line; the pale edge is how much line is left unhurt.
5. **Lift** it, see it, let it go.

12 days with a main goal and two extra stars each, 5 rods, 11 fish in the book, Open water (three lines, heavier and heavier fish), and turns for 2 to 4 friends.

## Controls
- Phone: pull down and let go to cast, left thumb (or tilt) for the rod, hold REEL.
- Laptop: Space, arrows, mouse.
- Phone as the rod: open the link or `#join-CODE`, flick to cast and strike, lean and lift to fight.
- Camera: two fists as if on a rod; circle the lower hand to reel.

## Files
`js/game.js` rules with no pictures (also holds the test player `bot`), `js/levels.js` fish, rods, days, story, `js/view.js` cameras, `js/land.js` the four waters, `js/water.js` waves and foam, `js/fish.js` fish shapes, `js/angler.js` Bansi, rod and line, `js/input.js` `motion.js` `pad.js` `webcam.js` controls, `js/music.js` tunes in Bhairav, Desh, Kafi and Kirwani, `js/audio.js` sounds, `js/main.js` screens. `tools/` makes the skies, portraits, fish skins and needles.

Every import carries `?v=1` (and `VER` in gfx.js): raise them all together on a change.

## Test hooks
`?stop` with `__rr.step(n, dt)`, `?level=N&go`, `?all=1`, `?auto=.8`, `?place=night`, `?q=0..2`, `?fixres`, `?peer=127.0.0.1:9000&code=ABCD`.

## Simplified for phones
Waves are a baked loop, the water mirror is a second view and not ray tracing, clouds are baked into the skies, and only a small foam grid near you is simulated live.

## Credits
Bansi and the portraits come from MakeHuman (CC0). three.js and PeerJS (MIT). Fonts: Bowlby One and Barlow (OFL). Everything else is made by the scripts here.
