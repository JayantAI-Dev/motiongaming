// Breath and heart, the same for the valley and the long shots. The rules part has no pictures and no sounds.
import { BREATH as B, HEART as H, HEAR } from './config/breath.js?v=2';
const mix = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => Math.max(a, Math.min(b, v));
export const born = h => { h.hush = 0; h.bpm = H.rest; h.ph = 0; h.beats = 0; h.push = 0; h.tremble = 0 };
// hold: the breath is held now. effort 0..1: how tired the body is, fear 0..1: how close the danger
export function heart(h, dt, hold, effort, fear, hurt = 0) {
  h.hush = mix(h.hush, hold ? 1 : 0, 1 - Math.exp(-dt / (hold ? B.settle : B.let))); if (!hold && h.hush < .002) h.hush = 0;
  const want = mix(H.rest + effort * H.run + fear * H.fear + hurt * H.hurt + (h.gasp > 0 ? H.gasp : 0), H.calm + effort * 22 + fear * 14, h.hush); h.bpm += (want - h.bpm) * (1 - Math.exp(-dt * (want > h.bpm ? H.up : H.down * (1 + 5 * h.hush))));
  h.ph += dt * h.bpm / 60; if (h.ph >= 1) { h.ph %= 1; h.beats++ }
  const t = h.ph * 60 / h.bpm, bump = (t, a) => t < 0 ? 0 : a * t / .05 * Math.exp(1 - t / .05); h.push = (bump(t, 1) + bump(t - .19, .55)) * H.kick * (h.bpm / H.rest) * mix(1, H.still, h.hush); h.tremble = hold ? ((B.shake - Math.min(B.shake, h.breath)) / B.shake) ** 2 * B.shakeBy : 0
}
// what one hears of it. Returns how loud the world still is
export function listen(h, sc, dt, au, S, danger, buzz) {
  const c = h.over ? 0 : h.hush * sc, near = sc > .5 || danger > .4 || h.gasp > 0 || h.bpm > 105; if (S.bt !== h.beats) { S.bt = h.beats; if (near && !h.over) { au.sfx('heart', { v: mix(HEAR.heart[0], HEAR.heart[1], Math.max(c, cl(danger, 0, 1), h.gasp > 0 ? .8 : 0)), r: mix(1, .86, c), dry: 1, exact: 1 }); if (danger > .6 || h.tremble > .0006) buzz(12) } }
  if (S.hc && !h.holds && h.gasp <= 0 && h.breath < .8) au.sfx('breath', { v: .4 + .5 * (1 - h.breath), dry: 1, r: .95 }); if (!S.hc && h.holds && sc > .3) au.sfx('breath', { v: .35, dry: 1, r: 1.35 }); S.hc = h.holds;
  if (au.A.master && !h.over) { const f = HEAR.open * Math.pow(HEAR.glass / HEAR.open, sc) * Math.pow(HEAR.calm / HEAR.glass, c); if (Math.abs(Math.log(f / (S.lp || 1))) > .06) { S.lp = f; au.A.master.frequency.setTargetAtTime(f, au.A.ctx.currentTime, .10) } }
  return mix(1 - sc * .5, HEAR.bed, c)
}
