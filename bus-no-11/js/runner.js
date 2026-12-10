// The runner: a jointed athlete built from rounded shapes, with run, walk, jump, duck and stumble poses.
// Built facing -z; the camera sits behind (+z).
import * as THREE from 'three';
import { soft } from './tex.js';

export const OUTFITS = [
  { id: 'mint', name: 'Mint', shirt: '#22b07d', shorts: '#1f2a3a', band: '#f2f2f2', sole: '#22b07d' },
  { id: 'cobalt', name: 'Cobalt', shirt: '#2f6fe0', shorts: '#1b1f2a', band: '#ffd23f', sole: '#ffd23f', unlock: 3 },
  { id: 'cherry', name: 'Cherry', shirt: '#e2304a', shorts: '#26262b', band: '#ffffff', sole: '#e2304a', unlock: 5 },
  { id: 'kesari', name: 'Kesari', shirt: '#f4a23a', shorts: '#f5f1e6', band: '#2a8f4a', sole: '#2a8f4a', unlock: 8 },
  { id: 'night', name: 'Night Owl', shirt: '#2b2d42', shorts: '#8d99ae', band: '#7cf0a8', sole: '#7cf0a8', unlock: 12 },
];

export function createRunner(Q) {
  const std = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const mat = {
    skin: std('#b97a55', 0.55), shirt: std('#22b07d', 0.8), shorts: std('#1f2a3a', 0.85), shoe: std('#f4f4f2', 0.5),
    sole: std('#22b07d', 0.6), hair: std('#17110d', 0.9), band: std('#f2f2f2', 0.7), sock: std('#ffffff', 0.9), watch: std('#111', 0.4),
  };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const parts = [];
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); parts.push(o); return o };
  const cap = (r, l, seg = 10) => new THREE.CapsuleGeometry(r, l, 4, seg);
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j };

  // hips & torso
  const hips = joint(body, 0, 0.98, 0);
  const sh = mesh(cap(0.16, 0.1), mat.shorts, 0, -0.02, 0, hips); sh.scale.set(1.12, 1, 0.82);
  const torso = joint(hips, 0, 0.06, 0);
  const chest = mesh(cap(0.165, 0.34), mat.shirt, 0, 0.26, 0, torso); chest.scale.set(1.2, 1, 0.78);
  // number bib on the back
  const bibT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#111'; g.font = '900 64px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('11', 64, 52); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
  const bib = mesh(new THREE.PlaneGeometry(0.2, 0.15), new THREE.MeshStandardMaterial({ map: bibT, roughness: 0.8 }), 0, 0.27, 0.132, torso);
  bib.castShadow = false;
  const neck = mesh(cap(0.05, 0.06), mat.skin, 0, 0.5, 0, torso);
  const headJ = joint(torso, 0, 0.58, 0);
  const head = mesh(new THREE.SphereGeometry(0.115, 20, 14), mat.skin, 0, 0.08, 0, headJ); head.scale.set(0.95, 1.1, 1);
  const hair = mesh(new THREE.SphereGeometry(0.122, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mat.hair, 0, 0.1, 0.012, headJ); hair.rotation.x = 0.35; hair.scale.set(1, 1.05, 1.05);
  const band = mesh(new THREE.TorusGeometry(0.117, 0.018, 6, 24), mat.band, 0, 0.12, 0, headJ); band.rotation.x = Math.PI / 2 + 0.12;
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.025, 8, 6), mat.skin, s * 0.11, 0.07, 0.01, headJ);
  const nose = mesh(new THREE.SphereGeometry(0.02, 8, 6), mat.skin, 0, 0.06, -0.11, headJ);

  // arms
  const arm = s => {
    const shJ = joint(torso, s * 0.24, 0.44, 0);
    const sleeve = mesh(cap(0.062, 0.1), mat.shirt, 0, -0.05, 0, shJ);
    mesh(cap(0.048, 0.2), mat.skin, 0, -0.14, 0, shJ);
    const el = joint(shJ, 0, -0.27, 0);
    mesh(cap(0.043, 0.19), mat.skin, 0, -0.12, 0, el);
    if (s < 0) mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 10), mat.watch, 0, -0.2, 0, el);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), mat.skin, 0, -0.27, 0, el);
    return { sh: shJ, el };
  };
  const leg = s => {
    const hJ = joint(hips, s * 0.1, -0.04, 0);
    mesh(cap(0.088, 0.12), mat.shorts, 0, -0.08, 0, hJ);
    mesh(cap(0.074, 0.28), mat.skin, 0, -0.22, 0, hJ);
    const kn = joint(hJ, 0, -0.43, 0);
    mesh(cap(0.06, 0.3), mat.skin, 0, -0.2, 0, kn);
    mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.07, 10), mat.sock, 0, -0.36, 0, kn);
    const an = joint(kn, 0, -0.42, 0);
    const shoe = mesh(cap(0.058, 0.13, 10), mat.shoe, 0, -0.02, -0.05, an); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.15, 1, 0.85);
    const sole = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.27), mat.sole, 0, -0.07, -0.05, an);
    return { hip: hJ, knee: kn, ankle: an };
  };
  const A = { L: arm(-1), R: arm(1) }, G = { L: leg(-1), R: leg(1) };

  // soft contact shadow so the runner sits on the road even without shadow maps
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: soft('rgba(0,0,0,0.55)'), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; root.add(blob);

  // shield bubble
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), new THREE.MeshBasicMaterial({ color: '#7cf0d0', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
  shield.position.y = 1; shield.visible = false; root.add(shield);

  const lerp = (a, b, t) => a + (b - a) * t;
  let ph = 0, duckW = 0, airW = 0, flash = 0;
  function pose(o) {
    // o: {speed (m/s), y (jump height), air (bool), duck (bool), dt, lean (-1..1), stumble (0..1)}
    const dt = o.dt;
    const run = Math.min(1, o.speed / 9), walk = Math.min(1, o.speed / 3);
    const cad = o.speed < 0.3 ? 0 : (o.speed < 5 ? 1.6 + o.speed * 0.28 : 2.6 + (o.speed - 5) * 0.06); // strides per second (both legs)
    ph += dt * cad * Math.PI;
    airW = lerp(airW, o.air ? 1 : 0, 1 - Math.exp(-dt * 14));
    duckW = lerp(duckW, o.duck ? 1 : 0, 1 - Math.exp(-dt * 16));
    const s = Math.sin(ph), c = Math.cos(ph);
    const amp = walk * (0.55 + 0.45 * run);
    // legs
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const ss = s * sg, cc = c * sg;
      let hip = ss * (0.5 + 0.45 * run) * amp;
      let knee = -(0.12 + Math.max(0, -cc) * (0.5 + 1.1 * run)) * amp - (1 - walk) * 0.02;
      let ank = 0.2 * amp * Math.max(0, cc);
      // jump tuck
      hip = lerp(hip, sg > 0 ? 1.0 : 0.25, airW); knee = lerp(knee, sg > 0 ? -1.5 : -1.0, airW);
      // duck: deep crouch
      hip = lerp(hip, 1.25 + ss * 0.25, duckW); knee = lerp(knee, -2.05, duckW); ank = lerp(ank, 0.6, duckW);
      G[k].hip.rotation.x = hip; G[k].knee.rotation.x = knee; G[k].ankle.rotation.x = ank;
      let arm = -ss * (0.25 + 0.6 * run) * amp;
      arm = lerp(arm, 2.4 - sg * 0.3, airW * 0.85); arm = lerp(arm, 0.5 - ss * 0.3, duckW);
      A[k].sh.rotation.x = arm; A[k].sh.rotation.z = (k === 'L' ? -1 : 1) * (0.1 + airW * 0.3);
      A[k].el.rotation.x = lerp(0.35, 1.45, walk * (0.4 + 0.6 * run));
    }
    // body
    const bob = Math.abs(s) * 0.06 * amp;
    body.position.y = bob + lerp(0, -0.48, duckW) + Math.sin(performance.now() / 600) * 0.006 * (1 - walk);
    torso.rotation.x = -0.08 - 0.16 * run + lerp(0, -0.55, duckW) + airW * -0.15 + (o.stumble || 0) * Math.sin(performance.now() / 60) * 0.25;
    torso.rotation.y = s * 0.12 * amp;
    hips.rotation.y = -s * 0.08 * amp;
    headJ.rotation.x = 0.12 + 0.1 * run - lerp(0, -0.45, duckW);
    body.rotation.z = lerp(body.rotation.z, -(o.lean || 0) * 0.28, 1 - Math.exp(-dt * 12));
    root.position.y = o.y;
    blob.position.y = 0.02 - o.y; const bs = 1 - Math.min(0.6, o.y / 3); blob.scale.set(bs, bs, bs); blob.material.opacity = bs;
    // hit flash
    flash = Math.max(0, flash - dt);
    body.visible = !(flash > 0 && Math.floor(flash * 16) % 2 === 0);
    return ph;
  }
  function setOutfit(o) {
    mat.shirt.color.set(o.shirt); mat.shorts.color.set(o.shorts); mat.band.color.set(o.band); mat.sole.color.set(o.sole);
  }
  return {
    root, pose, setOutfit, shield,
    blink(t) { flash = t },
    phase: () => ph,
    // feet strike the ground twice per cycle
  };
}
