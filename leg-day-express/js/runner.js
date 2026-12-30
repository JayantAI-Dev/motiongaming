// The runner: a jointed athlete with shaped (lathe-turned) limbs, cloth and skin materials,
// and run, walk, jump, duck, stumble and fall poses. Built facing -z; the camera sits behind (+z).
import * as THREE from 'three';
import { soft } from './tex.js?v=49';
import { toon } from './toon.js?v=49';
import { figuresReady, makeFigure } from './figure.js?v=49';

export const OUTFITS = [
  { id: 'mint', name: 'Mint', shirt: '#22b07d', shorts: '#1f2a3a', band: '#f2f2f2', sole: '#22b07d', shoe: '#f4f4f2' },
  { id: 'cobalt', name: 'Cobalt', shirt: '#2f6fe0', shorts: '#1b1f2a', band: '#ffd23f', sole: '#ffd23f', shoe: '#20242c', unlock: 3 },
  { id: 'cherry', name: 'Cherry', shirt: '#e2304a', shorts: '#26262b', band: '#ffffff', sole: '#e2304a', shoe: '#f4f4f2', unlock: 5 },
  { id: 'kesari', name: 'Kesari', shirt: '#f4a23a', shorts: '#f5f1e6', band: '#2a8f4a', sole: '#2a8f4a', shoe: '#f4f4f2', unlock: 8 },
  { id: 'night', name: 'Night Owl', shirt: '#2b2d42', shorts: '#8d99ae', band: '#7cf0a8', sole: '#7cf0a8', shoe: '#2b2d42', unlock: 12 },
];

// subtle woven-cloth texture (used as a bump map) so clothes don't look like plastic
let clothT = null;
function clothTex() {
  if (clothT) return clothT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) { g.fillStyle = y % 4 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; g.fillRect(0, y, 128, 1) }
  for (let x = 0; x < 128; x += 2) { g.fillStyle = x % 4 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(x, 0, 1, 128) }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.06)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) }
  clothT = new THREE.CanvasTexture(c); clothT.wrapS = clothT.wrapT = THREE.RepeatWrapping; clothT.repeat.set(3, 3); return clothT;
}
const V2 = (r, y) => new THREE.Vector2(Math.max(0.0001, r), y);
// a lathe from [radius, y] pairs; with down=true y is measured downward from the joint
function lathe(pts, seg = 14, down = true) {
  const p = pts.map(([r, y]) => V2(r, down ? -y : y));
  if (down) p.reverse();
  const g = new THREE.LatheGeometry(p, seg);
  g.computeVertexNormals(); return g;
}

export function createRunner(Q, opts = {}) {
  const lite = !!opts.lite, fem = !!opts.female;
  const lr = fem ? 0.9 : 1; // limb thickness
  const cloth = lite ? null : clothTex();
  const std = (c, r = 0.7, extra = {}) => toon(Object.assign({ color: c, roughness: r, metalness: 0 }, extra), THREE.MeshStandardMaterial);
  const mat = {
    skin: std(opts.skin || '#b47552', 0.52),
    shirt: std('#22b07d', 0.85, cloth ? { bumpMap: cloth, bumpScale: 0.6 } : {}),
    shorts: std('#1f2a3a', 0.8, cloth ? { bumpMap: cloth, bumpScale: 0.6 } : {}),
    shoe: std('#f4f4f2', 0.45), sole: std('#22b07d', 0.6), hair: std(opts.hair || '#120d0a', 0.75),
    band: std('#f2f2f2', 0.75), sock: std('#ffffff', 0.9), watch: std('#16181c', 0.3), eye: std('#1a1210', 0.3), lace: std('#dddddd', 0.8),
  };
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const cast = opts.cast !== false;
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; parent.add(o); return o };
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j };
  const S = lite ? 8 : 14;
  // the painted 3D body made from the Gemini drawings, when it has loaded (?old=1 keeps the built-in one)
  const useFig = figuresReady() && !opts.old;
  let pelvis, torso, headJ, A, G, tail = null, fig = null;
  const armSkin = [], legSkin = [];
  const headG = new THREE.Group(); // hats sit in here, sized to the head
  if (useFig) {
    fig = makeFigure(fem, { cast, plain: !!opts.lite });
    body.add(fig.root);
    const b = fig.bones;
    pelvis = b.pelvis; torso = b.torso; headJ = b.head;
    A = { L: { sh: b.shL, el: b.elL, wr: b.wrL }, R: { sh: b.shR, el: b.elR, wr: b.wrR } };
    G = { L: { hip: b.hipL, knee: b.knL, ankle: b.anL }, R: { hip: b.hipR, knee: b.knR, ankle: b.anR } };
    if (b.tail1) tail = { t1: b.tail1, t2: b.tail2 };
    const hs = fig.meta.headR / 0.116 * 1.06; headG.scale.setScalar(hs); headG.position.y = fig.meta.headTop - fig.meta.headR - 0.095 * hs;
  } else {

  // ---------- pelvis & torso
  pelvis = joint(body, 0, 0.96, 0);
  const shortsTop = mesh(lathe([[0.12, -0.12], [0.165, -0.06], [0.172, 0.04], [0.16, 0.12], [0.11, 0.14]], S, false), mat.shorts, 0, -0.04, 0, pelvis);
  shortsTop.scale.set(fem ? 1.17 : 1.1, 1, 0.78);
  torso = joint(pelvis, 0, 0.08, 0);
  const chest = fem
    ? mesh(lathe([[0.15, 0], [0.128, 0.09], [0.13, 0.19], [0.158, 0.29], [0.162, 0.37], [0.145, 0.45], [0.1, 0.5], [0.045, 0.52]], S + 4, false), mat.shirt, 0, 0, 0, torso)
    : mesh(lathe([[0.15, 0], [0.142, 0.08], [0.152, 0.2], [0.176, 0.31], [0.182, 0.39], [0.165, 0.46], [0.11, 0.51], [0.05, 0.53]], S + 4, false), mat.shirt, 0, 0, 0, torso);
  chest.scale.set(fem ? 1.12 : 1.18, 1, fem ? 0.78 : 0.72);
  const collar = mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 16), mat.shirt, 0, 0.515, 0, torso); collar.rotation.x = Math.PI / 2;
  if (!lite) {
    const bibT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#c4261f'; g.fillRect(0, 0, 128, 14); g.fillStyle = '#111'; g.font = '900 60px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('11', 64, 56); for (const x of [8, 120]) { g.fillStyle = '#999'; g.beginPath(); g.arc(x, 22, 4, 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t })();
    const bib = mesh(new THREE.PlaneGeometry(0.19, 0.14), toon({ map: bibT, roughness: 0.85 }, THREE.MeshStandardMaterial), 0, 0.27, 0.124, torso); bib.castShadow = false;
  }
  mesh(lathe([[0.048, 0], [0.045, 0.06], [0.047, 0.1]], S, false), mat.skin, 0, 0.48, 0, torso);
  // head
  headJ = joint(torso, 0, 0.6, 0);
  const head = mesh(new THREE.SphereGeometry(0.104, 22, 16), mat.skin, 0, 0.06, 0, headJ); head.scale.set(0.9, 1.12, 1.0);
  const jaw = mesh(new THREE.SphereGeometry(0.08, 16, 12), mat.skin, 0, 0.0, -0.025, headJ); jaw.scale.set(0.92, 0.85, 0.95);
  const hairG = new THREE.SphereGeometry(0.112, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  { const p = hairG.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.06 * Math.sin(p.getX(i) * 90) * Math.cos(p.getZ(i) * 80); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n) } hairG.computeVertexNormals() }
  const hair = mesh(hairG, mat.hair, 0, 0.085, 0.012, headJ); hair.rotation.x = 0.32; hair.scale.set(0.95, 1.05, 1.08);
  // ponytail that swings as she runs
  if (fem) {
    hair.scale.set(1.0, 1.08, 1.12);
    const tJ = joint(headJ, 0, 0.13, 0.1);
    const tie = mesh(new THREE.TorusGeometry(0.026, 0.011, 6, 12), mat.band, 0, 0, 0, tJ); tie.rotation.x = 0.4;
    const t1 = joint(tJ, 0, 0, 0.01);
    const seg1 = mesh(new THREE.CapsuleGeometry(0.04, 0.14, 4, 10), mat.hair, 0, -0.085, 0.02, t1); seg1.rotation.x = 0.25;
    const t2 = joint(t1, 0, -0.18, 0.04);
    const seg2 = mesh(new THREE.CapsuleGeometry(0.03, 0.13, 4, 10), mat.hair, 0, -0.075, 0, t2); seg2.scale.set(1, 1, 0.8);
    tail = { t1, t2 };
  }
  if (!opts.noBand) { const band = mesh(new THREE.TorusGeometry(0.104, 0.016, 6, 28), mat.band, 0, 0.11, 0.004, headJ); band.rotation.x = Math.PI / 2 + 0.15; band.scale.set(0.92, 1.03, 1) }
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.024, 10, 8), mat.skin, s * 0.094, 0.05, 0.008, headJ); ear.scale.set(0.5, 1, 0.8);
    if (!lite) { mesh(new THREE.SphereGeometry(0.011, 8, 6), mat.eye, s * 0.036, 0.065, -0.093, headJ); const br = mesh(new THREE.BoxGeometry(0.03, 0.007, 0.01), mat.hair, s * 0.037, 0.09, -0.095, headJ); br.rotation.z = -s * 0.15 }
  }
  if (!lite) { const nose = mesh(new THREE.ConeGeometry(0.014, 0.04, 8), mat.skin, 0, 0.04, -0.105, headJ); nose.rotation.x = -Math.PI / 2 - 0.3 }

  // ---------- arms
  const arm = s => {
    const sh = joint(torso, s * (fem ? 0.188 : 0.205), 0.43, 0); if (fem) sh.scale.set(0.92, 1, 0.92);
    const delt = mesh(new THREE.SphereGeometry(0.064, 12, 10), mat.shirt, 0, -0.01, 0, sh); delt.scale.set(1, 1.05, 1);
    mesh(lathe([[0.066, 0], [0.062, 0.1], [0.06, 0.13]], S), mat.shirt, 0, 0, 0, sh);
    armSkin.push(mesh(lathe([[0.05, 0.08], [0.048, 0.15], [0.04, 0.26], [0.036, 0.29]], S), mat.skin, 0, 0, 0, sh));
    const el = joint(sh, 0, -0.285, 0);
    armSkin.push(mesh(new THREE.SphereGeometry(0.038, 10, 8), mat.skin, 0, 0, 0, el));
    armSkin.push(mesh(lathe([[0.04, 0], [0.042, 0.06], [0.033, 0.18], [0.027, 0.24]], S), mat.skin, 0, 0, 0, el));
    if (s < 0 && !lite) mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.03, 12), mat.watch, 0, -0.2, 0, el);
    const wr = joint(el, 0, -0.25, 0);
    const fist = mesh(new THREE.SphereGeometry(0.042, 12, 10), mat.skin, 0, -0.035, -0.005, wr); fist.scale.set(0.85, 1.15, 1.05);
    if (!lite) { const th = mesh(new THREE.CapsuleGeometry(0.013, 0.03, 3, 6), mat.skin, -s * 0.025, -0.02, -0.03, wr); th.rotation.set(0.6, 0, -s * 0.4) }
    return { sh, el, wr };
  };
  // ---------- legs
  const leg = s => {
    const hip = joint(pelvis, s * (fem ? 0.098 : 0.092), -0.06, 0); if (fem) hip.scale.set(lr, 1, lr);
    mesh(lathe([[0.098, -0.02], [0.096, 0.08], [0.09, 0.2]], S), mat.shorts, 0, 0, 0, hip);
    legSkin.push(mesh(lathe([[0.084, 0.12], [0.08, 0.2], [0.068, 0.34], [0.055, 0.43]], S), mat.skin, 0, 0, 0, hip));
    const kn = joint(hip, 0, -0.44, 0);
    legSkin.push(mesh(new THREE.SphereGeometry(0.052, 10, 8), mat.skin, 0, 0, -0.005, kn));
    legSkin.push(mesh(lathe([[0.05, 0], [0.06, 0.1], [0.056, 0.17], [0.042, 0.28], [0.034, 0.34]], S), mat.skin, 0, 0, 0, kn));
    legSkin.push(mesh(lathe([[0.037, 0.33], [0.037, 0.42]], S), mat.sock, 0, 0, 0, kn));
    const an = joint(kn, 0, -0.43, 0);
    const shoe = mesh(new THREE.CapsuleGeometry(0.052, 0.15, 5, 12), mat.shoe, 0, -0.025, -0.05, an); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.12, 1, 0.82);
    const sole = mesh(new THREE.CapsuleGeometry(0.056, 0.17, 3, 12), mat.sole, 0, -0.06, -0.05, an); sole.rotation.x = Math.PI / 2; sole.scale.set(1.15, 1, 0.28);
    if (!lite) for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.05, 0.006, 0.012), mat.lace, 0, 0.012 - i * 0.004, -0.06 - i * 0.03, an);
    return { hip, knee: kn, ankle: an };
  };
  A = { L: arm(-1), R: arm(1) }; G = { L: leg(-1), R: leg(1) };
  }
  headJ.add(headG);
  // water bottle for breaks, held in the right hand
  const bottle = new THREE.Group(); bottle.visible = false; A.R.wr.add(bottle);
  { const pl = new THREE.MeshStandardMaterial({ color: '#8fd3ff', roughness: 0.15, transparent: true, opacity: 0.85 }), capM = std('#1f6fd0', 0.4);
    mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.17, 12), pl, 0, 0, 0, bottle); mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.04, 12), pl, 0, 0.105, 0, bottle); mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.03, 10), capM, 0, 0.14, 0, bottle);
    bottle.position.set(0, -0.05, -0.02); bottle.rotation.x = -1.2 }

  // soft contact shadow so the runner sits on the road even without shadow maps
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: soft('rgba(0,0,0,0.5)'), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; root.add(blob);
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), new THREE.MeshBasicMaterial({ color: '#7cf0d0', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
  shield.position.y = 1; shield.visible = false; root.add(shield);

  const lerp = (a, b, t) => a + (b - a) * t;
  let ph = Math.random() * 6, duckW = 0, airW = 0, fallW = 0, flash = 0;
  // v49 gait: planted feet. Each foot is placed on the road by two-bone IK: in stance it stays put while the
  // body passes over it (moving back at exactly the run speed), in swing it comes through with the heel folded up.
  // The hips ride on the stance leg, then fly a short ballistic arc between steps.
  const LA = G.L.knee.position.length(), LB = G.L.ankle.position.length(), H0 = LA + LB, RR = H0 * 0.996;
  const legIK = (x, y) => { // target relative to the hip: x forward, y up (negative). returns [hip, knee] rotations
    const d = Math.min(LA + LB - 1e-4, Math.max(Math.abs(LA - LB) + 1e-4, Math.hypot(x, y)));
    const kb = Math.PI - Math.acos(Math.max(-1, Math.min(1, (LA * LA + LB * LB - d * d) / (2 * LA * LB))));
    const al = Math.acos(Math.max(-1, Math.min(1, (LA * LA + d * d - LB * LB) / (2 * LA * d))));
    return [Math.atan2(x, -y) + al, -kb];
  };
  const hipOn = x => -(H0 - Math.sqrt(Math.max(0, RR * RR - x * x))); // hip drop when the planted foot is x ahead/behind
  let gaitY = 0;
  const armW = { L: 0, R: 0 }, armA = { L: 0, R: 0 };
  let tiredW = 0, kneesW = 0, drinkW = 0, restW = 0;
  function pose(o) {
    // o: {speed, y, air, duck, dt, lean (-1..1), stumble (0..1), fall (0..1), fallDir (-1 back, 1 forward)}
    const dt = o.dt;
    const run = Math.min(1, Math.max(0, (o.speed - 2.5) / 6)), walk = Math.min(1, o.speed / 2.5);
    // strides (L+R) per second: about 160 steps/min jogging, 200+ when sprinting
    const cad = o.speed < 0.2 ? 0 : (o.speed < 5 ? 0.85 + o.speed * 0.16 : 1.65 + (o.speed - 5) * 0.075);
    ph += dt * cad * Math.PI * 2;
    // stance: how long a foot is on the road, and how far the body travels over it (capped by leg reach)
    const v = Math.max(0, o.speed), cy = cad > 0 ? 1 / cad : 1;
    let beta = lerp(0.62, Math.max(0.2, 0.36 - 0.02 * v), run);
    let S = v * beta * cy; const Smax = 0.5 * H0 + 0.3 * (1 - run);
    if (S > Smax) { S = Smax; beta = v > 0 ? S * cad / v : beta }
    const xf = 0.42 * S, xb = 0.58 * S, lift = lerp(0.1, 0.38, run) * Math.min(1, v / 1.2);
    const FT = {};
    let hipY = 0, inSt = false;
    for (const [k, off] of [['L', 0], ['R', 0.5]]) {
      const u = ((ph / (Math.PI * 2) + off) % 1 + 1) % 1;
      if (u < beta) { const x = xf - (u / beta) * S; FT[k] = { st: true, x, u }; const c = hipOn(x) - 0.035 * run * Math.sin(Math.PI * u / beta); hipY = inSt ? Math.min(hipY, c) : c; inSt = true }
      else { const w = (u - beta) / (1 - beta), e = Math.pow(w, 1.2), sm = e * e * (3 - 2 * e); FT[k] = { st: false, x: -xb + (xf + xb) * sm, w } }
    }
    if (!inSt) { // flight between steps: rise and fall
      const uh = ((ph / (Math.PI * 2)) % 0.5 + 0.5) % 0.5, t = Math.max(0, Math.min(1, (uh - beta) / Math.max(1e-3, 0.5 - beta)));
      const tf = (0.5 - beta) * cy, h = Math.min(0.045, 9.8 * tf * tf / 8);
      hipY = lerp(hipOn(xb), hipOn(xf), t) + 4 * h * t * (1 - t);
    }
    const landW = (o.land || 0) * (1 - airW);
    gaitY = hipY - 0.13 * landW * landW; // landing: the knees bend to soak up the drop
    airW = lerp(airW, o.air ? 1 : 0, 1 - Math.exp(-dt * 14));
    duckW = lerp(duckW, o.duck ? 1 : 0, 1 - Math.exp(-dt * 16));
    fallW = lerp(fallW, o.fall || 0, 1 - Math.exp(-dt * 12));
    const amp = walk * (1 - fallW);
    // stamina: o.tired 0..1 slumps the runner; o.rest = 'breathe' | 'knees' | 'drink' while standing
    const ke = 1 - Math.exp(-dt * 5);
    tiredW = lerp(tiredW, o.tired || 0, 1 - Math.exp(-dt * 2)); kneesW = lerp(kneesW, o.rest === 'knees' ? 1 : 0, ke);
    drinkW = lerp(drinkW, o.rest === 'drink' ? 1 : 0, ke); restW = lerp(restW, o.rest ? 1 : 0, ke);
    const now = performance.now() / 1000, breath = Math.sin(now * (2.2 + 3.5 * Math.max(tiredW, kneesW)));
    for (const [k, sg] of [['L', 1], ['R', -1]]) {
      const p = ph + (sg > 0 ? 0 : Math.PI);
      // planted-foot IK (see legIK): stance feet stay on the road, swing feet fold up and come through
      const ft = FT[k], fy = -(H0 + gaitY) + (ft.st ? 0 : lift * Math.pow(Math.sin(Math.PI * Math.pow(ft.w, 0.7)), 1.2));
      let [hip, knee] = legIK(ft.x, fy);
      let ank = ft.st ? -(hip + knee) : -(hip + knee) * 0.5 + 0.25 * Math.sin(Math.PI * ft.w) * run;
      hip *= amp; knee *= amp; ank *= amp;
      const s = S > 1e-3 ? Math.max(-1, Math.min(1, (ft.x + xb) / (xf + xb) * 2 - 1)) : Math.sin(p);
      hip = lerp(hip, sg > 0 ? 1.15 : 0.3, airW); knee = lerp(knee, sg > 0 ? -1.7 : -1.2, airW); ank = lerp(ank, -0.3, airW);
      hip = lerp(hip, 1.3 + s * 0.2, duckW); knee = lerp(knee, -2.1, duckW); ank = lerp(ank, 0.65, duckW);
      hip = lerp(hip, 0.25 + sg * 0.2, fallW); knee = lerp(knee, -0.3 - (sg > 0 ? 0.6 : 0), fallW); ank = lerp(ank, 0.2, fallW);
      G[k].hip.rotation.x = hip; G[k].knee.rotation.x = knee; G[k].ankle.rotation.x = ank;
      G[k].hip.rotation.z = (k === 'L' ? -1 : 1) * (0.02 + fallW * 0.25);
      // arms swing opposite the leg on the same side, elbows bent near 90 degrees
      // the drawn figure swings mostly forward: a big backward swing folds the shoulder skin into a lump
      let arm = fig ? (-s * (0.32 + 0.36 * run) * (1 - 0.4 * tiredW) + 0.1) * amp : (-s * (0.3 + 0.55 * run) * (1 - 0.4 * tiredW) + 0.08) * amp;
      // the sculpted figure keeps its arms below the shoulder (raising them overhead stretches the armpit skin)
      if (fig) { arm = lerp(arm, 0.75 - sg * 0.45, airW * 0.9); arm = lerp(arm, 0.6 - s * 0.25, duckW); arm = lerp(arm, 0.7 + sg * 0.3, fallW) }
      else { arm = lerp(arm, 2.5 - sg * 0.25, airW * 0.9); arm = lerp(arm, 0.6 - s * 0.25, duckW); arm = lerp(arm, 1.6 + sg * 0.6, fallW) }
      A[k].sh.rotation.x = arm; A[k].sh.rotation.z = (k === 'L' ? -1 : 1) * (fig ? 0.12 + airW * 0.12 + fallW * 0.25 : 0.08 + airW * 0.3 + fallW * 0.6);
      A[k].el.rotation.x = lerp(lerp(0.25, 1.55 + s * 0.15 * run, walk), 0.4, Math.max(airW * 0.6, fallW));
      A[k].wr.rotation.x = 0.15;
      // sculpted figure: elbows near 80 degrees, bending more as the arm comes forward, hands just inside the hips
      if (fig) { A[k].el.rotation.x = lerp(lerp(0.2, 1.25 - s * 0.25 * run, walk), 0.5, Math.max(airW * 0.6, fallW)); A[k].el.rotation.z = (k === 'L' ? 1 : -1) * 0.16 * walk * (1 - fallW) }
      // hands on knees, catching breath
      if (kneesW > 0.01) {
        G[k].hip.rotation.x = lerp(G[k].hip.rotation.x, 0.5, kneesW); G[k].knee.rotation.x = lerp(G[k].knee.rotation.x, -0.6, kneesW); G[k].ankle.rotation.x = lerp(G[k].ankle.rotation.x, 0.12, kneesW);
        A[k].sh.rotation.x = lerp(A[k].sh.rotation.x, 1.2 + breath * 0.04, kneesW); A[k].sh.rotation.z = lerp(A[k].sh.rotation.z, (k === 'L' ? 1 : -1) * 0.12, kneesW); A[k].el.rotation.x = lerp(A[k].el.rotation.x, 0.15, kneesW);
      }
      // water break: right hand brings the bottle up, left hand rests on the hip
      if (drinkW > 0.01) {
        const sip = 0.5 + 0.5 * Math.sin(now * 1.3);
        if (k === 'R') { A[k].sh.rotation.x = lerp(A[k].sh.rotation.x, 0.75 + sip * 0.45, drinkW); A[k].sh.rotation.z = lerp(A[k].sh.rotation.z, -0.2, drinkW); A[k].el.rotation.x = lerp(A[k].el.rotation.x, 2.1 + sip * 0.2, drinkW); A[k].wr.rotation.x = lerp(0.15, 0.4, drinkW) }
        else { A[k].sh.rotation.x = lerp(A[k].sh.rotation.x, -0.15, drinkW); A[k].sh.rotation.z = lerp(A[k].sh.rotation.z, -0.55, drinkW); A[k].el.rotation.x = lerp(A[k].el.rotation.x, 1.7, drinkW) }
      }
    }
    bottle.visible = drinkW > 0.35;
    // copy the player's raised arms (camera mode): blend each arm toward the pose it sees
    for (const k of ['L', 'R']) {
      const a = o.arms && o.arms[k];
      armW[k] = lerp(armW[k], a != null && a > 0.7 ? 1 : 0, 1 - Math.exp(-dt * 10));
      if (a != null) armA[k] = lerp(armA[k], a, 1 - Math.exp(-dt * 14));
      if (armW[k] > 0.01) {
        const sg = k === 'L' ? -1 : 1, w = armW[k];
        A[k].sh.rotation.z = lerp(A[k].sh.rotation.z, sg * Math.min(3.0, armA[k]), w);
        A[k].sh.rotation.x = lerp(A[k].sh.rotation.x, 0, w);
        A[k].el.rotation.x = lerp(A[k].el.rotation.x, 0.15, w); A[k].el.rotation.z = lerp(A[k].el.rotation.z, 0, w);
      }
    }
    // body bob: highest in the flight phase, twice per stride
    const bob = gaitY * amp * (1 - airW) * (1 - duckW);
    body.position.y = bob + lerp(0, -0.5, duckW) + Math.sin(performance.now() / 650) * 0.005 * (1 - walk) - kneesW * 0.1 + breath * 0.006 * restW;
    pelvis.rotation.y = -Math.sin(ph) * 0.12 * amp; pelvis.rotation.z = Math.cos(ph * 2) * 0.03 * amp;
    torso.rotation.y = Math.sin(ph) * 0.2 * amp;
    torso.rotation.x = -0.05 - 0.17 * run * (1 - fallW) - 0.18 * landW + lerp(0, -0.6, duckW) - airW * 0.15 + (o.stumble || 0) * Math.sin(performance.now() / 70) * 0.18
      - 0.16 * tiredW * (1 - restW) + breath * 0.03 * Math.max(tiredW, restW) - kneesW * 0.85 + drinkW * 0.06;
    headJ.rotation.y = -Math.sin(ph) * 0.14 * amp; headJ.rotation.x = 0.06 + 0.15 * run + duckW * 0.5 - fallW * 0.3 + 0.16 * tiredW * (1 - restW) - kneesW * 0.35 - drinkW * (0.2 + 0.2 * (0.5 + 0.5 * Math.sin(now * 1.3)));
    // falling: tip the whole body over the feet (backward after a crash, forward after a trip)
    const fd = o.fallDir || -1;
    body.rotation.x = -fd * fallW * 1.4;
    body.position.z = -fd * fallW * 0.15;
    if (o.roll > 0 && fallW < 0.2) {
      // a tucked forward roll under the obstacle: one turn, pivoting about the tucked body's middle
      const e = Math.min(1, o.roll * 1.15), a = (e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2) * Math.PI * 2;
      body.rotation.x = -a; body.position.y += 0.9 * (1 - Math.cos(a)); body.position.z = 0.9 * Math.sin(a);
    }
    body.rotation.z = lerp(body.rotation.z, -(o.lean || 0) * 0.28 - (o.tilt || 0) * 0.9, 1 - Math.exp(-dt * 12));
    root.position.y = o.y;
    blob.position.y = 0.02 - o.y; const bs = 1 - Math.min(0.6, o.y / 3); blob.scale.set(bs * (1 + fallW * 0.5), bs, bs * (1 + fallW * 1.5)); blob.material.opacity = bs;
    flash = Math.max(0, flash - dt);
    body.visible = !(flash > 0 && fallW < 0.2 && Math.floor(flash * 14) % 2 === 0);
    if (tail) {
      // trails behind with speed, bounces with each stride, flicks up in the air
      const sw = Math.sin(ph * 2) * 0.12 * amp, side = Math.sin(ph) * 0.22 * amp;
      // the drawn figure's ponytail hangs down the back from its bones, so "back" is the other way round
      const td = fig ? -0.7 : 1;
      tail.t1.rotation.x = lerp(tail.t1.rotation.x, td * (0.35 + run * 0.7 + sw + airW * 0.6 - duckW * 0.3), 1 - Math.exp(-dt * 10));
      tail.t1.rotation.z = lerp(tail.t1.rotation.z, side, 1 - Math.exp(-dt * 8));
      tail.t2.rotation.x = lerp(tail.t2.rotation.x, td * (0.15 + run * 0.35 + sw * 1.5), 1 - Math.exp(-dt * 8));
    }
    return ph;
  }
  let tint = {};
  function setOutfit(o) {
    if (fig) { const own = !o.id || o.id !== 'mint'; tint = Object.assign({}, tint, { top: own ? o.shirt : null, bottom: own ? o.shorts : null }); fig.setTint(tint) }
    mat.shirt.color.set(o.shirt); mat.shorts.color.set(o.shorts); mat.band.color.set(o.band); mat.sole.color.set(o.sole); mat.shoe.color.set(o.shoe || '#f4f4f2');
  }
  // ---------- dressed for the weather: long sleeves, track pants, hood, beanie, scarf, cap, umbrella
  const extra = {};
  const wear = { long: false, pants: false };
  function part(k, make) { if (!extra[k]) extra[k] = make(); return extra[k] }
  function setWear(w = {}) {
    if (fig) { tint = Object.assign({}, tint, { sleeves: !!w.long, pants: !!w.pants }); fig.setTint(tint) }
    if (!!w.long !== wear.long) { wear.long = !!w.long; armSkin.forEach(m => { m.material = wear.long ? mat.shirt : mat.skin }) }
    if (!!w.pants !== wear.pants) { wear.pants = !!w.pants; legSkin.forEach((m, i) => { m.material = wear.pants ? mat.shorts : i % 4 === 3 ? mat.sock : mat.skin }) }
    const show = (k, on, make) => { if (on) part(k, make).visible = true; else if (extra[k]) extra[k].visible = false };
    show('hood', w.hood, () => { const h = mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat.shirt, 0, 0.47, 0.07, torso); h.rotation.x = 1.9; h.scale.set(1.05, 0.75, 0.9); return h });
    show('beanie', w.beanie, () => { const m = std(w.beanie || '#c8423a', 0.95); const g = new THREE.Group(); headG.add(g); mesh(new THREE.SphereGeometry(0.118, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m, 0, 0.09, 0.005, g).scale.set(0.95, 1.05, 1.04); mesh(new THREE.TorusGeometry(0.108, 0.02, 6, 16), m, 0, 0.1, 0.005, g).rotation.x = Math.PI / 2; mesh(new THREE.SphereGeometry(0.03, 8, 6), m, 0, 0.215, 0.005, g); return g });
    if (extra.beanie && w.beanie) extra.beanie.children[0].material.color.set(w.beanie);
    show('scarf', w.scarf, () => { const m = std(w.scarf || '#2f6fd0', 0.95); const g = new THREE.Group(); torso.add(g); mesh(new THREE.TorusGeometry(0.07, 0.03, 8, 16), m, 0, 0.5, 0, g).rotation.x = Math.PI / 2; const tail = mesh(new THREE.BoxGeometry(0.06, 0.2, 0.02), m, 0.04, 0.38, -0.1, g); tail.rotation.z = 0.1; return g });
    if (extra.scarf && w.scarf) extra.scarf.children.forEach(c => c.material.color.set(w.scarf));
    show('cap', w.cap, () => { const m = std(w.cap || '#1d3c78', 0.7); const g = new THREE.Group(); headG.add(g); mesh(new THREE.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), m, 0, 0.09, 0.005, g); const b = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14, 1, false, -Math.PI / 2, Math.PI), m, 0, 0.1, -0.06, g); b.scale.set(1, 1, 1.2); return g });
    if (extra.cap && w.cap) extra.cap.children.forEach(c => c.material.color.set(w.cap));
    show('umbrella', w.umbrella, () => {
      const m = std(w.umbrella || '#1b1e24', 0.6, { side: THREE.DoubleSide }), pole = std('#2a2a2a', 0.4);
      const g = new THREE.Group(); g.position.set(0.16, fig ? 0.16 : 0.3, -0.12); torso.add(g);
      mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.95, 6), pole, 0, 0.47, 0, g);
      const c = mesh(new THREE.ConeGeometry(0.58, 0.2, 8, 1, true), m, 0, 0.98, 0, g); c.castShadow = false;
      const hook = mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 8, Math.PI), pole, 0.03, 0, 0, g); hook.rotation.z = Math.PI;
      g.rotation.z = -0.12; return g;
    });
    if (extra.umbrella && w.umbrella) extra.umbrella.children[1].material.color.set(w.umbrella);
  }
  return { root, pose, setOutfit, setWear, shield, mat, J: { pelvis, torso, headJ, A, G }, blink(t) { flash = t }, phase: () => ph };
}
