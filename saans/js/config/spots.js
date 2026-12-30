// The four fixed camera spots for before and after comparisons (F4 goes through them). Nothing in a mission is touched while one looks from here.
// at: x, z on the ground. yaw: degrees, 0 = north, 90 = west. pitch: degrees up. zoom: how much the glass magnifies. The light, the men and the jeep are the same every time.
export const LOOK = 'day', TIME = 100;
export const SPOTS = [
  { id: 'road', name: 'Road', at: [3, 60.6], yaw: 88, pitch: -4 },
  { id: 'forest', name: 'Forest', at: [-264, 104], yaw: -96, pitch: -4 },
  { id: 'village', name: 'Village', at: [-90, 7], yaw: 118, pitch: 0 },
  { id: 'scope', name: 'Scope', at: [66, 62], yaw: 90, pitch: 0, stance: 1, scope: 1, zoom: 6, look: 'g3' },
];
// what stands there: men as [model, x, z, facing], one body, one parked jeep (track of vale.js, and how far along it)
export const CAST = { men: [['g1', -104, 24, 40], ['g2', -112, 14, -60], ['g3', -9.5, 58.4, 60]], down: [['g4', -5.5, 61.6, 30]], jeep: { track: 1, at: .41 } };
