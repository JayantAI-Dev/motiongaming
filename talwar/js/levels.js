// The story: 12 duels in 4 places, and what each rival is like with a blade.
//  w = seconds of warning before a cut lands, rest = pause between attacks, str = their attack strings
//  (R, L = cuts from their right or left, U = overhead, D = rising, T = thrust, ! after a letter = heavy, only a step or a met blade stops it),
//  gs = seconds between guard changes, two = chance they cover two sides, ctr = chance to answer a blocked cut at once,
//  fe = chance of a feint, dmg = harm per hit, hp = health
export const PLACES = {
  court: { name: 'Suryagarh Courtyard', sub: 'Just after sunrise', exp: .10, env: .62, key: ['#ffd2a0', 3.6, [-4.2, 4.6, 3.6]], fill: ['#bcd3ee', .3], shade: .42, refl: 0, amb: 'court', accent: '#ffb52e' },
  sheesh: { name: 'Hall of Mirrors', sub: 'A thousand lamps, midnight', exp: .40, env: 1.0, key: ['#ffcf94', 2.6, [1.6, 5.4, 2.6]], fill: ['#7d9cff', .65], shade: .30, refl: .50, amb: 'hall', accent: '#ff5d7d' },
  lake: { name: 'The Lake Palace', sub: 'Sunset on the water', exp: .25, env: .8, key: ['#ffb27c', 2.9, [-2.4, 3.6, 5.0]], fill: ['#a9a4e6', .8], shade: .26, refl: .30, amb: 'lake', accent: '#ff8a5c' },
  rampart: { name: 'The Storm Ramparts', sub: 'Midnight, before the coronation', exp: .45, env: 1.0, key: ['#ffb067', 2.6, [2.6, 4.2, 2.8]], fill: ['#86a4ea', .95], shade: .34, refl: .42, amb: 'storm', accent: '#7fb0ff' },
};
export const PLACE_ORDER = ['court', 'sheesh', 'lake', 'rampart'];
const arm = (kind, o = {}) => ({ kind, d: {}, dist: 1.95, ...o });
export const FIGHTERS = {
  tara: { name: 'Tara', arm: arm('talwar'), shield: { face: '#3a1420' } },
  bhola: { name: 'Bhola', tag: 'Newest guard in the fort. Practises on pumpkins.', arm: arm('wood'), shield: { face: '#6b4a2a', rim: '#a87b45', boss: '#a87b45', art: 0 }, trail: '#e9d9a0' },
  gajraj: { name: 'Gajraj', tag: 'Head cook. Feeds 400 people, hits like a fifth meal.', arm: arm('karchhi', { two: -.20, dist: 2.12 }), trail: '#ffb878' },
  ustad: { name: 'Ustad Harnam', tag: 'Taught everyone here. Has never raised his voice.', arm: arm('talwar', { d: { tassel: '#2b4d8c' } }), shield: { face: '#1f2f57' }, trail: '#cfe0ff' },
  noor: { name: 'Noor', tag: 'Dances with two daggers. You never see the second.', arm: arm('khanjar', { dual: 1, dist: 1.70 }), trail: '#ff9ac6' },
  mirza: { name: 'Mirza Farhan', tag: 'Long blade, long sleeves, longer speeches.', arm: arm('firangi', { dist: 2.05 }), trail: '#8fe9e6' },
  chhaya: { name: 'Chhaya', tag: 'The night guard. Her first move is always a lie.', arm: arm('talwar', { d: { steel: '#8d8fb0', gold: '#6d64a0' } }), trail: '#b7a6ff' },
  devika: { name: 'Captain Devika', tag: 'Holds the lake with one spear.', arm: arm('bhala', { two: -.42, dist: 2.35 }), trail: '#ffd9a0' },
  bir: { name: 'Prince Bir', tag: 'Fast hands. Has never been told no.', arm: arm('talwar', { d: { gem: 1, gold: '#ffcf5a', tassel: '#ffffff' } }), shield: { face: '#8c1022' }, trail: '#ffe08a' },
  bheema: { name: 'Bheema', tag: 'Lifts temple bells for exercise.', arm: arm('gada', { two: -.24, dist: 2.25 }), trail: '#ff9a5a' },
  kesari: { name: 'Kesari', tag: 'Two swords. Twenty wars. One smile a year.', arm: arm('talwar', { dual: 1, d: { gold: '#c98d2f' } }), trail: '#ffb067' },
  shamsher: { name: 'Shamsher', tag: 'Rudra’s iron right hand.', arm: arm('khanda', { dist: 2.05, d: { gold: '#c9ccd4', grip: '#1f4d63' } }), shield: { face: '#2a3038', rim: '#c9ccd4', boss: '#c9ccd4' }, trail: '#a9dcff' },
  rudra: { name: 'Senapati Rudra', tag: 'Commander of the fort. Tomorrow, he means to be king.', arm: arm('talwar', { dist: 2.12, d: { len: .90, w: .050, steel: '#c9cbd6', gold: '#e2ab3f', tassel: '#a81226' } }), shield: { face: '#1a1418', rim: '#e2ab3f' }, trail: '#ff6a4a' },
};
const ai = (hp, dmg, w, rest, str, o = {}) => ({ hp: hp * 2.3, dmg: dmg * .56, w, rest, str, gs: 2.2, two: 0, ctr: 0, fe: 0, ...o });
export const LEVELS = [
  { id: 1, place: 'court', who: 'bhola', ai: ai(70, 8, 1.15, 1.5, ['R', 'L', 'R', 'U'], { gs: 3.2 }), teach: 1, mission: { k: 'parry', n: 3, t: 'Meet his blade 3 times' }, tip: 'meet',
    say: ['ustad', 'Tara! Your mother forged the Suraj Talwar, the sword that crowns our queens. Tonight Rudra wants to take it. Win twelve duels and by fort law it is yours to guard. Start with Bhola. Be gentle.'], win: ['bhola', 'That pumpkin never hit back.'] },
  { id: 2, place: 'court', who: 'gajraj', ai: ai(95, 12, 1.05, 1.5, ['U', 'R', 'U!', 'L', 'R U'], { gs: 2.8 }), mission: { k: 'dodge', n: 2, t: 'Step away from 2 big swings' }, tip: 'step',
    say: ['gajraj', 'My ladle has served three queens, and it weighs as much as you do. When it glows red, child, don’t be under it.'], win: ['gajraj', 'Enough! Come, eat something. You fight like you skipped breakfast.'] },
  { id: 3, place: 'court', who: 'ustad', ai: ai(115, 11, .92, 1.35, ['R L', 'U', 'L R', 'T', 'R'], { gs: 2.0, ctr: .5 }), mission: { k: 'perfect', n: 4, t: 'Meet the blade perfectly 4 times' }, tip: 'guard',
    say: ['ustad', 'A guard has one open door. Look where my sword is not. That is where yours should be.'], win: ['ustad', 'Good. Now stop fighting old men. The Hall of Mirrors is waiting.'], gift: 1 },
  { id: 4, place: 'sheesh', who: 'noor', ai: ai(115, 9, .80, 1.25, ['R L', 'L R L', 'R L U', 'T'], { gs: 1.7 }), mission: { k: 'combo', n: 4, t: 'Land 4 cuts in one opening' }, tip: 'combo',
    say: ['noor', 'Keep time with me. One, two. One, two, three. If you miss a beat, I cut your sleeve.'], win: ['noor', 'You dance badly. But you never stopped. I like that.'] },
  { id: 5, place: 'sheesh', who: 'mirza', ai: ai(130, 13, .80, 1.3, ['T', 'T R', 'L T', 'R L', 'T T'], { gs: 1.6, ctr: .6 }), mission: { k: 'noshield', n: 1, t: 'Win without your shield' },
    say: ['mirza', 'I composed a poem about how you lose. It rhymes beautifully. Shall I begin, or shall we?'], win: ['mirza', 'I shall have to change the ending.'] },
  { id: 6, place: 'sheesh', who: 'chhaya', ai: ai(135, 13, .80, 1.2, ['R', 'L U', 'U L', 'R L', 'T R', 'D'], { gs: 1.4, fe: .45, ctr: .4 }), mission: { k: 'josh', n: 1, t: 'Finish a Toofan strike' }, tip: 'josh',
    say: ['chhaya', 'Watch the hand, not the eyes. My eyes lie. My hand lies too, but later.'], win: ['chhaya', 'Rudra keeps the sword at the ramparts. You did not hear it from me.'], gift: 2 },
  { id: 7, place: 'lake', who: 'devika', ai: ai(150, 14, .74, 1.2, ['T T', 'R T', 'T L', 'U!', 'T T R'], { gs: 1.5, ctr: .5 }), mission: { k: 'dodge', n: 4, t: 'Step past the spear 4 times' },
    say: ['devika', 'No boat crosses tonight on Rudra’s order. Prove he is wrong, and I will row you myself.'], win: ['devika', 'Get in the boat, Keeper.'] },
  { id: 8, place: 'lake', who: 'bir', ai: ai(150, 11, .64, 1.05, ['R L R', 'L R L', 'U D', 'R L U', 'L R T'], { gs: 1.2, ctr: .6 }), mission: { k: 'time', n: 75, t: 'Win in 75 seconds' },
    say: ['bir', 'Rudra promised me a province. What did you promise anyone? A clean blade?'], win: ['bir', 'Nobody ever beat me before. They were... letting me win?'] },
  { id: 9, place: 'lake', who: 'bheema', ai: ai(190, 20, .84, 1.25, ['U!', 'R!', 'L!', 'R L!', 'U! U!'], { gs: 1.9, ctr: .3 }), mission: { k: 'nohit', n: 2, t: 'Get hit no more than twice' },
    say: ['bheema', 'I do not want to hurt you. So please, move when I swing.'], win: ['bheema', 'Finally! Someone who moves.'], gift: 3 },
  { id: 10, place: 'rampart', who: 'kesari', ai: ai(180, 13, .62, 1.05, ['R L', 'L R L', 'U R L', 'R L R L', 'T U'], { gs: 1.2, two: .35, ctr: .7 }), mission: { k: 'combo', n: 5, t: 'Land 5 cuts in one opening' },
    say: ['kesari', 'I taught Rudra to hold a sword. It is the one lesson I regret. Show me yours.'], win: ['kesari', 'There it is. My one smile this year.'] },
  { id: 11, place: 'rampart', who: 'shamsher', ai: ai(205, 17, .62, 1.05, ['U! R', 'R L T', 'L U!', 'T R!', 'R L U'], { gs: 1.1, two: .5, ctr: .8, fe: .2 }), mission: { k: 'perfect', n: 8, t: 'Meet the blade perfectly 8 times' },
    say: ['shamsher', 'Iron does not feel rain, girl. It does not feel you either.'], win: ['shamsher', 'Iron... bends. Go. He is waiting.'] },
  { id: 12, place: 'rampart', who: 'rudra', ai: ai(250, 17, .60, 1.0, ['R L', 'U! T', 'R L U', 'L R L', 'T U!', 'R D L'], { gs: 1.0, two: .5, ctr: .8, fe: .3, phase: 1 }), mission: { k: 'josh', n: 2, t: 'Strike 2 Toofans' },
    say: ['rudra', 'A sword-maker’s daughter. Your mother gave me the edge. Now I will show you what it is for.'], win: ['ustad', 'The Suraj Talwar has its Keeper. Your mother would say the balance is slightly off. She would be smiling.'], gift: 4 },
];
export const RAGE = ['rudra', 'Enough games. Let the storm watch!'];
export const TIPS = {
  meet: ['Meet the blade', 'When a cut comes at you, swipe towards it. If it comes from the left, swipe left.', 'Wait for the flash. Meet it right on the flash and he loses his balance. Then cut, cut, cut!'],
  step: ['Step aside', 'A red blade breaks through a shield.', 'Tap the left or right side of the screen to step out of the way. Hold your finger down to raise your shield against everything else.'],
  guard: ['Find the open side', 'A rival covers one side with their sword. A cut there bounces off.', 'Cut from a side they are not covering. You don’t have to wait for them to attack.'],
  combo: ['Change direction', 'When a rival is off balance, keep cutting.', 'Every cut must go a new way. Left, up, right! The same cut twice gets blocked.'],
  josh: ['The Toofan', 'Perfect meetings and good cuts fill the gold Josh bar.', 'When it is full, your next cut becomes a Toofan, a storm of blows nothing can stop.'],
};
export const SWORDS = [
  { id: 0, name: 'Ma’s Talwar', stars: 0, d: { tassel: '#8c1330' }, trail: '#ffe2a0', note: 'Forged by your mother. It knows your hand.' },
  { id: 1, name: 'Neel', stars: 6, d: { steel: '#a9c8ff', gold: '#cfd6e2', tassel: '#2456b8' }, trail: '#7fc0ff', note: 'Light. The meeting window is a little wider.', win: .02 },
  { id: 2, name: 'Mor Pankh', stars: 13, d: { gold: '#1fa37f', steel: '#d8fff0', tassel: '#0f6b5c', glow: '#02251a' }, trail: '#5df0c0', note: 'Josh fills faster.', josh: .3 },
  { id: 3, name: 'Agni', stars: 21, d: { steel: '#ffd0a0', gold: '#ff9a2e', tassel: '#c23a22', glow: '#5a1500', w: .046 }, trail: '#ff8a3a', note: 'Cuts harder.', dmg: .18 },
  { id: 4, name: 'Suraj Talwar', stars: 30, d: { steel: '#fff2c0', gold: '#ffc93c', tassel: '#ffb52e', glow: '#6a4a00', len: .84, w: .046 }, trail: '#fff0a0', note: 'The queen-maker. One more cut in every opening.', combo: 1, dmg: .1 },
];
