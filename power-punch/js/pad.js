// The phone as a boxing glove. It feels its own movement, decides what kind of punch it was, and tells the big screen.
import { join } from './net.js?v=1';
import { askMotion, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180;

// Reads acceleration (gravity removed), acceleration with gravity, and turning speed. Everything is measured against
// which way is down, so it does not matter how the phone sits in the fist.
export function makeFist(out) {
  let up = null, sg = 0, win = null, hist = [], ref = 0, calm = 0, still = 0, block = false, lean = 0, slip = 0, duck = 0, fallT = 0, last = 0, orient = null, L0 = null; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const setBlock = v => { if (v !== block) { block = v; out.block(v) } };
  return {
    orient(e) { if (e.beta == null) return; const b = e.beta * D, g = e.gamma * D; orient = [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)] },
    motion(a, ag, rot, t) {      // a, ag: m/s2 in the phone's axes. rot: deg/s about the phone's x, y, z. t: seconds
      const dt = cl(t - last, .001, .05); last = t; const g = [ag[0] - a[0], ag[1] - a[1], ag[2] - a[2]], gl = Math.hypot(...g); if (gl > 4) { const n = g.map(v => v / gl), k = up ? 1 - Math.exp(-dt * 12) : 1; up = up ? up.map((v, i) => v + (n[i] - v) * k) : n } if (!up) return;
      // iPhones report every acceleration with the sign turned round. Which way the screen says is up tells us
      if (orient) { const s = Math.sign(dot(up, orient)); sg += (s - sg) * .05 } const S = sg < 0 ? -1 : 1, U = up.map(v => v * S), A = a.map(v => v * S), av = dot(A, U), hx = A.map((v, i) => v - U[i] * av), m = Math.hypot(...a), yaw = dot(rot, U);
      hist.push([t, hx, av, yaw, dt]); while (hist.length && t - hist[0][0] > .30) hist.shift();
      if (win) { win.pk = Math.max(win.pk, m); if (t - win.t > .085 || (m < win.pk * .45 && t - win.t > .035)) { const w = win; win = null; ref = t + .22; judge(w) } calm = 0; still = 0; return }
      if (t > ref && m > 15) { win = { t, pk: m, U }; setBlock(false); return }
      if (t > ref - .12) { // dropping down fast, without a sideways shove, is a duck
        if (av < -4.2 && (!L0 || t - L0.t > .7) && Math.hypot(...hx) < -av * .9) { fallT += dt; if (fallT > .055 && !duck) { duck = t + .55; out.duck(true) } } else fallT = Math.max(0, fallT - dt * 2) }
      if (duck && t > duck) { duck = 0; out.release('duck') } calm = m < 6 ? calm + dt : 0; still = m < 2.4 ? still + dt : Math.max(0, still - dt * 3);
      const L = Math.asin(cl(-U[0], -1, 1)) / D; lean += (L - lean) * (1 - Math.exp(-dt * 14)); if (calm > .06) { const s = Math.abs(lean) > 24 ? Math.sign(lean) : Math.abs(lean) < 14 ? 0 : slip; if (s !== slip) { slip = s; if (s) out.slip(s); else out.release('slip') } } const upright = U[1] > .72 || U[1] < -.72; if (upright && !slip && !duck && still > .16 && t > ref + .06) setBlock(true); else if (!upright || slip || duck || m > 7) setBlock(false);
    },
  };
  function judge(w) {   // add up the shove and the turn around the peak
    const v = [0, 0, 0]; let vu = 0, yw = 0; for (const [t, h, a, y, dt] of hist) { if (t < w.t - .05) continue; v[0] += h[0] * dt; v[1] += h[1] * dt; v[2] += h[2] * dt; vu += a * dt } for (const [, , , y, dt] of hist) yw += y * dt; const vh = Math.hypot(...v), sp = cl((w.pk - 14) / 38, .15, 1); if (vu < -vh * 1.1) return; // the arm coming home is not a second punch
    const l = L0, d = [v[0] + w.U[0] * vu, v[1] + w.U[1] * vu, v[2] + w.U[2] * vu]; if (l && w.t - l.t < .75 && (w.pk < l.pk * .55 || dot(d, l.d) < 0 || Math.abs(yw) > 25 && yw * l.yw < 0)) return; L0 = { t: w.t, pk: w.pk, d, yw }; if (vu > .45 && vu > vh * .8) out.punch('upper', 0, sp, w.pk); else if (Math.abs(yw) > 34) out.punch('hook', yw > 0 ? -1 : 1, sp, w.pk); else out.punch('straight', 0, sp, w.pk);
  }
}

export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = (t, d) => { $('pdD').textContent = t; clearTimeout(big.t); if (d) big.t = setTimeout(() => { $('pdD').textContent = 'Ready' }, d) }; let hand = 0, live = false, net; scr.classList.add('off'); S('Connecting to the big screen'); $('pdOn').style.display = 'none'; big('…'); try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'fist' }); net.onLost = () => { live = false; scr.classList.add('off'); S('Lost the big screen. Open the link again to rejoin.'); big('…') }; const flash = (c, d = 130) => { scr.classList.add(c); setTimeout(() => scr.classList.remove(c), d) };
  net.on('bz', d => { buzz(d.p || 40); flash(d.h ? 'hurt' : 'hit', d.h ? 240 : 130); if (d.t) big(d.t, 700) }); net.on('say', d => S(d.t)); net.on('hand', d => { hand = d.h; $('pdH').textContent = hand > 0 ? 'Left hand' : hand < 0 ? 'Right hand' : 'This phone is your fist'; if (hand) S('Two phones, two fists. This one goes in your ' + (hand > 0 ? 'left' : 'right') + ' hand.') });
  const NM = { jab: 'Jab', cross: 'Cross', hook: 'Hook', upper: 'Uppercut' }, send = (type, q, sp, pk) => { const H = hand || q || (pk > 34 ? -1 : 1), ty = type === 'straight' ? (H > 0 ? 'jab' : 'cross') : type; net.emit('p', { k: ty, q: H, s: +sp.toFixed(2) }); big(NM[ty], 600); buzz(12) };
  const fist = makeFist({ punch: send, slip: s => net.emit('s', { d: s }), duck: () => net.emit('d', {}), release: k => net.emit('r', { k }), block: v => net.emit('b', { v: v ? 1 : 0 }) }), xyz = a => a && a.x != null ? [a.x, a.y, a.z] : null; let felt = 0;
  addEventListener('deviceorientation', e => fist.orient(e)); addEventListener('devicemotion', e => { if (!live) return; const a = xyz(e.acceleration), g = xyz(e.accelerationIncludingGravity), r = e.rotationRate || {}; if (!a || !g) return; felt = now(); fist.motion(a, g, [r.beta || 0, r.gamma || 0, r.alpha || 0], e.timeStamp / 1000) });
  const on = () => { if (live) return; live = true; $('pdOn').style.display = 'none'; big('Ready'); S('Hold it tight, upright at your chin, screen towards you. Then punch.'); net.emit('ready', {}); buzz(30); setTimeout(() => { if (!felt) S('This phone is not sending movement. You can tap and swipe here instead.') }, 1500); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdOn').style.display = ''; big('Tap below'); S('Your phone needs permission to feel you punch.'); $('pdOn').onclick = async () => { if (!(await askMotion())) S('Motion is blocked. Allow “Motion & Orientation” for this site and reload, or tap and swipe here.'); on() };
  // no motion sensor? the same taps and swipes as on a phone screen
  const { createInput } = await import('./input.js?v=1'); createInput(scr, { live: () => live && now() - felt > 1200, act: { punch: (t, q, s) => { net.emit('p', { k: t, q, s }); big(NM[t], 600) }, slip: d => net.emit('s', { d }), duck: () => net.emit('d', {}), release: k => net.emit('r', { k }), block: v => net.emit('b', { v: v ? 1 : 0 }) } }); return { net, fist };
}
