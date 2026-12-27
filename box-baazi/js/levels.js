// The 2 AM Cup: 12 nights on 4 turfs. Teams, kits, story, missions, stars.
// kind: 'bat' = chase a target, 'bowl' = defend one, 'both' = toss, two innings.
const K = (base, mid, trim, style, bottom, o = {}) => ({ base, mid, trim, style, bottom, ...o });
export const CAST = {
  zoya: { name: 'Zoya', num: 18, say: ['MUTE', 'PE THA'] }, kavya: { name: 'Kavya', num: 7, say: ['KAL', 'PAKKA'] }, reddy: { name: 'Reddy', num: 99, say: ['BIRYANI >', 'BREAKFAST'] }, bunny: { name: 'Bunny', num: 0, say: ['404', 'SLEEP NOT', 'FOUND'] }, sameer: { name: 'Sameer', num: 11, say: ['CTRL+S'] },
  karan: { name: 'Karan', num: 1, say: ['TARGET', 'DONE?'] }, vani: { name: 'Vani', num: 9, say: ['MIND', 'THE GAP'] }, deepu: { name: 'Deepu', num: 302, say: ['NO BALL', 'GAMES'] }, sultan: { name: 'Sultan', num: 10, say: ['PEHLE', 'PAYMENT'] }, tenzin: { name: 'Tenzin', num: 27, say: ['ZZZ'] },
  imran: { name: 'Imran bhai', num: 5, say: ['MY RULES'] }, nikhat: { name: 'Nikhat', num: 3, say: ['LIVE'] }, chopra: { name: 'Chopra sir (on the phone)' },
};
// what each batter is good at: [name, in words, effect]
export const TRAIT = {
  power: ['💪 Power', 'Hits it harder', { pw: 1.13 }], timing: ['🎯 Timing', 'Bigger green zone', { win: 1.22 }], speed: ['⚡ Speed', 'Runs faster', { leg: .84 }], reach: ['🦾 Reach', 'Gets to wide balls', { reach: .22 }], josh: ['🔥 Josh', 'Fills Josh faster', { josh: 1.6 }],
};
export const SKILL = { zoya: 'josh', kavya: 'timing', reddy: 'power', bunny: 'speed', sameer: 'reach', karan: 'josh', vani: 'timing', sultan: 'power', tenzin: 'speed', deepu: 'reach' };
// what each of them is good at with the ball: sp speed, sw swing, tn turn, sc how far it strays from the ring, f how hard it is to read
export const BOWL = {
  fast: ['⚡ Pace', 'Faster balls', { sp: 1.09 }], swing: ['🌀 Swing', 'Bends more in the air', { sw: 1.55 }], spin: ['🌪️ Spin', 'Turns more off the turf', { tn: 1.5 }], tight: ['🎯 Accurate', 'Lands right on the ring', { sc: .4 }], sly: ['🎭 Disguise', 'Harder to read', { f: .16 }],
};
export const BSKILL = { zoya: 'swing', kavya: 'spin', reddy: 'tight', bunny: 'fast', sameer: 'sly', karan: 'fast', vani: 'swing', sultan: 'fast', tenzin: 'tight', deepu: 'spin' };
export const US = ['zoya', 'kavya', 'reddy', 'bunny', 'sameer'];
export const TEAMS = {
  night: { name: 'Night Shift', short: 'NIGHT SHIFT', col: '#d6ff3d', kit: K('#3a25c8', '#7a4dff', '#d6ff3d', 'fade', '#1d1745') },
  nets: { name: 'Practice', short: 'PRACTICE', col: '#8fc8ff', cap: 'karan', skill: .2, kit: K('#eef2f8', '#3f97e8', '#1f5fc4', 'yoke', '#26303f') },
  day: { name: 'Day Shift', short: 'DAY SHIFT', col: '#8fc8ff', cap: 'karan', skill: .38, kit: K('#eef2f8', '#3f97e8', '#1f4fb0', 'hoops', '#2a3348') },
  nine: { name: 'Platform Nine', short: 'PLATFORM 9', col: '#3de0ff', cap: 'vani', skill: .46, kit: K('#0b8fa3', '#0a5f7a', '#ffe14a', 'sash', '#0c2733') },
  tower: { name: 'Tower C Tigers', short: 'TOWER C', col: '#ff9a4d', cap: 'deepu', skill: .5, kit: K('#2a2632', '#ff7a1f', '#ff9a3d', 'zig', '#38323f') },
  charge: { name: "Chopra's Chargers", short: 'CHARGERS', col: '#ff5f7a', cap: 'sultan', skill: .6, kit: K('#c0122f', '#4d0716', '#ffd34d', 'halves', '#190a10') },
};
export const PLACES = {
  roof: { name: 'Office Roof', sub: 'BytePe, 21st floor · 2 am', note: 'Clean bounce. Learn the nets here.' },
  metro: { name: 'Under the Metro', sub: 'Pillar 114 · last train', note: 'The train pushes the air. The ball swings.' },
  rain: { name: 'Society Turf', sub: 'Tower C · monsoon', note: 'Wet turf. The ball skids and stays low.' },
  old: { name: 'Purana Shahar', sub: 'the 2 AM Cup · final night', note: 'Full stands. Big lights. No sleep.' },
};
export const PLACE_ORDER = Object.keys(PLACES);
// pre / post: [who, what they say, in English]
export const LEVELS = [
  { place: 'roof', title: 'Two in the morning', opp: 'nets', kind: 'bat', balls: 6, target: 10, wkts: 3, pace: .5, m: { k: 'nets', n: 2, text: 'Hit the side nets twice' },
    pre: [['kavya', 'Zoya, headset utaar. Bat pakad.', 'Zoya, headset off. Grab a bat.'], ['zoya', 'Abhi? Call pe thi main!', 'Now? I was on a call!'], ['kavya', 'Customer so gaya. Side net pe maar, extra run milta hai.', 'The customer fell asleep. Hit the side net, you get extra runs.']], post: ['kavya', 'Haath hai tere mein. Kal se roz, 2 baje.', 'You have hands. Every night from now on, 2 am.'] },
  { place: 'roof', title: 'Day vs Night', opp: 'day', kind: 'bat', balls: 12, target: 20, wkts: 3, pace: .62, m: { k: 'sixes', n: 1, text: 'Hit the far net on the full (six)' },
    pre: [['karan', 'Night Shift? Din mein uthte ho kabhi?', 'Night Shift? Do you people ever wake up in the day?'], ['zoya', 'Uthenge. Tumhara score dekh ke hasne ke liye.', 'We will. To laugh at your score.']], post: ['reddy', 'Accounts mein likh diya: ek jeet.', 'I have entered it in the books: one win.'] },
  { place: 'roof', title: 'The car park notice', opp: 'day', kind: 'bowl', balls: 12, target: 24, wkts: 2, pace: .6, m: { k: 'wkts', n: 1, text: 'Take a wicket' },
    pre: [['chopra', 'Yeh turf hatega. VIP parking banegi yahan.', 'This turf is going. We are building VIP parking here.'], ['kavya', 'Sir, agar hum 2 AM Cup jeet gaye toh?', 'Sir, what if we win the 2 AM Cup?'], ['chopra', 'Haan haan. Jeet ke dikhao. Tab turf tumhara.', 'Sure, sure. Win it. Then the turf is yours.']], post: ['bunny', 'Boss ne "haan" bola. Maine record kiya!', 'The boss said yes. I recorded it!'] },
  { place: 'metro', title: 'Pillar 114', opp: 'nine', kind: 'bat', balls: 12, target: 23, wkts: 3, pace: .68, wind: .8, m: { k: 'dham', n: 1, text: 'Hit the DHAMAKA board' },
    pre: [['vani', 'Platform Nine pe swagat hai. Agli train tumhari hai.', 'Welcome to Platform Nine. The next train is yours.'], ['zoya', 'Hum jeet ke jaayenge. Train ruk sakti hai.', 'We leave when we have won. The train can wait.']], post: ['bunny', 'Woh board pe laga! Aath run! AATH!', 'It hit the board! Eight runs! EIGHT!'] },
  { place: 'metro', title: 'Mind the gap', opp: 'nine', kind: 'bowl', balls: 12, target: 22, wkts: 3, pace: .7, wind: 1, m: { k: 'dots', n: 4, text: 'Bowl 4 dot balls' },
    pre: [['sameer', 'Train aati hai toh hawa chalti hai. Ball ghoomegi.', 'When the train comes, the wind blows. The ball will swing.'], ['vani', 'Hum roz yahin khelte hain, uncle.', 'We play here every day, uncle.']], post: ['sameer', 'Uncle bola usne. UNCLE.', 'She called me uncle. UNCLE.'] },
  { place: 'metro', title: 'Last train home', opp: 'nine', kind: 'both', balls: 12, target: 0, wkts: 3, pace: .72, wind: .8, m: { k: 'fours', n: 3, text: 'Hit 3 fours' },
    pre: [['imran', 'Umpire main hoon. Net pe lage toh khel chalu. Samjhe?', 'I am the umpire. Off the net, play goes on. Understood?'], ['vani', 'Haare toh chai tumhari taraf se.', 'Loser buys the chai.']], post: ['vani', 'Chalo, chai meri taraf se. Achha khele.', 'Fine, chai is on me. Well played.'] },
  { place: 'rain', title: 'No ball games', opp: 'tower', kind: 'bat', balls: 12, target: 25, wkts: 3, pace: .74, m: { k: 'josh', n: 1, text: 'Fill Josh and hit a Josh shot' },
    pre: [['deepu', 'Society rule 302: raat ko ball games mana hai.', 'Society rule 302: no ball games at night.'], ['reddy', 'Toh tum log kya kar rahe ho?', 'Then what are you doing?'], ['deepu', 'Hum committee hain.', 'We are the committee.']], post: ['kavya', 'Baarish mein bhi! Yeh team pagal hai. Mast hai.', 'Even in the rain! This team is mad. I love it.'] },
  { place: 'rain', title: 'Slippery customer', opp: 'tower', kind: 'bowl', balls: 12, target: 22, wkts: 3, pace: .78, m: { k: 'wkts', n: 2, text: 'Take 2 wickets' },
    pre: [['bunny', 'Ball geeli hai. Haath se phisal rahi hai!', 'The ball is wet. It keeps slipping!'], ['zoya', 'Unke haath se bhi phislegi. Yorker daal.', 'It will slip for them too. Bowl a yorker.']], post: ['deepu', 'Committee iss haar ko nahi maanti.', 'The committee does not accept this defeat.'] },
  { place: 'rain', title: 'Tower C, floor thirty', opp: 'tower', kind: 'both', balls: 12, target: 0, wkts: 3, pace: .82, m: { k: 'score', n: 24, text: 'Score 24 or more' },
    pre: [['deepu', 'Aaj poori society dekh rahi hai. Balcony se.', 'The whole society is watching tonight. From the balconies.'], ['zoya', 'Achha hai. Taali ki awaaz upar se aayegi.', 'Good. We will hear the clapping from above.']], post: ['reddy', 'Final! Main bhaabhi ko kya bolunga? Office late hai?', 'The final! What do I tell my wife? Late at the office?'] },
  { place: 'old', title: 'Raat Bazaar', opp: 'charge', kind: 'bat', balls: 12, target: 28, wkts: 3, pace: .86, m: { k: 'sixes', n: 2, text: 'Hit 2 sixes' },
    pre: [['sultan', 'Chopra sir ne humein paise diye hain. Tumhe kya mila?', 'Chopra sir paid us. What did you get?'], ['reddy', 'Irani chai. Free wali.', 'Irani chai. The free one.']], post: ['nikhat', 'Yeh Night Shift hai, dosto! Neend? Woh kya hoti hai?', 'This is the Night Shift, friends! Sleep? What is that?'] },
  { place: 'old', title: 'Six balls of Sultan', opp: 'charge', kind: 'bat', balls: 6, target: 14, wkts: 1, pace: 1, m: { k: 'notout', n: 0, text: 'Do not get out' },
    pre: [['sultan', 'Ek over. Chaudah run. Ek wicket. Himmat hai?', 'One over. Fourteen runs. One wicket. Do you dare?'], ['zoya', 'Do baje ke baad mujhe darr nahi lagta.', 'After 2 am, nothing scares me.']], post: ['sultan', 'Hmm. Final mein milte hain. Isse zyada tez daalunga.', 'Hmm. See you in the final. I will bowl faster.'] },
  { place: 'old', title: 'THE 2 AM CUP', opp: 'charge', kind: 'both', balls: 12, target: 0, wkts: 3, pace: .95, final: true, m: { k: 'score', n: 28, text: 'Score 28 or more' },
    pre: [['chopra', 'Main dekh raha hoon. Bulldozer ready hai.', 'I am watching. The bulldozer is ready.'], ['kavya', 'Team, ek hi baat: haske khelo. Subah tak turf hamara.', 'Team, just one thing: play with a smile. By morning the turf is ours.'], ['zoya', 'Night Shift! LOGIN!', 'Night Shift! LOGIN!']], post: ['chopra', 'Theek hai, theek hai. Turf rahega. Main bhi khel sakta hoon kya?', 'Fine, fine. The turf stays. Can I play too?'] },
];
const KEY = 'bb-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) { return [] } }
// stars are bits: 1 win, 2 mission, 4 class (timing or tight bowling)
export function saveStars(i, n) { const s = loadStars(); s[i] = (s[i] || 0) | n; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { } return s }
export const bits = n => ((n || 0) & 1) + ((n || 0) >> 1 & 1) + ((n || 0) >> 2 & 1);
export function unlocked(i) { const s = loadStars(); return i === 0 || !!((s[i - 1] || 0) & 1) || new URLSearchParams(location.search).has('all') }
const VAL = { fours: s => s.fours, sixes: s => s.sixes, wkts: s => s.wktsTaken, dots: s => s.dots, nets: s => s.nets, dham: s => s.dham, josh: s => s.josh, score: s => s.runs };
export function missionDone(L, st) { const m = L.m; return m.k === 'notout' ? st.outs === 0 && st.ballsFaced > 0 : !!VAL[m.k] && VAL[m.k](st) >= m.n }
export function missionProgress(L, st) { const m = L.m; return m.k === 'notout' ? (st.outs ? 0 : Math.min(1, st.ballsFaced / L.balls)) : VAL[m.k] ? Math.min(1, VAL[m.k](st) / m.n) : 0 }
