// The mountain road map: twelve runs from the top of the mountain down to the monastery.
// Every run is the same each time (fixed seed). Stars: 1 for reaching the finish, 2 for the points
// target, 3 for the run's own challenge. Each finished run opens the next.
// mix = how often each feature appears: [slalom gates, poppy lines, kickers, rocks, logs, yaks, tree islands]
export const LEVELS = [
  { name: 'Base Camp', len: 1200, seed: 101, diff: 0.0, mix: [3, 4, 1, 0.5, 0, 0, 0.5], target: 1200, ch: { k: 'poppies', n: 14 }, tod: 0.0, gap: 15 },
  { name: 'Prayer Flag Pass', len: 1400, seed: 202, diff: 0.1, mix: [7, 2, 0.5, 0.5, 0, 0, 0], target: 1900, ch: { k: 'gates' }, tod: 0.05, gap: 5 },
  { name: 'First Air', len: 1400, seed: 303, diff: 0.15, mix: [1, 1.5, 5, 0.5, 0.5, 0, 0], target: 1800, ch: { k: 'spin', n: 360 }, tod: 0.1 },
  { name: 'Yak Meadow', len: 1600, seed: 404, diff: 0.25, mix: [1.5, 3, 1, 0.5, 0.5, 4, 0.5], target: 1900, ch: { k: 'clean' }, tod: 0.18 },
  { name: 'Deodar Woods', len: 1600, seed: 505, diff: 0.3, mix: [1.5, 2, 1, 1.5, 1, 0.5, 4], target: 2000, ch: { k: 'clean' }, tod: 0.25 },
  { name: 'Log Jumps', len: 1700, seed: 606, diff: 0.35, mix: [1, 2, 1, 1, 5, 0.5, 0.5], target: 2100, ch: { k: 'time', n: 72 }, tod: 0.32 },
  { name: 'Kicker Park', len: 1800, seed: 707, diff: 0.4, mix: [1, 1.5, 6, 0.5, 0.5, 0.5, 0], target: 3600, ch: { k: 'spin', n: 540 }, tod: 0.4 },
  { name: 'Chorten Ridge', len: 2000, seed: 808, diff: 0.5, mix: [5, 2, 1.5, 1.5, 1, 1, 0.5], target: 3200, ch: { k: 'gates' }, tod: 0.48 },
  { name: 'Avalanche Gully', len: 2000, seed: 909, diff: 0.55, mix: [1.5, 3, 1.5, 1.5, 1, 0.5, 0.5], target: 2800, ch: { k: 'poppies', n: 25 }, tod: 0.56, aval: true },
  { name: 'Rock Garden', len: 2200, seed: 1010, diff: 0.7, mix: [1.5, 2, 1, 5, 1, 0.5, 1.5], target: 3000, ch: { k: 'clean' }, tod: 0.64 },
  { name: 'Glacier Big Air', len: 2200, seed: 1111, diff: 0.75, mix: [1, 1.5, 6, 1, 0.5, 0.5, 0.5], target: 5000, ch: { k: 'spin', n: 720 }, tod: 0.74 },
  { name: 'Down to the Monastery', len: 2600, seed: 1212, diff: 0.9, mix: [3, 2, 2, 2, 1.5, 1, 1], target: 4500, ch: { k: 'clean' }, tod: 0.85, aval: true },
];

export function challengeText(L) {
  const c = L.ch;
  return c.k === 'poppies' ? `Pick ${c.n} blue poppies` : c.k === 'gates' ? 'Ride through every gate' : c.k === 'spin' ? `Land a ${c.n} spin` : c.k === 'clean' ? 'No crashes' : c.k === 'time' ? `Finish in ${c.n} seconds` : '';
}
// stars for a finished run, from the run's stats {finished, score, poppies, missed, crashes, bestSpin, time}
export function starsFor(L, r) {
  if (!r.finished) return 0;
  let n = 1;
  if (r.score >= L.target) n++;
  const c = L.ch;
  const ok = c.k === 'poppies' ? r.poppies >= c.n : c.k === 'gates' ? r.missed === 0 : c.k === 'spin' ? r.bestSpin >= c.n : c.k === 'clean' ? r.crashes === 0 : c.k === 'time' ? r.time <= c.n : false;
  return n + (ok ? 1 : 0);
}
export const stars = {
  all() { try { return JSON.parse(localStorage.getItem('hs-stars') || '{}') } catch (e) { return {} } },
  get(i) { return this.all()[i] || 0 },
  set(i, n) { const a = this.all(); if (n > (a[i] || 0)) { a[i] = n; localStorage.setItem('hs-stars', JSON.stringify(a)) } },
  total() { return Object.values(this.all()).reduce((a, b) => a + b, 0) },
  unlocked(i) { return i === 0 || this.get(i - 1) > 0 },
};
