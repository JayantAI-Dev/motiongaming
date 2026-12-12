// A tennis player: jointed body made of lathe-turned limbs, cloth and skin materials, and a racket.
// The racket arm is driven by the racket's orientation: either the phone's live orientation (so the
// player in the game swings the way you swing your phone) or by built-in forehand, backhand and serve
// strokes. Built facing -z (towards the net when on the near side); +x is the player's right.
import * as THREE from 'three';

export const KITS = [
  { shirt: '#1f9d8f', trim: '#e9f5f2', shorts: '#f1f1ec', band: '#1f9d8f' },   // teal (you)
  { shirt: '#ececE4', trim: '#2c4b8e', shorts: '#2c4b8e', band: '#2c4b8e' },   // white & navy
  { shirt: '#b8283b', trim: '#f4f4ee', shorts: '#23252b', band: '#f4f4ee' },   // claret
  { shirt: '#f0d34a', trim: '#2a2a2a', shorts: '#2a2a2a', band: '#2a2a2a' },   // yellow
  { shirt: '#3b3f8f', trim: '#9fe3d7', shorts: '#e9e9e2', band: '#9fe3d7' },   // indigo
  { shirt: '#2f6b3f', trim: '#f2efe4', shorts: '#f2efe4', band: '#f2efe4' },   // forest
];
const SKINS = ['#a8694a', '#c88a63', '#8a5436', '#d9a682', '#6e412b', '#b97a57'];

let clothT = null;
function clothTex() {
  if (clothT) return clothT;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) { g.fillStyle = y % 4 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; g.fillRect(0, y, 128, 1) }
  for (let x = 0; x < 128; x += 2) { g.fillStyle = x % 4 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; g.fillRect(x, 0, 1, 128) }
  clothT = new THREE.CanvasTexture(c); clothT.wrapS = clothT.wrapT = THREE.RepeatWrapping; clothT.repeat.set(4, 4); return clothT;
}
let stringT = null, gripT = null;
function stringTex() {
  if (stringT) return stringT;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(235,238,230,1)'; g.lineWidth = 2.2;
  for (let i = 6; i < 256; i += 15) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke() }
  for (let i = 6; i < 256; i += 13) { g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke() }
  g.fillStyle = 'rgba(31,157,143,0.9)'; g.font = '900 64px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', 128, 128);
  stringT = new THREE.CanvasTexture(c); stringT.colorSpace = THREE.SRGBColorSpace; return stringT;
}
function gripTex() {
  if (gripT) return gripT;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#f0efe8'; g.fillRect(0, 0, 64, 128);
  for (let y = -64; y < 192; y += 12) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y); g.lineTo(64, y + 20); g.stroke() }
  gripT = new THREE.CanvasTexture(c); gripT.wrapS = gripT.wrapT = THREE.RepeatWrapping; gripT.repeat.set(1, 3); return gripT;
}

const V2 = (r, y) => new THREE.Vector2(Math.max(0.0001, r), y);
function lathe(pts, seg = 14, down = true) {
  const p = pts.map(([r, y]) => V2(r, down ? -y : y)); if (down) p.reverse();
  const g = new THREE.LatheGeometry(p, seg); g.computeVertexNormals(); return g;
}

// racket: grip at the origin, shaft along +y, string face normal along +z
export function createRacket(frameColor = '#1b1d22', accent = '#1f9d8f') {
  const r = new THREE.Group();
  const frameM = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.3, metalness: 0.45 });
  const accM = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.3 });
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 8, 48), frameM); head.scale.set(0.8, 1.0, 1.6); head.position.y = 0.45; r.add(head);
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.0095, 6, 24, Math.PI * 0.5), accM); bumper.rotation.z = Math.PI * 0.25; bumper.scale.set(0.8, 1, 1.6); bumper.position.y = 0.45; r.add(bumper);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.125, 32), new THREE.MeshStandardMaterial({ map: stringTex(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 }));
  strings.scale.set(0.8, 1, 1); strings.position.y = 0.45; r.add(strings);
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.16, 8), frameM); t.position.set(s * 0.035, 0.27, 0); t.rotation.z = s * 0.38; r.add(t) }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.1, 10), frameM); shaft.position.y = 0.2; r.add(shaft);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.2, 8), new THREE.MeshStandardMaterial({ map: gripTex(), roughness: 0.9 })); grip.position.y = 0.06; r.add(grip);
  const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.015, 8), accM); butt.position.y = -0.04; r.add(butt);
  r.traverse(o => { if (o.isMesh) o.castShadow = true });
  return r;
}

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const DOWN = new THREE.Vector3(0, -1, 0);
// racket orientation from its shaft direction (top) and string-face normal
export function racketQuat(top, normal, out = new THREE.Quaternion()) {
  const y = _v.copy(top).normalize();
  const z = _v2.copy(normal).addScaledVector(y, -normal.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  _m.makeBasis(x, y, z); return out.setFromRotationMatrix(_m);
}
const K = (tx, ty, tz, nx, ny, nz) => ({ t: new THREE.Vector3(tx, ty, tz), n: new THREE.Vector3(nx, ny, nz) });
// key poses for each stroke: [time relative to contact (s), pose, torso yaw]
const STROKES = {
  fh: [[-0.7, K(0.3, 0.8, -0.5, -1, 0.3, 0), 0], [-0.22, K(0.45, 0.45, 0.8, 0.5, 0, -0.4), -0.85], [0, K(1, 0, -0.18, 0, 0.1, -1), 0], [0.28, K(-0.6, 0.6, 0.15, -0.2, 0.2, -1), 0.75], [0.7, K(0.3, 0.8, -0.5, -1, 0.3, 0), 0]],
  sv: [[-0.9, K(0.3, 0.6, -0.6, -1, 0.3, 0), 0], [-0.42, K(0.25, -0.55, 0.8, 0.4, 0, -0.5), -0.7], [-0.16, K(0.2, -0.85, 0.35, 1, 0, 0), -0.4], [0, K(0.15, 1, -0.25, 0, 0.25, -1), 0.05], [0.3, K(-0.45, -0.8, -0.3, 0, -0.3, -1), 0.6], [0.8, K(0.3, 0.6, -0.6, -1, 0.3, 0), 0]],
};
STROKES.bh = STROKES.fh.map(([u, k, y]) => [u, K(-k.t.x, k.t.y, k.t.z, -k.n.x, k.n.y, k.n.z), -y]);
const ss = x => x * x * (3 - 2 * x);

export function createPlayer(opts = {}) {
  const kit = opts.kit || KITS[0], fem = !!opts.female, Q = opts.q ?? 2;
  const S = Q >= 2 ? 16 : 10;
  const cloth = clothTex();
  const std = (c, r = 0.7, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: 0 }, extra));
  const mat = {
    skin: std(opts.skin || SKINS[(Math.random() * SKINS.length) | 0], 0.55),
    shirt: std(kit.shirt, 0.82, { bumpMap: cloth, bumpScale: 0.5 }), trim: std(kit.trim, 0.8),
    shorts: std(kit.shorts, 0.8, { bumpMap: cloth, bumpScale: 0.5 }), band: std(kit.band, 0.85),
    shoe: std('#f3f3ef', 0.5), sole: std('#d9d9d2', 0.7), sock: std('#fbfbf7', 0.9), hair: std(opts.hair || '#17110d', 0.7), eye: std('#1a1210', 0.3),
  };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o };
  const joint = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j };

  const pelvis = joint(body, 0, 0.97, 0);
  if (fem) { const sk = mesh(lathe([[0.15, -0.0], [0.2, 0.12], [0.25, 0.26]], S), mat.shorts, 0, 0.1, 0, pelvis); sk.scale.set(1.08, 1, 0.86) }
  else { const st = mesh(lathe([[0.125, -0.12], [0.168, -0.06], [0.175, 0.04], [0.16, 0.12], [0.11, 0.14]], S, false), mat.shorts, 0, -0.04, 0, pelvis); st.scale.set(1.12, 1, 0.8) }
  const torso = joint(pelvis, 0, 0.08, 0);
  const chest = fem
    ? mesh(lathe([[0.145, 0], [0.126, 0.1], [0.13, 0.2], [0.156, 0.29], [0.16, 0.37], [0.145, 0.45], [0.1, 0.5], [0.045, 0.52]], S + 4, false), mat.shirt, 0, 0, 0, torso)
    : mesh(lathe([[0.152, 0], [0.146, 0.08], [0.156, 0.2], [0.18, 0.31], [0.186, 0.39], [0.168, 0.46], [0.11, 0.51], [0.05, 0.53]], S + 4, false), mat.shirt, 0, 0, 0, torso);
  chest.scale.set(fem ? 1.1 : 1.17, 1, fem ? 0.78 : 0.72);
  const collar = mesh(new THREE.TorusGeometry(0.062, 0.016, 6, 18), mat.trim, 0, 0.51, 0, torso); collar.rotation.x = Math.PI / 2 + 0.25;
  mesh(lathe([[0.048, 0], [0.045, 0.06], [0.047, 0.1]], S, false), mat.skin, 0, 0.48, 0, torso);
  const headJ = joint(torso, 0, 0.6, 0);
  const head = mesh(new THREE.SphereGeometry(0.104, 22, 16), mat.skin, 0, 0.06, 0, headJ); head.scale.set(0.9, 1.12, 1.0);
  const jaw = mesh(new THREE.SphereGeometry(0.08, 16, 12), mat.skin, 0, 0.0, -0.025, headJ); jaw.scale.set(0.92, 0.85, 0.95);
  const hairG = new THREE.SphereGeometry(0.112, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  { const p = hairG.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.05 * Math.sin(p.getX(i) * 90) * Math.cos(p.getZ(i) * 80); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n) } hairG.computeVertexNormals() }
  const hair = mesh(hairG, mat.hair, 0, 0.085, 0.012, headJ); hair.rotation.x = 0.32; hair.scale.set(0.95, 1.05, 1.08);
  if (fem) {
    const tJ = joint(headJ, 0, 0.12, 0.1);
    mesh(new THREE.TorusGeometry(0.025, 0.01, 6, 12), mat.band, 0, 0, 0, tJ);
    const pt = mesh(new THREE.CapsuleGeometry(0.036, 0.16, 4, 10), mat.hair, 0, -0.1, 0.03, tJ); pt.rotation.x = 0.25;
  }
  if (opts.cap) {
    const cap = mesh(new THREE.SphereGeometry(0.116, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat.band, 0, 0.09, 0.005, headJ); cap.scale.set(0.95, 0.85, 1.05);
    const brim = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 18, 1, false, -Math.PI / 2, Math.PI), mat.band, 0, 0.1, -0.085, headJ); brim.scale.set(1, 1, 0.9); brim.rotation.x = 0.12;
  } else { const band = mesh(new THREE.TorusGeometry(0.104, 0.017, 6, 28), mat.band, 0, 0.11, 0.004, headJ); band.rotation.x = Math.PI / 2 + 0.15; band.scale.set(0.92, 1.03, 1) }
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.024, 10, 8), mat.skin, s * 0.094, 0.05, 0.008, headJ); ear.scale.set(0.5, 1, 0.8);
    mesh(new THREE.SphereGeometry(0.011, 8, 6), mat.eye, s * 0.036, 0.065, -0.093, headJ);
    const br = mesh(new THREE.BoxGeometry(0.03, 0.007, 0.01), mat.hair, s * 0.037, 0.09, -0.095, headJ); br.rotation.z = -s * 0.15;
  }
  const nose = mesh(new THREE.ConeGeometry(0.014, 0.04, 8), mat.skin, 0, 0.04, -0.105, headJ); nose.rotation.x = -Math.PI / 2 - 0.3;

  const arm = s => {
    const sh = joint(torso, s * (fem ? 0.19 : 0.205), 0.43, 0);
    const delt = mesh(new THREE.SphereGeometry(0.064, 12, 10), mat.shirt, 0, -0.01, 0, sh); delt.scale.set(1, 1.05, 1);
    mesh(lathe([[0.067, 0], [0.064, 0.1], [0.062, 0.135]], S), mat.shirt, 0, 0, 0, sh);
    mesh(new THREE.TorusGeometry(0.062, 0.008, 5, 16), mat.trim, 0, -0.135, 0, sh).rotation.x = Math.PI / 2;
    mesh(lathe([[0.05, 0.08], [0.048, 0.15], [0.04, 0.26], [0.036, 0.29]], S), mat.skin, 0, 0, 0, sh);
    const el = joint(sh, 0, -0.285, 0);
    mesh(new THREE.SphereGeometry(0.038, 10, 8), mat.skin, 0, 0, 0, el);
    mesh(lathe([[0.04, 0], [0.042, 0.06], [0.033, 0.18], [0.027, 0.24]], S), mat.skin, 0, 0, 0, el);
    if (s > 0) mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), mat.band, 0, -0.19, 0, el);
    const wr = joint(el, 0, -0.25, 0);
    const fist = mesh(new THREE.SphereGeometry(0.042, 12, 10), mat.skin, 0, -0.035, -0.005, wr); fist.scale.set(0.85, 1.15, 1.05);
    return { sh, el, wr };
  };
  const leg = s => {
    const hip = joint(pelvis, s * 0.094, -0.06, 0);
    if (!fem) mesh(lathe([[0.1, -0.02], [0.098, 0.08], [0.093, 0.2]], S), mat.shorts, 0, 0, 0, hip);
    mesh(lathe([[0.085, 0.0], [0.084, 0.12], [0.08, 0.2], [0.068, 0.34], [0.055, 0.43]], S), mat.skin, 0, 0, 0, hip);
    const kn = joint(hip, 0, -0.44, 0);
    mesh(new THREE.SphereGeometry(0.052, 10, 8), mat.skin, 0, 0, -0.005, kn);
    mesh(lathe([[0.05, 0], [0.06, 0.1], [0.056, 0.17], [0.042, 0.28], [0.034, 0.34]], S), mat.skin, 0, 0, 0, kn);
    mesh(lathe([[0.038, 0.32], [0.038, 0.42]], S), mat.sock, 0, 0, 0, kn);
    const an = joint(kn, 0, -0.43, 0);
    const shoe = mesh(new THREE.CapsuleGeometry(0.054, 0.15, 5, 12), mat.shoe, 0, -0.025, -0.05, an); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.12, 1, 0.82);
    const sole = mesh(new THREE.CapsuleGeometry(0.058, 0.17, 3, 12), mat.sole, 0, -0.06, -0.05, an); sole.rotation.x = Math.PI / 2; sole.scale.set(1.15, 1, 0.28);
    const stripe = mesh(new THREE.BoxGeometry(0.11, 0.02, 0.08), mat.band, 0, -0.015, -0.03, an); stripe.castShadow = false;
    return { hip, kn, an };
  };
  const A = { L: arm(-1), R: arm(1) }, Lg = { L: leg(-1), R: leg(1) };
  const racket = createRacket(opts.frame || '#1b1d22', kit.band); root.add(racket);

  // soft contact shadow under the feet
  const blobC = document.createElement('canvas'); blobC.width = blobC.height = 64; { const g = blobC.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64) }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobC), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.012; root.add(blob);

  // ---------- pose
  let shufW = 0, ph = Math.random() * 6, yawBody = 0, crouch = 0, tYaw = 0, bob = 0;
  const qR = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion();
  const vT = new THREE.Vector3(), vN = new THREE.Vector3(), wp = new THREE.Vector3(), tq = new THREE.Quaternion(), rq = new THREE.Quaternion();
  const lerp = (a, b, t) => a + (b - a) * t;

  // pose of a stroke at time u (s) relative to contact; h = contact height (adjusts the racket at contact)
  function strokePose(type, u, h) {
    const ks = STROKES[type];
    let i = 0; while (i < ks.length - 2 && u > ks[i + 1][0]) i++;
    const [u0, k0, y0] = ks[i], [u1, k1, y1] = ks[i + 1];
    const f = ss(Math.min(1, Math.max(0, (u - u0) / (u1 - u0))));
    const adj = k => { if (type === 'sv' || k !== ks[type === 'sv' ? 3 : 2][1]) return k.t; vT.copy(k.t); vT.y = Math.max(-0.85, Math.min(0.85, (h - 1.12) / 0.5)); return vT };
    racketQuat(adj(k0), k0.n, qA); racketQuat(adj(k1), k1.n, qB);
    qR.slerpQuaternions(qA, qB, f);
    return lerp(y0, y1, f);
  }

  // o: {vx, vz (local velocity), dt, racketQ (local, from the phone) | null, stroke: {type, u, h} | null, serveToss: bool}
  function update(o) {
    const dt = o.dt, sp = Math.hypot(o.vx, o.vz);
    const run = Math.min(1, sp / 4.5);
    // feet
    ph += dt * (sp < 0.2 ? 0 : 1.6 + sp * 0.42) * Math.PI * 2;
    // moving mostly sideways at tennis speeds: shuffle (side-steps, still facing the net) instead of turning to run
    const side = sp > 0.3 ? Math.abs(o.vx) / sp : 0;
    shufW += ((side > 0.6 && sp < 6.5 ? 1 : 0) - shufW) * (1 - Math.exp(-dt * 8));
    const want = o.stroke || shufW > 0.5 ? 0 : (sp > 2.6 ? Math.atan2(-o.vx, -o.vz) * 0.6 : 0);
    yawBody += (Math.max(-1.1, Math.min(1.1, want)) - yawBody) * (1 - Math.exp(-dt * 8));
    body.rotation.y = yawBody;
    crouch += ((o.ready ? 1 : 0.4) - crouch) * (1 - Math.exp(-dt * 6));
    const sw = Math.sin(ph);
    const fr = run * (1 - shufW), sh = run * shufW, open = Math.max(0, sw);
    for (const [s, L, sx] of [[1, Lg.L, -1], [-1, Lg.R, 1]]) {
      const a = s * sw;
      L.hip.rotation.x = 0.28 * crouch + a * 0.75 * fr + 0.1 * sh;
      L.kn.rotation.x = -(0.5 * crouch + Math.max(0, -a) * 1.1 * fr + 0.25 * fr + 0.25 * sh);
      L.an.rotation.x = 0.2 * crouch + 0.2 * run;
      // side-step: legs open apart, then close
      L.hip.rotation.z = s * -0.07 * crouch + sx * (0.06 + 0.28 * open) * sh;
    }
    bob = Math.abs(Math.cos(ph)) * 0.05 * fr + Math.abs(Math.sin(ph)) * 0.035 * sh;
    pelvis.position.y = 0.97 - 0.09 * crouch + bob;
    pelvis.rotation.x = 0.12 * crouch + 0.12 * run;

    // racket and torso
    let yaw = 0;
    if (o.racketQ) {
      qR.copy(o.racketQ);
      vT.set(0, 1, 0).applyQuaternion(qR);
      yaw = Math.max(-0.9, Math.min(0.9, -Math.atan2(vT.x, -vT.z) * 0.45));
      if (Math.abs(vT.z) < 0.2 && vT.y < 0.6) yaw = vT.x > 0 ? 0.3 : -0.3;
    } else if (o.stroke) yaw = strokePose(o.stroke.type, o.stroke.u, o.stroke.h);
    else { racketQuat(vT.set(0.25, 0.85, -0.45), vN.set(-1, 0.3, 0), qR); yaw = 0 }
    tYaw += (yaw - tYaw) * (1 - Math.exp(-dt * (o.racketQ ? 14 : 22)));
    torso.rotation.y = tYaw; torso.rotation.x = 0.05 * crouch + 0.1 * run;
    headJ.rotation.y = -tYaw * 0.7; headJ.rotation.x = -0.1;

    // racket arm: point the arm along the racket shaft (partly downward), then hang the racket on the hand
    root.updateMatrixWorld(true);
    vT.set(0, 1, 0).applyQuaternion(qR);
    const armDir = vN.copy(vT).multiplyScalar(0.8).add(_v.set(0.18, -0.62, 0)).normalize();
    armDir.applyQuaternion(root.getWorldQuaternion(rq));
    tq.setFromUnitVectors(DOWN, armDir);
    torso.getWorldQuaternion(qTmp).invert();
    A.R.sh.quaternion.copy(qTmp.multiply(tq));
    A.R.el.rotation.set(-0.25, 0, 0);
    // free arm: forward for balance, up for the toss
    const toss = o.serveToss ? 1 : 0;
    A.L.sh.rotation.set(lerp(-0.35 - 0.5 * run * Math.sin(ph), -2.6, toss), 0, lerp(-0.25 - 0.25 * crouch, -0.15, toss));
    A.L.el.rotation.set(lerp(-0.7 - 0.4 * run, -0.15, toss), 0, 0);
    root.updateMatrixWorld(true);
    A.R.wr.getWorldPosition(wp); root.worldToLocal(wp);
    racket.position.copy(wp);
    racket.quaternion.copy(qR);
    racket.translateY(-0.02);
  }
  return { root, racket, update, mat };
}
