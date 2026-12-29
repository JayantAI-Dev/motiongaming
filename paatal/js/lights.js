// Light of the four places: used by the picture and by tools/bake.py, so that both agree. Colours are linear.
const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)] };
export const LIGHTS = {
  van: { sunD: dir(38, 60), sun: [6.4, 5.2, 3.7], sky: [.62, .80, .95], low: [.16, .24, .10], floor: [.05, .08, .03], glow: [0, 0, 0], stone: [.40, .38, .30], K: 1.6 },
  jal: { sunD: dir(-52, 63), sun: [5.6, 5.2, 4.3], sky: [.46, .74, .92], low: [.10, .20, .22], floor: [.03, .07, .07], glow: [0, 0, 0], stone: [.38, .39, .36], K: 1.2 },
  agni: { sunD: dir(30, 66), sun: [4.6, 5.0, 5.8], sky: [.95, 1.05, 1.30], low: [.1, .06, .06], floor: [.05, .03, .02], glow: [3.0, 1.0, .24], stone: [.24, .21, .20], K: 1.6 },
  hem: { sunD: dir(40, 64), sun: [9.0, 7.0, 4.6], sky: [.70, .72, .70], low: [.2, .16, .1], floor: [.62, .40, .13], glow: [.12, .075, .025], stone: [.50, .40, .26], K: 1.4 },
};
