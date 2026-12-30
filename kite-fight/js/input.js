// Your hands on the string: keys, the touch steering pad and PULL button, the phone tilt (hold it
// sideways like the firki), a sharp tug of the phone toward you for a big pull, and buzzes.
import { makeTilt, needPerm } from './tilt.js?v=1';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// iOS Safari has no vibrate(); on iOS 18+ toggling a switch checkbox gives a haptic tick.
let sw = null;
export function buzz(ms = 40) {
  if (navigator.vibrate) { try { if (navigator.vibrate(ms)) return } catch (e) { } }
  try {
    if (!sw) {
      const l = document.createElement('label'); l.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';
      const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); l.appendChild(i); document.body.appendChild(l); sw = l;
    }
    sw.click(); if (ms > 60) setTimeout(() => sw.click(), 80); if (ms > 120) setTimeout(() => sw.click(), 160);
  } catch (e) { }
}
export function buzzPattern(p) { if (navigator.vibrate) { try { if (navigator.vibrate(p)) return } catch (e) { } } buzz(p.reduce((a, b) => a + b, 0)) }

// keyboard
export function makeKeys() {
  const down = new Set(); let yank = false;
  addEventListener('keydown', e => {
    if (e.repeat) return; down.add(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') yank = true;
  });
  addEventListener('keyup', e => down.delete(e.code));
  addEventListener('blur', () => down.clear());
  return {
    read() {
      const L = down.has('ArrowLeft') || down.has('KeyA'), Rr = down.has('ArrowRight') || down.has('KeyD');
      const pull = down.has('Space') || down.has('ArrowUp') || down.has('KeyW') ? 1 : 0;
      const y = yank; yank = false;
      return { steer: (Rr ? 1 : 0) - (L ? 1 : 0), pull, yank: y, any: L || Rr || pull || y };
    },
  };
}

// phone sensors: tilt to steer, tug to pull hard
export function makeMotion() {
  const tilt = makeTilt();
  let lastYank = 0, yank = false, jerk = 0;
  const onMot = e => {
    const a = e.acceleration, rr = e.rotationRate;
    let m = 0;
    if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z);
    const rot = rr && rr.beta != null ? Math.max(Math.abs(rr.alpha || 0), Math.abs(rr.beta || 0)) : 0;
    jerk = Math.max(jerk * 0.9, m);
    const now = performance.now();
    if ((m > 13 || rot > 320) && now - lastYank > 320) { lastYank = now; yank = true }
  };
  let started = false;
  return {
    tilt,
    async start() { const ok = await tilt.start(); if (!started) { addEventListener('devicemotion', onMot); started = true } return ok },
    live() { return tilt.live() },
    steer() { const r = tilt.read(); return clamp(r.bank * 1.15, -1, 1) },
    takeYank() { const y = yank; yank = false; return y },
    recenter() { tilt.recenter() },
    needPerm,
  };
}

// on-screen: left steering pad (slides left/right) and the big round PULL button
export function makeTouch(padEl, nubEl, pullEl) {
  const st = { steer: 0, pull: 0, padId: null, pullId: null, lastTap: 0, yank: false };
  const padRect = () => padEl.getBoundingClientRect();
  padEl.addEventListener('pointerdown', e => { st.padId = e.pointerId; padEl.setPointerCapture(e.pointerId); movePad(e); nubEl.classList.remove('back') });
  padEl.addEventListener('pointermove', e => { if (e.pointerId === st.padId) movePad(e) });
  const endPad = e => { if (e.pointerId !== st.padId) return; st.padId = null; st.steer = 0; nubEl.classList.add('back'); nubEl.style.transform = '' };
  padEl.addEventListener('pointerup', endPad); padEl.addEventListener('pointercancel', endPad);
  function movePad(e) {
    const r = padRect(), cx = r.left + r.width / 2, half = r.width * 0.36;
    const dx = clamp((e.clientX - cx) / half, -1, 1);
    st.steer = Math.sign(dx) * Math.pow(Math.abs(dx), 1.2);
    nubEl.style.transform = `translateX(${dx * half}px)`;
  }
  pullEl.addEventListener('pointerdown', e => {
    st.pullId = e.pointerId; pullEl.setPointerCapture(e.pointerId); st.pull = 1; pullEl.classList.add('on');
    // a quick double tap is a big tug
    const now = performance.now(); if (now - st.lastTap < 280) st.yank = true; st.lastTap = now;
  });
  const endPull = e => { if (e.pointerId !== st.pullId) return; st.pullId = null; st.pull = 0; pullEl.classList.remove('on') };
  pullEl.addEventListener('pointerup', endPull); pullEl.addEventListener('pointercancel', endPull);
  return { st, read() { const y = st.yank; st.yank = false; return { steer: st.steer, pull: st.pull, yank: y } }, reset() { st.steer = 0; st.pull = 0; pullEl.classList.remove('on') } };
}
