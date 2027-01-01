// Sights: the drum, the glint, and what gives one away
// what one sees beside the glass: from which picture setting on (q in quality.js), its size as a share of the height, every how many pictures it is drawn anew, how blurred, how bright
export const ROUND = { q: 2, size: .30, every: 3, blur: .022, light: .30, edge: 1.11 };
export const ZERO = { step: 50, min: 50, max: 400 };
// sun: how much one must look towards the sun, reach: metres at which a glint of 1 is seen, cone: how near the line of sight they must stand (cosine), heed: how strongly they notice it, easy: in the guided game
export const GLINT = { sun: .15, full: .7, reach: 190, cone: .985, heed: .20, easy: .7, light: 2.5 };
export const FLASH = 1.35;   // how much further one is seen just after a shot. A suppressor hides the flash
