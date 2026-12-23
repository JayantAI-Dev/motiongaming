// On-device control. Touch: a swipe is a dive. Mouse: the gloves follow it. Tilt: lean the phone. Arrow keys work too.
import { askMotion } from './motion.js?v=1';
import { REST_Y } from './athlete.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now(), D = Math.PI / 180;
// how far the phone leans (right side down = +) and tips (more upright = +), however it is held
export function phoneTilt(e, ang = 0) {
  const b = (e.beta || 0) * D, g = (e.gamma || 0) * D, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g); const r = ang === 90 ? -y : ang === 270 || ang === -90 ? y : ang === 180 ? -x : x, u = ang === 90 ? x : ang === 270 || ang === -90 ? -x : ang === 180 ? -y : y; return { lean: Math.asin(cl(-r, -1, 1)) / D, tip: Math.atan2(u, z) / D };
}
export const screenAngle = () => (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
export const tiltY = (d, gh) => d > 0 ? REST_Y + Math.min(1, d) * (gh - .05 - REST_Y) : REST_Y + Math.max(-1, d) * (REST_Y - .14);
export function createInput(el, G) {
  let tilt = false, t0 = null, tx = 0, ty = 0, mx = 0, my = .45, ov = null, down = null, fired = false; const keys = {}; const gh = () => G.m ? G.m.pl.gh : 2.2;
  const live = () => G.state === 'play' && !G.paused && G.scr == null;
  el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: now(), p: [[e.clientX, e.clientY, now()]] }; fired = false; if (G.onDown) G.onDown(e); try { el.setPointerCapture(e.pointerId) } catch (x) { } });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mx = cl((e.clientX / innerWidth - .5) * 2 / (innerWidth > innerHeight ? .72 : .92), -1, 1); my = cl(1 - (e.clientY / innerHeight - .16) / .62, 0, 1) } if (!down || !live()) return; down.p.push([e.clientX, e.clientY, now()]); if (down.p.length > 60) down.p.shift(); const m = G.m; if (!m || m.role === 'shoot') return; if (e.pointerType === 'mouse' && G.ctl !== 'touch') return;
    // it fires while the finger is still moving. For a moment after that the finger can still stretch or correct the dive
    const S = Math.min(innerWidth, innerHeight * .62), dx = e.clientX - down.x, dy = e.clientY - down.y, l = Math.hypot(dx, dy) / S; if (!fired && l > .055) { fired = true; down.f = now() } if (fired && now() - down.f < 130) dive(dx / S, dy / S, (now() - down.t) / 1000);
  });
  const dive = (x, y, dt) => { const l = Math.hypot(x, y), sp = l / Math.max(.03, dt), k = 1 / .30, bst = 1 + cl((sp - .8) * .35, 0, .9); const ux = x * k * bst, uy = -y * k * bst; if (tilt) ov = { x: cl(ux, -1, 1), y: tiltY(uy, gh()), t: now() + 750 }; else G.m.swipe(ux, uy) };
  const up = e => { const d = down; down = null; if (!d || !live()) return; const m = G.m; if (m && m.role === 'shoot' && m.phase === 'aim' && G.onShoot) { d.p.push([e.clientX, e.clientY, now()]); G.onShoot(d) } else if (!fired && now() - d.t < 300 && G.onTap) G.onTap() }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { down = null });
  el.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); el.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('keydown', e => { keys[e.code] = 1; if (e.code === 'Space' && live() && G.onTap) G.onTap(); if (/^Arrow|Space/.test(e.code) && live()) e.preventDefault() }); addEventListener('keyup', e => { keys[e.code] = 0 });
  addEventListener('deviceorientation', e => { if (!tilt || e.gamma == null) return; const a = phoneTilt(e, screenAngle()); if (t0 == null) t0 = a.tip; tx = cl(a.lean / 27, -1, 1); ty = cl((a.tip - t0) / 22, -1, 1); t0 += cl(a.tip - t0, -30, 30) * .002 });
  return {
    get tilt() { return tilt }, async setTilt(v) { if (v && !(await askMotion())) return false; tilt = v; t0 = null; tx = ty = 0; return true }, recentre() { t0 = null },
    update(I) {
      const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0); I.two = false; if (kx || ky) { I.mode = 'direct'; I.x = kx * .84; I.y = ky > 0 ? gh() - .35 : ky < 0 ? .25 : kx ? 1.0 : REST_Y; this.kb = now(); return } if (this.kb && now() - this.kb < 400) { I.x = 0; I.y = REST_Y; return }
      if (tilt) { I.mode = 'direct'; if (ov && now() < ov.t) { I.x = ov.x; I.y = ov.y } else { I.x = tx; I.y = tiltY(ty, gh()) } } else if (G.ctl === 'touch') I.mode = 'swipe'; else { I.mode = 'direct'; I.x = mx; I.y = .14 + my * (gh() - .19) }
    },
  };
}
