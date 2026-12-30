// Story, places, the 12 fights on the road map, kite designs and Ba's manja upgrades.
// Mihir lives in Khadia Pol, Ahmedabad. Dada was the best kite fighter in the pol; his old firki
// (spool) is called Sultan. Ba makes the manja. Zoya from next door holds the firki.
// Vicky Bhai and his Kala Baaz gang say nobody has cut Kaali Cheel, his black kite, in three years.

export const PLACES = [
  { key: 'dawn', name: 'Khadia Pol at dawn', short: 'Dawn', sky: 'dawn' },
  { key: 'noon', name: 'Old city rooftops', short: 'Old city', sky: 'noon' },
  { key: 'dusk', name: 'Sabarmati sunset', short: 'Riverfront', sky: 'dusk' },
  { key: 'night', name: 'Night of lanterns', short: 'Night', sky: 'night' },
];

// rival kite fighters (their terraces sit around the sky; colours are their kite paper)
const R = {
  pappu: { name: 'Pappu', col: '#ff7a59', col2: '#ffe08a', design: 'half', str: 0.24, agg: 0.25 },
  tinku: { name: 'Tinku', col: '#5bb8ff', col2: '#ffffff', design: 'moon', str: 0.3, agg: 0.35 },
  golu: { name: 'Golu', col: '#9be15d', col2: '#2b6a3a', design: 'stripe', str: 0.32, agg: 0.4 },
  sonu: { name: 'Sonu', col: '#ff5fa2', col2: '#ffd1e4', design: 'tri', str: 0.36, agg: 0.45 },
  bablu: { name: 'Bablu', col: '#ffd166', col2: '#c2410c', design: 'half', str: 0.4, agg: 0.5 },
  rathod1: { name: 'Raju Rathod', col: '#8b5cf6', col2: '#f5d0fe', design: 'eye', str: 0.46, agg: 0.6 },
  rathod2: { name: 'Ramu Rathod', col: '#06b6d4', col2: '#cffafe', design: 'eye', str: 0.46, agg: 0.6 },
  baaz: { name: 'Kala Baaz', col: '#2a2a33', col2: '#e11d48', design: 'tri', str: 0.5, agg: 0.65 },
  vicky: { name: 'Vicky Bhai', col: '#111114', col2: '#d4a017', design: 'cheel', str: 0.62, agg: 0.8, boss: true },
};
export const RIVALS = R;

// goal: what wins the fight. mission: the second star. Third star: don't lose a kite.
// rivals: who flies (they relaunch until the goal is met); at: how many fly at once.
export const LEVELS = [
  { place: 0, name: 'First flight', goal: { t: 'loot', n: 3 }, mission: { t: 'time', n: 75 }, rivals: ['pappu'], at: 0, wind: 0.3, gust: 0.1, loose: 4,
    story: 'Uttarayan morning. Dada\'s old firki, Sultan, has been in the cupboard for two years. Ba wound fresh manja on it last night. Zoya holds the firki. Get the kite up and catch three cut kites drifting over the pol.',
    after: 'Zoya laughs: "Three kites before chai! Ba is watching from the stairs."' },
  { place: 0, name: 'First pech', goal: { t: 'cut', n: 1 }, mission: { t: 'loot', n: 1 }, rivals: ['pappu'], at: 1, wind: 0.35, gust: 0.15, loose: 2,
    story: 'Pappu from the blue house wants a pech. Cross your string over his, then pull in short strokes. Don\'t hold the pull too long or the manja burns.',
    after: '"Kaai po che!" the whole pol shouts. Pappu waves his empty string and grins.' },
  { place: 0, name: 'The morning crowd', goal: { t: 'cut', n: 3 }, mission: { t: 'time', n: 120 }, rivals: ['pappu', 'tinku', 'golu'], at: 2, wind: 0.4, gust: 0.2, loose: 2,
    story: 'Now the sky is full. Tinku and Golu fly from the terrace with the water tanks. Cut three kites.',
    after: 'Ba sends up hot jalebi and a new spool. "Glass manja. My best," she says.', reward: 'manja1' },

  { place: 1, name: 'Kite bazaar', goal: { t: 'loot', n: 6 }, mission: { t: 'cut', n: 1 }, rivals: ['sonu', 'tinku'], at: 1, wind: 0.5, gust: 0.25, loose: 7,
    story: 'Over the old city the domes shine. Cut kites drift everywhere after the noon fights. Grab six before the street kids do.',
    after: 'Zoya stacks the kites by the water tank. "We can fly these all week."' },
  { place: 1, name: 'Three at once', goal: { t: 'cut', n: 3 }, mission: { t: 'combo', n: 2 }, rivals: ['sonu', 'golu', 'bablu'], at: 3, wind: 0.5, gust: 0.3, loose: 2,
    story: 'Sonu, Golu and Bablu all go for you at the same time. Cut three. Cut two within ten seconds for the mission.',
    after: 'From a far terrace someone in a black cap is watching. "Kala Baaz," Zoya whispers.' },
  { place: 1, name: 'The scout', goal: { t: 'cut', n: 4 }, mission: { t: 'time', n: 150 }, rivals: ['baaz', 'bablu', 'sonu'], at: 2, wind: 0.55, gust: 0.3, loose: 2,
    story: 'A Kala Baaz kite, black with a red tip, is cutting everyone in the old city. Show him Khadia Pol can fight.',
    after: 'Ba ties a little red thread on Sultan. "Dada did this before big fights."', reward: 'manja2' },

  { place: 2, name: 'Wind change', goal: { t: 'cut', n: 3 }, mission: { t: 'loot', n: 2 }, rivals: ['bablu', 'golu', 'tinku'], at: 2, wind: 0.8, gust: 0.6, loose: 3,
    story: 'Evening by the Sabarmati. The wind swings from the river. Your kite will drift, so keep pulling it back to the middle.',
    after: 'The sun goes orange over the river. Your hands smell of glass and rice paste.' },
  { place: 2, name: 'Guard Zoya', goal: { t: 'guard', n: 4 }, mission: { t: 'time', n: 140 }, rivals: ['sonu', 'bablu', 'baaz'], at: 2, wind: 0.6, gust: 0.4, loose: 1, ally: true,
    story: 'Zoya flies her own kite for the first time. The others want to cut it. Cut four of them before they cut hers.',
    after: 'Zoya\'s kite is still up. She will not stop smiling.' },
  { place: 2, name: 'The Rathod twins', goal: { t: 'cut', n: 4 }, mission: { t: 'quick', n: 3 }, rivals: ['rathod1', 'rathod2'], at: 2, wind: 0.6, gust: 0.4, loose: 2,
    story: 'Raju and Ramu Rathod fly peacock kites and always fight together. Cut each twin twice. Win a pech in under 3 seconds for the mission.',
    after: 'The twins bow from their terrace. "Vicky Bhai will hear about this."', reward: 'firki' },

  { place: 3, name: 'Tukkal night', goal: { t: 'cut', n: 2 }, mission: { t: 'high', n: 25 }, rivals: ['tinku', 'golu'], at: 2, wind: 0.4, gust: 0.2, loose: 2, lanterns: true,
    story: 'Night falls and the tukkals go up: paper lanterns tied on the string. Keep your kite high so they glow over the pol, and cut two kites.',
    after: 'Fireworks pop over the city. Somewhere a dhol starts.' },
  { place: 3, name: 'The Kala Baaz gang', goal: { t: 'cut', n: 5 }, mission: { t: 'combo', n: 2 }, rivals: ['baaz', 'baaz', 'bablu', 'rathod1'], at: 3, wind: 0.5, gust: 0.35, loose: 2, lanterns: true,
    story: 'The whole Kala Baaz gang is up in the dark. Cut five kites to reach Vicky Bhai.',
    after: 'Across the pol, a big black kite climbs out of the dark. Kaali Cheel.' },
  { place: 3, name: 'Kaali Cheel', goal: { t: 'boss', n: 3 }, mission: { t: 'loot', n: 2 }, rivals: ['vicky'], at: 1, wind: 0.5, gust: 0.35, loose: 3, lanterns: true, boss: true,
    story: 'Vicky Bhai has three black kites and three years of wins. Cut Kaali Cheel three times. Ba is on the stairs. Zoya holds Sultan with both hands.',
    after: 'KAAI PO CHE! Kaali Cheel spins away over the lanterns. The whole pol is on the roofs, banging plates. Ba says Dada would have danced. Vicky Bhai climbs over to shake your hand.' },
];

export const MISSION_TEXT = (m) => ({
  time: `Finish in ${Math.floor(m.n / 60)}:${String(m.n % 60).padStart(2, '0')}`,
  loot: `Catch ${m.n} cut kite${m.n > 1 ? 's' : ''}`,
  cut: `Cut ${m.n} kite${m.n > 1 ? 's' : ''}`,
  combo: `Cut ${m.n} kites within 10 seconds`,
  quick: `Win a pech in under ${m.n} seconds`,
  high: `Keep your kite high for ${m.n} seconds`,
}[m.t]);
export const GOAL_TEXT = (g) => ({
  loot: `Catch ${g.n} cut kites`,
  cut: `Cut ${g.n} kites`,
  guard: `Cut ${g.n} kites before they cut Zoya's`,
  boss: `Cut Kaali Cheel ${g.n} times`,
}[g.t]);

// kite paper designs; unlocked by total stars
export const DESIGNS = [
  { key: 'moon', name: 'Chandela', line: 'A full moon on the paper. Dada\'s favourite for mornings.', col: '#f43f5e', col2: '#fff4d6', need: 0 },
  { key: 'half', name: 'Ardhiyo', line: 'Half and half, the classic pol kite.', col: '#22c55e', col2: '#fef08a', need: 0 },
  { key: 'stripe', name: 'Patta', line: 'Three bold stripes, easy to spot in a crowded sky.', col: '#3b82f6', col2: '#fde68a', need: 6 },
  { key: 'tri', name: 'Chaanp', line: 'A sharp triangle tip. Looks fast even when it isn\'t.', col: '#f97316', col2: '#1e1b4b', need: 12 },
  { key: 'eye', name: 'Morpankh', line: 'A peacock feather eye in green and blue.', col: '#0ea5a4', col2: '#1d4ed8', need: 20 },
  { key: 'sultan', name: 'Sultan', line: 'Dada\'s gold and maroon fighting kite. Nobody in the pol forgets it.', col: '#7f1d1d', col2: '#f5c542', need: 30 },
];

// rewards from the story: better manja wins pechs faster, a bigger firki lets the kite fly higher
export const REWARDS = {
  manja1: { name: 'Ba\'s glass manja', line: 'Your pulls cut 20% faster in a pech.' },
  manja2: { name: 'Red thread on Sultan', line: 'Your manja heats up more slowly when you hold a pull.' },
  firki: { name: 'Dada\'s big firki', line: 'More string: your kite flies higher and wider.' },
};

const K = 'kf-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(K)) || [] } catch (e) { return [] } }
export function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); localStorage.setItem(K, JSON.stringify(s)); return s }
export const totalStars = () => loadStars().reduce((a, b) => a + (b || 0), 0);
export const unlockedTo = () => { const s = loadStars(); let i = 0; while (i < LEVELS.length - 1 && s[i] > 0) i++; return new URLSearchParams(location.search).has('all') ? LEVELS.length - 1 : i };
export function rewardsOwned() { const s = loadStars(); const o = {}; LEVELS.forEach((l, i) => { if (l.reward && s[i] > 0) o[l.reward] = 1 }); return o }
export const designOpen = (d) => totalStars() >= d.need || new URLSearchParams(location.search).has('all');
