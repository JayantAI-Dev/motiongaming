// The four waters, the boats, and the twelve races of the story.
export const PLACES = {
  dawn: { name: 'Village canal', sub: 'Before sunrise turns to work', sky: 'dawn', sun: [24, 7], W: 25, crv: [9, .0105, 4, .0231],
    low: '#6b5138', env: .95, sunC: '#ffb066', sunI: 3.6, hemi: ['#b7b9e0', '#6b5a3c', .55], fog: '#c79a86', fogSun: '#f0b478', fogK: [.0013, .0105, .42], wind: .25, grade: [1.0, 1, 1.02], sat: 1.08, ex: .98, bloom: .30, vig: .34, water: ['#0f1c17', '#4a5226', '#fff0dc'], spec: .6, chop: .8, leaf: '#fff2dc' },
  rain: { name: 'Monsoon paddies', sub: 'Rain on the Kuttanad fields', sky: 'rain', sun: [-30, 38], W: 29, crv: [12, .0087, 4, .0205],
    low: '#4f5b4c', env: 1.0, sunC: '#dfeef0', sunI: 1.0, hemi: ['#c8d6dc', '#4a5640', .7], fog: '#8fa5a4', fogSun: '#b4c4c2', fogK: [.0046, .003, .25], wind: 1, grade: [1.02, .995, 1.01], sat: 1.12, ex: 1.1, bloom: .30, vig: .36, water: ['#17241f', '#54643a', '#eaf4f2'], spec: .3, chop: 1.35, rain: 1, leaf: '#dcefe0' },
  night: { name: 'Temple night', sub: 'A thousand lamps on the river', sky: 'night', sun: [-17, 21], W: 26, crv: [8, .0098, 4, .021],
    low: '#120d14', gain: 1, env: 1.5, sunC: '#b4c4ff', sunI: 1.7, hemi: ['#6f7fd0', '#ff9a4a', 1.15], fog: '#2b2440', fogSun: '#5a5674', fogK: [.0022, .004, .4], wind: .2, grade: [1.03, .99, 1.0], sat: 1.15, ex: 1.12, bloom: .75, vig: .42, water: ['#04070d', '#1b1a18', '#7f8ab4'], spec: .035, chop: .75, night: 1, leaf: '#7c8ec0' },
  final: { name: 'The Great Lake', sub: 'Golden Oar final, two lakh people', sky: 'final', sun: [66, 33], W: 38, crv: [6, .0071, 2, .019],
    low: '#6f7a5c', env: .95, sunC: '#fff0d2', sunI: 3.7, hemi: ['#cfe2ff', '#6f6a48', .55], fog: '#bcd2e0', fogSun: '#fff2d8', fogK: [.0011, .0012, .3], wind: .5, grade: [1.02, 1, .98], sat: 1.16, ex: .92, bloom: .28, vig: .26, water: ['#0b2a2c', '#3f6a48', '#ffffff'], spec: 1.2, chop: 1.1, crowd: 1, leaf: '#ffffff' },
};
export const PLACE_ORDER = ['dawn', 'rain', 'night', 'final'];
export const CREW = { ammu: 'Ammu', appo: 'Appooppan', biju: 'Biju', varkey: 'Varkey' };
// hull, trim, shirts, second cloth, parasols
export const BOATS = {
  ponnan: { name: 'Ponnan', by: 'Your village', hull: '#2a1a12', trim: '#ffcf66', team: '#12805f', sash: '#f0b63a', silk: ['#c3202e', '#0e7a5a'], seed: 5 },
  thatha: { name: 'Thaththamma', by: 'Parrot Lane boys', hull: '#24301c', trim: '#ffcf66', team: '#8fc71e', sash: '#d8382c', silk: ['#3f9a2a', '#f2c230'], seed: 15 },
  meen: { name: 'Meenkodi', by: 'Fishermen of the bar', hull: '#16242f', trim: '#e8d6a0', team: '#1f77c9', sash: '#f4f0e4', silk: ['#1b5fae', '#f0f0f0'], seed: 25 },
  chembu: { name: 'Chembakam', by: 'Temple street club', hull: '#331512', trim: '#ffcf66', team: '#e2571e', sash: '#f6e27a', silk: ['#e0701c', '#b81f4a'], seed: 35 },
  mazha: { name: 'Mazhavil', by: 'College rowers', hull: '#241a2e', trim: '#ffcf66', team: '#8a3fc4', sash: '#ffd23f', silk: ['#7b2fb0', '#e84a86'], seed: 45 },
  naagam: { name: 'Karinaagam', by: 'Varkey’s Blue Lagoon Resort', hull: '#0b0b0e', trim: '#ffb52e', team: '#15161c', sash: '#c9992e', silk: ['#15151a', '#c9992e'], seed: 55 },
};
// Every race: win = finish first; mission = its own task; third star = keep the crew together
// bpm = strokes a minute at the start and at the end. ai = how fast the best rival is (metres a second), rub = how closely they stay with you, grit = extra speed for the rivals on rivers that favour you
export const LEVELS = [
  { id: 1, place: 'dawn', len: 430, name: 'Wake the boat', foes: ['thatha'], bpm: [62, 70], ai: 7.0, rub: .5, grit: 0.995, clear: 1, mission: { k: 'perfect', n: 12, t: 'Row 12 perfect strokes' }, tip: 'stroke', say: ['appo', 'Ponnan slept in the boat shed for eleven years. Tonight Varkey’s men come to buy him for a restaurant. Show me he can still swim, Ammu.'], win: ['appo', 'Did you hear the wood sing? No one is buying this boat.'] },
  { id: 2, place: 'dawn', len: 480, name: 'Lotus bend', foes: ['thatha', 'meen'], bpm: [66, 74], ai: 7.5, rub: .5, grit: 1.0, mission: { k: 'lotus', n: 8, t: 'Collect 8 lotus flowers' }, tip: 'steer', say: ['biju', 'Forty-eight rowers and one drummer, and they all watch you. No pressure! Pick up lotus on the way, Ammamma wants them for the lamp.'], win: ['biju', 'Smells like victory. Or lunch. Is it lunch?'] },
  { id: 3, place: 'dawn', len: 520, name: 'Parrot Lane dare', foes: ['thatha', 'meen', 'mazha'], bpm: [70, 80], ai: 8.0, rub: .55, grit: 1.03, mission: { k: 'clean', n: 1, t: 'Touch no water weed' }, tip: 'weed', say: ['appo', 'Water hyacinth holds a boat like glue. The one at the stern sees it first. That is you now.'], win: ['appo', 'My father steered like that. He would have clapped, then told you to stand straighter.'] },
  { id: 4, place: 'rain', len: 540, name: 'First rain', foes: ['meen', 'mazha'], bpm: [72, 82], ai: 8.3, rub: .55, grit: 1.03, mission: { k: 'aarpo', n: 2, t: 'Shout Aarppo two times' }, tip: 'aarpo', say: ['biju', 'When the crew is hot, shout AARPPO! We all shout IRRO back and row like the river is on fire. Even in this rain.'], win: ['biju', 'I have no voice left. Worth it.'] },
  { id: 5, place: 'rain', len: 580, name: 'The floating temple road', foes: ['chembu', 'meen', 'thatha'], bpm: [74, 86], ai: 8.6, rub: .6, grit: 1.03, mission: { k: 'current', n: 5, t: 'Ride 5 fast currents' }, tip: 'current', say: ['appo', 'The rain makes rivers inside the river. Look for the bright streaks on the water. They carry you for free.'], win: ['appo', 'You read the water. That cannot be taught. I tried with your uncle.'] },
  { id: 6, place: 'rain', len: 600, name: 'Storm against Varkey', foes: ['naagam', 'mazha', 'meen'], bpm: [78, 90], ai: 8.95, rub: .6, grit: 1.05, storm: 1, mission: { k: 'gate', n: 5, t: 'Row through 5 flower gates' }, say: ['varkey', 'Child, this is Karinaagam. My rowers are paid by the hour. Go home before you get your braid wet.'], win: ['varkey', 'The rain helped you. In the final there is no rain.'] },
  { id: 7, place: 'night', len: 600, name: 'Lamp night', foes: ['chembu', 'thatha', 'mazha'], bpm: [78, 90], ai: 9.0, rub: .6, grit: 1.045, mission: { k: 'lamp', n: 10, t: 'Light 10 floating lamps' }, tip: 'lamp', say: ['ammu', 'Every lamp on the river is somebody’s wish. If we row close, our wake lights them. Let’s light the whole river.'], win: ['ammu', 'I made a wish too. I’m not telling.'] },
  { id: 8, place: 'night', len: 640, name: 'Drums across the water', foes: ['chembu', 'meen', 'mazha'], bpm: [84, 98], ai: 9.3, rub: .62, grit: 1.03, mission: { k: 'roll', n: 2, t: 'Win both drum rolls' }, say: ['biju', 'The temple drummers play faster every year. They want to see whose arms fall off first.'], win: ['biju', 'My arms are still here. I counted. Two.'] },
  { id: 9, place: 'night', len: 660, name: 'Moonlight semi-final', foes: ['naagam', 'chembu', 'meen'], bpm: [86, 100], ai: 9.6, rub: .65, grit: 1.02, mission: { k: 'draft', n: 6, t: 'Ride a rival’s wake for 6 seconds' }, tip: 'draft', say: ['appo', 'Stay in his wake and he works for you. Then step out and pass. This is how I beat Varkey’s father.'], win: ['varkey', 'So. The old man has a granddaughter. See you on the lake.'] },
  { id: 10, place: 'final', len: 680, name: 'Heats on the lake', foes: ['thatha', 'meen', 'chembu'], bpm: [88, 102], ai: 9.8, rub: .65, grit: 1.04, mission: { k: 'dare', n: 3, t: 'Finish 3 crew dares' }, say: ['biju', 'Two lakh people! My mother is in the front row with a banner. It has my baby photo on it.'], win: ['biju', 'Did you see the banner? Everyone saw the banner.'] },
  { id: 11, place: 'final', len: 700, name: 'The last sixteen oars', foes: ['mazha', 'naagam', 'chembu'], bpm: [90, 106], ai: 10.05, rub: .68, grit: 1.02, mission: { k: 'combo', n: 30, t: '30 good strokes in a row' }, say: ['ammu', 'Varkey offered our rowers double money last night. All of them came to practice anyway.'], win: ['appo', 'Eleven years I was afraid to come back to this lake. Hold my hand a minute.'] },
  { id: 12, place: 'final', len: 780, name: 'The Golden Oar', foes: ['naagam', 'mazha', 'chembu'], bpm: [92, 112], ai: 10.35, rub: .7, grit: 1.06, boss: 1, mission: { k: 'aarpo', n: 3, t: 'Shout Aarppo three times' }, say: ['appo', 'No girl ever stood at the stern of a chundan in this final. Today one does. Listen to the drum, and take us home.'], win: ['ammu', 'Aarppo! Irro irro irro! Ponnan is going home, and he’s staying ours.'] },
];
export const TIPS = {
  stroke: ['Row on the drum', 'The two rings close in on the paddle. {ROW} the moment they meet.', 'In time, all 48 oars bite together and Ponnan flies. Off the beat, they tangle.'],
  steer: ['You steer', '{STEER} to move the boat across the river.', 'Row through the pink lotus to pick them up.'],
  weed: ['Green carpets are glue', 'Steer around the floating weed. It grabs the hull and slows you down.', ''],
  aarpo: ['Aarppo! Irro irro!', 'Good strokes fill the gold bar. When it is full, {AARPO}.', 'The whole crew answers and rows at full power for a few seconds.'],
  current: ['Fast water', 'Bright streaks are fast currents. Steer into them for free speed.', ''],
  lamp: ['Light the lamps', 'Pass close to a dark lamp and your wake lights it.', ''],
  draft: ['Ride the wake', 'Sit right behind another boat. Its wake pulls you along. Then steer out and pass.', ''],
};
// carved oars, won with stars
export const OARS = [
  { id: 0, stars: 0, name: 'Teak', note: 'Plain and honest.', c: '#a8703a', b: '#c23b22', win: 1, pow: 1, aar: 1 },
  { id: 1, stars: 7, name: 'Kingfisher', note: 'More time for each stroke.', c: '#2b6f8f', b: '#19b3d6', win: 1.18, pow: 1, aar: 1 },
  { id: 2, stars: 14, name: 'Theyyam', note: 'The gold bar fills faster.', c: '#8c1c13', b: '#ff5a1f', win: 1, pow: 1, aar: 1.3 },
  { id: 3, stars: 22, name: 'Elephant tusk', note: 'Every stroke pulls harder.', c: '#d9cdb0', b: '#fff6df', win: 1, pow: 1.035, aar: 1 },
  { id: 4, stars: 30, name: 'Golden Oar', note: 'All three together.', c: '#c98a1e', b: '#ffd34d', win: 1.15, pow: 1.03, aar: 1.2 },
];

// the boat shed: bought with cowrie shells won on the river
export const SHED = [
  { k: 'hull', name: 'Fish-oil polish', note: 'The hull runs faster.' },
  { k: 'rudder', name: 'Longer stern oars', note: 'The nose comes round quicker.' },
  { k: 'crew', name: 'Louder crew', note: 'Aarppo lasts longer.' },
  { k: 'pot', name: 'Bigger pots', note: 'Boosters last longer.' },
];
export const COST = [40, 90, 180];
// boosters that float on the river
export const BOOSTS = {
  surge: { name: 'Kanji pot', say: 'Strong arms! Full speed', c: '#ff8a1e' },
  oil: { name: 'Coconut oil', say: 'Slippery hull: weed cannot hold you', c: '#3fbf5a' },
  drum: { name: 'Golden drum', say: 'Good strokes count as perfect', c: '#e8353f' },
  conch: { name: 'Conch', say: 'You soaked {FOE}!', c: '#2f9be8' },
};
