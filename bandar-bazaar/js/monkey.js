// Maharaja Moti's gang: macaques built from soft shapes with a painted fur texture, and Moti
// himself, a big grey langur in a saffron safa and a pearl necklace. Each monkey has a tiny rig
// (body, head, two arms, two legs, a tail) and a few moods: sit, throw, laugh, shoo, hang.
import * as THREE from 'three';
import { canvasTex, rng } from './scene.js?v=2';

const furTex = (base, dark, light, seed) => canvasTex(256, 256, (g, w, h) => {
  const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    g.strokeStyle = R() < 0.5 ? dark : light; g.globalAlpha = 0.25 + R() * 0.35; g.lineWidth = 0.8 + R();
    const x = R() * w, y = R() * h, a = Math.PI / 2 + (R() - 0.5) * 0.7, l = 4 + R() * 8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
});

const KINDS = {
  macaque: { fur: ['#9a6a42', '#5a3a22', '#d8a874'], face: '#e8a08a', belly: '#d9b088', size: 1 },
  langur: { fur: ['#b8b4ac', '#6a6660', '#f2efe8'], face: '#1e1a1c', belly: '#ece8de', size: 1.7 },
};
const mats = {};
function M(kind) {
  if (mats[kind]) return mats[kind];
  const K = KINDS[kind];
  return (mats[kind] = {
    fur: new THREE.MeshStandardMaterial({ map: furTex(K.fur[0], K.fur[1], K.fur[2], kind.length * 7), roughness: 0.92 }),
    belly: new THREE.MeshStandardMaterial({ map: furTex(K.belly, K.fur[0], '#ffffff', 5), roughness: 0.95 }),
    face: new THREE.MeshPhysicalMaterial({ color: K.face, roughness: 0.55, clearcoat: 0.25 }),
    eyeW: new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: 0.2, clearcoat: 1 }),
    eyeB: new THREE.MeshPhysicalMaterial({ color: '#2a1a0e', roughness: 0.1, clearcoat: 1 }),
    mouth: new THREE.MeshStandardMaterial({ color: '#5a1a1a', roughness: 0.6 }),
  });
}
const ell = (rx, ry, rz, seg = 20) => { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.scale(rx, ry, rz); return g };
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12);

export function makeMonkey(kind = 'macaque', boss = false) {
  const K = KINDS[kind], m = M(kind);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const torso = new THREE.Mesh(ell(0.42, 0.5, 0.36), m.fur); torso.position.y = 0.5; body.add(torso);
  const belly = new THREE.Mesh(ell(0.3, 0.38, 0.2), m.belly); belly.position.set(0, 0.46, 0.2); body.add(belly);
  // head
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.04); body.add(head);
  head.add(new THREE.Mesh(ell(0.36, 0.34, 0.33), m.fur));
  if (kind === 'langur') { const ruff = new THREE.Mesh(ell(0.46, 0.4, 0.3), m.belly); ruff.position.set(0, -0.02, -0.05); head.add(ruff) }
  const face = new THREE.Mesh(ell(0.25, 0.24, 0.14), m.face); face.position.set(0, -0.03, 0.24); head.add(face);
  const muzzle = new THREE.Mesh(ell(0.15, 0.1, 0.1), m.face); muzzle.position.set(0, -0.13, 0.33); head.add(muzzle);
  const mouth = new THREE.Mesh(ell(0.07, 0.025, 0.03), m.mouth); mouth.position.set(0, -0.17, 0.42); head.add(mouth);
  const eyes = [];
  for (const s of [-1, 1]) {
    const ew = new THREE.Mesh(ell(0.065, 0.07, 0.04, 14), m.eyeW); ew.position.set(s * 0.09, 0.03, 0.35); head.add(ew);
    const eb = new THREE.Mesh(ell(0.038, 0.042, 0.03, 12), m.eyeB); eb.position.set(s * 0.09, 0.03, 0.385); head.add(eb); eyes.push(eb);
    const ear = new THREE.Mesh(ell(0.1, 0.12, 0.05, 14), m.face); ear.position.set(s * 0.35, 0.02, 0); ear.rotation.y = s * 0.5; head.add(ear);
    const brow = new THREE.Mesh(ell(0.08, 0.025, 0.03, 10), kind === 'langur' ? m.belly : m.fur); brow.position.set(s * 0.09, 0.12, 0.34); brow.rotation.z = -s * 0.2; head.add(brow);
  }
  // arms (pivot at the shoulder) and legs
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.38, 0.82, 0.04); body.add(a);
    const up = new THREE.Mesh(capsule(0.09, 0.42), m.fur); up.position.y = -0.27; a.add(up);
    const hand = new THREE.Mesh(ell(0.09, 0.08, 0.07, 12), m.face); hand.position.y = -0.56; a.add(hand);
    a.rotation.z = s * 0.25; arms.push({ g: a, hand, s });
    const l = new THREE.Group(); l.position.set(s * 0.22, 0.18, 0.12); body.add(l);
    const th = new THREE.Mesh(capsule(0.1, 0.26), m.fur); th.rotation.x = -1.3; th.position.set(0, 0, 0.16); l.add(th);
    const foot = new THREE.Mesh(ell(0.1, 0.06, 0.14, 12), m.face); foot.position.set(0, -0.08, 0.36); l.add(foot);
    legs.push(l);
  }
  // tail
  const tailPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; tailPts.push(new THREE.Vector3(Math.sin(t * 2.4) * 0.4, 0.2 + t * 0.6 - Math.sin(t * 3) * 0.2, -0.3 - t * 0.35)) }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts), 24, 0.045, 8), m.fur); body.add(tail);
  // Moti's safa (turban) and pearls
  if (boss) {
    const safaM = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.6, emissive: '#5a1a00', emissiveIntensity: 0.15 });
    const safa = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 12, 24), safaM); safa.rotation.x = Math.PI / 2; safa.position.set(0, 0.22, -0.02); head.add(safa);
    const top = new THREE.Mesh(ell(0.3, 0.18, 0.3), safaM); top.position.set(0, 0.3, -0.02); head.add(top);
    const tail2 = new THREE.Mesh(capsule(0.05, 0.4), safaM); tail2.position.set(0.18, 0.05, -0.3); tail2.rotation.z = 0.5; head.add(tail2);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshPhysicalMaterial({ color: '#1ad07a', roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: '#0a6a3a', emissiveIntensity: 0.6 }));
    jewel.position.set(0, 0.26, 0.3); head.add(jewel);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.3, 6), new THREE.MeshStandardMaterial({ color: '#fff6e0', roughness: 0.8 })); plume.position.set(0.05, 0.48, 0.18); plume.rotation.z = -0.3; head.add(plume);
    const pearlM = new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: 0.15, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color('#ffd0e0') });
    const pg = new THREE.SphereGeometry(0.035, 10, 8);
    for (let i = 0; i < 16; i++) { const a = Math.PI * (0.08 + 0.84 * i / 15); const p = new THREE.Mesh(pg, pearlM); p.position.set(Math.cos(a) * 0.3, 0.9 - Math.sin(a) * 0.12, 0.04 + Math.sin(a) * 0.3); body.add(p) }
  }
  const sz = K.size; root.scale.setScalar(sz * 0.62);
  root.traverse(o => { if (o.isMesh) { o.castShadow = true } });

  const st = { mood: 'sit', t: 0, look: new THREE.Vector3(), throwT: -1, laughT: -1, shooT: -1, blink: 2 };
  return {
    root, head, arms, st, boss, kind,
    hand(s = 1) { const a = arms[s > 0 ? 1 : 0]; return a.hand.getWorldPosition(new THREE.Vector3()) },
    throwAnim() { st.throwT = 0 },
    laugh() { st.laughT = 0 },
    shoo() { st.shooT = 0 },
    update(dt, look) {
      st.t += dt; const t = st.t;
      if (look) st.look.lerp(look, 0.1);
      // head follows the knife
      const lp = root.worldToLocal(st.look.clone());
      head.rotation.y = THREE.MathUtils.clamp(Math.atan2(lp.x, 3), -0.6, 0.6); head.rotation.x = THREE.MathUtils.clamp(-(lp.y - 1.1) * 0.08, -0.4, 0.4);
      // breathing, tail sway
      body.position.y = Math.sin(t * 2.2) * 0.02; body.rotation.z = Math.sin(t * 1.3) * 0.03;
      tail.rotation.y = Math.sin(t * 1.7) * 0.3;
      // blink
      st.blink -= dt; const bl = st.blink < 0.12 ? 0.1 : 1; if (st.blink < 0) st.blink = 2 + Math.random() * 3;
      eyes.forEach(e => e.scale.y = bl);
      let aL = -0.25, aR = 0.25, aLx = 0, aRx = 0;
      if (st.throwT >= 0) {
        st.throwT += dt; const k = st.throwT;
        if (k < 0.22) { aRx = -2.6 * (k / 0.22); aR = 0.4 } else if (k < 0.4) { aRx = -2.6 + 4.2 * ((k - 0.22) / 0.18); aR = 0.2 } else if (k < 0.7) aRx = 1.6 * (1 - (k - 0.4) / 0.3); else st.throwT = -1;
        body.rotation.x = Math.sin(Math.min(1, k / 0.6) * Math.PI) * 0.25;
      }
      if (st.laughT >= 0) {
        st.laughT += dt; const k = st.laughT; if (k > 1.4) st.laughT = -1;
        body.position.y += Math.abs(Math.sin(k * 14)) * 0.12; aL = -1.2 - Math.sin(k * 20) * 0.4; aR = 1.2 + Math.sin(k * 20) * 0.4; mouth.scale.set(1.3, 3, 1);
      } else mouth.scale.set(1, 1, 1);
      if (st.shooT >= 0) {
        st.shooT += dt; const k = st.shooT; if (k > 0.9) st.shooT = -1;
        aL = -2.6; aR = 2.6; body.position.y += Math.sin(Math.min(1, k / 0.5) * Math.PI) * 0.5; eyes.forEach(e => e.scale.setScalar(1.35)); mouth.scale.set(1.2, 4, 1);
      } else eyes.forEach(e => { e.scale.x = e.scale.z = 1 });
      if (st.mood === 'hang') { aL = Math.PI - 0.3 + Math.sin(t * 3) * 0.2; aR = -Math.PI + 0.3 - Math.sin(t * 3) * 0.2; aLx = 0; aRx = 0 }
      arms[0].g.rotation.z = THREE.MathUtils.lerp(arms[0].g.rotation.z, aL, 0.3); arms[1].g.rotation.z = THREE.MathUtils.lerp(arms[1].g.rotation.z, aR, 0.3);
      arms[0].g.rotation.x = THREE.MathUtils.lerp(arms[0].g.rotation.x, aLx, 0.35); arms[1].g.rotation.x = THREE.MathUtils.lerp(arms[1].g.rotation.x, aRx, 0.35);
    },
  };
}
