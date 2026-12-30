// Playing on this device. Touch: tap the thing itself. Mouse: point and click. Tilt: lean the phone to move the light, tap
// anywhere to pick. Camera: a raised hand moves the light, holding it still picks. Arrow keys and Space always work.
import { askMotion, phoneTilt, screenAngle, onShake } from './motion.js?v=1';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
export function createInput(el, G, A) {   // A: {ctl(), me(), cam()}
  let tilt = false, t0 = null, tx = 0, ty = 0, lean = 0, armed = true, hold = 0, dw = null, dt0 = 0, camArm = true, camHold = 0; const me = () => A.me(), local = () => me() && !me().pad;
  const ndc = e => ({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 });
  el.addEventListener('pointerdown', e => { const p = me(); if (A.down) A.down(); if (!local() || !p) return; const q = ndc(e); if (A.ctl() === 'tilt' && e.pointerType !== 'mouse') { const own = G.stall && G.stall.at(q); G.press(p, own ? q : p); return } if (e.pointerType === 'mouse') { p.x = q.x; p.y = q.y; p.has = true } G.press(p, q) });
  el.addEventListener('pointermove', e => { const p = me(); G.S.lookX = (e.clientX / innerWidth - .5) * 2; G.S.lookY = (.5 - e.clientY / innerHeight) * 2; if (!local() || e.pointerType !== 'mouse' || A.ctl() === 'cam') return; Object.assign(p, ndc(e), { has: true, key: false }) });
  el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  addEventListener('keydown', e => {
    if (!A.playing()) return; const p = me(), k = e.code; if (!p) return; const d = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] }[k]; if (d || k === 'Space' || k === 'Enter') e.preventDefault(); else return; if (e.repeat && !d) return; const st = G.stall; if (!st) return;
    if (st.id === 'scale' && d && d[0]) { G.lean(p, d[0]); return } if (!d) { if (st.id === 'genie') G.shake(p); else G.press(p, p); return } if (G.phase !== 'go') return;
    // jump to the nearest thing in that direction
    let b = null, bs = 1e9; const as = innerWidth / innerHeight; for (const t of st.targets) { if (t.off) continue; const q = G.S.project(t.at()), dx = (q.x - p.x) * as, dy = q.y - p.y, f = dx * d[0] + dy * d[1], s = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (!p.key) { const v = Math.hypot(q.x * as, q.y); if (v < bs) { bs = v; b = q } } else if (f > .02 && f + s * 2.2 < bs) { bs = f + s * 2.2; b = q } } if (b) { p.x = b.x; p.y = b.y } p.has = p.key = true;
  });
  addEventListener('deviceorientation', e => { if (!tilt || e.gamma == null) return; const a = phoneTilt(e, screenAngle()); if (t0 == null) t0 = a.tip; let d = a.tip - t0; if (d > 180) d -= 360; if (d < -180) d += 360; lean = a.lean; tx = cl(a.lean / 22, -1, 1) * .96; ty = cl(d / 17, -1, 1) * .9; t0 += cl(d, -30, 30) * .0015 });
  onShake(() => { const p = me(); if (local() && A.playing()) G.shake(p, .03) });
  return {
    get tilt() { return tilt }, async setTilt(v) { if (v && !(await askMotion())) return false; tilt = v; t0 = null; tx = ty = 0; const p = me(); if (p) p.has = v; return true }, recentre() { t0 = null }, dwell: 0,
    update(dt) {
      const p = me(); this.dwell = 0; if (!p || !local()) return; const st = G.stall, k = 1 - Math.exp(-dt * 14);
      if (tilt) { p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.has = true; if (st && st.id === 'scale') { if (Math.abs(lean) < 8) { armed = true; hold = 0 } else if (Math.abs(lean) > 15 && armed) { hold += dt; if (hold > .18) { armed = false; hold = 0; G.lean(p, Math.sign(lean)) } } } }
      const c = A.cam(); if (c && A.ctl() === 'cam') {
        const h = c.hand; p.has = c.live(); if (!p.has) return; p.x = cl(h.x, -1, 1); p.y = cl(h.y, -1, 1); if (!st || G.phase !== 'go') { dw = null; return }
        if (st.id === 'genie') { if (h.up > 5.5 && camArm) { camArm = false; G.shake(p, .08) } else if (h.up < 1) camArm = true; return } if (st.id === 'scale') { if (Math.abs(h.x) < .28) { armed = true; camHold = 0 } else if (Math.abs(h.x) > .5 && armed) { camHold += dt; this.dwell = camHold / .4; if (camHold > .4) { armed = false; camHold = 0; G.lean(p, Math.sign(h.x)) } } return }
        const need = st.id === 'balloons' ? .16 : .75, t = st.at(p); if (!t) { dw = null; dt0 = 0 } else if (dw !== t.id) { dw = t.id; dt0 = 0 } else if (dt0 >= 0) { dt0 += dt; this.dwell = dt0 / need; if (dt0 > need) { dt0 = -1; G.press(p, p) } } }
    },
  };
}
