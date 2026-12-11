// Daily step log kept on this device: a star for every 500 steps, a badge for every 1,000, 10,000 a day is the goal.
const KEY = 'b11-days', META = 'b11-meta';
export const GOAL = 10000; // default; the player picks their own (meta.goal)
export const GOALS = [3000, 5000, 7500, 10000, 12000, 15000];
export const BADGES = [
  { at: 1000, id: 'chai', name: 'Chai Break', icon: '☕' },
  { at: 2000, id: 'gully', name: 'Gully Runner', icon: '🏏' },
  { at: 3000, id: 'local', name: 'Local Train', icon: '🚆' },
  { at: 4000, id: 'bazaar', name: 'Bazaar Sprinter', icon: '🛍️' },
  { at: 5000, id: 'half', name: 'Halfway Hero', icon: '🌗' },
  { at: 6000, id: 'seaface', name: 'Sea Face Stroller', icon: '🌊' },
  { at: 7000, id: 'ghat', name: 'Ghat Climber', icon: '⛰️' },
  { at: 8000, id: 'monsoon', name: 'Monsoon Miler', icon: '☔' },
  { at: 9000, id: 'almost', name: 'Almost There', icon: '🔥' },
  { at: 10000, id: 'legend', name: 'Leg Day Legend', icon: '🏆' },
];
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const load = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def } catch (e) { return def } };

export function createFitness() {
  const days = load(KEY, {});
  const meta = load(META, { badges: {}, best: 0, coins: 0, runs: 0, outfit: 'mint' });
  meta.badges = meta.badges || {};
  let dirty = false;
  const save = () => { if (!dirty) return; dirty = false; try { localStorage.setItem(KEY, JSON.stringify(days)); localStorage.setItem(META, JSON.stringify(meta)) } catch (e) {} };
  setInterval(save, 3000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
  const today = () => days[dayKey()] || 0;
  const goal = () => Math.max(500, Math.min(50000, Math.round(meta.goal || GOAL)));
  const starStep = () => goal() / 20;
  const api = {
    meta, days, save: () => { dirty = true; save() },
    today, goal,
    setGoal(g) { meta.goal = Math.max(500, Math.min(50000, Math.round(g / 100) * 100)); dirty = true; save() },
    // 20 stars fill your own daily goal
    stars: (s = today()) => Math.min(20, Math.floor(s / starStep())),
    badgesToday: (s = today()) => BADGES.filter(b => s >= b.at),
    totalBadges: () => Object.values(meta.badges).reduce((a, b) => a + b, 0),
    // add steps; returns the stars and badges this crossed
    add(n) {
      const k = dayKey(), before = days[k] || 0, after = before + n;
      days[k] = after; dirty = true;
      const ev = [];
      const st = starStep(); if (Math.floor(after / st) > Math.floor(before / st) && before < goal()) ev.push({ type: 'star', n: Math.min(20, Math.floor(after / st)) });
      for (const b of BADGES) if (before < b.at && after >= b.at) { meta.badges[b.id] = (meta.badges[b.id] || 0) + 1; ev.push({ type: 'badge', b }) }
      if (before < goal() && after >= goal()) ev.push({ type: 'goal' });
      return ev;
    },
    week() {
      const out = []; const d = new Date();
      for (let i = 6; i >= 0; i--) { const x = new Date(d); x.setDate(d.getDate() - i); out.push({ k: dayKey(x), day: x.toLocaleDateString(undefined, { weekday: 'short' }), steps: days[dayKey(x)] || 0 }) }
      return out;
    },
    // days in a row (ending today, or yesterday if today has not started) with at least 1,000 steps
    streak() {
      let n = 0; const d = new Date();
      if ((days[dayKey(d)] || 0) < 1000) d.setDate(d.getDate() - 1);
      while ((days[dayKey(d)] || 0) >= 1000) { n++; d.setDate(d.getDate() - 1) }
      return n;
    },
    lifetime: () => Object.values(days).reduce((a, b) => a + b, 0),
  };
  return api;
}

export const kcal = s => Math.round(s * 0.04);
export const km = s => (s * 0.75 / 1000);
