// Story, cities, the 12 nights on the road map, and saved stars.
// Kiki is 12. Every winter she rides with her grandfather, Nanu, in "Chaand Juice Co.", his old teal
// truck that opens only after dark and follows the night festivals across India. Nanu tosses the
// fruit high from the truck; Kiki slices it in the air and the juice lands right in the glass.
// Don Bhinbhin, the mosquito king, and his gang (mosquitoes, Makkhi Mausi's flies, beetles and hired
// bees) want every glass for themselves. One bug in the juice and the glass is ruined.

export const PLACES = [
  { key: 'mumbai', name: 'Mumbai, Marine Drive', short: 'Mumbai', sky: 'mumbai' },
  { key: 'kashi', name: 'Varanasi, Dev Deepawali', short: 'Varanasi', sky: 'kashi' },
  { key: 'jaipur', name: 'Jaipur rooftops, Sankranti', short: 'Jaipur', sky: 'jaipur' },
  { key: 'kolkata', name: 'Kolkata, Durga Puja', short: 'Kolkata', sky: 'kolkata' },
];

// Every night: goal = glasses to fill before the clock runs out; cup = fruit in one glass;
// pats = toss patterns Nanu uses; bad = chance a tossed thing is rotten fruit or a beetle;
// fly = how often bugs fly across; pow = chance of a power fruit; mission = the second star.
const F4 = ['mango', 'mosambi', 'watermelon', 'banana'];
export const LEVELS = [
  { place: 'mumbai', name: 'Opening night', time: 60, goal: 4, cup: 6, rate: 0.8, pats: ['one', 'two', 'fan'], fruits: F4, bad: 0, bads: [], fly: 0.1, flies: ['mosquito'], pow: 0, pows: [], mission: { t: 'combo', n: 3 },
    story: 'The truck parks on Marine Drive and the street lamps come on like a necklace. Nanu tosses the first mango. Swipe through it and the juice lands in the glass. Fill 4 glasses!',
    after: 'A man in a suit drinks two glasses and tips Nanu a whole hundred. "Same time tomorrow?"' },
  { place: 'mumbai', name: 'Sea breeze', time: 60, goal: 5, cup: 6, rate: 0.9, pats: ['one', 'two', 'fan', 'line'], fruits: F4, bad: 0.05, bads: ['rotten'], fly: 0.18, flies: ['mosquito'], pow: 0.07, pows: ['racket'], mission: { t: 'zap', n: 3 },
    story: 'Mosquitoes smell the sweet juice. Never cut a bug or a rotten mango: it ruins the glass and costs a heart. Slice the blue zapper racket to fry every bug on the screen!',
    after: 'A tiny mosquito with a gold chain watches from a lamp post. "Boss will hear about this," it buzzes.' },
  { place: 'mumbai', name: 'Machhar on the Marine Drive', time: 65, goal: 6, cup: 6, rate: 1.0, pats: ['one', 'two', 'fan', 'line', 'stagger'], fruits: F4, bad: 0.07, bads: ['rotten'], fly: 0.28, flies: ['mosquito', 'fly'], pow: 0.09, pows: ['racket', 'chilli'], mission: { t: 'perfect', n: 5 }, sticker: 'Mumbai',
    story: 'Makkhi Mausi and her flies join the mosquitoes. Cut fruit right through the middle for a Perfect: extra juice and points.',
    after: 'A voice from the dark: "I am Don Bhinbhin. Every glass in India belongs to me." Nanu just laughs and starts the truck for Varanasi.' },
  { place: 'kashi', name: 'A thousand diyas', time: 65, goal: 5, cup: 7, rate: 0.95, pats: ['one', 'two', 'fan', 'line', 'stagger'], fruits: ['mango', 'pomegranate', 'guava', 'banana', 'mosambi'], bad: 0.06, bads: ['rotten'], fly: 0.22, flies: ['mosquito', 'fly'], pow: 0.08, pows: ['golden', 'racket'], seeds: true, mission: { t: 'seeds', n: 15 },
    story: 'The ghats glow with a thousand diyas. Cut an anaar and catch its ruby seeds with your knife. The golden mango doubles your juice for a while.',
    after: 'A priest buys a guava juice for every boatman on the river. The diyas float away, slow and bright.' },
  { place: 'kashi', name: 'Boat ride', time: 70, goal: 6, cup: 7, rate: 1.0, pats: ['one', 'two', 'fan', 'line', 'stagger', 'cross'], fruits: ['mango', 'pomegranate', 'guava', 'coconut', 'mosambi'], bad: 0.08, bads: ['rotten', 'beetle'], fly: 0.25, flies: ['mosquito', 'fly'], pow: 0.08, pows: ['golden', 'racket'], mission: { t: 'coconut', n: 3 },
    story: 'Beetles have hidden in the fruit crates. Coconuts are hard: hit once to crack, again to split.',
    after: 'The beetles march off the truck in a line, grumbling. Nanu hands Kiki a fresh coconut, straw and all.' },
  { place: 'kashi', name: 'Aarti rush', time: 70, goal: 7, cup: 7, rate: 1.15, pats: ['two', 'fan', 'line', 'stagger', 'cross', 'big'], fruits: ['mango', 'pomegranate', 'guava', 'coconut', 'banana', 'mosambi'], bad: 0.08, bads: ['rotten', 'beetle'], fly: 0.3, flies: ['mosquito', 'fly'], pow: 0.1, pows: ['jamun', 'racket', 'golden'], mission: { t: 'streak', n: 15 }, sticker: 'Varanasi',
    story: 'The evening aarti ends and the whole crowd is thirsty. Cut a frosty jamun to slow everything down for a few seconds.',
    after: 'Don Bhinbhin\'s gang leaves a note in the empty glasses: "See you in Jaipur." The ink is a little bit itchy.' },
  { place: 'jaipur', name: 'Roof to roof', time: 70, goal: 6, cup: 7, rate: 1.05, pats: ['one', 'two', 'fan', 'line', 'stagger', 'cross'], fruits: ['mango', 'pineapple', 'watermelon', 'guava', 'banana'], bad: 0.07, bads: ['rotten', 'beetle'], fly: 0.28, flies: ['mosquito', 'bee'], pow: 0.09, pows: ['chilli', 'racket'], mission: { t: 'combos', n: 4 },
    story: 'Sankranti night on the rooftops of Jaipur. The Don has hired bees. Cut 3 or more fruit in one swipe for a combo: combos add seconds to the clock.',
    after: 'Somebody\'s grandmother leans over the parapet and orders pineapple for the whole roof.' },
  { place: 'jaipur', name: 'Lantern night', time: 75, goal: 7, cup: 7, rate: 1.15, pats: ['two', 'fan', 'line', 'stagger', 'cross', 'big'], fruits: ['mango', 'pineapple', 'watermelon', 'guava', 'pomegranate'], bad: 0.08, bads: ['rotten', 'beetle'], fly: 0.32, flies: ['mosquito', 'bee', 'fly'], pow: 0.11, pows: ['chilli', 'golden'], mission: { t: 'fire', n: 8 }, seeds: true,
    story: 'Sky lanterns rise over the city. Slice a green mirchi and your knife burns hot and wide for six seconds.',
    after: 'A lantern drifts down onto the truck\'s roof. Kiki keeps it. It still glows.' },
  { place: 'jaipur', name: 'Kite cut', time: 75, goal: 8, cup: 7, rate: 1.25, pats: ['two', 'fan', 'line', 'stagger', 'cross', 'big'], fruits: ['mango', 'pineapple', 'watermelon', 'guava', 'coconut', 'banana'], bad: 0.1, bads: ['rotten', 'beetle'], fly: 0.36, flies: ['mosquito', 'bee', 'fly'], pow: 0.11, pows: ['jamun', 'racket', 'chilli'], mission: { t: 'perfect', n: 8 }, sticker: 'Jaipur',
    story: 'The busiest roof in the city. Nanu throws faster than ever. Stay sharp: Perfect slices, no bugs.',
    after: 'Don Bhinbhin buzzes past, furious. "Kolkata," he hisses. "Durga Puja. My town. My juice."' },
  { place: 'kolkata', name: 'Pandal hopping', time: 75, goal: 7, cup: 8, rate: 1.2, pats: ['two', 'fan', 'line', 'stagger', 'cross', 'big'], fruits: ['mango', 'mosambi', 'watermelon', 'pomegranate', 'pineapple', 'coconut'], bad: 0.09, bads: ['rotten', 'beetle'], fly: 0.34, flies: ['mosquito', 'fly', 'bee'], pow: 0.1, pows: ['golden', 'racket', 'jamun'], seeds: true, mission: { t: 'streak', n: 25 },
    story: 'The pandals blaze with light and the whole city is out walking. Keep a long streak: every 6 clean cuts raise your multiplier.',
    after: 'A dhaki drummer plays a beat just for the truck. Nanu dances. Badly.' },
  { place: 'kolkata', name: 'Dhunuchi dance', time: 80, goal: 8, cup: 8, rate: 1.3, pats: ['two', 'fan', 'line', 'stagger', 'cross', 'big'], fruits: ['mango', 'mosambi', 'watermelon', 'pomegranate', 'pineapple', 'banana'], bad: 0.1, bads: ['rotten', 'beetle'], fly: 0.42, flies: ['mosquito', 'fly', 'bee'], pow: 0.12, pows: ['racket', 'chilli', 'jamun'], mission: { t: 'zap', n: 10 },
    story: 'The smoke of the dhunuchi brings out every mosquito on the Hooghly. Fry them with the zapper!',
    after: 'The gang is down to a few dizzy mosquitoes. Then the river goes quiet. Something big is coming.' },
  { place: 'kolkata', name: 'Don Bhinbhin', time: 90, goal: 3, cup: 8, rate: 0.9, pats: ['one', 'two', 'fan', 'line'], fruits: ['mango', 'mosambi', 'watermelon', 'pomegranate', 'banana'], bad: 0.06, bads: ['rotten'], fly: 0.2, flies: ['mosquito'], pow: 0.1, pows: ['racket', 'jamun'], boss: 6, mission: { t: 'boss', n: 6 }, sticker: 'Kolkata',
    story: 'Don Bhinbhin himself, in shades and a gold chain, over the Howrah bridge. When he dives low his belly glows: slice him then, 6 times! Fill 3 glasses too.',
    after: 'The Don spins away over the river, shades crooked, chain jangling. The whole of Kolkata cheers for Chaand Juice Co. Nanu lets Kiki drive the truck home. Well, the first ten metres.' },
];

LEVELS.forEach(L => { L.place = PLACES.findIndex(P => P.key === L.place) });

export const MISSION_TEXT = m => ({
  combo: `Cut ${m.n} fruits in one swipe`,
  combos: `Make ${m.n} combos (3+ in a swipe)`,
  perfect: `Make ${m.n} Perfect slices (right through the middle)`,
  zap: `Zap ${m.n} bugs with the racket`,
  coconut: `Split ${m.n} coconuts`,
  fire: `Cut ${m.n} fruits with the mirchi blade`,
  seeds: `Catch ${m.n} anaar seeds`,
  slices: `Slice ${m.n} fruits`,
  boss: `Hit Don Bhinbhin ${m.n} times`,
  streak: `Slice ${m.n} fruits in a row without a miss`,
}[m.t]);
export const GOAL_TEXT = L => `Fill ${L.goal} glasses before the clock runs out`;
export const CLEAN_TEXT = 'Don\'t lose a heart';

const KEY = 'mj-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) { return [] } }
export function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); localStorage.setItem(KEY, JSON.stringify(s)) }
export function totalStars() { return loadStars().reduce((a, b) => a + (b || 0), 0) }
export function unlockedTo() { if (/[?&]all=1/.test(location.search)) return LEVELS.length - 1; const s = loadStars(); let i = 0; while (i < LEVELS.length - 1 && s[i]) i++; return i }
export function stickers() { const s = loadStars(); return LEVELS.filter((L, i) => L.sticker && s[i]).map(L => L.sticker) }
