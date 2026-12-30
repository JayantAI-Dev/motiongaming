// What grows on the ground of the valley, and how the wind moves it
export const WIND = { calm: .50, perSpeed: .30, lean: .010, ease: .8 };   // sway without wind, how much more for every m/s of the wind that also moves the bullet, how far a tree leans, seconds to follow a change
export const FADE = { near: 3, mid: 6, step: 3 };                        // metres over which a tree changes from one shape to the next, and how far one walks before the trees are sorted again
export const GRASS = { patch: [.72, 1.40], tint: .28, keep: [.45, .40] }; // shortest and tallest patches, how much their colour differs, share of the blades left at the far edge (near bed, far bed)
// how many in the whole valley for land 0, 1, 2, how far they are drawn (m), and size
export const UNDER = {
  fern: { n: [2000, 6000, 11000], far: [26, 40, 58], size: [.45, .95] },
  flower: { n: [2000, 7000, 14000], far: [20, 30, 44], size: [.85, 1.45] },
  pebble: { n: [900, 2600, 4200], far: [24, 40, 60], size: [.07, .26] },
  log: { n: [70, 130, 170], far: [70, 110, 150], size: [.8, 1.25] },
};
