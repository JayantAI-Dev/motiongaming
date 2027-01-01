// Loose things: falling bodies, crates and barrels. Rapier moves them (js/bodies.js); what they hide and stop is in js/loose.js
// rags: most bodies that still move, for each picture setting (q in quality.js). When there are more, the oldest stays as it lies. most: steps for one picture
export const WORLD = { g: 9.81, rags: { 1: 4, 2: 8, 3: 10 }, most: 3, near: 1.6, loud: 1.8 };
// kg and thickness (m) of each part; push: how hard a bullet pushes (Ns), head: the same for a head, blast: an explosion at its middle, up: how much of it goes upwards
// tone: for so many seconds the muscles still hold a little, so that he buckles and does not drop like a cloth. hold: how strongly. slack: how much every joint slows
export const BODY = {
  kg: { hips: 13, spine: 30, neck: 6, arm: 2.6, fore: 2.2, thigh: 8.5, shin: 5 }, r: { hips: .115, spine: .145, neck: .105, arm: .048, fore: .042, thigh: .072, shin: .052 },
  // after so many seconds he rolls and slides less; slower than this (m/s) for so long (s) and he lies still
  calm: 1.3, drag: [1.2, 2.5], still: .16, rest: .5,
  push: 30, head: 11, blast: 300, up: .55, tone: .55, hold: .30, slack: .05, rub: .9, gun: 3.6,
  // ball joints: the middle direction of the part, seen from the part it hangs on (x out, y up, z forward), how far it may swing from there, how far it may twist (radians)
  ball: { spine: [[0, 1, .18], .62, .45], neck: [[0, 1, .12], .62, .8], arm: [[.45, -.70, .45], 1.5, 1.1], thigh: [[.12, -1, .42], .95, .45] },
  // how strongly each ball joint goes back to its middle direction (arms and legs only until he lies, then they drop): spring (Nm for a radian) and damping
  stiff: { neck: [45, 2], spine: [30, 4], arm: [5, .6], thigh: [14, 2] },
  elbow: [.04, 2.5], knee: [.02, 2.4],
};
// half sizes, kg, what a bullet meets, push of a bullet (Ns), lean: how hard somebody who walks against it pushes (N), float: in water
export const ITEMS = {
  crate: { half: [.52, .295, .35], kg: 32, m: 'wood', push: 22, lean: 330, rub: .55, float: 1.5 },
  barrel: { half: [.29, .44, .29], round: 1, kg: 22, m: 'metal', push: 16, lean: 200, rub: .5, float: 1.7 },
};
// how things stand together: kind, x, height of the bottom, z, turned by
export const GROUPS = {
  stack: [['crate', -.56, 0, 0, .04], ['crate', .56, 0, .03, -.05], ['crate', .02, .59, 0, .12]], tower: [['crate', 0, 0, 0, 0], ['crate', .03, .59, .02, .25]],
  drums: [['barrel', -.34, 0, 0, 0], ['barrel', .34, 0, .05, 1], ['barrel', .02, 0, .62, 2]], mix: [['crate', -.3, 0, 0, .1], ['barrel', .62, 0, .1, 1]], pile: [['barrel', -.33, 0, 0, 0], ['barrel', .33, 0, 0, 2], ['crate', 0, .88, 0, .08]],
};
// found with tools/loose.mjs: group, x, z, turned by
export const PUT = [['stack', -132.2, 31, 3.4], ['tower', -150, 59.1, 2.22], ['drums', -74.6, 33.1, 3.92], ['mix', -121.2, 7.1, 5.62], ['pile', -92.4, 61.2, 2.74], ['stack', -84.5, -223.5, 1.7], ['tower', -49.6, -272.5, 5.1], ['drums', -127.7, -270.6, 5.62], ['mix', -36.2, -295.1, 1.04], ['pile', 175.2, -159.1, 1.7], ['stack', 195.5, -195.4, 5.1], ['tower', 182.9, -175.8, 3.92], ['drums', 150.1, -194, 5.62], ['mix', 236.2, 9.9, 1.7], ['pile', 256.5, -28.4, 5.1], ['stack', 243.9, -7.7, 3.92], ['tower', -114.1, 305.8, 1.7], ['drums', -102.3, 275.4, 5.1], ['mix', -4.8, 50.4, 0.52], ['pile', 43.2, 50.4, 0.52], ['stack', 76.5, -255.3, 2.6]];
