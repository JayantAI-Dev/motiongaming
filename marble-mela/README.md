# Marble Mela

Kancha, a small glass marble, fell out of Mithi's pocket on the first day of the fair. Tip the board and roll him across twelve wooden toy boards to the giant wheel before the mela packs up. Gajju the wooden elephant helps. Lattu the spinning top does not.

## Play

- **Story:** 12 boards in 4 places. Each board gives three stars: reach the finish, do the mission, beat the time. Stars unlock new marbles.
- **Endless mela:** boards are built as you go. Reach the flag before the clock runs out; each bell is a second.
- **Big screen:** open it on a laptop or TV, then up to 4 phones scan the code. Each phone is a tray with its own marble. One phone can play the story; two to four race.

| Control | How |
| --- | --- |
| Phone | Tip it like a tray. "Tilt: on" switches to dragging. "Level it" makes the way you hold it flat. Shake or tap Hop to jump. |
| Touch | Drag anywhere |
| Keys | Arrows or WASD, Space to hop, P to pause, R to start again |
| Camera | Hold out both hands as if carrying a tray and tip it |

Tokens: steel (breaks clay, ignores fans), lacquer coat (one free fall), hop (three jumps), slow time.

## How it is made

- `js/physics.js` is the marble: 120 steps a second, ramps, holes, fans, papads that crack, a bowl you ride round, a tube and the wheel. It runs without a browser.
- `js/levels.js` holds the boards as text maps, `js/gen.js` builds the endless ones.
- `js/board.js`, `js/toys.js`, `js/paint.js` build the toys and paint the wood; `js/marble.js` is the glass; `js/gfx.js` the light and the lens.
- `tools/mela.py` paints the four fairgrounds in Blender, `tools/wood.py` the wood.
- `node tools/bot.mjs` rolls every story board with a robot player; `node tools/bot.mjs --gen` does 560 endless ones.

For testing: `?stop` with `__mm.step(n)`, `?level=N&go`, `?all`, `?auto` (robot plays), `?q=0..2` (quality), `?peer=127.0.0.1:9000`.

Fonts: Modak and Mukta (SIL Open Font License, `fonts/OFL.txt`). Libraries and their licences are in `vendor/`.
