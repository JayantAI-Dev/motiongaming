// How things stand in the light. The hours of the day themselves are in LOOKS (trail.js)
export const FEET = { max: 160, reach: 70, // how many shades at once, and how far away, in metres
  jeep: { w: .92, d: 1.95, soft: .55, k: .80 }, lorry: { w: 1.2, d: 3.4, soft: .75, k: .82 }, wheel: { w: .14, d: .22, soft: .20, k: .62 }, man: { w: .10, d: .08, soft: .34, k: .55 }, low: { w: .18, d: .16, soft: .42, k: .58 }, down: { w: .22, d: .72, soft: .34, k: .72 }, box: { soft: .42, k: .60 }, house: { soft: .95, k: .50 } };
// short shadows in screen space towards the sun: length in metres, steps, how dark, and how far from the eye
export const CONTACT = { len: .55, steps: 8, k: .55, far: 45 };
// contact shade (ambient occlusion): radius in metres, strength, and the angle below which it does not count
export const SHADE = { r: 1.25, k: 2.7, bias: .06 };
