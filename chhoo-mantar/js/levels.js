// The story of Chhoo Mantar: elements, places, magicians, twelve nights, wands. All balance numbers live here.
// Two circles of three. Each element beats exactly one other: water puts out fire, ice freezes water, fire melts ice;
// stone grounds lightning, a creeper splits stone, lightning burns the creeper.
export const EL = {
  fire: { name: 'Aag', en: 'Fire', shape: 'a flame', how: 'up and down again', col: '#ff7a1f', hot: '#ffe0a0', dark: '#8a1c04', beats: 'ice' },
  water: { name: 'Paani', en: 'Water', shape: 'a wave', how: 'one wave across', col: '#22a8ff', hot: '#c8f4ff', dark: '#04386e', beats: 'fire' },
  ice: { name: 'Barf', en: 'Ice', shape: 'an icicle', how: 'one line straight down', col: '#a8ecff', hot: '#ffffff', dark: '#2a6a9a', beats: 'water' },
  bolt: { name: 'Bijli', en: 'Lightning', shape: 'a zigzag', how: 'like the letter Z', col: '#b98cff', hot: '#fff4ff', dark: '#3a1490', beats: 'vine' },
  stone: { name: 'Patthar', en: 'Stone', shape: 'a round boulder', how: 'one full circle', col: '#e8a04a', hot: '#ffe6b8', dark: '#4a2c14', beats: 'bolt' },
  vine: { name: 'Bel', en: 'Creeper', shape: 'a hanging creeper', how: 'down and up, like the letter U', col: '#5ee04a', hot: '#e8ffb0', dark: '#0f4a18', beats: 'stone' },
};
export const ELS = Object.keys(EL), FIRST = ['fire', 'water', 'ice'], SECOND = ['bolt', 'stone', 'vine'];
export const COUNTER = Object.fromEntries(ELS.map(e => [EL[e].beats, e]));       // what to draw when this comes at you
export const beats = (a, b) => EL[a].beats === b;

// gain = brightness of the painted light, fog/lights for the live things; wet = how much the floor mirrors, wy = height of the mirror
export const PLACES = {
  baoli: { name: 'Chand Kund', sub: 'The stepwell, by moonlight', gain: .80, env: 1.15, key: ['#b4c8ff', 3.4, [-3, 5, 4]], fill: ['#5f78c8', '#6a3a1c', .55], wet: .75, wy: -.35, water: 1, favour: 'water', accent: '#ffb347', motes: '#ffb866' },
  yantra: { name: 'Taara Yantra', sub: 'The star observatory', gain: .92, env: .95, key: ['#ffc48a', 2.1, [3.4, 4, 2.6]], fill: ['#7f78dc', '#5a3040', .6], wet: .55, wy: 0, water: 0, favour: 'bolt', accent: '#ffcf6a', motes: '#ffe2a0' },
  bargad: { name: 'Bargad Van', sub: 'Under the oldest banyan', gain: 1.05, env: 1.0, key: ['#d8ffc8', 2.0, [-3, 5, 2]], fill: ['#7fd0b0', '#2a3a1c', .55], wet: .45, wy: 0, water: 0, favour: 'vine', accent: '#a8ff7a', motes: '#c8ff7a' },
  mahal: { name: 'Khamosh Mahal', sub: 'The palace with no sound', gain: .78, env: .9, key: ['#c4d8ff', 2.4, [3, 6, 3]], fill: ['#8aa8ff', '#3a3a7a', .7], wet: .60, wy: 0, water: 0, favour: 'ice', accent: '#a9d8ff', motes: '#ffffff' },
};
export const PLACE_ORDER = ['baoli', 'yantra', 'bargad', 'mahal'];
export const MAGES = {
  meher: { name: 'Meher', glow: '#7fe9ff', wood: '#4a2a18' }, jugnu: { name: 'Dadi Jugnu', glow: '#ffd36a', wood: '#7a4a20' }, bittu: { name: 'Bittu Bindaas', glow: '#ffb84a', wood: '#15121c' }, barfi: { name: 'Begum Barfi', glow: '#9fe6ff', wood: '#e8f4ff' },
  nath: { name: 'Nakshatra Nath', glow: '#ffe07a', wood: '#8a5a20' }, rani: { name: 'Bijli Rani', glow: '#b9a8ff', wood: '#2a2440' }, patthar: { name: 'Patthar Singh', glow: '#ff9a4a', wood: '#5a5048' }, vanya: { name: 'Vanya', glow: '#a8ff7a', wood: '#4a3a1c' },
  chhal: { name: 'Chhal', glow: '#ff7ad9', wood: '#6a2a6a' }, sannata: { name: 'Sannata', glow: '#cfe0ff', wood: '#b8c4dc' }, maun: { name: 'Maun', glow: '#a05aff', wood: '#17122a' },
};
// what a rival does. w = seconds they take to draw, T = seconds a spell flies, rest = pause between attacks, str = attack strings ('fire>ice' starts
// as fire and turns to ice), ans = chance to answer your spell with the right rune, ward = chance to shield, lock = chance to answer in kind and start
// a Takkar, push = strength in it, arm = seconds between Kavach shells (0 = never), hide = chance to draw unseen, lie = chance the colour is wrong
const ai = (hp, dmg, w, T, rest, str, o = {}) => ({ hp, dmg, w, T, rest, str, ans: .2, ward: .1, lock: 0, push: .5, arm: 0, hide: 0, lie: 0, ...o });
export const LEVELS = [
  { id: 1, place: 'baoli', who: 'bittu', els: FIRST, ai: ai(150, 7, 1.6, 2.7, 1.0, ['fire', 'fire', 'ice', 'water', 'fire', 'ice'], { ans: .06, ward: 0 }), teach: 1, tip: 'three', mission: { k: 'counter', n: 3, t: 'Turn back 3 spells' },
    say: ['jugnu', 'Meher! Maun has stolen every voice in the land, so no magician can say a spell. But you never needed a voice. You always spoke with your hands. Draw your spells, child. Start with Bittu. He mostly does pigeons.'], win: ['bittu', '(waves both hands) He is signing: “The pigeon was fine, by the way.”'] },
  { id: 2, place: 'baoli', kind: 'swarm', els: FIRST, tip: 'swarm', waves: [[3, 2.6, 7.5], [4, 2.1, 6.8], [6, 1.6, 6.2], [8, 1.35, 5.8]], mission: { k: 'nohit', n: 1, t: 'Let no more than 1 blot touch you' },
    say: ['jugnu', 'Look at the water. Siyahi! Ink blots, spilled out of Maun’s book of silence. Each one carries a rune. Draw the rune that beats it, before it reaches you.'], win: ['jugnu', 'Clean water again. Somebody down there will finally get some sleep.'] },
  { id: 3, place: 'baoli', who: 'barfi', els: FIRST, ai: ai(170, 8, 1.35, 2.3, 1.35, ['ice', 'ice', 'water', 'ice fire', 'ice', 'water ice'], { ans: .42, ward: .1 }), tip: 'rally', mission: { k: 'rally', n: 4, t: 'Keep one spell going for 4 turns' },
    say: ['barfi', '(signing, slowly, with sugar on her fingers) I make the coldest sweets in the bazaar. Send my ice back and I shall send it back again. Shall we see who drops it?'], win: ['barfi', '(signing) Take a box for the road. Do not leave it near the fire spells.'], gift: 1 },
  { id: 4, place: 'yantra', who: 'nath', els: [...FIRST, ...SECOND], ai: ai(200, 9, 1.45, 2.3, 1.35, ['bolt', 'stone', 'vine', 'bolt', 'stone vine', 'vine bolt'], { ans: .25, arm: 7 }), teach: 2, tip: 'second', mission: { k: 'shell', n: 2, t: 'Break his Kavach twice' },
    say: ['nath', '(signing at the sky) Three more runes hang up there: a zigzag, a boulder, a creeper. I have watched them for fifty years. I also wear a Kavach, a shell of magic. Only the right rune cracks it.'], win: ['nath', '(signing) Remarkable. The stars said you would win. I had not told anyone. For obvious reasons.'] },
  { id: 5, place: 'yantra', who: 'rani', els: [...FIRST, ...SECOND], ai: ai(200, 7, 1.0, 1.75, 1.05, ['bolt bolt', 'bolt', 'bolt fire', 'vine bolt', 'bolt stone bolt', 'fire'], { ans: .3 }), tip: 'interrupt', mission: { k: 'interrupt', n: 3, t: 'Hit her 3 times while she is drawing' },
    say: ['rani', '(signing so fast it blurs) You are quick. I am quicker. By the time you finish reading this I have already'], win: ['rani', '(signing, for once slowly) Do that again. No, really. Show me.'] },
  { id: 6, place: 'yantra', who: 'patthar', els: [...FIRST, ...SECOND], ai: ai(250, 13, 1.55, 2.4, 1.4, ['stone', 'stone', 'fire stone', 'stone', 'vine', 'stone bolt'], { ans: .15, lock: .5, push: .55, arm: 12 }), tip: 'lock', mission: { k: 'lock', n: 2, t: 'Win 2 Takkars' },
    say: ['patthar', '(signs one word at a time) Big. Stone. Small. Wand. Push.'], win: ['patthar', '(signs) Small. Wand. Big. Heart. Go north. Mind the tree.'], gift: 2 },
  { id: 7, place: 'bargad', kind: 'swarm', els: [...FIRST, ...SECOND], waves: [[4, 2.2, 7.4], [6, 1.8, 6.8], [7, 1.55, 6.4], [10, 1.35, 6.0]], mission: { k: 'chain', n: 3, t: 'Burst 2 blots with one neat rune, 3 times' }, tip: 'chain',
    say: ['jugnu', 'The old banyan remembers every spell ever whispered under it. That is what the Siyahi have come to eat. Keep them off the roots.'], win: ['jugnu', 'Listen. A leaf fell, and I heard it. It is working, Meher.'] },
  { id: 8, place: 'bargad', who: 'vanya', els: [...FIRST, ...SECOND], ai: ai(220, 10, 1.2, 1.95, 1.15, ['vine', 'vine>stone', 'water vine', 'fire>water', 'vine', 'bolt>vine', 'stone vine'], { ans: .4, ward: .15, arm: 13 }), tip: 'feint', mission: { k: 'noward', n: 1, t: 'Win without using your ward' },
    say: ['vanya', '(her fingers move like leaves) In the forest nothing is what it first looks like. Watch a rune until it is finished. Mine change their minds.'], win: ['vanya', '(signing) The path is open. It was open before, too. I just moved some trees.'] },
  { id: 9, place: 'bargad', who: 'chhal', els: [...FIRST, ...SECOND], ai: ai(235, 10, 1.15, 1.85, 1.1, ['fire', 'ice bolt', 'water>fire', 'stone', 'vine ice', 'bolt', 'fire water'], { ans: .4, ward: .15, lie: .75, lock: .15 }), tip: 'lie', mission: { k: 'neat', n: 5, t: 'Draw 5 perfect runes' },
    say: ['chhal', '(signs with one hand, picks your pocket with the other) Red is water. Blue is fire. Green is whatever I like. Trust the shape, never the colour.'], win: ['chhal', '(signing) Here is your purse. And your bangle. And, ah, your other bangle.'], gift: 3 },
  { id: 10, place: 'mahal', who: 'sannata', els: [...FIRST, ...SECOND], ai: ai(235, 10, 1.1, 1.95, 1.1, ['ice', 'water ice', 'bolt', 'ice stone', 'fire', 'vine water', 'ice ice'], { ans: .45, ward: .25, hide: .6 }), tip: 'hide', mission: { k: 'pward', n: 2, t: 'Block 2 spells with a perfectly timed ward' },
    say: ['sannata', '(she does not sign anything. She only looks at your hands.)'], win: ['sannata', '(very small signs) He took mine first. I had a singing voice. Please get it back.'] },
  { id: 11, place: 'mahal', kind: 'swarm', els: [...FIRST, ...SECOND], waves: [[5, 1.9, 6.8], [7, 1.55, 6.3], [9, 1.35, 5.9], [12, 1.15, 5.5]], mission: { k: 'nohit', n: 2, t: 'Let no more than 2 blots touch you' },
    say: ['jugnu', 'Those bells have not rung in a year. The voices are inside them, Meher, all of them. And the Siyahi know it. Here they come.'], win: ['jugnu', 'Did you hear that? One of the bells hummed. He heard it too.'] },
  { id: 12, place: 'mahal', who: 'maun', els: [...FIRST, ...SECOND], ai: ai(330, 10, 1.1, 1.8, 1.0, ['fire ice', 'bolt', 'water>stone', 'vine bolt', 'ice water fire', 'stone', 'bolt>vine fire'], { ans: .45, ward: .15, lock: .12, push: .62, arm: 12, hide: .2, lie: .2, phase: 1 }), tip: 'super', mission: { k: 'super', n: 2, t: 'Finish 2 Chhoo Mantars' },
    say: ['maun', 'I am the last one who can still speak. Do you know how peaceful it is? No quarrels. No lies. And then you, with your hands. So loud.'], win: ['jugnu', 'Every bell in the palace is ringing. Every voice has flown home. And do you see them all, Meher? They kept the signs. They are all saying your name with their hands.'], gift: 4 },
];
export const RAGE = ['maun', 'Enough. Let us have real silence.'];
export const TIPS = {
  three: ['Three runes', 'Every spell has a shape, and every shape beats one other.', 'Water puts out fire. Ice freezes water. Fire melts ice. Draw the rune that beats the one coming at you and it flies straight back.', FIRST],
  swarm: ['Siyahi', 'Each blot carries the rune of its element.', 'Draw what beats it. Your spell finds the nearest blot by itself.', FIRST],
  rally: ['Keep it going', 'A good magician will turn your spell back too.', 'Every turn makes it faster and stronger. Whoever drops it takes the lot.'],
  second: ['Three more runes', 'Stone grounds lightning. A creeper splits stone. Lightning burns the creeper.', 'When a rival wears a glowing Kavach shell, the rune that beats it breaks the shell and leaves them dazed.', SECOND],
  interrupt: ['Be first', 'A rival has to finish the rune before the spell flies.', 'If your spell lands while they are still drawing, theirs is lost.'],
  lock: ['Takkar', 'Two spells of the same kind lock together.', 'Scribble as fast as you can to push the knot back at your rival. The longer it lasts, the harder it lands.'],
  chain: ['Neat runes', 'A neat rune is a strong one.', 'When you draw it cleanly, one spell bursts two blots of the same kind.'],
  feint: ['Wait for it', 'Some rivals change the rune halfway.', 'Look at the finished shape before you answer.'],
  lie: ['Never the colour', 'Chhal paints his runes the wrong colour.', 'Fire is always the flame shape, whatever it looks like. Read the shape.'],
  hide: ['Drawn in secret', 'Sannata hides her hand. You only see the spell once it flies.', 'If you can’t answer in time, ward. A ward raised at the very last moment stops everything.'],
  super: ['Chhoo Mantar', 'Good magic fills the gold ring round your wand.', 'When it is full, set it off. Time almost stops: draw every rune you are shown.'],
};
export const WANDS = [
  { id: 0, name: 'Nani’s Wand', stars: 0, wood: '#4a2a18', gem: '#7fe9ff', note: 'Sheesham wood. It hums when you are brave.' },
  { id: 1, name: 'Mishri', stars: 6, wood: '#e8f0fa', gem: '#bff2ff', note: 'Clear as rock sugar. Magic comes back faster.', dum: .25 },
  { id: 2, name: 'Taara', stars: 13, wood: '#22306a', gem: '#ffe07a', note: 'Tipped with a fallen star. The gold ring fills faster.', jadu: .3 },
  { id: 3, name: 'Jatamansi', stars: 21, wood: '#5a7a2c', gem: '#a8ff7a', note: 'Still growing. Your spells hit harder.', dmg: .18 },
  { id: 4, name: 'Awaaz', stars: 30, wood: '#d9a441', gem: '#ffffff', note: 'Holds one voice of every kind. Everything is a little stronger.', dmg: .12, dum: .15, jadu: .15 },
];
