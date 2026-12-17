// The story: 12 matches in 4 places on the road to the Sea-face Cup, each with a mission and up to 3 stars.
// kind: 'bat' = you chase a target, 'bowl' = you defend a target, 'both' = you bowl first, then chase.
export const TEAMS = {
  shanti: { name: 'Shanti Nagar Strikers', short: 'SHANTI NAGAR', shirt: '#2bb3a3', shorts: '#2a3350', cap: '#16a394' },
  bldgb: { name: 'Building B', short: 'BUILDING B', shirt: '#4aa3df', shorts: '#1f2f4a', cap: '#1f2f4a', skill: 0.35 },
  nets: { name: 'Meera (nets)', short: 'NETS', shirt: '#f2f2f2', shorts: '#16a394', cap: '#16a394', skill: 0.2 },
  pappu: { name: 'Pappu', short: 'PAPPU', shirt: '#ffd23f', shorts: '#3c3c48', cap: '#3c3c48', skill: 0.3 },
  kites: { name: 'Kite Kings', short: 'KITE KINGS', shirt: '#7d5cff', shorts: '#2a2440', cap: '#2a2440', skill: 0.45 },
  dadi: { name: "Dadi's terrace", short: 'TERRACE', shirt: '#b06ad9', shorts: '#2a2440', cap: '#2a2440', skill: 0.4 },
  station: { name: 'Station Road', short: 'STATION RD', shirt: '#f4a62a', shorts: '#2a2a2a', cap: '#2a2a2a', skill: 0.5 },
  lions: { name: 'Lal Bagh Lions', short: 'LAL BAGH LIONS', shirt: '#c7354a', shorts: '#1b1b22', cap: '#1b1b22', skill: 0.6 },
  sea: { name: 'Sea-face Sharks', short: 'SEA SHARKS', shirt: '#2b6cc2', shorts: '#13233d', cap: '#13233d', skill: 0.55 },
};
export const PLACES = {
  gully: { name: 'Colony Gully', sub: 'Shanti Nagar · evening' },
  roof: { name: 'Terrace', sub: 'kite season · noon' },
  maidan: { name: 'Maidan', sub: 'Sunday league · sunset' },
  beach: { name: 'Sea-face Beach', sub: 'the Cup final · night' },
};
// m: mission {k, n, text}
export const LEVELS = [
  { place: 'gully', title: 'Nets with Meera', opp: 'nets', kind: 'bat', balls: 6, target: 10, wkts: 3, bowler: 'meera', pace: 0.55,
    m: { k: 'fours', n: 2, text: 'Hit 2 fours' },
    pre: ['meera', "New kid! Let's see what Nanaji's bat can do. Swing when the ball reaches the ring."],
    post: ['meera', "Not bad at all. You're in the team, No. 11."] },
  { place: 'gully', title: 'vs Building B', opp: 'bldgb', kind: 'bat', balls: 12, target: 20, wkts: 2, pace: 0.7,
    m: { k: 'sixes', n: 1, text: 'Hit a six over the far wall' },
    pre: ['dadi', 'Gully rules, beta: hit a window and you are OUT. Over the far wall is six.'],
    post: ['dadi', 'Not one window broken. I am impressed.'] },
  { place: 'gully', title: "Pappu's spin lesson", opp: 'bldgb', kind: 'bowl', balls: 12, target: 20, wkts: 2, pace: 0.6,
    m: { k: 'wkts', n: 1, text: 'Take a wicket' },
    pre: ['pappu', 'Your turn to bowl! Pick where it lands, pick the ball, swing your arm over. Try my off-spin.'],
    post: ['pappu', 'See? Spin is magic. Next stop, the terrace.'] },
  { place: 'roof', title: 'Terrace trials', opp: 'kites', kind: 'bat', balls: 12, target: 18, wkts: 2, pace: 0.7,
    m: { k: 'noroof', n: 0, text: 'Never hit it off the roof' },
    pre: ['meera', 'Terrace rule: over the wall and off the roof is OUT. Keep it low and smart.'],
    post: ['meera', 'Ground shots! You are learning.'] },
  { place: 'roof', title: 'vs Kite Kings', opp: 'kites', kind: 'bowl', balls: 12, target: 22, wkts: 2, pace: 0.7,
    m: { k: 'dots', n: 4, text: 'Bowl 4 dot balls' },
    pre: ['pappu', 'The Kite Kings love big hits. Bowl on the stumps and keep it full.'],
    post: ['pappu', 'They are still looking for their kites. And their runs.'] },
  { place: 'roof', title: "Dadi's challenge", opp: 'dadi', kind: 'bat', balls: 12, target: 22, wkts: 2, pace: 0.75,
    m: { k: 'tanks', n: 2, text: 'Hit the water tanks twice' },
    pre: ['dadi', 'Hit my water tanks twice and I will make you all jalebis.'],
    post: ['dadi', 'Bang, bang! Jalebis for everyone.'] },
  { place: 'maidan', title: 'vs Station Road', opp: 'station', kind: 'bat', balls: 12, target: 24, wkts: 2, pace: 0.8,
    m: { k: 'sixes', n: 2, text: 'Hit 2 sixes' },
    pre: ['meera', 'The Sunday league! A real boundary at last. Go big.'],
    post: ['meera', 'One more win and we play the Lions.'] },
  { place: 'maidan', title: "Bunty's over", opp: 'lions', kind: 'bat', balls: 6, target: 9, wkts: 1, bowler: 'bunty', pace: 1.0,
    m: { k: 'notout', n: 0, text: 'Survive 6 balls from Bunty' },
    pre: ['bunty', 'So you are the new kid. Nobody scores off my over. Nobody.'],
    post: ['bunty', 'Lucky. See you at the final, No. 11.'] },
  { place: 'maidan', title: 'Lions bat first', opp: 'lions', kind: 'bowl', balls: 12, target: 22, wkts: 2, pace: 0.85,
    m: { k: 'wkts', n: 2, text: 'Take 2 wickets' },
    pre: ['pappu', 'Bunty can not play the slower ball. Trust me.'],
    post: ['pappu', 'We are in the final!'] },
  { place: 'beach', title: 'Under the lights', opp: 'sea', kind: 'bat', balls: 12, target: 26, wkts: 2, pace: 0.85,
    m: { k: 'sixes', n: 2, text: 'Hit 2 sixes into the sea' },
    pre: ['meera', 'Night cricket at Sea-face! The ball looks different under the lights.'],
    post: ['meera', 'Bhel puri is on me.'] },
  { place: 'beach', title: 'Sea wind', opp: 'sea', kind: 'bowl', balls: 12, target: 22, wkts: 2, pace: 0.85, wind: 1,
    m: { k: 'dots', n: 5, text: 'Bowl 5 dot balls' },
    pre: ['pappu', 'The sea wind swings the ball. Use it.'],
    post: ['pappu', 'Tomorrow, the Lions. Sleep well!'] },
  { place: 'beach', title: 'THE FINAL', opp: 'lions', kind: 'both', balls: 12, target: 0, wkts: 2, pace: 1.0, final: true,
    m: { k: 'score', n: 20, text: 'Score 20 or more' },
    pre: ['bunty', 'Three years in a row the cup is ours. Make it four.'],
    post: ['dadi', 'Shanti Nagar wins the Sea-face Cup! Golu, you are a star.'] },
];

export const FACES = { meera: 'Meera', pappu: 'Pappu', dadi: 'Dadi', bunty: 'Bunty', golu: 'Golu' };

const KEY = 'gc-stars';
export function loadStars() { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch (e) { return [] } }
export function saveStars(i, n) { const s = loadStars(); s[i] = Math.max(s[i] || 0, n); try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { } return s }
export function unlocked(i) { const s = loadStars(); return i === 0 || (s[i - 1] || 0) > 0 || new URLSearchParams(location.search).has('all') }

// mission done? st = match stats
export function missionDone(L, st) {
  const m = L.m;
  switch (m.k) {
    case 'fours': return st.fours >= m.n;
    case 'sixes': return st.sixes >= m.n;
    case 'wkts': return st.wktsTaken >= m.n;
    case 'dots': return st.dots >= m.n;
    case 'tanks': return st.tanks >= m.n;
    case 'noroof': return st.roofOuts === 0 && st.ballsFaced > 0;
    case 'notout': return st.outs === 0 && st.ballsFaced >= L.balls;
    case 'score': return st.runs >= m.n;
  }
  return false;
}
export function missionProgress(L, st) {
  const m = L.m;
  const v = { fours: st.fours, sixes: st.sixes, wkts: st.wktsTaken, dots: st.dots, tanks: st.tanks, score: st.runs }[m.k];
  if (v != null) return Math.min(1, v / m.n);
  if (m.k === 'noroof') return st.roofOuts ? 0 : Math.min(1, st.ballsFaced / L.balls);
  if (m.k === 'notout') return st.outs ? 0 : Math.min(1, st.ballsFaced / L.balls);
  return 0;
}
