// The twelve glades of the road map, the story that runs through them, and saved stars.
// Story: the forest's moon has gone out. Its light broke into twelve pieces that fell asleep inside
// the sleeping things of the grove. You are Jugnu, a little lantern spirit. Each glade you wake gives
// one piece back to the sky, and the last one relights the moon.
//
// Each level: a path through the night forest (len metres), with firefly clouds to gather and,
// from level 3, gloom moths that eat fireflies. At the end of the path (and on the way, in longer
// levels) sleeping things wait. You wake each one by tracing its glowing shape with your swarm.
// Stars: 1 for waking the glade, 1 for the mission, 1 for waking it fully (average 80% or more).
//
// mission kinds: gather (fireflies gathered in total), keep (lose at most n to moths),
// scatter (scatter n moths with a flick), blue (catch n rare blue fireflies), noflash (never flash).

export const SHAPE_OF = { banyan: 'spiral', lotus: 'leaf', deer: 'star', falls: 'wave', shrooms: 'ring', moon: 'moon' };
export const NAME_OF = { banyan: 'the Old Banyan', lotus: 'the lotus pond', deer: 'the sleeping deer', falls: 'the frozen falls', shrooms: 'the mushroom ring', moon: 'the Moon Tree' };

export const LEVELS = [
  { name: 'Banyan Hollow', sleepers: ['banyan'], len: 150, clouds: 9, moths: 0, blue: 0, seed: 11, m: { k: 'gather', n: 50 },
    story: ['The moon went out tonight, and the grove fell asleep with it.', 'Gather the fireflies, little Jugnu, and trace the spiral to wake the Old Banyan.'] },
  { name: 'Lotus Pond', sleepers: ['lotus'], len: 170, clouds: 11, moths: 0, blue: 0, seed: 23, m: { k: 'gather', n: 80 },
    story: ['The banyan remembers: a piece of the moon sank into the pond.', 'The lotus buds are shut tight. Trace a leaf over the water.'] },
  { name: 'Fern Path', sleepers: ['deer'], len: 190, clouds: 11, moths: 0.18, blue: 0, seed: 37, m: { k: 'scatter', n: 4 },
    story: ['Gloom moths have come out in the dark. They eat fireflies.', 'Flick your wand to scatter them. Shake it hard for a flash, but a flash costs fireflies.'] },
  { name: 'Frozen Falls', sleepers: ['falls'], len: 200, clouds: 12, moths: 0.2, blue: 0, seed: 41, m: { k: 'keep', n: 12 },
    story: ['Without the moon the waterfall froze mid-fall.', 'Trace the wave and the water will sing again.'] },
  { name: 'Mushroom Ring', sleepers: ['shrooms'], len: 200, clouds: 12, moths: 0.22, blue: 3, seed: 53, m: { k: 'blue', n: 3 },
    story: ['Rare blue fireflies drift near the mushroom ring.', 'Catch them, then trace the ring to light the toadstools.'] },
  { name: 'Twin Hollow', sleepers: ['lotus', 'banyan'], len: 260, clouds: 15, moths: 0.24, blue: 0, seed: 67, m: { k: 'gather', n: 120 },
    story: ['Two sleepers share this hollow.', 'Wake them both and the path will glow all the way home.'] },
  { name: 'Mist Valley', sleepers: ['deer', 'falls'], len: 260, clouds: 15, moths: 0.26, blue: 0, seed: 71, mist: 1.8, m: { k: 'noflash', n: 0 },
    story: ['The valley is thick with mist tonight.', 'Keep your swarm close and try not to flash. The deer startle easily.'] },
  { name: 'Moth Hollow', sleepers: ['shrooms'], len: 230, clouds: 14, moths: 0.5, blue: 0, seed: 83, m: { k: 'scatter', n: 10 },
    story: ['This is where the gloom moths sleep by day.', 'They will come in swarms. Flick, flick, flick!'] },
  { name: 'River of Lights', sleepers: ['lotus', 'falls'], len: 270, clouds: 16, moths: 0.3, blue: 5, seed: 97, m: { k: 'blue', n: 5 },
    story: ['The river carries the brightest fireflies of all.', 'Catch five blue ones before the water wakes.'] },
  { name: 'Herd Meadow', sleepers: ['deer', 'shrooms'], len: 270, clouds: 16, moths: 0.34, blue: 0, seed: 101, m: { k: 'keep', n: 20 },
    story: ['The whole herd sleeps in the long grass.', 'Guard your fireflies: lose no more than twenty.'] },
  { name: 'The Deep Grove', sleepers: ['banyan', 'lotus', 'falls'], len: 330, clouds: 19, moths: 0.36, blue: 0, seed: 113, m: { k: 'gather', n: 180 },
    story: ['The oldest trees grow here, and three pieces of the moon.', 'It is a long walk. The grove is almost awake.'] },
  { name: 'Moon Hill', sleepers: ['moon'], len: 240, clouds: 17, moths: 0.3, blue: 3, seed: 127, m: { k: 'gather', n: 200 },
    story: ['Eleven pieces are back in the sky. One is left, in the Moon Tree on the hill.', 'Trace the crescent, Jugnu, and give the forest back its moon.'] },
];

export function missionText(m) {
  switch (m.k) {
    case 'gather': return `Gather ${m.n} fireflies`;
    case 'keep': return `Lose no more than ${m.n} fireflies to moths`;
    case 'scatter': return `Scatter ${m.n} moths with a flick`;
    case 'blue': return `Catch ${m.n} blue fireflies`;
    case 'noflash': return 'Never use a flash';
  }
  return '';
}
// progress toward the mission: {txt, done, fail}
export function missionState(m, s) {
  switch (m.k) {
    case 'gather': return { txt: `${Math.min(s.gathered, m.n)}/${m.n}`, done: s.gathered >= m.n };
    case 'keep': return { txt: `lost ${s.lost}/${m.n}`, done: s.lost <= m.n, fail: s.lost > m.n };
    case 'scatter': return { txt: `${Math.min(s.scattered, m.n)}/${m.n}`, done: s.scattered >= m.n };
    case 'blue': return { txt: `${Math.min(s.blue, m.n)}/${m.n}`, done: s.blue >= m.n };
    case 'noflash': return { txt: s.flashes ? 'flashed' : 'no flash yet', done: s.flashes === 0, fail: s.flashes > 0 };
  }
  return { txt: '', done: false };
}

const KEY = 'fg-stars';
export function loadStars() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return LEVELS.map((_, i) => a[i] | 0) } catch (e) { return LEVELS.map(() => 0) } }
export function saveStars(i, n) { const a = loadStars(); if (n > a[i]) { a[i] = n; localStorage.setItem(KEY, JSON.stringify(a)) } return a }
export const unlocked = (stars, i) => i === 0 || stars[i - 1] > 0 || /[?&]all=1/.test(location.search);
export const moonPieces = stars => stars.filter(s => s > 0).length;
