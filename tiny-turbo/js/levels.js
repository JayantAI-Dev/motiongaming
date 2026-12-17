// Twelve races across four places, the story that runs through them, missions and saved stars.
//
// Story: Nanu (grandpa) built a little RC car out of an old radio, a toy motor and a lot of tape,
// and called it Chhotu. Rex, the shiny shop-bought car from next door, laughs at it. Race Rex and
// his friends through the house, the kitchen, the backyard and up to the roof for the Terrace Cup.
// After each place Nanu fits Chhotu with a new part.
//
// Stars: 1 for finishing in the top three (this unlocks the next race), 1 for the mission, 1 for winning.
// mission kinds: batt (collect n batteries), clean (hit the barriers at most n times), jump (n jumps),
// drift (drift for n seconds in total), boost (use n boosts), time (finish in under n seconds).

export const PLACES = {
  living: { name: 'The living room', part: 'a spoiler', partNote: 'Nanu fits Chhotu with a spoiler made from a ruler. A little more top speed.' },
  kitchen: { name: 'The kitchen', part: 'grippy tyres', partNote: 'Nanu wraps the wheels in rubber bands. Chhotu grips the corners now.' },
  yard: { name: 'The backyard', part: 'a bigger battery', partNote: 'A bigger battery from the old torch: Chhotu can store four boosts.' },
  roof: { name: 'The rooftop', part: 'the Terrace Cup', partNote: '' },
};

export const RIVALS = [
  { id: 'rex', name: 'Rex', body: 'sport', color: 0xd8dde4, trim: 0xe0344a, metal: 1 },
  { id: 'bijli', name: 'Bijli', body: 'buggy', color: 0xffcf2e, trim: 0x23262c },
  { id: 'monty', name: 'Monty', body: 'truck', color: 0x7a4dff, trim: 0x9bff6a },
  { id: 'gulabo', name: 'Gulabo', body: 'sport', color: 0xff6fa8, trim: 0xffffff },
];

export const LEVELS = [
  // ---------------- living room
  { name: 'First Lap', place: 'living', laps: 4, rivals: ['bijli', 'gulabo'], skill: 0.8, m: { k: 'batt', n: 5 },
    pts: [[-15, -8], [0, -9.5], [15, -8], [18, 0], [15, 8], [0, 9.5], [-15, 8], [-18, 0]],
    batts: [0.12, 0.38, 0.62, 0.88], pads: [0.25, 0.75], decor: { rug: 1 },
    story: ['Nanu built Chhotu from an old radio, a toy motor and a lot of tape.', '"Three laps around the rug," he says. "Let\'s see what it can do."'] },
  { name: 'Sofa Sprint', place: 'living', laps: 4, rivals: ['rex', 'bijli', 'gulabo'], skill: 0.84, m: { k: 'boost', n: 3 },
    pts: [[-17, -9], [-3, -10], [11, -10.5], [18, -5], [17, 4], [8, 4], [1, 10], [-10, 10.5], [-18, 3]],
    batts: [0.1, 0.33, 0.55, 0.8], pads: [0.18, 0.68], decor: { table: 0.13 },
    story: ['Rex rolls in from next door, all chrome and shine. "Nice toy," he says.', 'Race him under the coffee table. Grab batteries, then tap Boost.'] },
  { name: 'Book Jump', place: 'living', laps: 4, rivals: ['rex', 'bijli', 'monty'], skill: 0.86, m: { k: 'jump', n: 4 },
    pts: [[-18, -9], [-4, -10], [6, -6], [16, -10], [19, 0], [14, 9], [2, 7], [-8, 10.5], [-19, 4]],
    ramps: [{ f: 0.06, len: 4, h: 1.0 }], batts: [0.2, 0.45, 0.7, 0.9], pads: [0.55], decor: {},
    story: ['Nanu stacks his old encyclopaedias into a ramp.', '"Hold it straight," he says, "and fly."'] },
  // ---------------- kitchen
  { name: 'Tile Dash', place: 'kitchen', laps: 4, rivals: ['rex', 'gulabo', 'monty'], skill: 0.87, m: { k: 'clean', n: 3 },
    pts: [[-17, -9], [0, -10], [16, -9], [18, -1], [9, 1], [16, 9], [0, 10], [-5, 3], [-12, 9], [-19, 1]],
    batts: [0.08, 0.3, 0.52, 0.75], pads: [0.04, 0.6], decor: {},
    story: ['The kitchen floor is freshly mopped, and the tiles are smooth and fast.', 'Keep off the barriers: hit them three times at most.'] },
  { name: 'Flour Trouble', place: 'kitchen', laps: 4, rivals: ['rex', 'bijli', 'gulabo'], skill: 0.88, m: { k: 'drift', n: 6 },
    pts: [[-17, -10], [3, -11], [16, -8], [12, -1], [18, 7], [5, 10.5], [-3, 4], [-12, 10], [-19, 2]],
    patches: [{ f: 0.22, len: 4, kind: 'flour', l: 0.9 }, { f: 0.5, len: 5, kind: 'flour', l: -0.9 }, { f: 0.83, len: 4, kind: 'flour', l: 0 }],
    batts: [0.1, 0.36, 0.64, 0.92], pads: [0.3, 0.72], decor: {},
    story: ['Someone knocked the flour tin off the shelf. White patches slow you right down.', 'Hold Drift through the bends to slide round them. Drift for six seconds in all.'] },
  { name: 'Under the Table', place: 'kitchen', laps: 4, rivals: ['rex', 'bijli', 'monty', 'gulabo'], skill: 0.9, m: { k: 'batt', n: 8 },
    pts: [[-18, -9], [-5, -10.5], [9, -10.5], [18, -6], [18, 4], [8, 8], [0, 3], [-8, 9.5], [-19, 5]],
    batts: [0.06, 0.24, 0.42, 0.6, 0.8], pads: [0.32, 0.86], decor: { table: 0.08 },
    story: ['Lunch is on the table, and the race goes right underneath it.', 'Rex has brought all his friends. Grab eight batteries.'] },
  // ---------------- backyard
  { name: 'Garden Loop', place: 'yard', laps: 4, rivals: ['rex', 'bijli', 'gulabo'], skill: 0.9, m: { k: 'time', n: 0 },
    pts: [[-19, -10], [0, -12], [18, -10], [21, 1], [11, 5], [16, 12], [0, 12.5], [-8, 6], [-17, 11], [-22, 1]],
    patches: [{ f: 0.4, len: 5, kind: 'puddle', l: 0 }, { f: 0.78, len: 4, kind: 'puddle', l: 1 }],
    batts: [0.1, 0.3, 0.58, 0.88], pads: [0.05, 0.5], decor: {},
    story: ['Out into the backyard: grass, puddles from the morning rain, and room to go fast.', 'Puddles are slippery. Beat the clock.'] },
  { name: 'Hose Hop', place: 'yard', laps: 4, rivals: ['rex', 'monty', 'bijli'], skill: 0.91, m: { k: 'jump', n: 6 },
    pts: [[-20, -9], [-4, -12], [12, -11], [21, -4], [18, 6], [8, 11], [-6, 12], [-14, 5], [-21, 3]],
    ramps: [{ f: 0.08, len: 4, h: 1.0 }, { f: 0.52, len: 4, h: 1.0 }], batts: [0.25, 0.45, 0.72, 0.92], pads: [0.35, 0.82], decor: { hose: 1 },
    story: ['The gardener left the hose across the path, and Nanu laid planks over it.', 'Two ramps a lap. Make six jumps.'] },
  { name: 'Mango Tree', place: 'yard', laps: 4, rivals: ['rex', 'bijli', 'monty', 'gulabo'], skill: 0.93, m: { k: 'clean', n: 2 },
    pts: [[-20, -10], [-2, -12], [16, -11], [21, -2], [14, 2], [10, -3], [2, 1], [9, 8], [19, 8], [12, 13], [-6, 12], [-21, 5]],
    patches: [{ f: 0.62, len: 4, kind: 'puddle', l: 0 }], batts: [0.08, 0.3, 0.5, 0.74, 0.9], pads: [0.15, 0.84], decor: { tree: 1 },
    story: ['Round the old mango tree, where Nanu raced his own toys when he was little.', 'A twisty one. Hit the barriers twice at most.'] },
  // ---------------- rooftop
  { name: 'Tank Turn', place: 'roof', laps: 4, rivals: ['rex', 'gulabo', 'monty'], skill: 0.94, m: { k: 'drift', n: 8 },
    pts: [[-18, -9], [0, -10], [17, -9], [19, 0], [10, 2], [12, 9], [-2, 10], [-9, 3], [-15, 9], [-20, 1]],
    batts: [0.12, 0.34, 0.6, 0.84], pads: [0.04, 0.48], decor: {},
    story: ['Up on the roof. The wind is up and the kites are out.', 'Drift round the water tanks: eight seconds of drifting.'] },
  { name: 'Kite Day', place: 'roof', laps: 4, rivals: ['rex', 'bijli', 'gulabo', 'monty'], skill: 0.95, m: { k: 'batt', n: 10 },
    pts: [[-19, -10], [-2, -11], [8, -5], [18, -10], [20, 2], [14, 10], [2, 8], [-8, 11], [-20, 5]],
    ramps: [{ f: 0.42, len: 4, h: 0.9 }], batts: [0.06, 0.2, 0.34, 0.5, 0.66, 0.82, 0.94], pads: [0.28, 0.75], decor: {},
    story: ['Kites dip low over the terrace and the batteries are everywhere.', 'Grab ten of them.'] },
  { name: 'The Terrace Cup', place: 'roof', laps: 4, rivals: ['rex', 'bijli', 'monty', 'gulabo'], skill: 0.97, m: { k: 'time', n: 0 },
    pts: [[-20, -9], [-6, -11], [8, -11], [19, -7], [20, 3], [12, 6], [8, 12], [-4, 11], [-9, 4], [-16, 11], [-21, 3]],
    ramps: [{ f: 0.14, len: 4, h: 1.0 }], patches: [{ f: 0.6, len: 4, kind: 'puddle', l: -0.8 }], batts: [0.08, 0.3, 0.5, 0.72, 0.9], pads: [0.4, 0.8], decor: { cup: 1 },
    story: ['The Terrace Cup. Rex, Bijli, Monty and Gulabo on the grid, and Nanu watching from his chair.', 'Bring it home, Chhotu.'] },
];

// time missions get their target from the track length (filled in when the race is built)
export const timeTarget = (L, laps) => Math.ceil(L * laps / 8.5);

export function missionText(m) {
  switch (m.k) {
    case 'batt': return `Collect ${m.n} batteries`;
    case 'clean': return `Hit the barriers ${m.n} times at most`;
    case 'jump': return `Make ${m.n} jumps`;
    case 'drift': return `Drift for ${m.n} seconds`;
    case 'boost': return `Use ${m.n} boosts`;
    case 'time': return `Finish in under ${m.n} seconds`;
  }
  return '';
}
// progress toward the mission: {txt, done, fail}
export function missionState(m, s) {
  switch (m.k) {
    case 'batt': return { txt: `${Math.min(s.batts, m.n)}/${m.n}`, done: s.batts >= m.n };
    case 'clean': return { txt: `${s.hits} hit${s.hits === 1 ? '' : 's'}`, done: s.hits <= m.n, fail: s.hits > m.n };
    case 'jump': return { txt: `${Math.min(s.jumps, m.n)}/${m.n}`, done: s.jumps >= m.n };
    case 'drift': return { txt: `${Math.min(s.drift, m.n).toFixed(1)}/${m.n} s`, done: s.drift >= m.n };
    case 'boost': return { txt: `${Math.min(s.boosts, m.n)}/${m.n}`, done: s.boosts >= m.n };
    case 'time': return { txt: `${s.time.toFixed(1)} s`, done: s.finished ? s.time < m.n : s.time < m.n, fail: s.time >= m.n };
  }
  return { txt: '', done: false };
}

const KEY = 'tt-stars';
export function loadStars() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return LEVELS.map((_, i) => a[i] | 0) } catch (e) { return LEVELS.map(() => 0) } }
export function saveStars(i, n) { const a = loadStars(); if (n > a[i]) { a[i] = n; localStorage.setItem(KEY, JSON.stringify(a)) } return a }
export const unlocked = (stars, i) => i === 0 || stars[i - 1] > 0 || /[?&]all=1/.test(location.search);
// Nanu's parts: each place done (all three races finished in the top three) adds one
export function parts(stars) {
  const done = p => LEVELS.every((L, i) => L.place !== p || stars[i] > 0);
  return { spoiler: done('living'), tyres: done('kitchen'), battery: done('yard'), cup: done('roof') };
}

// The garage: cars you unlock as your total of collected batteries grows (they are never spent).
// top = top speed, grip = cornering grip, charge = how many boosts it can store.
export const CARS = [
  { id: 'chhotu', name: 'Chhotu', body: 'buggy', color: 0x5fe0c8, trim: 0xf4f7f6, rim: 0xf4f7f6, need: 0, top: 1, grip: 1, charge: 3, line: "Nanu's first build. Good at everything." },
  { id: 'patakha', name: 'Patakha', body: 'sport', color: 0xe8394a, trim: 0x1b1d22, rim: 0x2a2d33, need: 25, top: 1.05, grip: 0.9, charge: 3, line: 'Quick on the straights, slides in the bends.' },
  { id: 'tempo', name: 'Tempo', body: 'truck', color: 0xffcf3a, trim: 0x1e2a2a, rim: 0x2a2d33, need: 60, top: 0.97, grip: 1.25, charge: 4, line: 'Big tyres that stick to the floor. Holds 4 boosts.' },
  { id: 'chandni', name: 'Chandni', body: 'sport', color: 0xeef2f6, trim: 0x5fe0c8, rim: 0xd8dde4, metal: 1, need: 120, top: 1.06, grip: 1.1, charge: 3, line: 'Chrome and quick, with grip to match.' },
  { id: 'toofan', name: 'Toofan', body: 'buggy', color: 0x2f55d4, trim: 0xffd86a, rim: 0xffd86a, need: 200, top: 1.08, grip: 1.05, charge: 4, line: 'The storm. The fastest car in the house. Holds 4 boosts.' },
];
const BANK = 'tt-batts', CAR = 'tt-car';
export const battBank = () => +localStorage.getItem(BANK) || 0;
export function addBatts(n) { const b = battBank() + Math.max(0, n | 0); localStorage.setItem(BANK, String(b)); return b }
export const carUnlocked = c => battBank() >= c.need || /[?&]all=1/.test(location.search);
export function selectedCar() { const c = CARS.find(c => c.id === localStorage.getItem(CAR)); return c && carUnlocked(c) ? c : CARS[0] }
export function selectCar(id) { localStorage.setItem(CAR, id) }

// Names players give their cars (kept per car on each device). Only letters, numbers and simple
// punctuation survive, so a name is always safe to show in the page.
const NAMES = 'tt-names';
export const cleanName = s => String(s || '').replace(/[^\p{L}\p{N} .\-_!?']/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const names = () => { try { return JSON.parse(localStorage.getItem(NAMES) || '{}') } catch (e) { return {} } };
export const nickOf = id => cleanName(names()[id]);
export const carName = c => nickOf(c.id) || c.name;
export function setCarName(id, n) { const m = names(); n = cleanName(n); if (n) m[id] = n; else delete m[id]; localStorage.setItem(NAMES, JSON.stringify(m)) }
