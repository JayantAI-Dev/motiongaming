// Story, places, the 12 days on the road map, juice recipes, and saved stars.
// Tara is 12. Her Nani has run "Nani ka Ras", a juice cart in Johari Bazaar, Jaipur, since 1971.
// Maharaja Moti, a big grey langur in a saffron safa, leads a gang of cheeky monkeys. They raid the
// fruit sellers and pelt the fruit at the cart. This year Moti also ran off with Nani's old recipe
// book. Tara slices the flying fruit with Nani's brass knife, Chamki, straight into the customers'
// glasses, and follows the gang across Jaipur to the Teej mela to win the book back.

export const PLACES = [
  { key: 'morning', name: 'Johari Bazaar night market', short: 'Bazaar', sky: 'morning' },
  { key: 'noon', name: 'Galta Ji, night of diyas', short: 'Galta Ji', sky: 'noon' },
  { key: 'sunset', name: 'Nahargarh, above the city lights', short: 'Nahargarh', sky: 'sunset' },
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
// goal: serve n glasses before the countdown ends (every glass adds 4 seconds, combos add more).
// You have 2 hearts: cutting a bad thing (rotten fruit, a beetle, a fly, a bee) costs one.
// Third star: don't lose a heart. bad: chance a toss is a bad thing, fly: how often bugs fly across.
export const LEVELS = [
  { place: 0, name: 'Nani\'s cart', goal: 3, time: 50, jars: 2, rate: 0.6, fruits: ['mango', 'mosambi', 'banana'], bad: 0.06, bads: ['rotten'], mission: { t: 'combo', n: 2 },
    story: 'The night market in Johari Bazaar is open and the fruit glows under the lights. Nani hurt her wrist, so Tara runs the cart. Moti\'s monkeys throw the fruit! Swipe it and the juice flies into the glasses. Never cut a rotten mango: you only have two hearts.',
    after: 'Nani claps from her stool. "Wah, Tara! Chamki likes you."' },
  { place: 0, name: 'Busy night', goal: 4, time: 50, jars: 2, rate: 0.7, fruits: ['mango', 'mosambi', 'banana', 'watermelon'], bad: 0.07, bads: ['rotten', 'fly'], fly: 0.2, gold: 0.04, mission: { t: 'combos', n: 3 },
    story: 'Flies buzz around the sweet stalls and drift across the cart. Don\'t cut them! Cut two or three fruits in one swipe for a combo. A golden mango counts for any glass.',
    after: 'Sharma ji leaves a ten-rupee tip. "Best mango shake in Jaipur. Don\'t tell my wife."' },
  { place: 0, name: 'Chintu and Mintu', goal: 5, time: 55, jars: 2, rate: 0.7, fruits: ['mango', 'mosambi', 'banana', 'watermelon', 'guava'], bad: 0.08, bads: ['rotten', 'beetle', 'fly'], fly: 0.25, throw: 0.35, snatch: 0.12, mission: { t: 'shoo', n: 3 },
    story: 'Chintu and Mintu, Moti\'s youngest, swing down on vines to grab the fruit. Swipe at a hanging monkey to shoo it (it only gets a fright). Watch out for beetles in the fruit.',
    after: 'Mintu drops a torn page as he runs. It is from Nani\'s recipe book! "They went to Galta Ji," says the bangle seller.', page: 1 },

  { place: 1, name: 'Night of diyas', goal: 5, time: 55, jars: 2, rate: 0.75, fruits: ['mango', 'banana', 'guava', 'pineapple', 'watermelon'], bad: 0.08, bads: ['rotten', 'beetle', 'bee'], fly: 0.3, throw: 0.35, mission: { t: 'streak', n: 15 },
    story: 'Galta Ji, the monkey temple, glows with a thousand diyas. Bees from the temple garden fly across: keep your knife away from them. Slice 15 fruits in a row without missing one.',
    after: 'The priest gives Tara a sweet. "Moti\'s gang went up the steps with a book. Very naughty."' },
  { place: 1, name: 'Coconut pandit', goal: 5, time: 60, jars: 2, rate: 0.7, fruits: ['coconut', 'banana', 'mango', 'pineapple'], bad: 0.08, bads: ['rotten', 'beetle', 'fly'], fly: 0.25, throw: 0.4, recipes: ['Nariyal shake', 'Mango shake', 'Banana lassi', 'Tropical mix', 'Pineapple punch'], mission: { t: 'coconut', n: 5 },
    story: 'Pandit ji wants nariyal shakes for the whole temple. Coconuts are hard: hit once to crack, hit again to split.',
    after: 'A monkey drops another page from the temple roof. Two pages back!', page: 2 },
  { place: 1, name: 'Mirchi madness', goal: 6, time: 60, jars: 3, rate: 0.8, fruits: ['mango', 'mosambi', 'guava', 'pineapple', 'watermelon', 'banana'], chilli: 0.07, bad: 0.09, bads: ['rotten', 'beetle', 'bee', 'fly'], fly: 0.3, throw: 0.4, snatch: 0.1, mission: { t: 'fire', n: 8 },
    story: 'Moti\'s cook tosses green mirchis. Cut one and Chamki burns hot for a few seconds: a wide, fiery blade that splits even coconuts. It still can\'t touch the bugs!',
    after: '"Moti\'s gang is going up to Nahargarh," the flower girl whispers.' },

  { place: 2, name: 'Fort wall wind', goal: 6, time: 60, jars: 3, rate: 0.8, fruits: ['mango', 'mosambi', 'watermelon', 'guava', 'pineapple'], wind: 1, bad: 0.09, bads: ['rotten', 'beetle', 'fly'], fly: 0.3, throw: 0.45, mission: { t: 'combo', n: 4 },
    story: 'Nahargarh Fort, high above the twinkling city. The night wind pushes the fruit, and the flies, sideways. Cut four in one swipe for the mission.',
    after: 'The whole city sparkles below. Tara can see Nani\'s street from up here.' },
  { place: 2, name: 'Anaar burst', goal: 6, time: 60, jars: 3, rate: 0.75, fruits: ['pomegranate', 'guava', 'watermelon', 'mango'], wind: 0.6, bad: 0.09, bads: ['rotten', 'beetle', 'bee'], fly: 0.3, chilli: 0.05, throw: 0.45, mission: { t: 'seeds', n: 25 },
    story: 'A tourist group wants anaar ras. A cut pomegranate bursts into glowing ruby seeds: swipe through the seeds to catch them for bonus.',
    after: 'The guide takes a photo of Tara. "Juice queen of Jaipur!" Tara rolls her eyes.' },
  { place: 2, name: 'Moti\'s spies', goal: 7, time: 65, jars: 3, rate: 0.8, fruits: ['mango', 'mosambi', 'banana', 'pomegranate', 'pineapple', 'coconut'], wind: 0.7, bad: 0.1, bads: ['rotten', 'beetle', 'fly', 'bee'], fly: 0.35, chilli: 0.05, throw: 0.5, snatch: 0.22, mission: { t: 'shoo', n: 6 },
    story: 'Moti sends his best spies to steal the fruit right out of the air. Shoo six of them.',
    after: 'The last spy drops page three and squeaks, "The Maharaja will be at the Teej mela!"', page: 3 },

  { place: 3, name: 'Lights of Teej', goal: 7, time: 65, jars: 3, rate: 0.9, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate'], bad: 0.1, bads: ['rotten', 'beetle', 'fly', 'bee'], fly: 0.4, chilli: 0.05, gold: 0.03, throw: 0.5, snatch: 0.12, mission: { t: 'slices', n: 45 },
    story: 'The Teej mela! Swings, lights, mehendi and a giant wheel. Nani has set up the cart near the gate. Slice 45 fruits.',
    after: 'Nani wears her green Teej lehariya. "Your Nana proposed to me right here," she says.' },
  { place: 3, name: 'Giant wheel rush', goal: 8, time: 70, jars: 3, rate: 1.0, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate', 'coconut'], bad: 0.11, bads: ['rotten', 'beetle', 'fly', 'bee'], fly: 0.45, chilli: 0.06, gold: 0.03, throw: 0.6, snatch: 0.15, wind: 0.3, mission: { t: 'streak', n: 25 },
    story: 'The whole mela is thirsty, and so are the bugs. Slice 25 fruits in a row without a miss!',
    after: 'A drum roll. On top of the giant wheel sits a big grey langur in a saffron safa, holding a book. Maharaja Moti.' },
  { place: 3, name: 'Maharaja Moti', goal: 6, time: 80, jars: 3, rate: 0.75, fruits: ['mango', 'mosambi', 'watermelon', 'banana', 'guava', 'pineapple', 'pomegranate', 'coconut'], bad: 0.1, bads: ['rotten', 'beetle', 'fly', 'bee'], fly: 0.3, chilli: 0.06, gold: 0.04, throw: 0.4, snatch: 0.1, boss: 8, mission: { t: 'boss', n: 8 },
    story: 'Moti himself comes down to fight for the juice crown. He throws whole baskets, with rotten fruit and beetles hidden in them. When he swings low to laugh at you, swipe him! Shoo him 8 times and serve 6 glasses to win back Nani\'s book.',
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
  streak: `Slice ${m.n} fruits in a row without a miss`,
}[m.t]);
export const GOAL_TEXT = L => `Serve ${L.goal} glasses before the clock runs out`;
export const CLEAN_TEXT = 'Don\'t lose a heart';

const KEY = 'bb-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) { return [] } }
export function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); localStorage.setItem(KEY, JSON.stringify(s)) }
export function totalStars() { return loadStars().reduce((a, b) => a + (b || 0), 0) }
export function unlockedTo() { if (/[?&]all=1/.test(location.search)) return LEVELS.length - 1; const s = loadStars(); let i = 0; while (i < LEVELS.length - 1 && s[i]) i++; return i }
export function pages() { const s = loadStars(); return LEVELS.reduce((a, L, i) => a + (L.page && s[i] ? 1 : 0), 0) }
