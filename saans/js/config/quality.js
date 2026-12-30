// The four picture settings. Low is for phones, High is what must run at 60 on a MacBook in 1080p.
// q: which version of the effects (1 simple, 2 full, 3 full with the largest shadows). land: how much grows, and how far (0 to 2). pr: most pixels for one screen point. px: most pixels in the whole picture, in millions.
// msaa: samples on every edge. ao: contact shade, 1 = full size, 2 = half size
// rs: the scene is drawn at this share of the width and height, and the last step builds the full picture out of it
export const QUALITY = {
  low: { name: 'Low', q: 1, land: 0, pr: 1.35, px: 1.0, msaa: 2, ao: 2, rs: 1 },
  medium: { name: 'Medium', q: 1, land: 1, pr: 1.35, px: 1.5, msaa: 2, ao: 2, rs: .9 },
  high: { name: 'High', q: 2, land: 2, pr: 1.6, px: 2.08, msaa: 2, ao: 2, rs: .77 },
  ultra: { name: 'Ultra', q: 3, land: 2, pr: 2, px: 4.2, msaa: 4, ao: 1, rs: 1 },
};
export const LEVELS = Object.keys(QUALITY);
