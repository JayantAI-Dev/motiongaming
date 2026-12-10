// Three missions per flight, picked from a pool. They get a step harder as you finish more of them.
// Each finished mission gives bonus points and 10 toward the lantern total that unlocks planes.
const POOL = [
  { id: 'lan', text: n => `Grab ${n} lanterns`, lv: [10, 18, 28, 40], val: G => G.lan },
  { id: 'dist', text: n => `Fly ${n.toLocaleString()} m`, lv: [500, 900, 1400, 2000], val: G => Math.floor(G.s) },
  { id: 'combo', text: n => `Grab ${n} lanterns in a row`, lv: [5, 8, 12, 16], val: G => G.maxCombo },
  { id: 'steam', text: n => `Ride ${n} chai steams`, lv: [2, 3, 5, 7], val: G => G.steams },
  { id: 'near', text: n => `${n} close shaves`, lv: [3, 5, 8, 12], val: G => G.nearN },
  { id: 'clean', text: n => `Fly ${n} s without a hit`, lv: [30, 60, 90, 120], val: G => Math.floor(G.cleanBest) },
  { id: 'low', text: n => `Skim low for ${n} s`, lv: [5, 10, 16, 24], val: G => Math.floor(G.lowT) },
  { id: 'page', text: n => n > 1 ? `Catch ${n} golden pages` : 'Catch a golden page', lv: [1, 1, 2, 3], val: G => G.pages },
];
const KEY = 'mg-missions';
export const REWARD = 300, TOWARD = 10;

export const missions = {
  list: [],
  get done() { return +(localStorage.getItem(KEY) || 0) },
  level() { return Math.min(3, Math.floor(this.done / 6)) },
  pick() {
    const lv = this.level(), pool = POOL.slice();
    this.list = [];
    for (let i = 0; i < 3; i++) {
      const d = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      this.list.push({ d, n: d.lv[lv], v: 0, ok: false });
    }
    return this.list;
  },
  // returns the missions finished just now
  update(G) {
    const out = [];
    for (const m of this.list) {
      m.v = Math.min(m.n, m.d.val(G) || 0);
      if (!m.ok && m.v >= m.n) { m.ok = true; out.push(m); localStorage.setItem(KEY, this.done + 1) }
    }
    return out;
  },
  label(m) { return m.d.text(m.n) },
};
