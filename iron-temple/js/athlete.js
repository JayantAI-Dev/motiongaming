// The athlete: a jointed body with lathe-turned limbs, gym clothes and skin, posed two ways:
//  - walk(): a walking/idle cycle driven by joint angles
//  - setPose(): exercise poses, where the hands and feet are placed on the bar, handles and floor
//    and two-bone IK bends the elbows and knees to reach them (so grips and stances look real).
// Built facing -z (the nose points -z), standing on y = 0.
import * as THREE from 'three';
import { soft } from './tex.js?v=1';

export const SKINS = ['#e0ac84', '#b47552', '#7a4a2e'];
export const KITS = [
  { id: 'black', name: 'Blackout', top: '#1d1f24', bottom: '#2b2e35', shoe: '#e9e9ea', accent: '#ff5a36' },
  { id: 'teal', name: 'Teal', top: '#13857d', bottom: '#1c2028', shoe: '#1c2028', accent: '#7ff0de' },
  { id: 'maroon', name: 'Maroon', top: '#7b1f2e', bottom: '#202227', shoe: '#f2f2f2', accent: '#ffcf4a', unlock: 6 },
  { id: 'grey', name: 'Heather', top: '#8d9199', bottom: '#1b1d22', shoe: '#ff5a36', accent: '#ff5a36', unlock: 12 },
  { id: 'gold', name: 'Champion', top: '#c9962e', bottom: '#15161a', shoe: '#15161a', accent: '#fff2c6', unlock: 24 },
];

let clothT = null;
function clothTex() {
  if (clothT) return clothT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) { g.fillStyle = y % 4 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; g.fillRect(0, y, 128, 1) }
  for (let x = 0; x < 128; x += 2) { g.fillStyle = x % 4 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(x, 0, 1, 128) }
  clothT = new THREE.CanvasTexture(c); clothT.wrapS = clothT.wrapT = THREE.RepeatWrapping; clothT.repeat.set(4, 4); return clothT;
}
const V2 = (r, y) => new THREE.Vector2(Math.max(0.0001, r), y);
function lathe(pts, seg = 14, down = true) {
  const p = pts.map(([r, y]) => V2(r, down ? -y : y));
  if (down) p.reverse();
  const g = new THREE.LatheGeometry(p, seg); g.computeVertexNormals(); return g;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- two-bone IK, shared scratch objects
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const t = new THREE.Vector3(), pl = new THREE.Vector3(), dir = new THREE.Vector3(), perp = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
const f = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), XA = new THREE.Vector3(1, 0, 0);
// j1 (shoulder/hip) and j2 (elbow/knee) hang along their local -Y. Tw: target, Pw: pole (where the elbow/knee points), world space.
function ik2(j1, j2, l1, l2, Tw, Pw) {
  _inv.copy(j1.parent.matrixWorld).invert();
  t.copy(Tw).applyMatrix4(_inv).sub(j1.position);
  pl.copy(Pw).applyMatrix4(_inv).sub(j1.position);
  let d = t.length(); if (d < 1e-5) return;
  dir.copy(t).divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  perp.copy(pl).addScaledVector(dir, -pl.dot(dir));
  if (perp.lengthSq() < 1e-8) perp.set(0, 0, -1).addScaledVector(dir, -dir.z);
  perp.normalize();
  u.copy(dir).multiplyScalar(cosA).addScaledVector(perp, sinA);
  f.copy(dir).multiplyScalar(d).addScaledVector(u, -l1).normalize();
  w.copy(perp).multiplyScalar(-1).addScaledVector(u, perp.dot(u)).normalize();
  Y.copy(u).negate(); Z.copy(w).negate(); X.crossVectors(Y, Z).normalize();
  _m.makeBasis(X, Y, Z); j1.quaternion.setFromRotationMatrix(_m);
  j2.quaternion.setFromAxisAngle(XA, Math.acos(clamp(f.dot(u), -1, 1)));
}

export function createAthlete(opts = {}) {
  const lite = !!opts.lite, fem = !!opts.female;
  const cloth = lite ? null : clothTex();
  const std = (c, r = 0.7, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: 0 }, extra));
  const kit = opts.kit || KITS[0];
  const mat = {
    skin: std(opts.skin || SKINS[1], 0.55),
    top: std(kit.top, 0.88, cloth ? { bumpMap: cloth, bumpScale: 0.5 } : {}),
    bottom: std(kit.bottom, 0.85, cloth ? { bumpMap: cloth, bumpScale: 0.5 } : {}),
    shoe: std(kit.shoe, 0.5), sole: std('#f0f0ee', 0.6), hair: std(opts.hair || '#15100c', 0.8),
    accent: std(kit.accent, 0.6), sock: std('#f4f4f4', 0.9), eye: std('#1a1210', 0.3), strap: std('#1a1a1c', 0.5),
  };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const cast = opts.cast !== false;
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = !lite; parent.add(o); return o };
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j };
  const S = lite ? 9 : 16;
  const pumpers = [];

  // ---------- pelvis & torso
  const pelvis = joint(body, 0, 0.96, 0);
  const hipsM = mesh(lathe([[0.12, -0.13], [0.165, -0.06], [0.175, 0.04], [0.16, 0.12], [0.11, 0.15]], S, false), mat.bottom, 0, -0.04, 0, pelvis);
  hipsM.scale.set(fem ? 1.16 : 1.08, 1, 0.8);
  const waistband = mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24), mat.accent, 0, 0.085, 0, pelvis); waistband.rotation.x = Math.PI / 2; waistband.scale.set(fem ? 1.08 : 1.02, 0.74, 1);
  const torso = joint(pelvis, 0, 0.08, 0);
  // chest: a gym tee (men) or a fitted tank (women); shoulders are broad and the waist narrow
  const chestPts = fem
    ? [[0.145, 0], [0.13, 0.09], [0.13, 0.19], [0.158, 0.29], [0.165, 0.37], [0.15, 0.45], [0.1, 0.5], [0.045, 0.52]]
    : [[0.148, 0], [0.142, 0.08], [0.158, 0.2], [0.188, 0.31], [0.196, 0.39], [0.178, 0.46], [0.115, 0.51], [0.05, 0.53]];
  const chest = mesh(lathe(chestPts, S + 6, false), mat.top, 0, 0, 0, torso);
  chest.scale.set(fem ? 1.1 : 1.2, 1, fem ? 0.8 : 0.74);
  if (!lite) {
    // pecs / bust and shoulder blades give the torso a real silhouette
    for (const s of [-1, 1]) {
      const pec = mesh(new THREE.SphereGeometry(fem ? 0.075 : 0.085, 14, 10), mat.top, s * 0.075, fem ? 0.3 : 0.335, fem ? -0.085 : -0.08, torso);
      pec.scale.set(1.05, fem ? 0.95 : 0.7, fem ? 0.8 : 0.55); pumpers.push([pec, 0.05]);
      const lat = mesh(new THREE.SphereGeometry(0.09, 12, 10), mat.top, s * 0.12, 0.3, 0.045, torso); lat.scale.set(0.9, 1.4, 0.55); pumpers.push([lat, 0.04]);
    }
    const stripe = mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16), mat.accent, 0, 0.515, 0, torso); stripe.rotation.x = Math.PI / 2;
  }
  mesh(lathe([[0.05, 0], [0.047, 0.06], [0.049, 0.11]], S, false), mat.skin, 0, 0.48, 0, torso);
  // traps
  if (!fem && !lite) { const tr = mesh(new THREE.SphereGeometry(0.11, 14, 10), mat.top, 0, 0.47, 0.02, torso); tr.scale.set(1.25, 0.42, 0.62) }
  // head
  const headJ = joint(torso, 0, 0.6, 0);
  const head = mesh(new THREE.SphereGeometry(0.104, 24, 18), mat.skin, 0, 0.06, 0, headJ); head.scale.set(0.9, 1.12, 1.0);
  const jaw = mesh(new THREE.SphereGeometry(0.08, 16, 12), mat.skin, 0, 0.0, -0.025, headJ); jaw.scale.set(fem ? 0.86 : 0.95, 0.85, 0.95);
  const hairG = new THREE.SphereGeometry(0.112, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  { const p = hairG.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.05 * Math.sin(p.getX(i) * 90) * Math.cos(p.getZ(i) * 80); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n) } hairG.computeVertexNormals() }
  const hair = mesh(hairG, mat.hair, 0, 0.085, 0.012, headJ); hair.rotation.x = 0.32; hair.scale.set(0.95, fem ? 1.08 : 1.0, fem ? 1.12 : 1.06);
  if (!fem && !lite) { const beard = mesh(new THREE.SphereGeometry(0.082, 14, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.4), mat.hair, 0, 0.02, -0.022, headJ); beard.scale.set(0.98, 0.95, 1.0); beard.material = std(opts.hair || '#15100c', 0.95, { transparent: true, opacity: 0.55 }) }
  let tail = null;
  if (fem) {
    const tJ = joint(headJ, 0, 0.14, 0.095);
    mesh(new THREE.TorusGeometry(0.024, 0.01, 6, 12), mat.accent, 0, 0, 0, tJ).rotation.x = 0.4;
    const t1 = joint(tJ, 0, 0, 0.01);
    mesh(new THREE.CapsuleGeometry(0.038, 0.13, 4, 10), mat.hair, 0, -0.08, 0.02, t1).rotation.x = 0.25;
    const t2 = joint(t1, 0, -0.17, 0.04);
    mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 10), mat.hair, 0, -0.07, 0, t2).scale.set(1, 1, 0.8);
    tail = { t1, t2 };
  }
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.024, 10, 8), mat.skin, s * 0.094, 0.05, 0.008, headJ); ear.scale.set(0.5, 1, 0.8);
    if (!lite) { mesh(new THREE.SphereGeometry(0.011, 8, 6), mat.eye, s * 0.036, 0.065, -0.093, headJ); const br = mesh(new THREE.BoxGeometry(0.032, 0.008, 0.01), mat.hair, s * 0.037, 0.09, -0.095, headJ); br.rotation.z = -s * 0.15 }
  }
  if (!lite) { const nose = mesh(new THREE.ConeGeometry(0.014, 0.04, 8), mat.skin, 0, 0.04, -0.105, headJ); nose.rotation.x = -Math.PI / 2 - 0.3 }
  let earbuds = null;
  if (!lite) { earbuds = new THREE.Group(); headJ.add(earbuds); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), std('#f4f4f4', 0.3)); b.position.set(s * 0.1, 0.05, -0.005); earbuds.add(b) } }

  // ---------- arms (upper arm 0.285, forearm+fist 0.285)
  const L1 = 0.285, L2 = 0.285;
  const arm = s => {
    const sh = joint(torso, s * (fem ? 0.19 : 0.215), 0.43, 0);
    const r = fem ? 0.9 : 1.08;
    const delt = mesh(new THREE.SphereGeometry(0.066 * r, 14, 10), fem ? mat.skin : mat.top, 0, -0.012, 0, sh); delt.scale.set(1, 1.05, 1); pumpers.push([delt, 0.06]);
    // short sleeve on the tee (men); tank top for women
    if (!fem) { mesh(lathe([[0.071 * r, -0.02], [0.07 * r, 0.05], [0.064 * r, 0.12], [0.058 * r, 0.135]], S), mat.top, 0, 0, 0, sh) }
    const bi = mesh(lathe([[0.052 * r, 0.06], [0.054 * r, 0.12], [0.047 * r, 0.2], [0.038, 0.27], [0.036, 0.29]], S), mat.skin, 0, 0, 0, sh); pumpers.push([bi, 0.08]);
    const el = joint(sh, 0, -L1, 0);
    mesh(new THREE.SphereGeometry(0.038, 10, 8), mat.skin, 0, 0, 0, el);
    mesh(lathe([[0.041, 0], [0.045 * r, 0.06], [0.034, 0.18], [0.028, 0.24]], S), mat.skin, 0, 0, 0, el);
    // wrist strap (lifting wraps)
    if (!lite) mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.045, 12), mat.strap, 0, -0.215, 0, el);
    const wr = joint(el, 0, -0.25, 0);
    const fist = mesh(new THREE.SphereGeometry(0.042, 12, 10), mat.skin, 0, -0.035, -0.005, wr); fist.scale.set(0.85, 1.15, 1.05);
    if (!lite) { const th = mesh(new THREE.CapsuleGeometry(0.013, 0.03, 3, 6), mat.skin, -s * 0.025, -0.02, -0.03, wr); th.rotation.set(0.6, 0, -s * 0.4) }
    // a dumbbell that lives in the hand (shown for dumbbell lifts)
    const db = new THREE.Group(); db.position.set(0, -0.035, 0); db.visible = false; wr.add(db);
    return { sh, el, wr, db };
  };
  const leg = s => {
    const hip = joint(pelvis, s * (fem ? 0.098 : 0.094), -0.06, 0);
    // joggers/leggings to mid-calf for women, gym shorts for men
    mesh(lathe([[0.1, -0.02], [0.098, 0.08], [0.092, 0.22], fem ? [0.072, 0.34] : [0.088, 0.3]], S), mat.bottom, 0, 0, 0, hip);
    const th = mesh(lathe([[0.088, 0.12], [0.084, 0.2], [0.07, 0.34], [0.056, 0.43]], S), fem ? mat.bottom : mat.skin, 0, 0, 0, hip); pumpers.push([th, 0.05]);
    const kn = joint(hip, 0, -0.44, 0);
    mesh(new THREE.SphereGeometry(0.053, 10, 8), fem ? mat.bottom : mat.skin, 0, 0, -0.005, kn);
    mesh(lathe([[0.05, 0], [0.062, 0.1], [0.056, 0.17], [0.042, 0.28], [0.034, 0.34]], S), fem ? mat.bottom : mat.skin, 0, 0, 0, kn);
    mesh(lathe([[0.036, 0.32], [0.037, 0.42]], S), mat.sock, 0, 0, 0, kn);
    const an = joint(kn, 0, -0.43, 0);
    const shoe = mesh(new THREE.CapsuleGeometry(0.052, 0.15, 5, 12), mat.shoe, 0, -0.025, -0.05, an); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.12, 1, 0.82);
    const sole = mesh(new THREE.CapsuleGeometry(0.056, 0.17, 3, 12), mat.sole, 0, -0.06, -0.05, an); sole.rotation.x = Math.PI / 2; sole.scale.set(1.15, 1, 0.28);
    if (!lite) { const sw = mesh(new THREE.BoxGeometry(0.004, 0.03, 0.09), mat.accent, s * 0.058, -0.03, -0.05, an); sw.rotation.x = 0.2 }
    return { hip, knee: kn, ankle: an };
  };
  const A = { L: arm(-1), R: arm(1) }, G = { L: leg(-1), R: leg(1) };
  const LL1 = 0.44, LL2 = 0.43;

  const bottle = new THREE.Group(); bottle.visible = false; A.R.wr.add(bottle);
  { const pl = new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.3, metalness: 0.6 }), capM = std(kit.accent, 0.4);
    mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.2, 14), pl, 0, 0, 0, bottle); mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.03, 14), pl, 0, 0.115, 0, bottle); mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.03, 12), capM, 0, 0.14, 0, bottle);
    bottle.position.set(0, -0.05, -0.02); bottle.rotation.x = -1.2 }
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.02), std('#e9e4da', 0.95)); towel.position.set(0, -0.1, -0.01); towel.visible = false; A.L.wr.add(towel);

  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: soft('rgba(0,0,0,0.55)'), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; root.add(blob);

  // ---------- walk / idle cycle
  let ph = Math.random() * 6;
  function walk(o) {
    const dt = o.dt, sp = o.speed || 0, wk = Math.min(1, sp / 1.4), run = clamp((sp - 1.9) / 1.8, 0, 1);
    ph += dt * (sp < 0.05 ? 0 : (run > 0 ? lerp(0.9 + sp * 0.55, 1.25 + sp * 0.12, run) : 0.9 + sp * 0.55)) * Math.PI * 2;
    const now = performance.now() / 1000, br = Math.sin(now * (2.0 + 2.5 * (o.tired || 0)));
    body.position.set(0, Math.abs(Math.sin(ph)) * (0.03 + 0.05 * run) * wk + br * 0.004 - run * 0.03, 0); body.rotation.set(0, 0, 0);
    pelvis.position.set(0, 0.96, 0); pelvis.rotation.set(0, -Math.sin(ph) * 0.1 * wk, Math.cos(ph * 2) * 0.02 * wk);
    torso.rotation.set(-0.02 - run * 0.12 + br * 0.015 + (o.tired || 0) * 0.08, Math.sin(ph) * 0.12 * wk, 0);
    headJ.rotation.set(0.04 - (o.look || 0), -Math.sin(ph) * 0.08 * wk + (o.turn || 0), 0);
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const p = ph + (sg > 0 ? 0 : Math.PI), s = Math.sin(p), c = Math.cos(p);
      G[k].hip.rotation.set((s * (0.42 + 0.3 * run) + 0.1 * run) * wk, 0, (k === 'L' ? -1 : 1) * 0.03);
      G[k].knee.rotation.set(-(0.06 + Math.pow(Math.max(0, c), 1.6) * (0.7 + 1.1 * run) + 0.1 * run) * wk, 0, 0);
      G[k].ankle.rotation.set((0.2 * Math.max(0, c) - 0.1 * Math.max(0, -s)) * wk, 0, 0);
      A[k].sh.rotation.set(-s * (0.32 + 0.35 * run) * wk + 0.06, 0, (k === 'L' ? -1 : 1) * (0.1 + 0.03 * br));
      A[k].el.rotation.set(0.25 + 0.3 * wk + 1.0 * run, 0, 0); A[k].wr.rotation.set(0.1, 0, 0);
    }
    if (o.drink) {
      const sip = 0.5 + 0.5 * Math.sin(now * 1.3);
      A.R.sh.rotation.set(0.75 + sip * 0.45, 0, -0.2); A.R.el.rotation.set(2.1 + sip * 0.2, 0, 0); A.R.wr.rotation.set(0.4, 0, 0);
      A.L.sh.rotation.set(-0.15, 0, -0.55); A.L.el.rotation.set(1.7, 0, 0);
      headJ.rotation.x = -0.25 - 0.2 * sip;
    } else if (o.hands === 'hips') {
      for (const [k, sg] of [['L', -1], ['R', 1]]) { A[k].sh.rotation.set(-0.1, 0, sg * 0.62); A[k].el.rotation.set(1.6, 0, 0); A[k].wr.rotation.set(0, 0, 0) }
    } else if (o.hands === 'stretch') {
      const k = Math.sin(now * 0.8) > 0 ? 'L' : 'R', o2 = k === 'L' ? 'R' : 'L', sg = k === 'L' ? -1 : 1;
      A[k].sh.rotation.set(1.4, 0, -sg * 1.2); A[k].el.rotation.set(0.1, 0, 0);
      A[o2].sh.rotation.set(1.2, 0, sg * 0.5); A[o2].el.rotation.set(1.2, 0, 0);
    }
    bottle.visible = !!o.drink; towel.visible = false;
    if (tail) { tail.t1.rotation.set(0.35 + Math.sin(ph * 2) * 0.08 * wk, 0, Math.sin(ph) * 0.15 * wk); tail.t2.rotation.set(0.15, 0, 0) }
    blob.position.set(0, 0.012, 0); blob.scale.set(1, 1, 1);
  }

  // ---------- exercise pose: targets in the athlete's own space (root local)
  const vT = new THREE.Vector3(), vP = new THREE.Vector3(), qW = new THREE.Quaternion(), qK = new THREE.Quaternion(), eu = new THREE.Euler();
  const toW = (a, out) => root.localToWorld(out.set(a[0], a[1], a[2]));
  const vTP = new THREE.Vector3();
  // a point given in the torso's own space, returned in the athlete's space (for hands that follow the body)
  const tp = (x, y, z) => root.worldToLocal(torso.localToWorld(vTP.set(x, y, z))).toArray();
  const vH = new THREE.Vector3();
  // where a hand actually is (fist centre), world space
  function handW(k, out = vH) { return A[k].wr.localToWorld(out.set(0, -0.035, 0)) }
  function setPose(P) {
    body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
    pelvis.position.fromArray(P.pelvis || [0, 0.96, 0]);
    const pr = P.pelvisRot || [0, 0, 0]; pelvis.rotation.set(pr[0], pr[1], pr[2], 'YXZ');
    const tr = P.torso || [0, 0, 0]; torso.rotation.set(tr[0], tr[1], tr[2]);
    const hr = P.head || [0, 0, 0]; headJ.rotation.set(hr[0], hr[1], hr[2]);
    root.updateMatrixWorld(true);
    const hands = P.handsFn ? P.handsFn(tp) : P.hands;
    for (const k of ['L', 'R']) {
      const s = k === 'L' ? -1 : 1;
      if (hands && hands[k]) {
        const ep = (P.epole && P.epole[k]) || [s * 0.6, 0.6, 0.4];
        ik2(A[k].sh, A[k].el, L1, L2, toW(hands[k], vT), toW(ep, vP));
        const wr = P.wrist && P.wrist[k]; A[k].wr.rotation.set(wr ? wr[0] : 0, wr ? wr[1] : 0, wr ? wr[2] : 0);
      } else if (P.armRot && P.armRot[k]) {
        const a = P.armRot[k]; A[k].sh.rotation.set(a[0], a[1], a[2]); A[k].el.rotation.set(a[3] || 0, 0, 0); A[k].wr.rotation.set(0, 0, 0);
      }
      if (P.feet && P.feet[k]) {
        const kp = (P.kpole && P.kpole[k]) || [s * 0.15, 0.6, -1.2];
        ik2(G[k].hip, G[k].knee, LL1, LL2, toW(P.feet[k], vT), toW(kp, vP));
        // keep the foot flat and pointing where asked, whatever the shin does
        G[k].hip.updateMatrixWorld(true);
        G[k].knee.getWorldQuaternion(qK).invert();
        const fr = (P.footRot && P.footRot[k]) || [0, s * -0.12, 0];
        root.getWorldQuaternion(qW).multiply(_q2.setFromEuler(eu.set(fr[0], fr[1], fr[2])));
        G[k].ankle.quaternion.copy(qK.multiply(qW));
      }
    }
    for (const k of ['L', 'R']) { A[k].db.visible = !!(P.db && P.db[k]); A[k].db.rotation.set(0, P.dbYaw || 0, 0) }
    bottle.visible = false; towel.visible = false;
    if (tail) { tail.t1.rotation.set(0.3, 0, 0); tail.t2.rotation.set(0.1, 0, 0) }
    const bp = P.blob || [0, 0]; blob.position.set(bp[0], 0.012, bp[1]); blob.scale.set(P.blobS || 1, P.blobS || 1, (P.blobS || 1) * (P.blobZ || 1));
  }

  // muscle pump (0..1) swells the worked muscles a touch; sweat makes the skin shine
  const base = pumpers.map(([m]) => m.scale.clone());
  function setPump(v) { pumpers.forEach(([m, k], i) => m.scale.copy(base[i]).multiplyScalar(1 + v * k)) }
  function setSweat(v) { mat.skin.roughness = lerp(0.55, 0.28, clamp(v, 0, 1)); mat.skin.metalness = 0.0 }
  function setKit(k) { mat.top.color.set(k.top); mat.bottom.color.set(k.bottom); mat.shoe.color.set(k.shoe); mat.accent.color.set(k.accent) }
  function setDumbbell(builder) { for (const k of ['L', 'R']) { A[k].db.clear(); if (builder) A[k].db.add(builder()) } }

  return { root, body, walk, setPose, handW, tp, setPump, setSweat, setKit, setDumbbell, mat, J: { pelvis, torso, headJ, A, G }, fem, earbuds };
}
