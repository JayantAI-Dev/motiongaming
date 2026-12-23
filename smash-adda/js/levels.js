// The story: 12 matches in 4 places. ai: how the rival plays.
//  speed = feet, err = chance of a mistake on an ordinary ball, pace = how hard they hit (0..1), smart = how well they place it,
//  mix = shot habits {top, chop, flat, smash, side, drop}, time = how fast the ball moves in real time (1 = real life)
export const PLACES = {
  club: { name: 'Mitali Sangha', sub: 'Shyambazar, Kolkata · monsoon afternoon', exp: 0.35, table: '#1c5f92', env: 1.0, key: ['#ffe2b8', 1.5, [-3.5, 4, 1.5]], fill: ['#dcecf4', .35], amb: 'rain', watch: ['dida', 'ghosh', 'bablu'], accent: '#ffd45e' },
  roof: { name: 'The Rooftop', sub: 'Bagbazar terrace · Friday night', exp: 0.55, table: '#1a6f55', env: 1.1, key: ['#ffcf96', 2.3, [1.5, 4, 2.0]], fill: ['#7f9cff', .55], amb: 'night', watch: ['dida', 'bablu', 'tina'], accent: '#ffb547' },
  hill: { name: 'Meghpur Station', sub: '7,218 feet · first train of the day', exp: 0.25, table: '#2b52a8', env: 1.0, key: ['#ffc58a', 3.2, [-4, 2.2, 2.4]], fill: ['#a9c4ff', .4], amb: 'hill', watch: ['dida', 'pema', 'tamang'], accent: '#ff9d5c' },
  arena: { name: 'City Cup Arena', sub: 'Kolkata · under the lights', exp: 0.15, table: '#14407e', env: 1.0, key: ['#fff3e0', 2.6, [.6, 6, 1.5]], fill: ['#7fb2ff', .5], amb: 'crowd', watch: ['dida', 'norbu', 'riju'], accent: '#6fd3ff' },
};
export const PLACE_ORDER = ['club', 'roof', 'hill', 'arena'];
export const RIVALS = {
  bablu: { name: 'Bablu', tag: 'Your little cousin. Plays between samosas.' },
  ghosh: { name: 'Ghosh Kaku', tag: 'Chops everything. Has never hurried.' },
  dida: { name: 'Dida', tag: 'Champion of 1971, 72 and 74. The Wall.' },
  riju: { name: 'Riju', tag: 'DJ, hair gel, heavy topspin.' },
  montu: { name: 'Montu Da', tag: 'Electrician. Smashes first, asks later.' },
  tina: { name: 'Tina', tag: 'Left-handed. Nothing she hits goes straight.' },
  tamang: { name: 'Tamang Ji', tag: 'Station master. As steady as the 6:40.' },
  pema: { name: 'Pema', tag: 'Fastest hands above the clouds.' },
  norbu: { name: 'Coach Norbu', tag: 'Trained half the hills. Loops like a wheel.' },
  anvi: { name: 'Anvi Kapoor', tag: 'Academy number one. No weak side.' },
  vihaan: { name: 'Vihaan Mullick', tag: 'The builder’s son. Wants your club gone.' },
  astra: { name: 'Astra-9', tag: 'A machine that has never lost a rally.' },
};
const ai = (speed, err, pace, smart, time, mix) => ({ speed, err, pace, smart, time, mix });
export const LEVELS = [
  { id: 1, place: 'club', who: 'bablu', to: 5, ai: ai(1.7, .17, .12, .15, .60, { flat: 6, top: 2 }), mission: { k: 'rally', n: 6, t: 'Keep a rally going for 6 hits' },
    say: ['dida', 'Mishti! Mr Mullick wants to pull down our club and build a tower. Win the City Cup and he can’t touch it. First, beat your cousin.'], tip: 'aim', win: ['bablu', 'No fair, I was still chewing!'] },
  { id: 2, place: 'club', who: 'ghosh', to: 5, ai: ai(1.6, .13, .10, .30, .62, { chop: 7, flat: 2 }), mission: { k: 'topwin', n: 3, t: 'Win 3 points with topspin' },
    say: ['ghosh', 'My chop spins backwards, beti. See the blue trail? Brush UP to lift it, or it dies in the net.'], tip: 'chop', win: ['ghosh', 'You lifted my chop. In 1983 nobody did that.'] },
  { id: 3, place: 'club', who: 'dida', to: 7, ai: ai(2.1, .085, .16, .45, .64, { flat: 4, top: 3, chop: 3, drop: 1 }), mission: { k: 'smash', n: 2, t: 'Win 2 points with a smash' },
    say: ['dida', 'I don’t attack. I only return. Wait for the high ball, then hit it as if it owes you money.'], tip: 'smash', win: ['dida', 'Good. Now go and lose your fear on someone’s roof.'], gift: 1 },
  { id: 4, place: 'roof', who: 'riju', to: 7, ai: ai(2.3, .11, .34, .40, .66, { top: 8, flat: 2 }), mission: { k: 'top', n: 8, t: 'Hit 8 topspin shots' },
    say: ['riju', 'My topspin jumps off the table. Orange trail, remember? Keep it low or it flies away.'], win: ['riju', 'Okay okay, you pick the next song.'] },
  { id: 5, place: 'roof', who: 'montu', to: 7, ai: ai(2.1, .15, .58, .25, .66, { smash: 4, flat: 5, top: 2 }), mission: { k: 'saves', n: 4, t: 'Return 4 smashes' },
    say: ['montu', 'I fix wires all day. At night I hit things. Ready?'], tip: 'block', win: ['montu', 'Short circuit. You got me.'] },
  { id: 6, place: 'roof', who: 'tina', to: 7, ai: ai(2.7, .085, .36, .60, .68, { side: 7, top: 3, drop: 1 }), mission: { k: 'side', n: 4, t: 'Curve 4 balls with sidespin' },
    say: ['tina', 'Left hand, purple trail. Watch it bend. Swipe across the ball and you can bend it too.'], tip: 'side', win: ['tina', 'You learnt my trick in one night. Rude.'], gift: 2 },
  { id: 7, place: 'hill', who: 'tamang', to: 7, ai: ai(2.6, .055, .28, .50, .70, { flat: 5, chop: 3, top: 2 }), mission: { k: 'rally', n: 14, t: 'Keep a rally going for 14 hits' },
    say: ['tamang', 'The next train is at 6:40. I can return your ball until then. I have done it before.'], win: ['tamang', 'You made me miss a whistle. First time in thirty years.'] },
  { id: 8, place: 'hill', who: 'pema', to: 11, ai: ai(3.3, .07, .50, .60, .72, { flat: 5, top: 5, drop: 1 }), mission: { k: 'perfect', n: 8, t: 'Hit 8 perfect shots' },
    say: ['pema', 'Air is thin up here. The ball flies, and so do I!'], win: ['pema', 'I’ll carry your bag to the Cup. No, really.'] },
  { id: 9, place: 'hill', who: 'norbu', to: 11, ai: ai(3.0, .055, .58, .65, .74, { top: 9, smash: 1, chop: 1 }), mission: { k: 'josh', n: 2, t: 'Win 2 points with a Bijli smash' },
    say: ['norbu', 'Dida beat me in 1996 with one shot. The Bijli. Fill your Josh, then let it go.'], tip: 'josh', win: ['norbu', 'That was her shot. She taught you well.'], gift: 3 },
  { id: 10, place: 'arena', who: 'anvi', to: 11, ai: ai(3.5, .045, .62, .75, .76, { top: 5, flat: 4, side: 2, drop: 1 }), mission: { k: 'lead', n: 5, t: 'Lead by 5 points' },
    say: ['anvi', 'I train eight hours a day. You train on a table with a carrom board under one leg.'], win: ['anvi', 'Where did you say that club is? I’d like to join.'] },
  { id: 11, place: 'arena', who: 'vihaan', to: 11, ai: ai(3.7, .04, .72, .80, .78, { smash: 2, top: 5, side: 3, chop: 1, drop: 1 }), mission: { k: 'streak', n: 5, t: 'Win 5 points in a row' },
    say: ['vihaan', 'Papa has already ordered the bulldozers. Let’s make this quick.'], win: ['vihaan', 'Fine! But you haven’t met what Papa bought.'] },
  { id: 12, place: 'arena', who: 'astra', to: 11, ai: ai(4.6, .03, .80, .85, .80, { top: 4, smash: 2, side: 3, chop: 2, flat: 2, drop: 1 }), mission: { k: 'smash', n: 4, t: 'Win 4 points with a smash' },
    say: ['dida', 'Mullick’s machine never tires, Mishti. But it has never been to Shyambazar. Make it think.'], win: ['dida', 'The club stays! Tonight, mishti for the whole para.'], gift: 4 },
];
export const TIPS = {
  swipe2: ['Swipe to hit', 'Mishti runs to the ball for you. Swipe anywhere just as the ball reaches your paddle, when it shines brightest.', 'Too early goes wide, too late goes in the net. Swipe left or right to aim, faster for more power, but only smash high balls.'],
  aim: ['Move', 'Slide your finger or mouse and the paddle follows. It hits the ball by itself.', 'Flick through the ball to hit harder. Flick left or right to aim.'],
  chop: ['Blue trail = backspin', 'Backspin drags the ball down into the net.', 'Flick UP as you hit to brush over it.'],
  smash: ['Smash', 'A high ball glows yellow.', 'Flick hard on it. A hard flick on a low ball flies off the table.'],
  block: ['Block', 'Against a smash, just get the paddle there.', 'Hold still. Their speed does the work.'],
  side: ['Purple trail = sidespin', 'The ball bends in the air and kicks sideways.', 'Flick across the ball to bend it yourself.'],
  josh: ['Josh and the Bijli', 'Perfect shots and long rallies fill the Josh bar.', 'When it is full, your next hard flick becomes a Bijli smash.'],
};
export const PADDLES = [
  { id: 0, name: 'Club Classic', stars: 0, d: { front: '#c4161c', back: '#15161a', wood: '#c99a5b', grip: '#7a2f1c' }, note: 'Borrowed from the cupboard in 1998.' },
  { id: 1, name: 'Dida’s Paddle', stars: 6, d: { front: '#8f1d14', back: '#1f3f35', wood: '#8a5a2b', grip: '#e2d3a8', stripe: '#8f1d14' }, note: 'More spin on every brush.', spin: .12 },
  { id: 2, name: 'Neon Terrace', stars: 13, d: { front: '#ff2f7d', back: '#17d1c0', wood: '#2a2140', grip: '#1b1530', stripe: '#17d1c0' }, note: 'Fills Josh faster.', josh: .25 },
  { id: 3, name: 'Cloud Pine', stars: 21, d: { front: '#1d62d6', back: '#f2efe6', wood: '#d9b98a', grip: '#234a35', stripe: '#f0b92e' }, note: 'Bigger sweet spot.', sweet: .25 },
  { id: 4, name: 'Bijli', stars: 30, d: { front: '#ffb300', back: '#111318', wood: '#1a1c22', grip: '#ffb300', stripe: '#111318', band: '#ffb300', glow: .15 }, note: 'Hits harder without flying long.', power: .15 },
];
