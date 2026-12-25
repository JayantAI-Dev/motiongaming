// Checks the push-up counter on made-up camera readings: node tools/test-counter.mjs
import { PushUps, ArmLength } from '../js/pushup.js';
let bad = 0; const R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })();
function run(name, kind, want, plan, o = {}) {
  const got = [], p = new PushUps(kind, { rep: r => got.push(r) }), amp = o.amp || (kind === 'face' ? 1.3 : .6), fps = o.fps || 15; let t = 1000, base = o.base ?? -1.7;
  for (const [what, sec, dep = 1] of plan) for (let i = 0; i < sec * fps; i++) { const u = i / (sec * fps); let q = 0; if (what === 'rep') q = (1 - Math.cos(u * 2 * Math.PI)) / 2 * dep; if (what === 'down') q = (1 - Math.cos(u * Math.PI)) / 2; if (what === 'low') q = 1; if (what === 'up') q = (1 + Math.cos(u * Math.PI)) / 2; t += 1000 / fps; base += (o.drift || 0) / fps; if (what === 'gone' || (o.close && q > .8) || R() < (o.drop || 0)) { p.lost(t); continue } let x = base + q * amp + (R() - .5) * (o.noise || .02) * amp; if (R() < (o.wild || 0)) x += (R() - .5) * 3; p.feed(x, t) }
  const ok = got.length === want; if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', name, 'counted', got.length, 'of', want); return got;
}
const reps = (n, s = 2, d = 1) => Array.from({ length: n }, () => ['rep', s, d]);
for (const k of ['face', 'side']) {
  run(k + ' ten steady', k, 10, [['top', 2], ...reps(10), ['top', 1]]);
  run(k + ' fast', k, 12, [['top', 2], ...reps(12, .9)]);
  run(k + ' slow', k, 4, [['top', 2], ...reps(4, 6)]);
  run(k + ' noisy camera, 8 frames a second', k, 8, [['top', 2], ...reps(8)], { fps: 8, noise: .12, drop: .1, wild: .02 });
  run(k + ' little bobs do not count', k, 0, [['top', 2], ...reps(8, 1.2, .25)]);
  run(k + ' tired: getting shallower still counts', k, 6, [['top', 2], ...reps(3), ['rep', 2, .8], ['rep', 2, .72], ['rep', 2.4, .65]]);
  run(k + ' long hold at the bottom', k, 3, [['top', 2], ...reps(2), ['down', 1], ['low', 6], ['up', 1], ['top', 1]]);
  run(k + ' slides on the mat', k, 10, [['top', 2], ...reps(10)], { drift: .02 }); run(k + ' slides back', k, 10, [['top', 2], ...reps(10)], { drift: -.02 });
  run(k + ' stands up, comes back', k, 6, [['top', 2], ...reps(3), ['gone', 8], ['top', 1], ...reps(3)]);
}
run('face lost when it is too close', 'face', 8, [['top', 2], ...reps(8)], { close: 1 });
run('small person, shallow camera angle', 'side', 6, [['top', 2], ...reps(6)], { amp: .34 });
const h = new PushUps('hold', { rep: () => h.k = (h.k || 0) + 1 }); let t = 0; for (let r = 0; r < 5; r++) { for (let i = 0; i < 30; i++) h.feed(Math.min(1, i / 20), t += 33); for (let i = 0; i < 25; i++) h.feed(Math.max(0, 1 - i / 12), t += 33) } if (h.k !== 5) { bad++; console.log('BAD hold', h.k) } else console.log('ok   finger or key');
process.exit(bad ? 1 : 0);
