// The twelve boards. Each cell is drawn as a separator and two characters, with walls written between the cells:
//   S start  F finish  * bell  $ gold bell  O hole (O1-O9: which side of the cell, like a number pad)  ## nothing there
//   C lamp (checkpoint)  Ps steel  Pl lacquer coat  Ph hops  Pt slow time  D dhol  a,b buttons (doors AA, BB)  G ghee  I mirror  T papad
//   rn/rs/re/rw ramp going up that way  cn/cs/ce/cw moving belt      walls: -- |  solid, == low rail, !! clay (steel breaks it)
// h = storey of each cell. x = moving parts, in cells from the top left corner. x,y .5 is the middle of a cell.
export const PLACES = {
  morning: { n: 'Morning ground', s: 'The tents are still going up', sky: 'morning', yaw: 0, key: [-.55, 1.15, .55], keyC: '#ffd3a0', keyI: 3.0, env: .62, hemi: ['#cfe0ff', '#a87f58', .35], ex: 1.0, cloth: ['#1f5f8b', '#f3e6cb', '#e2a126'], wall: ['#c5301f', '#eeb021'], floor: 'maple', grade: [1.02, 1, .97], gain: 1 },
  lane: { n: 'Toy lane', s: 'Afternoon, and every stall is open', sky: 'lane', yaw: 0, key: [.6, 1.25, .35], keyC: '#fff0d2', keyI: 3.4, env: .6, hemi: ['#d8ecff', '#b99468', .35], ex: .96, cloth: ['#a82a3a', '#f6e8cc', '#efb43a'], wall: ['#0f8d86', '#f08a24'], floor: 'maple', grade: [1.01, 1, .98], gain: 1 },
  wheel: { n: 'Wheel square', s: 'The bulbs come on at dusk', sky: 'wheel', yaw: 0, key: [-.35, 1.2, .5], keyC: '#ffc98a', keyI: 2.7, env: .95, hemi: ['#8f9ff0', '#7a4a3a', .55], ex: 1.05, cloth: ['#3b2a63', '#f0d9b8', '#e0693f'], wall: ['#7b3fa8', '#f2b233'], floor: 'honey', grade: [1.03, .99, 1.0], gain: 1.1 },
  night: { n: 'The last night', s: 'Tomorrow the mela packs up', sky: 'night', yaw: 0, key: [.4, 1.2, .45], keyC: '#ffc27c', keyI: 2.5, env: 1.0, hemi: ['#7c88e6', '#5a3636', .5], ex: 1.08, cloth: ['#14304f', '#efe0bd', '#c9405f'], wall: ['#1c56b0', '#e9447a'], floor: 'honey', grade: [1.03, .99, 1.01], gain: 1.15 },
};
export const ORDER = ['morning', 'lane', 'wheel', 'night'];
export const LEVELS = [
{ n: 'First Roll', place: 'morning', par: 26, m: { t: 'beads', s: 'Collect all 6 bells' }, tip: 'Tip the board and Kancha rolls.',
  say: [['gajju', 'Hello, little marble. Did you roll out of somebody’s pocket?'], ['kancha', 'Mithi’s pocket. Yesterday. She’ll be back on the last night to ride the giant wheel.'], ['gajju', 'Then we have to get you to that wheel. It’s across the whole mela, and every stall between here and there is a board. Come on.']],
  win: ['gajju', 'You roll very straight for a round person.'],
  map: `
+--+--+--+--+--+
|F           * |
+--+--+--+--+  +
|*             |
+  +--+--+--+--+
|            * |
+--+--+--+--+  +
|C             |
+  +--+  +--+--+
|*    |      * |
+  +  +--+--+  +
|   * |        |
+--+  +  +--+--+
|S             |
+--+--+--+--+--+` },
{ n: 'Elephant Walk', place: 'morning', par: 36, m: { t: 'nobonk', s: 'Don’t get bumped by an elephant' }, tip: 'Wait for a gap, then go.',
  say: [['gajju', 'These are my cousins. They walk up and down all day and they do not look where they’re going.'], ['kancha', 'What if they step on me?'], ['gajju', 'You’re glass and they’re on wheels. You’ll slide. It’s embarrassing, not dangerous.']],
  win: ['gajju', 'My cousins say sorry. They say it to everybody.'],
  map: `
+--+--+--+--+--+--+
|*     F        * |
+  +--+--+--+--+  +
|                 |
+--+--+  +  +--+--+
 ## ##|rn rn|## ## 
+--+--+  +  +--+--+
|*              * |
+  +--+--+--+--+  +
|  |*  C     * |  |
+  +  +  +  +  +  +
|                 |
+--+--+  +  +--+--+
 ## ##|     |## ## 
+--+--+  +  +--+--+
|                 |
+  +--+--+--+--+  +
|*     S        * |
+--+--+--+--+--+--+`,
  h: ['111111', '111111', '000000', '000000', '000000', '000000', '000000', '000000', '000000'],
  x: [{ t: 'slide', x: .7, y: 7.5, x2: 5.3, y2: 7.5, T: 5.2 }, { t: 'slide', x: 5.3, y: 3.5, x2: .7, y2: 3.5, T: 5.4 }, { t: 'slide', x: .7, y: 1.5, x2: 5.3, y2: 1.5, T: 4.6 }] },
{ n: 'Mind the Holes', place: 'morning', par: 30, m: { t: 'falls', n: 0, s: 'Finish without a single fall' }, tip: 'Holes. Roll around them. A lamp brings you back if you fall.',
  say: [['gajju', 'This stall man drills holes in everything. He says that’s what makes it a game.'], ['kancha', 'Where do they go?'], ['gajju', 'Under. Then he picks you up and puts you by the last lamp you lit. He’s nice about it. The red token is a coat of lacquer: it saves you once.']],
  win: ['gajju', 'Look, the stall lane is opening. That’s the smell of jalebi. Ignore it, you have no mouth.'],
  map: `
+--+--+--+--+--+--+
|      O8    O2 F |
+  +  +--+--+--+--+
|            O5   |
+  +  +  +  +  +  +
|*  O3          O1|
+--+--+--+--+  +  +
|         O8      |
+  +  +  +  +  +  +
|C     O2    O2 * |
+  +  +--+--+--+--+
|*           *  Pl|
+  +  +  +  +  +  +
|   O7    O3      |
+--+--+--+--+  +  +
|      O8         |
+  +  +  +  +  +  +
|S        O2    * |
+--+--+--+--+--+--+` },
{ n: 'Pinwheel Corner', place: 'lane', par: 44, m: { t: 'clay', s: 'Break all 4 clay walls' }, tip: 'The steel token makes you heavy. Clay walls break.',
  say: [['kancha', 'Those are the biggest pinwheels I’ve ever seen.'], ['gajju', 'They don’t stop for anybody. Go round the way they’re going.'], ['gajju', 'And that grey token is steel polish. For a little while you’ll be a ball bearing. Clay hates ball bearings.']],
  win: ['kancha', 'I broke a wall. With my face.'],
  map: `
+--+--+--+--+--+--+
|*           Ps|* |
+  +  +  +  +  +!!+
|              !F |
+  +  +  +  +  +!!+
|              |* |
+  +  +--+--+--+--+
|Ps    O8    O2 C |
+--+--+--+--+--+  +
|*       |*       |
+  +  +  +  +  +  +
|        !        |
+  +  +  +  +  +  +
|        |        |
+  +--+--+--+--+--+
|*        Ps      |
+--+--+--+--+  +  +
|S              * |
+--+--+--+--+--+--+`,
  x: [{ t: 'spin', x: 1.5, y: 5.5, r: .9, n: 2, w: 1.15 }, { t: 'spin', x: 4.5, y: 5.5, r: .9, n: 2, w: -1.3 }, { t: 'spin', x: 2.5, y: 1.5, r: .9, n: 3, w: 1.05 }] },
{ n: 'Dhol Practice', place: 'lane', par: 46, m: { t: 'dhol', s: 'Play all 7 dhols' }, tip: 'Buttons open the doors of the same colour.',
  say: [['gajju', 'The dhol players are at lunch, so the drums are yours.'], ['kancha', 'They bounce me!'], ['gajju', 'That’s called rhythm. Roll over the painted buttons too. Red button, red door.']],
  win: ['gajju', 'The whole lane was clapping. One man was slapping a mosquito, but the rest were clapping.'],
  map: `
+--+--+--+--+--+--+
|F     D        * |
+  +  +  +  +  +  +
|   O5       O5   |
+  +  +  +  +  +  +
|*        D       |
+--+--+--+--+BB+--+
|b     O8       C |
+--+--+--+--+--+  +
|      O2         |
+  +  +  +  +  +  +
|   D        D    |
+  +  +  +  +  +  +
|*        O5    * |
+--+--+AA+--+--+--+
|   D        D  a |
+  +  +  +  +  +  +
|S                |
+--+--+--+--+--+--+` },
{ n: 'Lattu Says No', place: 'lane', par: 34, m: { t: 'nolattu', s: 'Never let a top touch you' }, tip: 'Lattu chases you in the last room. Keep moving.',
  say: [['lattu', 'Stop right there. The giant wheel is for things that SPIN. Are you a top? No. You’re a drop of glass.'], ['kancha', 'I only want to find Mithi.'], ['lattu', 'Everybody wants something. My boys are on every corner, and I’m in the last room myself. Good luck, droplet.']],
  win: ['lattu', 'I let you pass. I was dizzy. Write that down.'],
  map: `
+--+--+--+--+--+--+
|*              F |
+--+--+  +  +--+--+
|*           D  * |
+  +  +  +  +  +  +
|   D        O5   |
+  +  +  +  +  +  +
|      O5         |
+  +  +  +  +  +  +
|*                |
+--+--+--+--+--+  +
|C       |##|   * |
+  +--+--+--+--+--+
|                 |
+  +  +  +  +  +  +
|*                |
+--+--+--+--+--+  +
|                 |
+  +  +  +  +  +  +
|S              * |
+--+--+--+--+--+--+`,
  x: [{ t: 'top', path: [[2.6, 8.35], [2.6, 9.65]], v: 1.9 }, { t: 'top', path: [[4.4, 9.65], [4.4, 8.35]], v: 2.1 }, { t: 'top', path: [[4.6, 6.35], [4.6, 7.65]], v: 2.0 }, { t: 'top', path: [[3.1, 6.35], [3.1, 7.65]], v: 2.2, ph: .5 }, { t: 'top', path: [[1.6, 6.35], [1.6, 7.65]], v: 2.4 }, { t: 'spring', x: 2.5, y: 5.5, tx: 4.5, ty: 5.5 }, { t: 'chase', x: 2.5, y: 2.5, v: 2.15, box: [0, 1, 6, 5], boss: 1 }] },
{ n: 'Merry-go-round', place: 'wheel', par: 32, m: { t: 'beads', s: 'Collect all 9 bells' }, tip: 'The painted discs carry you round. Use them, don’t fight them.',
  say: [['gajju', 'The square! And the lights are coming on. Smell that? Hot oil and electricity.'], ['kancha', 'The floor is turning.'], ['gajju', 'So turn with it. The edges have no walls here. The carpenter ran out of wood, or hope.']],
  win: ['kancha', 'Everything is still going round. Tell me when it stops.'],
  map: `
+--+--+--+--+--+--+--+
|      O2    O8    F |
+  +--+--+--+--+--+--+
|   *              * |
+  +  +  +  +  +  +  +
|                    |
+  +  +  +  +  +  +  +
|*                   |
+--+--+--+--+--+  +--+
|*     C  ce ce    * |
+--+  +--+--+--+--+--+
 ##|cn|## ## ## ## ## 
+  +  +  +  +  +  +  +
          ##          
+  +  +  +  +  +  +  +
                      
+  +  +  +  +  +  +  +
          ##          
+  +  +  +  +  +  +  +
 ## ## ## ##|S       |
+  +  +  +  +--+--+--+`,
  x: [{ t: 'disc', x: 5.5, y: 7.5, r: 1.42, w: .95 }, { t: 'disc', x: 1.5, y: 7.5, r: 1.42, w: -1.1 }, { t: 'disc', x: 3.5, y: 2.5, r: 1.45, w: 1.25 }, { t: 'bead', x: 5.5, y: 6.6 }, { t: 'bead', x: 1.5, y: 7.5 }, { t: 'bead', x: 3.5, y: 2.5 }, { t: 'hole', x: .55, y: 2.4 }, { t: 'hole', x: 6.45, y: 2.6 }] },
{ n: 'Pankha Wala', place: 'wheel', par: 36, m: { t: 'falls', n: 0, s: 'Finish without a single fall' }, tip: 'Lean into the wind. Papad tiles crack a moment after you touch them.',
  say: [['gajju', 'Hold on to something.'], ['kancha', 'I don’t have hands.'], ['gajju', 'Then lean. The fan man switches them on and off to save electricity. And don’t stand on the papads. They’re exactly as strong as papads.']],
  win: ['gajju', 'I lost my hat back there. I never had a hat. That’s how windy it was.'],
  map: `
+--+--+--+--+--+--+
|               F |
+  +--+--+--+--+--+
|                 |
+  +  +  +  +  +  +
|               C |
+--+--+--+--+--+  +
 ## ## ## ##|Ps   |
+  +  +  +  +  +  +
 T  T  T  T       |
+  +  +  +  +  +  +
 T  ## ## ## *     
+  +--+--+--+--+--+
|*           C    |
+--+--+--+--+  +  +
 ## ## ## ##       
+  +  +  +  +  +  +
 ## ## ## ## *     
+  +  +  +  +  +  +
 ## ## ## ##       
+--+--+--+--+  +  +
|S              * |
+--+--+--+--+--+--+`,
  x: [{ t: 'fan', x: 3.35, y: 8.5, dir: 'e', len: 3.2, wid: 2.4, f: 4.4, T: 3.6 }, { t: 'fan', x: .12, y: 2, dir: 'e', len: 5.6, wid: 1.9, f: 4.3, T: 4 }, { t: 'bead', x: 2.5, y: 4.5 }] },
{ n: 'Well of Death', place: 'wheel', par: 42, m: { t: 'beads', s: 'Collect all 12 bells' }, tip: 'Swing round the wall. Four bells from the well open the drain.',
  say: [['lattu', 'You know what this is? The Well of Death. Motorbikes ride the walls. MOTORBIKES.'], ['kancha', 'It’s a bowl.'], ['lattu', 'It’s a well! Of! Death! The drain only opens for somebody who’s been up the wall. So, never, for you.']],
  win: ['lattu', 'That was… round. You went round very well. I’m not crying, it’s varnish.'],
  map: `
+--+--+--+--+--+--+--+
|F                   |
+--+--+--+--+--+--+  +
|      O2    O8    * |
+  +--+--+--+--+--+--+
|                  C |
+--+--+--+--+--+--+--+
 ##|              |## 
+  +  +  +  +  +  +  +
 ##|              |## 
+  +  +  +  +  +  +  +
 ##|              |## 
+  +  +  +  +  +  +  +
 ##|              |## 
+  +  +  +  +  +  +  +
 ##|              |## 
+--+--+  +  +  +--+--+
|*                 * |
+--+--+--+  +--+--+--+
|S        C          |
+--+--+--+--+--+--+--+`,
  h: ['1111111', '1111111', '1111111', '1111111', '1111111', '1111111', '1111111', '1111111', '1111111', '1111111'],
  x: [{ t: 'bowl', x: 3.5, y: 5.5, r: 2.32, d: 1.05 }, { t: 'tube', pts: [[3.5, 5.5, -1.1], [3.5, 5.5, -2.6], [5.6, 5.5, -3.0], [7.6, 5.2, -1], [7.75, 3.9, 2.4], [7.0, 2.7, 3.6], [6.3, 2.5, 1.1]], v: 7, need: 4 },
    ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * 2 * Math.PI + .39; return { t: 'bead', x: 3.5 + Math.cos(a) * 1.72, y: 5.5 + Math.sin(a) * 1.72, up: -.12, well: 1 } }),
    { t: 'hammer', x: 4.5, y: 2.5, ax: 'z', T: 2.5, amp: .8 }, { t: 'hammer', x: 2.5, y: 2.5, ax: 'z', T: 2.5, ph: .5, amp: .8 }, { t: 'hammer', x: 4.5, y: .5, ax: 'z', T: 2.1, amp: .8 }, { t: 'hammer', x: 2.5, y: .5, ax: 'z', T: 2.1, ph: .35, amp: .8 }, { t: 'bead', x: 3.5, y: .5 }] },
{ n: 'Lights Out', place: 'night', par: 42, dark: 1, m: { t: 'lamps', s: 'Light all 6 lamps' }, tip: 'Power cut. Roll past a lamp to light it.',
  say: [['gajju', 'There goes the generator. Every year, last night, eight o’clock.'], ['kancha', 'I can see a little. I think I glow.'], ['gajju', 'You’re glass. You just hold on to whatever light there is. Light the lamps as you go, for the rest of us.']],
  win: ['gajju', 'Lights! Look at everybody’s faces. Now look up. That’s the wheel.'],
  map: `
+--+--+--+--+--+--+--+
|F     O8|*        C |
+--+--+  +  +  +--+  +
|C       |      O4|  |
+  +--+  +--+--+  +  +
|     |* |      * |  |
+--+  +--+  +--+--+  +
|*        O2   |     |
+  +--+--+--+  +  +--+
|  |C     O8   |   C |
+  +  +--+--+--+--+  +
|     |*     O2      |
+  +--+  +--+--+  +--+
|  |     |C    |     |
+  +  +--+  +  +--+  +
|C     O2   |        |
+--+--+  +--+  +  +--+
|S       |*          |
+--+--+--+--+--+--+--+` },
{ n: 'The High Rope', place: 'night', par: 46, m: { t: 'falls', n: 1, s: 'Fall no more than once' }, tip: 'Tap Hop (or shake the phone) to jump the gaps.',
  say: [['lattu', 'You’re still here.'], ['kancha', 'So are you.'], ['lattu', 'The rope walker’s boards. No walls, all the way up. Even I don’t come here. Listen, droplet: feather token, three hops. Don’t waste them. Not that I care.']],
  win: ['lattu', 'I watched with my eyes closed. Tell me what happened. Slowly.'],
  map: `
+--+--+--+  +  +  +
|F  *    |## ## ## 
+--+--+--+  +  +  +
 ## ## ## ##    ## 
+  +  +  +  +  +  +
       T  T  C  ## 
+  +  +  +  +  +  +
    ## ## ## ## ## 
+  +  +  +  +  +  +
 C  ## ## ## ## ## 
+  +  +  +  +  +  +
 *           rw    
+  +  +  +  +  +  +
 ## ## ## ## ##    
+  +  +  +  +  +  +
 *  Ph       ## C  
+  +  +  +  +  +  +
    ## ## ## ## ## 
+  +--+--+--+--+--+
|      S        * |
+--+--+--+--+--+--+`,
  h: ['222222', '222222', '222222', '100000', '100000', '111100', '000000', '000000', '000000', '000000'],
  x: [{ t: 'lift', x: .5, y: 3.5, h0: 1, h1: 2, T: 5 }, { t: 'spring', x: 4.5, y: 1.5, tx: 2.4, ty: .5 }, { t: 'hammer', x: 5.5, y: 6.5, ax: 'x', T: 2.4, amp: 1.0 }, { t: 'slide', x: 2.5, y: 4.4, x2: 2.5, y2: 6.6, T: 3.6 }] },
{ n: 'The Giant Wheel', place: 'night', par: 44, m: { t: 'beads', s: 'Collect all 10 bells' }, tip: 'Roll into a cabin when it comes to the bottom.',
  say: [['gajju', 'There. That’s it. Mithi’s in the queue, I can see her yellow frock.'], ['lattu', 'Then hurry up! What? I like a good ending. I’ll do my chasing thing, it’s tradition, but I’ll do it badly.'], ['kancha', 'Thank you, Lattu.'], ['lattu', 'It’s VARNISH.']],
  win: ['kancha', 'I can see the whole mela.'],
  map: `
+--+--+--+--+--+--+--+
|*                 * |
+  +  +  +  +  +  +  +
|*                 * |
+--+--+--+  +--+--+--+
 ## ## ##|rn|## ## ## 
+--+--+--+  +--+--+--+
|*  O5          O5 * |
+  +  +  +  +  +  +  +
|      D     D       |
+  +  +  +  +  +  +  +
|*                   |
+--+--+--+--+--+--+  +
|   T  T  T        C |
+  +--+--+--+--+--+--+
|*    !         Ps   |
+--+--+--+--+--+--+  +
|S     O2 *  O8    * |
+--+--+--+--+--+--+--+`,
  h: ['1111111', '1111111', '0000000', '0000000', '0000000', '0000000', '0000000', '0000000', '0000000'],
  x: [{ t: 'wheel', x: 3.5, y: .8, R: 3.1, n: 8, w: .38 }, { t: 'chase', x: 3.5, y: 4.5, v: 1.9, box: [0, 3, 7, 6], boss: 1 }] },
];
