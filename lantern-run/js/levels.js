// Five caves. s = metres along the path, lat = metres left(-)/right(+) of the centre line.
// Each level adds one hazard and keeps the earlier ones.
export const LEVELS = [
  {
    name: 'The Mouth', teach: 'Tilt forward to walk. Hold still when the wind comes.',
    seed: 11, len: 62, wax: 75, bend: 0.5, rise: 0.4,
    checkpoints: [32],
    embers: [{ s: 20, lat: 0.6 }, { s: 46, lat: -0.7 }],
    drafts: [{ s0: 13, s1: 22, side: 1, period: 6.5, dur: 2.2, off: 1.5, str: 0.7 }, { s0: 38, s1: 48, side: -1, period: 6, dur: 2.4, off: 0, str: 0.8 }],
    ledges: [], drips: [], moths: [],
  },
  {
    name: 'Whistling Cracks', teach: 'Gusts come in a rhythm. Watch the dust, then move between them.',
    seed: 23, len: 86, wax: 80, bend: 0.8, rise: 0.6,
    checkpoints: [30, 60],
    embers: [{ s: 17, lat: -0.6 }, { s: 45, lat: 0.6 }, { s: 74, lat: -0.5 }],
    drafts: [
      { s0: 10, s1: 18, side: 1, period: 4.5, dur: 1.8, off: 0, str: 1 },
      { s0: 20, s1: 28, side: -1, period: 4.5, dur: 1.8, off: 2.2, str: 1 },
      { s0: 36, s1: 52, side: 1, period: 5, dur: 2.3, off: 1, str: 1.1 },
      { s0: 64, s1: 72, side: -1, period: 3.8, dur: 1.6, off: 0.5, str: 1.2 },
      { s0: 74, s1: 82, side: 1, period: 3.8, dur: 1.6, off: 2.4, str: 1.2 },
    ],
    ledges: [], drips: [], moths: [],
  },
  {
    name: 'The Narrow Way', teach: 'Ledges over the dark. Tilt left and right to keep your feet on the stone.',
    seed: 37, len: 94, wax: 85, bend: 0.7, rise: 0.8,
    checkpoints: [32, 64],
    embers: [{ s: 26, lat: 0.4 }, { s: 58, lat: -0.4 }, { s: 86, lat: 0.4 }],
    drafts: [
      { s0: 8, s1: 16, side: -1, period: 5, dur: 2, off: 0, str: 1 },
      { s0: 44, s1: 52, side: 1, period: 4.6, dur: 2, off: 1, str: 1.1 },
      { s0: 76, s1: 84, side: -1, period: 4.2, dur: 1.8, off: 0, str: 1.2 },
    ],
    ledges: [
      { s0: 17, s1: 27, w: 0.75, shift: 0.5 },
      { s0: 36, s1: 46, w: 0.6, shift: -0.6 },
      { s0: 52, s1: 60, w: 0.55, shift: 0.4 },
      { s0: 68, s1: 78, w: 0.5, shift: -0.3 },
    ],
    drips: [], moths: [],
  },
  {
    name: 'The Weeping Hall', teach: 'Water drips from the roof. Watch for the glint and step aside.',
    seed: 41, len: 104, wax: 90, bend: 0.9, rise: 0.6,
    checkpoints: [36, 72],
    embers: [{ s: 22, lat: 0.6 }, { s: 52, lat: -0.6 }, { s: 90, lat: 0.5 }],
    drafts: [
      { s0: 26, s1: 34, side: 1, period: 4.4, dur: 1.8, off: 0, str: 1.1 },
      { s0: 78, s1: 88, side: -1, period: 4, dur: 1.8, off: 1, str: 1.2 },
    ],
    ledges: [{ s0: 56, s1: 66, w: 0.6, shift: 0.3 }],
    drips: [
      ...[8, 10.5, 13, 15.5, 18].map((s, i) => ({ s, lat: [-0.5, 0.5, 0, -0.6, 0.4][i], period: 2.6 + (i % 3) * 0.5, off: i * 0.7 })),
      ...[40, 42, 44, 46, 48, 50].map((s, i) => ({ s, lat: [0.4, -0.4, 0.1, 0.6, -0.5, 0][i], period: 2.4 + (i % 2) * 0.6, off: i * 0.5 })),
      ...[94, 96, 98].map((s, i) => ({ s, lat: [-0.3, 0.3, -0.1][i], period: 2.2, off: i * 0.8 })),
    ],
    moths: [],
  },
  {
    name: 'Moth Kingdom', teach: 'Moths crave your flame. Keep moving through them, but gently.',
    seed: 59, len: 122, wax: 95, bend: 1, rise: 0.9,
    checkpoints: [40, 82],
    embers: [{ s: 24, lat: -0.5 }, { s: 60, lat: 0.5 }, { s: 100, lat: -0.4 }],
    drafts: [
      { s0: 30, s1: 38, side: -1, period: 4, dur: 1.8, off: 0, str: 1.2 },
      { s0: 88, s1: 96, side: 1, period: 3.6, dur: 1.6, off: 0.6, str: 1.3 },
    ],
    ledges: [{ s0: 64, s1: 74, w: 0.55, shift: -0.4 }],
    drips: [50, 52, 54, 56].map((s, i) => ({ s, lat: [0.4, -0.3, 0.2, -0.5][i], period: 2.4, off: i * 0.6 })),
    moths: [{ s: 12, n: 3 }, { s: 46, n: 4 }, { s: 78, n: 4 }, { s: 106, n: 6 }],
  },
];
