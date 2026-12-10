// Story mode: "My Legs Are the Bus". The player (their own name; "Ravi" below is a placeholder) keeps missing Bus No. 11, so he runs everywhere,
// and the city slowly notices. Six chapters, each a short run with its own goal.
export const CAST = {
  ravi: { name: 'Ravi', col: '#22b07d', ini: 'R', me: true },
  maa: { name: 'Maa', col: '#ff7aa8', ini: 'M' },
  priya: { name: 'Priya', col: '#6fc8ff', ini: 'P' },
  papa: { name: 'Papa', col: '#f1c40f', ini: 'Pa' },
  coach: { name: 'Coach Mehta', col: '#8e7cff', ini: 'CM' },
  pinto: { name: 'Pinto (conductor)', col: '#e2304a', ini: 'Pi' },
};

// startDist picks the district: 0 Bazaar Lane, 600 Sea Face, 1200 Garden Road (then repeats)
export const CHAPTERS = [
  {
    id: 'late', title: 'Missed It Again', place: 'Bazaar Lane', startDist: 0, target: 600, time: 150, easy: true,
    goal: 'Reach the school gate before the bell',
    intro: [['maa', 'Ravi! Bus No. 11 just left. Without you. AGAIN.'], ['ravi', 'Maa, I was tying my laces!'], ['priya', 'Bell rings in 2½ minutes. RUN. I\'ll hold the gate 🏃']],
    tips: [[15, 'priya', 'Jog on the spot to run. Faster feet, faster Ravi!', 'Hold ↑? No need: you run by yourself. Arrows to dodge!'], [110, 'priya', 'Something in your lane? Lean left or right (or swipe).', null], [260, 'priya', 'Hurdle ahead! Hop to jump over it.', 'Hurdle ahead! Press ↑ or Space to jump.'], [420, 'priya', 'Banners hang low here. Tip the phone away (or swipe down) to duck.', 'Banners hang low here. Press ↓ to duck.']],
    win: [['priya', 'YOU MADE IT! Sir didn\'t even look up 😅'], ['ravi', 'Who needs a bus anyway…']],
    fail: 'The bell rang before you got there.',
    gate: 'SCHOOL GATE',
  },
  {
    id: 'tiffin', title: 'Papa\'s Tiffin', place: 'Bazaar Lane', startDist: 120, target: 850, time: 210, items: { kind: 'tiffin', need: 6, every: 95, label: 'tiffins' },
    goal: 'Collect 6 tiffins and bring them to Papa\'s shop',
    intro: [['maa', 'Papa forgot his tiffin. And the dabbawala uncle slipped, every dabba rolled down the lane!'], ['ravi', 'How many?'], ['maa', 'Six at least. Bring them all to the shop, beta.']],
    tips: [[30, 'maa', 'The steel tiffins are in the lanes. Run through them to pick them up.', null]],
    win: [['papa', 'Rajma chawal! And you brought everyone else\'s lunch too 😂'], ['papa', 'The whole market is talking about the running boy.']],
    fail: 'You reached the shop without enough tiffins.',
    gate: 'PAPA\'S SHOP',
  },
  {
    id: 'coach', title: 'Coach on the Promenade', place: 'Sea Face', startDist: 600, target: 900, time: 300, maxCrashes: 2,
    goal: 'Run 900 m along the sea. Three crashes and you\'re out',
    intro: [['coach', 'Saw you sprinting through the bazaar yesterday. Not bad.'], ['coach', 'Show me 900 metres on the sea face. Crash three times and we\'re done.'], ['ravi', 'Yes, Coach!']],
    tips: [[40, 'coach', 'Eyes up. Pick your lane early.', null], [500, 'coach', 'Halfway. Keep your feet moving.', null]],
    win: [['coach', 'Clean running. Tomorrow, 6 AM, sharp.'], ['coach', 'And don\'t take the bus.']],
    fail: 'Three crashes. Coach shakes his head: "Again tomorrow."',
    gate: 'LIGHTHOUSE',
  },
  {
    id: 'marigold', title: 'Marigolds for the Pandal', place: 'Garden Road', startDist: 1200, target: 1000, time: 240, items: { kind: 'marigold', need: 10, every: 75, label: 'garlands' },
    goal: 'Collect 10 marigold garlands for the Ganpati pandal',
    intro: [['priya', 'SOS! The flower seller\'s cart tipped over on Garden Road 😭'], ['priya', 'The pandal needs garlands before the aarti. Can you grab 10?'], ['ravi', 'Already running.']],
    tips: [[30, 'priya', 'Garlands everywhere! Grab them as you go.', null]],
    win: [['priya', 'The pandal looks AMAZING. Modak on me 🙏'], ['priya', 'Also… everyone is calling you "the Leg Day Express" now 🚂']],
    fail: 'Not enough garlands for the pandal.',
    gate: 'GANPATI PANDAL',
  },
  {
    id: 'race', title: 'Race the No. 11', place: 'Bazaar Lane', startDist: 1800, target: 1200, time: 0, race: { speed: 8.2, stopEvery: 280, stopFor: 4 },
    goal: 'Beat Bus No. 11 to the depot',
    intro: [['pinto', 'Arre, the famous runner! The one who never catches my bus.'], ['pinto', 'Race me to the depot. Beat the bus and it\'s free chai for a week.'], ['ravi', 'Deal. ☕']],
    tips: [[20, 'pinto', 'Ting-ting! Here we go! 🚌', null], [300, 'ravi', 'It stops at every bus stop. That\'s my chance!', null]],
    win: [['pinto', 'Beaten by a schoolboy! My driver will never live this down.'], ['pinto', 'Free chai, as promised ☕']],
    fail: 'Bus No. 11 reached the depot first. Pinto waves from the door 👋',
    gate: 'BUS DEPOT',
  },
  {
    id: 'marathon', title: 'Marathon Morning', place: 'Sea Face', startDist: 600, target: 1500, time: 420, steps: 1000,
    goal: 'Finish the junior city marathon (and take 1,000 steps)',
    intro: [['coach', 'Big day, Ravi. City Marathon, junior category.'], ['priya', 'The whole school is at the finish line!!'], ['maa', 'I packed a banana. Run, beta! ❤️']],
    tips: [[50, 'coach', 'Steady pace. Don\'t burn out early.', null], [750, 'priya', 'HALFWAY! We can see you on the big screen 📺', null], [1300, 'coach', 'Last 200. Everything you\'ve got!', null]],
    win: [['coach', 'First place. FIRST PLACE.'], ['priya', 'RAVI!!! 🏆'], ['ravi', 'Told you. My legs are the bus 😎']],
    fail: 'The marathon cut-off passed. There\'s always next year.',
    gate: 'FINISH',
  },
];

const KEY = 'b11-story';
export function loadStory() { try { return JSON.parse(localStorage.getItem(KEY)) || { stars: {} } } catch (e) { return { stars: {} } } }
export function saveStory(s) { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) {} }
export const unlocked = (s, i) => i === 0 || (s.stars[CHAPTERS[i - 1].id] || 0) > 0;

// the hero is the player: their own name, and he or she as they choose
const ORIG = JSON.parse(JSON.stringify(CHAPTERS));
export function heroName(n) { n = (n || '').trim().replace(/[<>&"]/g, '').slice(0, 14); return n || 'Runner' }
export function setHero(female, name) {
  const nm = heroName(name);
  const fix = v => typeof v === 'string'
    ? v.replace(/Ravi/g, nm).replace(/RAVI/g, nm.toUpperCase()).replace(/running boy/g, female ? 'running girl' : 'running boy').replace(/schoolboy/g, female ? 'schoolgirl' : 'schoolboy')
    : Array.isArray(v) ? v.map(fix) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)])) : v;
  CAST.ravi.name = nm; CAST.ravi.ini = nm.charAt(0).toUpperCase();
  ORIG.forEach((c, i) => Object.assign(CHAPTERS[i], fix(c)));
}
export const heroBlurb = (female, name) => `${heroName(name)} has missed Bus No. 11 one time too many. Now ${female ? 'she runs' : 'he runs'} everywhere, and the whole city starts to notice.`;
