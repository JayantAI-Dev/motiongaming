// The river and the lake
export const WATER = {
  deep: [.008, .044, .048], glow: [.030, .105, .092],  // colour of deep water, and the milky green of snow water in the light
  clear: [1.15, .52, .46],                             // how fast red, green and blue are lost with every metre
  lake: .055, river: .17, speed: 1.5,                  // how steep the ripples are, and how fast the river runs (m/s)
  foam: .75, rapids: .56, shore: .11,                  // how white the foam is, how much of the river is calm (0 to 1), depth of the foam at the shore (m)
  wet: .32,                                            // how high the bank is dark and wet (m)
};
