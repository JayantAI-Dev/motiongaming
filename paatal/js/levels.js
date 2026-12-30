// The story, the four places and the twelve levels. The words of a level script are explained in build.js.
export const PEOPLE = { veer: 'Veer', tara: 'Tara', dada: 'Dada', bakshi: 'Bakshi' };
export const PLACES = {
  van: { name: 'The Root Gate', sub: 'Vanadwar' }, jal: { name: 'The Drowned Stairs', sub: 'Jalkund' }, agni: { name: 'The Furnace', sub: 'Agnikund' }, hem: { name: 'The Golden Heart', sub: 'Hemgarbh' },
};
// what the third star asks for
export const GOALS = { time: v => `Get out in ${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`, hurt: v => v ? `Get hurt ${v === 1 ? 'at most once' : 'at most ' + v + ' times'}` : 'Never get hurt', coins: v => `Pick up ${v}% of the gold coins`, falls: v => v ? `Fall at most ${v === 1 ? 'once' : v + ' times'}` : 'Never fall' };

export const LEVELS = [
{ place: 'van', name: 'The Way In', goal: ['coins', 70], intro: ['tara', 'Ten years ago our river went dry. Dada said it was swallowed by Paatal, the city under the forest, and went in to find out. He never came back. Now Bakshi is in there with dynamite, looking for gold. Go, Veer. I have Dada’s map. Follow his chalk arrows.'], outro: ['veer', 'One quarter of a golden sun. There are three more on Dada’s map.'],
  make(b) {
    b.hall(8, 14, 9, { sky: 1, w: 4 }).tip('move').go(9).dec('arch', -2).go(5).say('These arrows are Dada’s chalk. He came this way.', -3).tip('jump', -3).gap(2.4).go(4).gap(2.8).go(6).fire(-3).up(1.1).tip('vault', -4).go(5).up(1.9).tip('grab', -4).go(6).turn(1).go(5)
     .gap(3.4).go(4).nook(-2, 1).say('Something is shining on the right.', -4).climb(5.5).tip('climb', -5).go(6).fire(-3).tip('rope', -1).rope(7.4).go(6).turn(-1).go(5).tip('roll', -3).darts(-1).go(7).gap(3).go(4).crumble(4.8, 3).tip('crumble', -8).go(5).fire(-2.5)
     .rope(7.4).go(5).up(2).go(8).dec('dais', -3).take({ k: 'q1', f: -3 }).say('That’s it! A quarter of the sun.', -5).go(4).turn(1).go(7).dec('exit', 0).end();
  } },
{ place: 'van', name: 'The Sleeping Lions', goal: ['hurt', 1], intro: ['tara', 'The map shows a hall with stone lions. Dada wrote one word next to it: axes. I think he drew a smiley face, but it might be a skull.'], outro: ['bakshi', 'So the rope-maker’s boy found a door I missed. Follow him, men. He is cheaper than dynamite.'],
  make(b) {
    b.hall(9, 13, 10, { sky: 1, w: 4 }).go(8).dec('lions', -3).go(5).gap(3).go(9).blade(-4.5, { ph: 0 }).tip('blade', -8).go(4).fire(-2).gap(3.2).go(12).blade(-9, { ph: 0 }).blade(-4.5, { ph: .3 }).turn(1).go(4).climb(6).go(4).nook(-2, -1, { g: 3 }).tip('zip', -2).zip(16, 5).go(5).fire(-2.5)
     .go(8).spikes(-5, { ph: .2 }).tip('spikes', -8).spikes(-2, { ph: .6 }).turn(-1).go(4).tip('side', -2).vines(6, 1).go(5).up(1.8).go(5).fire(-2.5).tip('beam', -1).beam(7).go(4).rope(7.4).go(3).rope(7.4).go(6).lever(-3, 0).tip('lever', -4).gate(0).hall(9, 10, 10, { sky: 0 }).go(10).dec('lions', -5).blade(-6.5).blade(-2.5, { ph: .45 }).go(5).fire(-2.5).say('Those men are laying wire back there. Hurry.', -2)
     .down(2.2).go(6).stones([[2.6, 1], [2.6, -1], [2.8, .8], [2.8, 0]]).gap(2.8).go(6).take({ k: 'idol', f: -3 }).go(4).dec('exit', 0).end();
  } },
{ place: 'van', name: 'The Rolling Stone', goal: ['time', 110], intro: ['tara', 'Veer? The ground just shook, all the way up here. Bakshi’s men have blown open the upper gallery. If anything round up there comes loose, please do not be under it.'], outro: ['veer', 'Tara. I have met something round.'],
  make(b) {
    b.hall(8, 12, 9, { sky: 1, w: 4.4 }).go(7).climb(4).go(5).turn(1).go(6).gap(3).go(5).fire(-3).hall(5, 8, 7, { sky: 0, w: 4.6 }).go(6).tip('boulder', -3).chase('boulder', { from: -14, at: -1, v: 4.5, wait: 1.1 }).go(12).gap(2.6).go(8).turn(-1).go(8).up(.9).go(7).gap(3).go(9).turn(1).go(8).gap(2.6).go(8).calm(-1).hall(8, 12, 12, { sky: 1, w: 4 }).gap(3.2).go(5).fire(-2.5).say('It fell in the pit. Breathe.', -4)
     .nook(-2.5, 1, { g: 2.8 }).tip('slide', -2).slide(20, 9, { weave: 1.2 }).go(5).gap(3.4).go(4).up(2).go(5).fire(-3).rope(7.4).go(4).climb(5).go(6).tip('arm', -4).go(5).arm(-2.5, { lift: .55 }).turn(-1).go(5).fire(-3).hall(5, 8, 7, { sky: 0, w: 4.6 }).go(5).chase('boulder', { from: -13, at: -1, v: 4.7, wait: .9 }).go(9).gap(2.8).go(7).turn(1).go(9).gap(2.8).go(8).up(1).go(8).calm(-1).hall(9, 14, 12, { sky: 1, w: 4 }).gap(3.4).go(8).dec('exit', 0).end();
  } },
{ place: 'jal', name: 'Down the Well', goal: ['falls', 1], intro: ['tara', 'Below the roots there is a stepwell, forty metres down. It should hold our river. Dada wrote: the stairs remember water. Watch the floor, it moves.'], outro: ['veer', 'There is a wheel down here as big as our house. And it is dry.'],
  make(b) {
    b.hall(10, 14, 12, { sky: 1, w: 4 }).go(7).steps(5, -2.4).go(4).gap(3).go(5).turn(1).go(4).fire(-2).tip('ferry', -1).ferry(10).go(5).down(3).go(5).stones([[2.8, 1.2], [2.8, -1.2], [2.8, 0, .9]]).gap(3).go(5).fire(-2.5).turn(1).hall(10, 16, 12).go(4).vines(8, -1).go(5).nook(-2.5, 1, { g: 3 }).zip(20, 8).go(6).fire(-3).say('I can hear dripping. Tara, it’s still here, somewhere.', -3, 'veer')
     .turn(-1).go(4).ferry(9, { dy: 3, T: 7 }).go(5).spikes(-2).beam(8).go(4).rope(7.4).go(4).fire(-2).climb(6).go(4).turn(1).go(4).crumble(6, 4).go(3).rope(7.6).crumble(3.2, 2).gap(2.8).go(7).lever(-4, 0).gate(0).go(8).take({ k: 'idol', f: -4 }).dec('exit', 0).end();
  } },
{ place: 'jal', name: 'The Great Wheel', goal: ['coins', 80], intro: ['tara', 'The wheel lifted water for the whole city. Somebody locked it, and whoever did it knew what they were doing. The doors only listen for a few moments, so pull and run.'], outro: ['dada', 'A note under the lever, in Dada’s hand: “They are following me for the gold. So I have shut the water in, where they cannot sell it.”'],
  make(b) {
    b.hall(10, 14, 11, { sky: 0, w: 4 }).go(8).dec('wheel', 6, 7, -3).go(5).lever(-3, 0, { T: 9 }).tip('timed', -5).go(5).gap(3).go(4).gap(3).go(4).gate(0).go(5).fire(-2).turn(-1).go(4).go(12).crate(-10, 5, 1).tip('push', -8).gate(1).go(5).fire(-2.5).climb(5).go(4).ferry(11, { T: 7 }).go(3).ferry(10, { T: 6, ph: .4 }).go(5).nook(-2.5, -1, { g: 3 }).fire(-2.5)
     .turn(-1).go(6).jaws(-3).tip('jaws', -6).go(6).jaws(-3, { ph: .4 }).go(4).rope(7.4).go(3).vines(7, 1).go(5).fire(-2.5).lever(-2, 2, { T: 12 }).go(3).beam(7).go(3).rope(7.4).go(3).up(1.8).go(4).gate(2).go(5).fire(-2.5).turn(1).go(5).arm(-2.5, { lift: .55 }).go(6).arm(-2.5, { lift: 1.25, dir: -1 }).tip('duck', -6).gap(3).go(8).take({ k: 'q2', f: -4 }).say('Half a sun. And the wheel is moving!', -4, 'veer').go(3).dec('exit', 0).end();
  } },
{ place: 'jal', name: 'The Flood', goal: ['hurt', 1], intro: ['bakshi', 'Water is only in the way. Blow the sluice!'], outro: ['tara', 'You came up like a cork! Veer, the river moved. The dry bed is wet again, just a little. It wants to come home.'],
  make(b) {
    b.hall(9, 16, 9, { sky: 1, w: 4 }).go(7).say('Tara. He has blown the sluice. The water is coming up.', -4, 'veer').go(6).tip('flood', -4).chase('flood', { at: -1, v: 1.2, wait: 2.0 }).climb(5).go(5).hall(9, 16, 9, { sky: 0 }).gap(3).go(4).up(2).go(4).turn(1).go(4).climb(6).go(3).fire(-1.5).rope(7.4).go(4).up(1.9).go(4).up(1.9).go(4).turn(1).go(3).stones([[2.6, 1, 1], [2.6, -1, 1], [2.6, 0, 1.2]]).gap(2.6).go(4).fire(-2).climb(7).go(4).turn(1).go(4)
     .crumble(5, 3).up(1.8).go(4).ferry(7, { dy: 5, T: 6 }).go(4).fire(-2).nook(-2, 1, { g: 2.8 }).vines(6, 1).go(4).up(2).go(3).climb(6).go(4).turn(1).go(4).rope(7.4).go(4).up(1.9).go(4).fire(-2.5).up(1.9).go(4).gap(3.2).go(4).climb(5).go(5).calm(0).hall(9, 16, 9, { sky: 1 }).go(6).dec('exit', 0).end();
  } },
{ place: 'agni', name: 'The Bell Foundry', goal: ['coins', 80], intro: ['tara', 'Under the water, fire. This is where they cast their bells, and the furnaces never went out. The thermometer on your radio says “no”.'], outro: ['veer', 'Whoever built this place wanted visitors to be very sure.'],
  make(b) {
    b.hall(10, 12, 9, { sky: 0, w: 4 }).go(8).dec('bell', 6, 6, 2).go(6).flame(-2.5).tip('flame', -6).gap(3).go(9).flame(-6, { ph: 0 }).flame(-2.5, { ph: .5 }).fire(-.8).turn(1).go(4).stones([[2.8, 1], [2.8, -1, .8], [2.8, .5, .8]]).gap(2.8).go(5).crush(-2.5).tip('crush', -5).go(6).crush(-2.5, { ph: .35 }).fire(-.6).climb(6).go(4).rope(7.4).go(3.2).rope(7.4).go(5).fire(-2.5).turn(-1).go(4)
     .ferry(10).go(4).flame(-2).crumble(5, 3).go(4).nook(-2, 1, { g: 3 }).zip(18, 6).go(6).fire(-3).go(8).arm(-6, { lift: .55 }).flame(-2).turn(-1).go(3).vines(8, -1).go(4).lever(-2, 0).gate(0).go(9).crush(-6).crush(-2.8, { ph: .5 }).go(5).fire(-2.5).beam(8).go(4).gap(3.4).go(8).take({ k: 'idol', f: -4 }).dec('exit', 0).end();
  } },
{ place: 'agni', name: 'Walls That Clap', goal: ['hurt', 0], intro: ['bakshi', 'You carry the pieces, boy, and I carry the dynamite. We both know how that ends. Leave them on the floor and go home to your dry little village.'], outro: ['veer', 'Three quarters. One more, and he needs me to find it.'],
  make(b) {
    b.hall(9, 11, 9, { sky: 0, w: 3.8 }).go(6).go(6).jaws(-3).gap(3).go(5).fire(-2.5).go(10).jaws(-7.5).jaws(-4.8, { ph: .33 }).jaws(-2.1, { ph: .66 }).go(3).turn(1).go(3).climb(5).go(5).blade(-2).rope(7.4).go(5).fire(-3).go(7).darts(-6, { lift: 1.25 }).go(9).darts(-8, { lift: .55 }).tip('dartlow', -6).gap(3).crumble(4.8, 3).go(4).nook(-2, -1, { g: 3 }).fire(-2).turn(1).go(4).ferry(12, { T: 7 }).go(4).flame(-1.8)
     .stones([[2.8, .8, 0, 1], [2.8, -.8, 0, 1], [2.8, .8, 0, 1]]).gap(2.8).go(5).fire(-2.5).lever(-1.8, 0, { T: 14 }).go(4).jaws(-2).beam(7).go(4).crush(-2).gap(3).go(4).gate(0).go(5).fire(-2.5).turn(-1).go(3).vines(8, 1).go(3).rope(7.4).go(4).climb(6).go(6).arm(-2.8, { lift: 1.25 }).go(5).take({ k: 'q3', f: -2.5 }).go(4).dec('exit', 0).end();
  } },
{ place: 'agni', name: 'The Mountain Wakes', goal: ['time', 125], intro: ['tara', 'That was not dynamite. That was the mountain. Veer, everything under you is coming up. Climb. Climb!'], outro: ['veer', 'I can see gold, Tara. Not a piece of it. A whole city of it.'],
  make(b) {
    b.hall(9, 16, 9, { sky: 0, w: 4 }).go(7).tip('lava', -3).chase('lava', { at: -1, v: 1.1, wait: 1.6 }).up(2).go(4).climb(6).go(5).flame(-2.4).turn(-1).go(4).gap(3).go(4).up(1.9).go(4).fire(-2).crumble(5, 3).climb(5).go(4).rope(7.4).go(4).up(2).go(4).turn(-1).go(4).fire(-2).ferry(7, { dy: 5, T: 5.6 }).go(5).crush(-2.4).climb(7).go(4).fire(-2).stones([[2.7, 1, .9, 1], [2.7, -1, .9, 1], [2.7, 0, .9, 1]]).gap(2.7).go(3).turn(-1).go(3)
     .rope(7.4).go(3).climb(6).go(4).nook(-2, 1, { g: 2.8 }).fire(-2).vines(7, -1).go(4).up(1.9).go(3).up(1.9).go(5).flame(-2.4).turn(-1).go(4).climb(8).go(4).fire(-2).rope(7.6).go(3).up(1.9).go(4).climb(5).go(6).calm(0).hall(9, 16, 9, { sky: 1 }).go(6).dec('exit', 0).end();
  } },
{ place: 'hem', name: 'The Hall of Axes', goal: ['hurt', 1], intro: ['tara', 'So the songs were true. All that gold, and Dada walked straight past it. He drew one arrow, down the middle, and wrote: it looks at your hands.'], outro: ['dada', 'Scratched into the gold: “Touch nothing. Take the path between the axes. What they guarded was never this.”'],
  make(b) {
    b.hall(12, 16, 12, { sky: 0, w: 4 }).go(9).dec('giant', 26, 0, -8).go(12).blade(-9).blade(-6, { ph: .33 }).blade(-3, { ph: .66 }).gap(3.2).go(4).fire(-2).rope(7.4).go(3.2).rope(7.4).go(3.2).rope(7.4).go(5).fire(-2.5).turn(1).go(3).beam(10).blade(-5, { T: 3 }).go(4).jaws(-1.8).go(7).spikes(-5).spikes(-2, { ph: .5 }).fire(-.4).climb(7).go(4).nook(-2, 1, { g: 3 }).zip(24, 9).go(5).fire(-2.5)
     .turn(1).go(4).crumble(8, 5).go(3).ferry(10).go(4).go(6).darts(-5).go(8).blade(-6).arm(-2.8, { lift: .55 }).fire(-.6).vines(8, 1).go(4).crush(-2).go(7).blade(-4).crush(-1.4, { ph: .4 }).go(3).rope(7.4).go(4).fire(-2).lever(-1.6, 0, { T: 14 }).go(2).beam(6).go(4).blade(-2).gap(3).go(4).gate(0).go(10).take({ k: 'idol', f: -5 }).dec('exit', 0).end();
  } },
{ place: 'hem', name: 'The Stone Giant', goal: ['falls', 1], intro: ['bakshi', 'Leave the statue, fill the sacks! What do you mean, it blinked?'], outro: ['tara', 'You have all four. A whole sun! Dada’s last arrow points at a door with no handle, and a round hole just that big.'],
  make(b) {
    b.hall(14, 18, 12, { sky: 0, w: 4.4 }).go(9).dec('giant', 24, 0, -6).go(9).fist(-5).tip('fist', -8).go(8).fist(-4.5, { ph: .4 }).fire(-1).gap(3.2).go(8).fist(-4.5, { ph: .2 }).gap(3).go(8).fist(-4.5, { ph: .7 }).fire(-1).climb(6).go(4).turn(1).go(5).rope(7.4).go(8).fist(-4, { ph: .1 }).crumble(6, 4).go(4).fire(-2).nook(-2, 1, { g: 3 }).turn(-1).go(4).ferry(10).go(9).fist(-6).fist(-2.6, { ph: .5 }).fire(-.6)
     .climb(7).go(5).blade(-2).turn(-1).go(4).beam(8).go(8).fist(-4, { ph: .3 }).zip(18, 6).go(5).fire(-2.5).turn(1).go(10).fist(-7).fist(-3.6, { ph: .33 }).stones([[2.8, 1.2], [2.8, -1.2], [2.8, 0]]).gap(2.8).go(9).fist(-5, { ph: .2 }).fire(-1).climb(5).go(10).dec('dais', -5).take({ k: 'q4', f: -5 }).say('He has stopped. He is looking at the piece in my hand. I think he is letting me have it.', -4, 'veer').go(3).dec('exit', 0).end();
  } },
{ place: 'hem', name: 'The Last Door', goal: ['time', 150], intro: ['tara', 'Bakshi’s charges are on the pillars. If they go, the whole city goes. Open the door, Veer. Whatever is in there, open it and run.'], outro: ['tara', 'It is not gold. It is our river. Dada shut it in so that nobody could sell it, and you let it out. I can hear it, Veer. Everybody is standing in it. Come home.'],
  make(b) {
    b.hall(11, 15, 12, { sky: 0, w: 4.2 }).go(8).go(8).blade(-5).blade(-2, { ph: .4 }).gap(3).go(6).fire(-3).say('He left the sacks and ran. Good. One thing less to carry.', -4, 'veer').rope(7.4).go(5).climb(6).go(5).turn(1).go(5).fire(-3).go(9).take({ k: 'door', f: -4 }).dec('sundoor', 0).tip('fall', -1).say('It’s water. Tara, it’s all water. And the roof is coming down!', -2, 'veer').turn(1)
     .chase('fall', { from: -10, at: 0, v: 4.4, wait: 1.2, after: 1 }).go(9).gap(3).go(5).gap(3.2).go(6).up(1).go(6).rope(7.4).go(6).turn(-1).go(6).gap(3).go(8).calm(0).go(4).fire(-2).nook(-2, -1, { g: 2.8 }).go(3).chase('fall', { from: -11, at: 0, v: 4.5, wait: 1 }).go(6).slide(22, 10, { weave: 1.2 }).go(6).gap(3.4).go(6).turn(1).go(7).up(1).go(5).gap(3).go(5).beam(6).go(5).calm(0).go(4).fire(-2)
     .chase('flood', { at: 0, v: 1.35, wait: 1.2 }).climb(6).go(4).up(1.9).go(3).rope(7.4).go(3).up(1.9).go(4).climb(8).go(4).fire(-2).turn(1).go(3).vines(6, 1).go(3).up(2).go(3).climb(7).go(5).calm(0).hall(11, 15, 12, { sky: 1 }).go(8).dec('exit', 0).end();
  } },
];
