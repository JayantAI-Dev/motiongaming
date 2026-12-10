// Steering input. bank: -1 (left) .. 1 (right). pitch: -1 (dive) .. 1 (climb).
// Tilt works like a steering wheel: hold the phone sideways, turn it to bank, tip the top away to dive.

export const needPerm = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);

// Converts a deviceorientation reading into roll/pitch (degrees) in the screen's frame,
// whichever way the phone is turned.
export function screenTilt(e) {
  if (e.beta == null || e.gamma == null) return null;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  // gravity ("down") in device coordinates
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b), dzv = -Math.cos(b) * Math.cos(g);
  const ang = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * Math.PI / 180;
  const sx = dx * Math.cos(ang) - dy * Math.sin(ang);
  const sy = dx * Math.sin(ang) + dy * Math.cos(ang);
  const roll = Math.asin(clamp(sx, -1, 1)) * 180 / Math.PI;           // right edge down = +
  const pitch = Math.atan2(-dzv, -sy) * 180 / Math.PI;                 // 0 upright, 90 flat face-up
  return { roll, pitch };
}

export function makeTilt() {
  const st = { on: false, roll: 0, pitch: 0, cal: null, last: 0, invert: localStorage.getItem('mg-invert') === '1' };
  const onOri = e => {
    const t = screenTilt(e); if (!t) return;
    st.roll += (t.roll - st.roll) * 0.5; st.pitch += (t.pitch - st.pitch) * 0.5;
    if (!st.cal) st.cal = { pitch: t.pitch };
    st.last = performance.now(); st.on = true;
  };
  return {
    st,
    async start() {
      if (needPerm()) {
        try { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return false } catch (e) { return false }
      }
      addEventListener('deviceorientation', onOri);
      return true;
    },
    stop() { removeEventListener('deviceorientation', onOri) },
    recenter() { st.cal = { pitch: st.pitch } },
    live() { return st.on && performance.now() - st.last < 600 },
    read() {
      if (!st.cal) return { bank: 0, pitch: 0 };
      const bank = clamp(dz(st.roll / 32, 0.06), -1, 1);
      let pitch = clamp(dz(-(st.pitch - st.cal.pitch) / 24, 0.1), -1, 1);
      if (st.invert) pitch = -pitch;
      return { bank, pitch };
    },
    setInvert(v) { st.invert = v; localStorage.setItem('mg-invert', v ? '1' : '0') },
  };
}

// Thumb drag anywhere on the screen: sideways banks, up climbs, down dives.
export function makeTouch(el) {
  const st = { id: null, x0: 0, y0: 0, x: 0, y: 0, bank: 0, pitch: 0 };
  const R = () => Math.min(innerWidth, innerHeight) * 0.18;
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || st.id !== null) return; st.id = e.pointerId; st.x0 = st.x = e.clientX; st.y0 = st.y = e.clientY }, { passive: true });
  el.addEventListener('pointermove', e => { if (e.pointerId !== st.id) return; st.x = e.clientX; st.y = e.clientY }, { passive: true });
  const up = e => { if (e.pointerId === st.id) { st.id = null } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return {
    st,
    active() { return st.id !== null },
    read() {
      if (st.id === null) return { bank: 0, pitch: 0 };
      return { bank: clamp((st.x - st.x0) / R(), -1, 1), pitch: clamp(-(st.y - st.y0) / R(), -1, 1) };
    },
  };
}

export function makeKeys() {
  const k = new Set();
  const mouse = { on: false, x: 0, y: 0 };
  addEventListener('keydown', e => { k.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); mouse.on = false });
  addEventListener('keyup', e => k.delete(e.code));
  addEventListener('blur', () => k.clear());
  addEventListener('mousemove', e => {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return;
    mouse.on = true; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1;
  });
  const sm = { bank: 0, pitch: 0 };
  return {
    keys: k, mouse,
    read(dt) {
      let b = 0, p = 0;
      if (k.has('ArrowLeft') || k.has('KeyA')) b -= 1;
      if (k.has('ArrowRight') || k.has('KeyD')) b += 1;
      if (k.has('ArrowUp') || k.has('KeyW')) p += 1;
      if (k.has('ArrowDown') || k.has('KeyS')) p -= 1;
      const any = b || p || k.size;
      if (!any && mouse.on) { b = clamp(dz(mouse.x, 0.05) * 1.6, -1, 1); p = clamp(-dz(mouse.y, 0.08) * 1.8, -1, 1); return { bank: b, pitch: p } }
      const a = 1 - Math.exp(-dt * 7);
      sm.bank += (b - sm.bank) * a; sm.pitch += (p - sm.pitch) * a;
      return { bank: sm.bank, pitch: sm.pitch };
    },
  };
}
