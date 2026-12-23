// On-device control: finger or mouse moves the paddle, a flick through the ball sets power, aim and spin.
// Tilt (optional, phones): lean the phone to slide the paddle, flick anywhere to hit.
import { askMotion } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
export const RX = 1.12;
export function createInput(el, I) {
  const h = []; let px = .27, py = .5, tiltOn = false, touch = false, g0 = null, tx = 0, dragX = 0, dragY = 0, down = false, moved = 0, t0 = 0;
  I.mode = 'direct'; I.down = false; I.armed = false;
  const W = () => innerWidth, H = () => innerHeight, port = () => H() > W();
  // screen -> paddle: across the full width of a portrait phone, or the middle part of a wide screen
  const mapX = x => { const w = port() ? W() * .88 : Math.min(W() * .74, H() * 1.35); return cl((x - W() / 2) / (w / 2) * RX, -RX * 1.08, RX * 1.08) };
  const mapY = y => cl(1.42 - (y / H() - .38) / .52 * .62, .80, 1.45);
  const push = () => { const t = now(); h.push([t, px, py]); while (h.length > 2 && t - h[0][0] > 130) h.shift() };
  const perWorld = () => (port() ? W() * .88 : Math.min(W() * .74, H() * 1.35)) / 2 / RX;      // pixels per metre
  const mv = e => {
    if (e.pointerType === 'mouse' || !tiltOn) { px = mapX(e.clientX); if (e.pointerType !== 'mouse') py = mapY(e.clientY - H() * .07); else py = mapY(e.clientY) }
    dragX = e.clientX; dragY = e.clientY; hp.push([now(), e.clientX, e.clientY]); while (hp.length > 2 && now() - hp[0][0] > 130) hp.shift(); moved += 1; I.armed = now() - t0 > (e.pointerType === 'mouse' ? 0 : 40);
  }; const hp = [];
  el.addEventListener('pointerdown', e => { down = true; I.down = true; touch = e.pointerType !== 'mouse'; moved = 0; t0 = now(); hp.length = 0; I.armed = false; if (I.onTouch) I.onTouch(touch); mv(e); try { el.setPointerCapture(e.pointerId) } catch (x) { } });
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || down) { if (e.pointerType === 'mouse') { I.down = true; I.armed = true } for (const c of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).length ? (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) : [e]) mv(c) } });
  const up = e => { if (down && now() - t0 < 260 && hp.length && Math.hypot(hp[hp.length - 1][1] - hp[0][1], hp[hp.length - 1][2] - hp[0][2]) < 12 && !quick(e)) I.tap = true; down = false; if (e.pointerType !== 'mouse') I.down = false; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('deviceorientation', e => { if (!tiltOn || e.gamma == null) return; const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0; let r = a === 90 ? e.beta : a === -90 || a === 270 ? -e.beta : e.gamma; if (g0 == null) g0 = 0; tx = cl((r - g0) / 24, -1, 1); I.tiltLive = true });
  // touch without tilt: a swipe (or a tap) anywhere is a shot. It fires while the finger is still moving, so it feels instant
  let sx = 0, sy = 0, st = 0, fired = false; const quick = e => e.pointerType !== 'mouse' && !tiltOn && I.onSwipe;
  const fire = (dx, dy, dt) => { fired = true; const v = Math.hypot(dx, dy) / Math.max(.03, dt) / Math.min(W(), H()); I.onSwipe(dx, -dy, cl((v - 1.2) / 6, 0, 1)) };
  el.addEventListener('pointerdown', e => { if (!quick(e)) return; sx = e.clientX; sy = e.clientY; st = now(); fired = false });
  el.addEventListener('pointermove', e => {
    if (!quick(e) || !down) return; const t = now(), a = hp[0], b = hp[hp.length - 1], d = b && b[0] > a[0] ? Math.hypot(b[1] - a[1], b[2] - a[2]) / (b[0] - a[0]) * 1000 : 0;
    if (fired) { if (d < 120) { fired = false; sx = e.clientX; sy = e.clientY; st = t } return }      // finger slowed down: ready for the next swipe without lifting
    if (t - st > 220) { sx = a[1]; sy = a[2]; st = a[0] } const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > Math.min(W(), H()) * .13) fire(dx, dy, (t - st) / 1000);
  });
  el.addEventListener('pointerup', e => { if (!quick(e) || fired) return; const dx = e.clientX - sx, dy = e.clientY - sy, dt = (now() - st) / 1000; if (Math.hypot(dx, dy) > 16) fire(dx, dy, dt); else if (dt < .35) I.onSwipe(0, 1, .30) });
  const keys = {}; addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'Space') I.tap = true }); addEventListener('keyup', e => { keys[e.code] = 0 });
  return {
    get tilt() { return tiltOn }, async setTilt(v) { if (v) { const ok = await askMotion(); if (!ok) return false } tiltOn = v; g0 = null; return true },
    update(dt) {
      if (I.mode !== 'direct' || I.ext) return; if (tiltOn && touch !== false) { const k = 1 - Math.exp(-dt * 16); px += (tx * RX - px) * k; py = 1.02 }
      if (keys.ArrowLeft) px = cl(px - dt * 2.6, -RX, RX); if (keys.ArrowRight) px = cl(px + dt * 2.6, -RX, RX);
      I.x = px; I.y = py; this.vel();
    },
    // speed of the flick: the fastest stretch in the last 130 ms, in metres per second
    vel() { const t = now(); while (hp.length > 1 && t - hp[0][0] > 150) hp.shift(); let bx = 0, by = 0, b = 0; const n = hp.length; if (n > 1 && t - hp[n - 1][0] < 90) for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) { const d = (hp[j][0] - hp[i][0]) / 1000; if (d < .03) continue; const x = hp[j][1] - hp[i][1], y = hp[j][2] - hp[i][2], s = Math.hypot(x, y) / d; if (s > b) { b = s; bx = x / d; by = y / d } } const k = 1 / perWorld() * .62; I.vx = bx * k; I.vy = -by * k; if (keys.ArrowUp) I.vy = 4.2; if (keys.ArrowDown) I.vy = -3 },
  };
}
