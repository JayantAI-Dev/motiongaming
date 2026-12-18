// Story, places, the 12 days on the road map, juice recipes, and saved stars.
// Tara is 12. Her Nani has run "Nani ka Ras", a juice cart in Johari Bazaar, Jaipur, since 1971.
// Maharaja Moti, a big grey langur in a saffron safa, leads a gang of cheeky monkeys. They raid the
// fruit sellers and pelt the fruit at the cart. This year Moti also ran off with Nani's old recipe
// book. Tara slices the flying fruit with Nani's brass knife, Chamki, straight into the customers'
// glasses, and follows the gang across Jaipur to the Teej mela to win the book back.

export const PLACES = [
  { key: 'morning', name: 'Johari Bazaar, morning', short: 'Bazaar', sky: 'morning' },
  { key: 'noon', name: 'Galta Ji, the monkey temple', short: 'Galta Ji', sky: 'noon' },
  { key: 'sunset', name: 'Nahargarh Fort, sunset', short: 'Nahargarh', sky: 'sunset' },
  { key: 'night', name: 'The Teej mela', short: 'Teej mela', sky: 'night' },
];

// juice recipes: what a customer asks for
export const RECIPES = [
  { name: 'Aam ras', f: { mango: 3 } },
  { name: 'Mosambi juice', f: { mosambi: 3 } },
  { name: 'Mango shake', f: { mango: 2, banana: 1 } },
  { name: 'Tarbooz cooler', f: { watermelon: 2, mosambi: 1 } },
  { name: 'Banana lassi', f: { banana: 2, mango: 1 } },
  { name: 'Amrood masala', f: { guava: 2, mosambi: 1 } },
  { name: 'Pineapple punch', f: { pineapple: 2, mosambi: 1 } },
  { name: 'Anaar ras', f: { pomegranate: 3 } },
  { name: 'Nariyal shake', f: { coconut: 1, banana: 1, mango: 1 } },
  { name: 'Tropical mix', f: { pineapple: 1, mango: 1, watermelon: 1 } },
  { name: 'Pink city punch', f: { guava: 1, pomegranate: 1, watermelon: 1 } },
  { name: 'Fruit chaat', f: { banana: 1, guava: 1, pomegranate: 1, mango: 1 } },
  { name: 'Moti special', f: { coconut: 1, pineapple: 1, pomegranate: 1, mango: 1 } },
];
export const CUSTOMERS = ['Sharma ji', 'Meena aunty', 'Pandit ji', 'Bunty', 'Inspector Rathore', 'Two tourists', 'Guddu', 'Chai-wala Raju', 'Pinky', 'The palace guard', 'Kavya didi', 'Dadaji', 'A wedding band', 'Mr. D\'Souza'];

// goal: serve n orders before the time runs out. mission: the second star. third star: let Moti's
// gang catch at most one fruit. Spawning: rate (tosses a second), fruits, hive/chilli/gold chances,
// throw (monkeys throw from the balconies), snatch (a monkey swings down to grab fruit), wind.
export const LEVELS = [
  { place: 0, name: 'Nani\'s cart', goal: 3, time: 75, jars: 2, rate: 0.55, fruits: ['mango', 'mosambi', 'banana'], mission: { t: 'combo', n: 2 },
    story: 'Johari Bazaar wakes up. Nani hurt her wrist, so today Tara runs the cart alone. But Moti\'s monkeys are on the balconies, and they throw the fruit! Swipe through the flying fruit and the juice goes into the glasses. Serve 3 customers.',
    after: 'Nani claps from her stool. "Wah, Tara! Chamki likes you."' },
  { place: 0, name: 'Morning rush', goal: 4, time: 80, jars: 2, rate: 0.65, fruits: ['mango', 'mosambi', 'banana', 'watermelon'], gold: 0.04, mission: { t: 'combos', n: 3 },
    story: 'The office crowd wants juice before nine. Cut two or three fruits in one swipe for a combo. A golden mango counts for any glass.',
    after: 'Sharma ji leaves a ten-rupee tip. "Best mango shake in Jaipur. Don\'t tell my wife."' },
  { place: 0, name: 'Chintu and Mintu', goal: 5, time: 85, jars: 2, rate: 0.6, fruits: ['mango', 'mosambi', 'banana', 'watermelon', 'guava'], throw: 0.35, snatch: 0.12, mission: { t: 'shoo', n: 3 },
    story: 'Chintu and Mintu, Moti\'s youngest, swing down to grab fruit before it reaches you. Swipe at a hanging monkey to shoo it (it only gets a fright).',
    after: 'Mintu drops a torn page as he runs. It is from Nani\'s recipe book! "They went toward Galta Ji," says the bangle seller.', page: 1 },

  { place: 1, name: 'The temple steps', goal: 5, time: 85, jars: 2, rate: 0.7, fruits: ['mango', 'banana', 'guava', 'pineapple', 'watermelon'], hive: 0.08, throw: 0.35, mission: { t: 'nohive', n: 0 },
    story: 'Galta Ji, where a thousand monkeys live. The gang throws beehives too! Never cut a hive: the bees chase your knife and you lose a marigold.',
    after: 'The temple priest gives Tara a sweet. "Moti\'s gang went up the steps with a book. Very naughty."' },
  { place: 1, name: 'Coconut pandit', goal: 5, time: 90, jars: 2, rate: 0.65, fruits: ['coconut', 'banana', 'mango', 'pineapple'], hive: 0.06, throw: 0.4, recipes: ['Nariyal shake', 'Mango shake', 'Banana lassi', 'Tropical mix', 'Pineapple punch'], mission: { t: 'coconut', n: 5 },
    story: 'Pandit ji wants nariyal shakes for the whole temple. Coconuts are hard: hit once to crack, hit again to split.',
    after: 'A monkey drops another page from the temple roof. Two pages back!', page: 2 },
  { place: 1, name: 'Mirchi madness', goal: 6, time: 90, jars: 3, rate: 0.72, fruits: ['mango', 'mosambi', 'guava', 'pineapple', 'watermelon', 'banana'], chilli: 0.07, hive: 0.07, throw: 0.4, snatch: 0.1, mission: { t: 'fire', n: 8 },
    story: 'Moti\'s cook tosses green mirchis. Cut one and Chamki burns hot for a few seconds: a wide, fiery blade that splits even coconuts.',
    after: '"Moti\'s gang is going up to Nahargarh for the sunset," the flower girl whispers.' },

  { place: 2, name: 'Fort wall wind', goal: 6, time: 90, jars: 3, rate: 0.72, fruits: ['mango', 'mosambi', 'watermelon', 'guava', 'pineapple'], wind: 1, hive: 0.06, throw: 0.45, mission: { t: 'combo', n: 4 },
    story: 'Nahargarh Fort, high above the pink city. The evening wind pushes the fruit sideways. Cut four in one swipe for the mission.',
    after: 'The whole city turns pink and gold below. Tara can see Nani\'s street from up here.' },
  { place: 2, name: 'Anaar burst', goal: 6, time: 90, jars: 3, rate: 0.7, fruits: ['pomegranate', 'guava', 'watermelon', 'mango'], wind: 0.6, hive: 0.07, chilli: 0.05, throw: 0.45, mission: { t: 'seeds', n: 25 },
    story: 'A tourist group wants anaar ras. A cut pomegranate bursts into ruby seeds: swipe through the seeds to catch them for bonus.',
    after: 'The guide takes a photo of Tara for his blog. "Juice ninja of Jaipur!" Tara rolls her eyes.' },
  { place: 2, name: 'Moti\'s spies', goal: 7, time: 95, jars: 3, rate: 0.75, fruits: ['mango', 'mosambi', 'banana', 'pomegranate', 'pineapple', 'coconut'], wind: 0.7, hive: 0.07, chilli: 0.05, throw: 0.5, snatch: 0.22, mission: { t: 'shoo', n: 6 },
    story: 'Moti sends his best spies to steal the fruit right out of the air. Shoo six of them.',
    after: 'The last spy drops page three and squeaks, "The Maharaja will be at the Teej mela!"', page: 3 },

  { place: 3, name: 'Lights of Teej', goal: 7, time: 95, jars: 3, rate: 0.85, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate'], hive: 0.08, chilli: 0.05, gold: 0.03, throw: 0.5, snatch: 0.12, mission: { t: 'slices', n: 45 },
    story: 'The Teej mela! Swings, lights, mehendi and a giant wheel. Nani has set up the cart near the gate. Slice 45 fruits.',
    after: 'Nani wears her green Teej lehariya. "Your Nana proposed to me right here," she says.' },
  { place: 3, name: 'Giant wheel rush', goal: 8, time: 100, jars: 3, rate: 0.95, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate', 'coconut'], hive: 0.09, chilli: 0.06, gold: 0.03, throw: 0.6, snatch: 0.15, wind: 0.3, mission: { t: 'combo', n: 5 },
    story: 'The whole mela is thirsty. Fruit comes from every side. Cut five in one swipe for the mission!',
    after: 'A drum roll. On top of the giant wheel sits a big grey langur in a saffron safa, holding a book. Maharaja Moti.' },
  { place: 3, name: 'Maharaja Moti', goal: 6, time: 110, jars: 3, rate: 0.7, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate', 'coconut'], hive: 0.1, chilli: 0.06, gold: 0.04, throw: 0.4, snatch: 0.1, boss: 8, mission: { t: 'boss', n: 8 },
    story: 'Moti himself comes down to fight for the juice crown. He throws whole baskets, and beehives. When he swings low to laugh at you, swipe him! Shoo him 8 times and serve 6 glasses to win back Nani\'s book.',
    after: 'Moti drops the book, bows (a little), and asks for a mango shake. Nani makes him one. "Now go," she says. Tara has the book, the juice crown, and a new regular customer.', page: 4 },
];

export const MISSION_TEXT = m => ({
  combo: `Cut ${m.n} fruits in one swipe`,
  combos: `Make ${m.n} combos (3+ in a swipe)`,
  shoo: `Shoo ${m.n} monkeys`,
  nohive: 'Never cut a beehive',
  coconut: `Split ${m.n} coconuts`,
  fire: `Cut ${m.n} fruits with the mirchi blade`,
  seeds: `Catch ${m.n} anaar seeds`,
  slices: `Slice ${m.n} fruits`,
  boss: `Shoo Maharaja Moti ${m.n} times`,
}[m.t]);
export const GOAL_TEXT = L => `Serve ${L.goal} glasses`;
export const CLEAN_TEXT = 'Let the monkeys catch at most 1 fruit';

const KEY = 'bb-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) { return [] } }
export function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); localStorage.setItem(KEY, JSON.stringify(s)) }
export function totalStars() { return loadStars().reduce((a, b) => a + (b || 0), 0) }
export function unlockedTo() { if (/[?&]all=1/.test(location.search)) return LEVELS.length - 1; const s = loadStars(); let i = 0; while (i < LEVELS.length - 1 && s[i]) i++; return i }
export function pages() { const s = loadStars(); return LEVELS.reduce((a, L, i) => a + (L.page && s[i] ? 1 : 0), 0) }
