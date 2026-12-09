// Kabir as a real character in the cave: a 13-year-old in school uniform (white shirt, maroon tie, navy trousers,
// orange backpack), built from simple shapes and animated in code. He carries a lit match, which is the only light
// on him, so he reads like part of the game rather than a picture laid on top of it.
import * as THREE from 'three';
import { makeFlame } from './fx.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });

export function makeKabir() {
  const M = {
    skin: std(0xb07650, { roughness: 0.6 }), hair: std(0x140e0a, { roughness: 0.55 }), shirt: std(0xe9e3d6, { roughness: 0.85 }),
    tie: std(0x7a1f2a), pants: std(0x232c48, { roughness: 0.9 }), shoe: std(0x0f0c0a, { roughness: 0.35 }),
    bag: std(0xb8571f, { roughness: 0.75 }), strap: std(0x3a2a1e), eyeW: std(0xf2ece2, { roughness: 0.3 }), eye: std(0x1a0f08, { roughness: 0.15 }),
    phone: std(0x15171c, { roughness: 0.3 }), screen: new THREE.MeshBasicMaterial({ color: 0x9cc4ff }), chalk: std(0xf3efe6), stick: std(0xc79a62),
  };
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o };
  const cap = (r, l, m, x, y, z) => mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m, x, y, z);
  const pivot = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g };

  const root = new THREE.Group(); root.name = 'kabir';
  const body = pivot(root, 0, 0, 0);
  const hips = pivot(body, 0, 0.78, 0);
  const torso = pivot(hips, 0, 0, 0);
  { const t = cap(0.15, 0.3, M.shirt, 0, 0.27, 0); t.scale.set(1.12, 1, 0.74); torso.add(t) }
  { const belt = mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.05, 16), M.strap, 0, 0.06, 0); belt.scale.set(1.08, 1, 0.74); torso.add(belt) }
  torso.add(mesh(new THREE.BoxGeometry(0.045, 0.24, 0.012), M.tie, 0, 0.33, 0.112));
  torso.add(mesh(new THREE.BoxGeometry(0.06, 0.045, 0.02), M.tie, 0, 0.47, 0.105));
  { const bag = mesh(new THREE.BoxGeometry(0.3, 0.36, 0.15), M.bag, 0, 0.33, -0.17); torso.add(bag); bag.add(mesh(new THREE.BoxGeometry(0.24, 0.14, 0.05), M.bag, 0, -0.07, -0.09)) }
  for (const sx of [-1, 1]) { const s = mesh(new THREE.BoxGeometry(0.035, 0.2, 0.02), M.bag, sx * 0.125, 0.46, 0.085); s.rotation.set(0.35, 0, sx * 0.12); torso.add(s) }
  for (const sx of [-1, 1]) { const cl = mesh(new THREE.BoxGeometry(0.07, 0.035, 0.03), M.shirt, sx * 0.04, 0.545, 0.075); cl.rotation.z = sx * 0.5; torso.add(cl) }
  torso.add(mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), M.skin, 0, 0.6, 0));

  // head
  const head = pivot(torso, 0, 0.72, 0.01); head.scale.setScalar(1.12);
  { const h = mesh(new THREE.SphereGeometry(0.128, 24, 18), M.skin); h.scale.set(0.93, 1.07, 1); head.add(h) }
  head.add(mesh(new THREE.SphereGeometry(0.05, 12, 10), M.skin, 0, -0.07, 0.05)); // jaw
  for (const sx of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.03, 10, 8), M.skin, sx * 0.12, 0, -0.005); e.scale.set(0.5, 1, 0.8); head.add(e);
    const w = mesh(new THREE.SphereGeometry(0.021, 12, 10), M.eyeW, sx * 0.043, 0.012, 0.106); w.scale.z = 0.6; head.add(w);
    head.add(mesh(new THREE.SphereGeometry(0.0125, 10, 8), M.eye, sx * 0.043, 0.012, 0.119));
    const b = mesh(new THREE.BoxGeometry(0.05, 0.011, 0.012), M.hair, sx * 0.045, 0.048, 0.115); b.rotation.z = sx * -0.12; head.add(b);
  }
  head.add(mesh(new THREE.SphereGeometry(0.018, 10, 8), M.skin, 0, -0.012, 0.128)); // nose
  { const m = mesh(new THREE.BoxGeometry(0.05, 0.008, 0.01), new THREE.MeshStandardMaterial({ color: 0x4a1c16 }), 0, -0.055, 0.115); head.add(m); head.userData.mouth = m }
  { const c = mesh(new THREE.SphereGeometry(0.137, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), M.hair, 0, 0.02, -0.012); c.scale.set(0.98, 1.04, 1.06); c.rotation.x = 0.42; c.position.set(0, 0.03, -0.02); head.add(c) }
  { const spikes = [[0, 0.15, 0.03, -0.5, 0], [0.06, 0.14, 0.05, -0.6, -0.4], [-0.06, 0.14, 0.05, -0.6, 0.4], [0.03, 0.105, 0.1, -1.75, -0.25], [-0.035, 0.105, 0.1, -1.7, 0.3], [0.075, 0.1, 0.085, -1.6, -0.6], [-0.08, 0.1, 0.08, -1.6, 0.7], [0.09, 0.08, 0.06, -0.9, -0.9], [-0.09, 0.08, 0.06, -0.9, 0.9], [0, 0.12, -0.08, 0.5, 0], [0.07, 0.1, -0.07, 0.4, -0.6], [-0.07, 0.1, -0.07, 0.4, 0.6]];
    for (const [x, y, z, rx, rz] of spikes) { const s = mesh(new THREE.ConeGeometry(0.035, 0.11, 7), M.hair, x, y, z); s.rotation.set(rx, 0, rz); head.add(s) } }

  // arms: pivots at the shoulders, hanging down -Y; forward swing = negative X rotation
  const arm = sx => {
    const sh = pivot(torso, sx * 0.19, 0.5, 0);
    sh.add(cap(0.058, 0.1, M.shirt, 0, -0.08, 0));
    const el = pivot(sh, 0, -0.22, 0);
    el.add(cap(0.042, 0.15, M.skin, 0, -0.1, 0));
    const hand = pivot(el, 0, -0.23, 0); hand.add(mesh(new THREE.SphereGeometry(0.046, 12, 10), M.skin));
    return { sh, el, hand };
  };
  const R = arm(-1), Lf = arm(1); // Kabir faces +Z, so his right hand is on -X
  const leg = sx => {
    const hp = pivot(hips, sx * 0.085, 0, 0);
    hp.add(cap(0.072, 0.24, M.pants, 0, -0.19, 0));
    const kn = pivot(hp, 0, -0.38, 0);
    kn.add(cap(0.062, 0.24, M.pants, 0, -0.18, 0));
    const sh = mesh(new THREE.BoxGeometry(0.1, 0.07, 0.22), M.shoe, 0, -0.37, 0.04); kn.add(sh);
    return { hp, kn };
  };
  const LL = leg(1), RL = leg(-1);

  // props in the right hand
  const match = new THREE.Group(); R.hand.add(match); match.position.set(0, -0.02, 0.03);
  match.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 6), M.stick, 0, 0.04, 0));
  const flame = makeFlame(0.8); flame.position.y = 0.085; match.add(flame);
  const phone = new THREE.Group(); R.hand.add(phone); phone.position.set(0, -0.05, 0.02);
  phone.add(mesh(new THREE.BoxGeometry(0.07, 0.14, 0.01), M.phone)); { const sc = mesh(new THREE.PlaneGeometry(0.06, 0.12), M.screen, 0, 0, -0.006); sc.rotation.y = Math.PI; phone.add(sc) }
  const chalk = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 6), M.chalk, 0, -0.04, 0.03); chalk.rotation.x = 1.2; R.hand.add(chalk);
  // a small candle for when he sits and waits
  const candle = new THREE.Group(); root.add(candle); candle.position.set(0.45, 0, 0.35);
  candle.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), std(0xeee2c8, { emissive: 0xff7a2a, emissiveIntensity: 0.05 }), 0, 0.06, 0));
  const cFlame = makeFlame(1); cFlame.position.y = 0.125; candle.add(cFlame);
  // the one light that is his, plus the faint glow of his phone screen
  const pLight = new THREE.PointLight(0x9cc4ff, 0, 1.2, 2); root.add(pLight);
  const light = new THREE.PointLight(0xffa04a, 0, 5.5, 1.6); root.add(light);

  const lerp = (a, b, k) => a + (b - a) * k;
  const set = (g, x = 0, y = 0, z = 0, k = 1) => { g.rotation.x = lerp(g.rotation.x, x, k); g.rotation.y = lerp(g.rotation.y, y, k); g.rotation.z = lerp(g.rotation.z, z, k) };
  let ph = 0;
  const api = {
    group: root, light, pose: 'idle', speed: 0, glow: 1, shown: true, lit: true,
    // never hide the group itself: the light must stay in the scene or every material recompiles
    // lit: keep his flame's light on while the body is hidden (seen from far, only his light shows)
    show(v, lit = v) { api.shown = v; api.lit = lit; body.visible = v; if (!lit) candle.visible = false },
    setPose(p) { api.pose = p },
    update(dt, T) {
      const p = api.pose, k = 1 - Math.exp(-dt * 10), sp = api.speed;
      ph += dt * (p === 'run' ? 9.5 : p === 'walk' ? 6.2 : 0);
      const s = Math.sin(ph), c = Math.cos(ph);
      match.visible = p !== 'selfie' && p !== 'sit' && p !== 'shout' && p !== 'cheer';
      phone.visible = p === 'selfie'; chalk.visible = p === 'chalk'; candle.visible = (p === 'sit' || p === 'shout' || p === 'selfie') && api.lit;
      flame.visible = match.visible; cFlame.visible = candle.visible;
      body.position.y = 0; hips.position.y = 0.78; hips.rotation.y = 0; hips.rotation.z = 0; body.rotation.set(0, 0, 0); head.userData.mouth.scale.set(1, 1, 1);
      if (p === 'run' || p === 'walk') {
        // a proper stride: the leg swinging forward folds at the knee, the planted leg stays nearly straight,
        // two bounces per stride, hips and shoulders counter-twist, arms swing against the legs
        const run = p === 'run', a = run ? 0.75 : 0.42, kf = 1 - Math.exp(-dt * 18);
        const sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
        const knee = q => (run ? 1.5 : 0.75) * Math.max(0, Math.cos(q - 0.35)) ** 1.5 + 0.12; // most bend while the leg swings through
        set(LL.hp, -sL * a + (run ? -0.12 : 0), 0, 0.03, kf); set(RL.hp, -sR * a + (run ? -0.12 : 0), 0, -0.03, kf);
        set(LL.kn, knee(ph), 0, 0, kf); set(RL.kn, knee(ph + Math.PI), 0, 0, kf);
        hips.rotation.y = sL * 0.12; hips.rotation.z = Math.cos(ph * 2) * 0.03;
        set(torso, run ? 0.18 : 0.05, -sL * 0.16, 0, kf); set(head, run ? -0.14 : -0.04, sL * 0.12, 0, kf);
        set(Lf.sh, sR * a * 1.1 - 0.1, 0, 0.1, kf); set(Lf.el, run ? -1.35 : -0.45 - Math.max(0, -sR) * 0.3, 0, 0, kf);
        set(R.sh, -1.1 + Math.sin(ph * 2) * 0.05, 0, -0.14, kf); set(R.el, -0.7, 0, 0, kf); // match held up ahead, cupped steady
        body.position.y = (Math.abs(Math.cos(ph)) - 0.5) * (run ? 0.07 : 0.03);
        body.rotation.z = sL * 0.025;
      } else if (p === 'sit') {
        hips.position.y = 0.26;
        set(LL.hp, -1.75, 0, 0.12, k); set(RL.hp, -1.75, 0, -0.12, k); set(LL.kn, 2.3, 0, 0, k); set(RL.kn, 2.3, 0, 0, k);
        set(torso, 0.32 + Math.sin(T * 9) * 0.012, 0, 0, k); set(head, 0.18 + Math.sin(T * 0.7) * 0.06, Math.sin(T * 0.4) * 0.25, 0, k);
        set(Lf.sh, -1.05, 0, -0.35, k); set(Lf.el, -1.2, 0, 0, k); set(R.sh, -1.05, 0, 0.35, k); set(R.el, -1.2, 0, 0, k);
      } else if (p === 'shout') {
        set(LL.hp, 0.05, 0, 0.06, k); set(RL.hp, -0.1, 0, -0.06, k); set(LL.kn, 0.1, 0, 0, k); set(RL.kn, 0.15, 0, 0, k);
        set(torso, -0.08 + Math.sin(T * 3) * 0.04, 0, 0, k); set(head, -0.25 + Math.sin(T * 3) * 0.06, 0, 0, k);
        set(Lf.sh, -1.15, 0, -0.38, k); set(Lf.el, -2.4, 0, 0, k); set(R.sh, -1.15, 0, 0.38, k); set(R.el, -2.4, 0, 0, k);
        head.userData.mouth.scale.set(0.6, 3.5 + Math.sin(T * 6) * 1.2, 1);
      } else if (p === 'selfie') {
        set(LL.hp, 0, 0, 0.05, k); set(RL.hp, -0.05, 0, -0.05, k); set(LL.kn, 0.05, 0, 0, k); set(RL.kn, 0.1, 0, 0, k);
        set(torso, -0.05, 0.25, 0, k); set(head, -0.12, 0.35, 0.15 + Math.sin(T * 2) * 0.05, k);
        set(R.sh, -2.4, 0.3, -0.35, k); set(R.el, -0.35, 0, 0, k); set(Lf.sh, -0.2, 0, 0.25, k); set(Lf.el, -0.3, 0, 0, k);
        phone.rotation.set(-0.6, 0.4, 0);
        head.userData.mouth.scale.set(1.3, 1.6, 1);
      } else if (p === 'chalk') {
        set(LL.hp, -0.05, 0, 0.05, k); set(RL.hp, 0.05, 0, -0.05, k); set(LL.kn, 0.05, 0, 0, k); set(RL.kn, 0.05, 0, 0, k);
        set(torso, 0, -0.45, 0, k); set(head, -0.05, -0.3, 0, k);
        set(R.sh, -1.45 + Math.sin(T * 5) * 0.18, 0, -0.75 + Math.cos(T * 5) * 0.15, k); set(R.el, -0.3, 0, 0, k);
        set(Lf.sh, -1.2, 0, 0.1, k); set(Lf.el, -0.7, 0, 0, k);
        // the match moves to the other hand while he writes
      } else if (p === 'cheer') {
        const j = Math.max(0, Math.sin(T * 6)); body.position.y = j * 0.12;
        set(LL.hp, -j * 0.4, 0, 0.1, k); set(RL.hp, -j * 0.4, 0, -0.1, k); set(LL.kn, j * 0.8, 0, 0, k); set(RL.kn, j * 0.8, 0, 0, k);
        set(torso, -0.08, 0, 0, k); set(head, -0.3, 0, 0, k);
        set(Lf.sh, 0, 0, 2.6 + Math.sin(T * 12) * 0.2, k); set(Lf.el, -0.3, 0, 0, k); set(R.sh, 0, 0, -2.6 - Math.sin(T * 12) * 0.2, k); set(R.el, -0.3, 0, 0, k);
        head.userData.mouth.scale.set(1.4, 3, 1);
      } else { // idle / wave: breathing, glancing around, match up
        const w = p === 'wave';
        set(LL.hp, 0, 0, 0.04, k); set(RL.hp, 0, 0, -0.04, k); set(LL.kn, 0.04, 0, 0, k); set(RL.kn, 0.04, 0, 0, k);
        set(torso, Math.sin(T * 1.6) * 0.015, 0, 0, k); set(head, -0.05, Math.sin(T * 0.6) * 0.5, 0, k);
        set(R.sh, -1.1, 0, -0.15, k); set(R.el, -0.6, 0, 0, k);
        if (w) { set(Lf.sh, 0, 0, 2.5, k); set(Lf.el, 0, 0, Math.sin(T * 10) * 0.5, k) } else { set(Lf.sh, 0.05, 0, 0.1, k); set(Lf.el, -0.2, 0, 0, k) }
      }
      // his light follows whatever is burning
      const src = candle.visible ? cFlame : flame.visible ? flame : null;
      if (src) { src.getWorldPosition(light.position); root.worldToLocal(light.position); light.position.y += 0.05 }
      const fl = 0.85 + 0.15 * Math.sin(T * 23) * Math.sin(T * 7.3);
      pLight.intensity = phone.visible && api.shown ? 0.35 : 0; if (phone.visible) { phone.getWorldPosition(pLight.position); root.worldToLocal(pLight.position) }
      light.intensity = api.lit && src ? (candle.visible ? 1.4 : 1.1) * fl * api.glow : 0;
    },
  };
  return api;
}
