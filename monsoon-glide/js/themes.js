// Skies you can fly in. The first is open; each other one unlocks with a challenge.
// Progress is your best single flight, kept on this device.

export const THEMES = [
  {
    id: 'dusk', name: 'Monsoon Dusk', blurb: 'Rain, lightning and a burning orange sky.', music: 'monsoon',
    zen: '#0d1230', mid: '#3a2b55', hor: '#e8634a', glow: '#ff9a5c', fog: '#3b2c48', fogMul: 1,
    sun: [0.15, -0.04, -1], sunDisc: 0, stars: 0, moon: 0, clouds: 1, cloudDark: [0.05, 0.05, 0.1], cloudLit: 0.55,
    exposure: 0.8, hemiSky: '#7a74b8', hemiGround: '#c0683a', hemi: 0.75, light: '#ff9a6a', lightI: 1.1,
    rain: 1, lightning: 1, lit: 1, sea: 0, fireworks: 0, beads: 6, swatch: ['#0d1230', '#3a2b55', '#e8634a'],
  },
  {
    id: 'sunset', name: 'Golden Sunset', blurb: 'The rain clears and the sun sinks gold.', music: 'sunset',
    goal: { stat: 'dist', n: 800, text: 'Fly 800 m in one flight' },
    zen: '#27407e', mid: '#c4707a', hor: '#ffae5c', glow: '#ffd27a', fog: '#8c5c66', fogMul: 0.8,
    sun: [0.1, 0.035, -1], sunDisc: 1, stars: 0, moon: 0, clouds: 0.55, cloudDark: [0.35, 0.2, 0.3], cloudLit: 1.0,
    exposure: 0.85, hemiSky: '#a090c8', hemiGround: '#ffa060', hemi: 1.0, light: '#ffb070', lightI: 2.2,
    rain: 0.12, lightning: 0, lit: 0.45, sea: 0, fireworks: 0, beads: 6, swatch: ['#27407e', '#c4707a', '#ffae5c'],
  },
  {
    id: 'night', name: 'Starry Night', blurb: 'A clear sky, a full moon and a city awake.', music: 'night',
    goal: { stat: 'lan', n: 40, text: 'Collect 40 lanterns in one flight' },
    zen: '#02040d', mid: '#0a1532', hor: '#1d2c5c', glow: '#34508e', fog: '#0f1734', fogMul: 0.9,
    sun: [0.2, -0.3, -1], sunDisc: 0, stars: 1, moon: 1, clouds: 0.3, cloudDark: [0.03, 0.04, 0.08], cloudLit: 0.25,
    exposure: 0.95, hemiSky: '#3c4a88', hemiGround: '#4a3020', hemi: 0.55, light: '#9ab0ff', lightI: 0.7,
    rain: 0.08, lightning: 0, lit: 1.7, sea: 0, fireworks: 0, beads: 8, swatch: ['#02040d', '#0a1532', '#34508e'],
  },
  {
    id: 'beach', name: 'Marine Drive', blurb: 'The sea on your right and the Queen\'s Necklace glowing.', music: 'beach',
    goal: { stat: 'combo', n: 15, text: 'Grab 15 lanterns in a row' },
    zen: '#0b1638', mid: '#2e4078', hor: '#e07a6a', glow: '#ff9a7a', fog: '#353a62', fogMul: 0.85,
    sun: [0.6, -0.03, -1], sunDisc: 0, stars: 0.3, moon: 0, clouds: 0.6, cloudDark: [0.08, 0.08, 0.16], cloudLit: 0.6,
    exposure: 0.85, hemiSky: '#6a74c0', hemiGround: '#c07050', hemi: 0.8, light: '#ff9a7a', lightI: 1.2,
    rain: 0.4, lightning: 0.4, lit: 1.2, sea: 1, fireworks: 0, beads: 6, swatch: ['#0b1638', '#2e4078', '#e07a6a'],
  },
  {
    id: 'dawn', name: 'Misty Dawn', blurb: 'Soft pink mist and the first chai of the day.', music: 'dawn',
    goal: { stat: 'steam', n: 6, text: 'Ride 6 chai steams in one flight' },
    zen: '#4a6aa0', mid: '#a8acd0', hor: '#ffc4a8', glow: '#fff0d0', fog: '#aaa6c0', fogMul: 1.6,
    sun: [-0.1, 0.05, -1], sunDisc: 1, stars: 0, moon: 0, clouds: 0.5, cloudDark: [0.55, 0.55, 0.68], cloudLit: 1.0,
    exposure: 0.8, hemiSky: '#c0c8f0', hemiGround: '#ffd0b0', hemi: 1.3, light: '#ffd8b0', lightI: 1.6,
    rain: 0.05, lightning: 0, lit: 0.2, sea: 0, fireworks: 0, beads: 3, swatch: ['#4a6aa0', '#a8acd0', '#ffc4a8'],
  },
  {
    id: 'diwali', name: 'Diwali Night', blurb: 'Fireworks over every rooftop.', music: 'diwali',
    goal: { stat: 'dist', n: 2500, text: 'Fly 2,500 m in one flight' },
    zen: '#05030f', mid: '#1c0f30', hor: '#4c2044', glow: '#ff7a30', fog: '#22142c', fogMul: 0.9,
    sun: [0.15, -0.3, -1], sunDisc: 0, stars: 0.6, moon: 0, clouds: 0.25, cloudDark: [0.05, 0.03, 0.08], cloudLit: 0.4,
    exposure: 0.9, hemiSky: '#503070', hemiGround: '#a05020', hemi: 0.6, light: '#ff9a50', lightI: 0.6,
    rain: 0, lightning: 0, lit: 1.5, sea: 0, fireworks: 1, beads: 14, swatch: ['#05030f', '#4c2044', '#ff7a30'],
  },
];

const KEY = 'mg-skies';
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return { unlocked: d.unlocked || ['dusk'], sel: d.sel || 'dusk', best: d.best || {} } }
  catch (e) { return { unlocked: ['dusk'], sel: 'dusk', best: {} } }
}
const S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

export const skies = {
  get sel() { return S.unlocked.includes(S.sel) ? S.sel : 'dusk' },
  set sel(id) { S.sel = id; save() },
  theme(id) { return THEMES.find(t => t.id === (id || this.sel)) || THEMES[0] },
  isOpen(id) { return S.unlocked.includes(id) },
  best(stat) { return S.best[stat] || 0 },
  progress(t) { return t.goal ? Math.min(1, this.best(t.goal.stat) / t.goal.n) : 1 },
  // called during and after a flight with that flight's numbers; returns newly opened skies
  check(run) {
    const opened = [];
    for (const k of Object.keys(run)) if ((run[k] || 0) > (S.best[k] || 0)) S.best[k] = run[k];
    for (const t of THEMES) if (t.goal && !S.unlocked.includes(t.id) && (run[t.goal.stat] || 0) >= t.goal.n) { S.unlocked.push(t.id); opened.push(t) }
    save();
    return opened;
  },
};
