// The phone as the bowling ball for a big screen. Thumb down, swing back, swing forward: the phone finds the fastest part of the swing,
// lets the ball go by itself (so nobody has to let go of anything), buzzes, and tells the screen how it was thrown.
import { join } from './net.js?v=1';
import { askMotion, buzz } from './motion.js?v=1';
const $ = id => document.getElementById(id), now = () => performance.now(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
// reads one swing from the gyroscope (degrees a second about the phone's own x, y, z)
export function makeSwing(onPull, onThrow) {
  let hold = false, ax = null, th = 0, pk = 0, tw = 0, sd = 0, lt = 0, last = 0; const s = {
    down() { hold = true; ax = null; th = pk = tw = sd = 0; lt = 0 }, up() { const w = hold; hold = false; if (w && pk > 260 && th < 30) fire(); else onPull(0) }, get held() { return hold },
    rate(x, y, z, t) {
      if (!hold) return; const dt = lt ? Math.min(.05, (t - lt) / 1000) : .016; lt = t; const m = Math.hypot(x, y, z); if (!ax) { if (Math.hypot(x, z) < 55) return; const l = Math.hypot(x, z); ax = [x / l, 0, z / l] } const w = x * ax[0] + z * ax[2]; th += w * dt; if (w > 0 && pk < 120) { tw *= .9; sd = 0; if (t - last > 45) { last = t; onPull(cl(th / 65, 0, 1)) } }
      if (th < 0 && pk === 0) { th = 0; ax = null; return } if (w < -90 && th > 14 || pk) { pk = Math.max(pk, -w); tw += y * dt; sd += (-x * ax[2] + z * ax[0]) * dt; if ((th < 12 && -w < pk * .9) || th < -28) { hold = false; fire() } }
    },
  }; const fire = () => { const p = pk; pk = 0; hold = false; const t = Math.abs(tw) < 7 ? 0 : tw - Math.sign(tw) * 7; onThrow({ v: cl(4.8 + (p - 180) / 130, 5, 9.8), turn: cl(sd / 57 * .22, -.22, .22), hook: cl(-t / 48, -.8, .8) }) }; return s;
}
export async function startPad(code, name, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, big = t => { $('pdR').firstElementChild.textContent = t }; scr.className = 'scr on off'; S('Connecting to the big screen'); $('pdOn').style.display = 'none'; big('…'); let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') }
  scr.classList.remove('off'); net.presence({ role: 'pad', name }); let live = false, mine = false, seen = 0; net.onLost = () => { scr.classList.add('off'); S('Lost the big screen. Reload this page to join again.'); big('…') };
  net.on('turn', d => { mine = !!d.me; scr.classList.toggle('wait', !mine); if (d.c) scr.style.setProperty('--me', d.c); $('pdT').textContent = d.name || ''; big(mine ? 'Hold here' : 'Wait'); S(mine ? 'Thumb on the ball. Swing back, then forward.' : d.t || ''); if (mine) buzz(40) }); net.on('bz', d => { buzz(d.p || 60); scr.classList.add('hit'); setTimeout(() => scr.classList.remove('hit'), 200); if (d.t) big(d.t) }); net.on('say', d => S(d.t));
  const sw = makeSwing(p => net.emit('pull', { p: +p.toFixed(2) }), f => { if (!mine) return; mine = false; buzz(55); scr.classList.remove('held'); scr.classList.add('hit'); setTimeout(() => scr.classList.remove('hit'), 200); big('Away!'); S('Watch the screen'); net.emit('throw', { v: +f.v.toFixed(2), turn: +f.turn.toFixed(3), hook: +f.hook.toFixed(2) }) });
  addEventListener('devicemotion', e => { const r = e.rotationRate; if (!live || !r || r.alpha == null) return; seen = now(); sw.rate(r.alpha, r.beta || 0, r.gamma || 0, now()) }); const B = $('pdR'); let y0 = 0, x0 = 0, tm = 0, pid = null;
  B.onpointerdown = e => { if (!live || !mine) return; e.preventDefault(); try { B.setPointerCapture(e.pointerId) } catch (q) { } y0 = e.clientY; x0 = e.clientX; tm = now(); sw.down(); scr.classList.add('held'); big('Swing'); net.emit('pull', { p: 0 }) };
  const end = e => { scr.classList.remove('held'); if (now() - seen > 1500 && mine && live) { const dy = y0 - e.clientY; if (dy > 40) { const v = dy / Math.max(40, now() - tm); mine = false; big('Away!'); net.emit('throw', { v: cl(5 + v * 1.6, 5, 9.6), turn: cl(Math.atan2(e.clientX - x0, dy), -.4, .4), hook: 0 }) } return } sw.up(); if (mine) big('Hold here') }; B.onpointerup = end; B.onpointercancel = end;
  // the strip under the ball: slide to stand further left or right
  const T = $('pdX'); let tx = 0, vx = 0, px = 0, lastX = 0; T.onpointerdown = e => { pid = e.pointerId; try { T.setPointerCapture(pid) } catch (q) { } tx = e.clientX; px = vx }; T.onpointermove = e => { if (e.pointerId !== pid) return; vx = cl(px + (e.clientX - tx) / innerWidth * 1.4, -1, 1); $('pdK').style.left = 50 + vx * 40 + '%'; const t = now(); if (t - lastX > 35) { lastX = t; net.emit('x', { x: +vx.toFixed(3) }) } }; T.onpointerup = () => { pid = null; net.emit('x', { x: +vx.toFixed(3) }) };
  const go = () => { live = true; $('pdOn').style.display = 'none'; net.emit('ready', { name }); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } }; $('pdOn').style.display = ''; big('Tap below'); S('Your phone needs permission to feel you swing.'); $('pdOn').onclick = async () => { if (!(await askMotion())) S('Motion is blocked. Allow “Motion & Orientation” for this site and reload, or swipe up on the ball instead.'); else S('Get ready'); go() };
  return { net, sw };
}
