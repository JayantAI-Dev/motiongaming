// First-person diver arms: black neoprene wetsuit sleeves, 3 mm gloves and a dive computer on the
// left wrist. They hang off the camera and swim a breaststroke each time you stroke.
import * as THREE from 'three';
import { underwater } from './uw.js?v=3';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = t => t * t * (3 - 2 * t);

// a tube from y=0 to y=1 with a radius profile, for limbs
function limbGeo(r0, r1, seg = 22) {
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    // slight muscle bulge in the first third
    const r = r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * 0.12 * (r0 + r1) * 0.5 * (1 - t * 0.6);
    pts.push(new THREE.Vector2(r, t));
  }
  const g = new THREE.LatheGeometry(pts, seg);
  return g;
}

// rounded palm: a box pulled toward an ellipsoid
function palmGeo() {
  const g = new THREE.BoxGeometry(0.082, 0.028, 0.092, 6, 3, 6);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const e = v.clone().multiply(new THREE.Vector3(1 / 0.041, 1 / 0.014, 1 / 0.046));
    const k = 0.55;
    const n = e.clone().normalize();
    e.lerp(n.multiplyScalar(Math.max(Math.abs(e.x), Math.abs(e.y), Math.abs(e.z))), k);
    v.set(e.x * 0.041, e.y * 0.014, e.z * 0.046);
    // back of the hand a little domed, palm a little cupped
    v.y += (1 - (v.x / 0.041) ** 2) * 0.004;
    v.z -= 0.046; // wrist at the origin, palm reaches forward (-z)
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function capsule(r, l) { const g = new THREE.CapsuleGeometry(r, l, 5, 12); g.rotateX(-Math.PI / 2); g.translate(0, 0, -l / 2); return g }

export function makeArms(camera, env) {
  const neo = underwater(new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.78, metalness: 0.0, envMap: env, envMapIntensity: 0.35 }), {
    key: 'neoprene', caustic: 0.7,
    vertexHead: 'varying vec3 vLP;', vertex: 'vLP = position;', fragHead: 'varying vec3 vLP;',
    // fine knit texture of neoprene fabric (in the limb's own space, so it does not swim)
    normal: 'uwBump = uwN3(vLP * vec3(900.0, 260.0, 900.0)) * 0.6 + uwN3(vLP * 2400.0) * 0.4;', bump: 0.0022,
  });
  const stripe = underwater(new THREE.MeshStandardMaterial({ color: 0x2b8fb0, roughness: 0.6, envMap: env, envMapIntensity: 0.4 }), { key: 'neostripe', caustic: 0.6 });
  const glove = underwater(new THREE.MeshStandardMaterial({ color: 0x1d2125, roughness: 0.62, envMap: env, envMapIntensity: 0.5 }), {
    key: 'glove', caustic: 0.8,
    vertexHead: 'varying vec3 vLP;', vertex: 'vLP = position;', fragHead: 'varying vec3 vLP;',
    normal: 'uwBump = uwN3(vLP * 1500.0);', bump: 0.0016,
  });
  const grip = underwater(new THREE.MeshStandardMaterial({ color: 0x30353a, roughness: 0.95 }), { key: 'grip', caustic: 0.3 });

  // dive computer screen
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96;
  const cx = cv.getContext('2d');
  const scrTex = new THREE.CanvasTexture(cv); scrTex.colorSpace = THREE.SRGBColorSpace;
  const scrMat = new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false, color: 0x9fb6bd });
  let scrKey = '';
  function drawScreen(air, depth) {
    const k = Math.round(air) + '|' + Math.round(depth);
    if (k === scrKey) return; scrKey = k;
    cx.fillStyle = '#041014'; cx.fillRect(0, 0, 128, 96);
    cx.fillStyle = air < 25 ? '#ff8a8a' : '#8ff3ff';
    cx.font = 'bold 40px system-ui,sans-serif'; cx.textAlign = 'center'; cx.fillText(Math.round(air) + '%', 64, 48);
    cx.font = '600 18px system-ui,sans-serif'; cx.fillStyle = '#cfe9f0'; cx.fillText(Math.round(depth) + ' m  AIR', 64, 78);
    scrTex.needsUpdate = true;
  }

  const upperG = limbGeo(0.052, 0.044), foreG = limbGeo(0.046, 0.032);
  const jointG = new THREE.SphereGeometry(1, 16, 12);
  const cuffG = new THREE.CylinderGeometry(0.0345, 0.036, 0.05, 22, 1, true); cuffG.rotateX(Math.PI / 2);
  const stripeG = new THREE.TorusGeometry(0.0335, 0.004, 6, 28);
  const palm = palmGeo();

  function arm(s) {
    const g = new THREE.Group();
    const up = new THREE.Mesh(upperG, neo), fo = new THREE.Mesh(foreG, neo);
    const el = new THREE.Mesh(jointG, neo); el.scale.setScalar(0.045);
    g.add(up, fo, el);
    // wrist: glove cuff over the sleeve, plus a coloured seam stripe on the sleeve
    const hand = new THREE.Group(); g.add(hand);
    const cuff = new THREE.Mesh(cuffG, glove); cuff.position.z = 0.012; hand.add(cuff);
    const str = new THREE.Mesh(stripeG, stripe); str.position.z = 0.055; hand.add(str);
    const pm = new THREE.Mesh(palm, glove); hand.add(pm);
    // fingers (index..little), each with two joints
    const fingers = [];
    const F = [[0.026, 0.044, 0.0098], [0.009, 0.05, 0.0102], [-0.009, 0.047, 0.0098], [-0.026, 0.038, 0.0088]];
    F.forEach(([x, l, r], i) => {
      const base = new THREE.Group(); base.position.set(x * s * -1, 0.0, -0.088 + Math.abs(x) * 0.25); hand.add(base);
      base.rotation.y = x * s * -0.25;
      const a = new THREE.Mesh(capsule(r, l * 0.52), glove); base.add(a);
      const mid = new THREE.Group(); mid.position.z = -l * 0.55; base.add(mid);
      const b = new THREE.Mesh(capsule(r * 0.92, l * 0.42), glove); mid.add(b);
      // grippy pads on the palm side
      const pad = new THREE.Mesh(capsule(r * 0.75, l * 0.36), grip); pad.position.y = -r * 0.45; pad.position.z = -l * 0.03; mid.add(pad);
      fingers.push({ base, mid, i });
    });
    // thumb: from the inner side of the palm, angled forward and in
    const tb = new THREE.Group(); tb.position.set(0.036 * s * -1, -0.006, -0.03); hand.add(tb);
    tb.rotation.set(-0.25, s * 0.75, s * 0.5);
    tb.add(new THREE.Mesh(capsule(0.0115, 0.036), glove));
    const tm = new THREE.Group(); tm.position.z = -0.04; tb.add(tm);
    tm.add(new THREE.Mesh(capsule(0.0105, 0.03), glove));
    tm.rotation.y = s * -0.35;
    // dive computer on the left wrist
    if (s < 0) {
      const dc = new THREE.Group(); dc.position.set(0, 0.034, 0.085); dc.rotation.x = -0.12; hand.add(dc);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.044, 2, 1, 2), underwater(new THREE.MeshStandardMaterial({ color: 0x2a2f33, roughness: 0.45, metalness: 0.3, envMap: env, envMapIntensity: 0.8 }), { key: 'dcbody', caustic: 0.6 }));
      dc.add(body);
      const bez = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0025, 6, 28), stripe); bez.rotation.x = Math.PI / 2; bez.position.y = 0.009; dc.add(bez);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.026), scrMat); scr.rotation.x = -Math.PI / 2; scr.rotation.z = 0; scr.position.y = 0.0085; dc.add(scr);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.005, 6, 28, Math.PI * 2), grip); strap.scale.set(1, 1, 2.2); strap.position.z = 0.0; strap.rotation.x = 0; dc.add(strap);
      strap.position.y = -0.034; strap.rotation.y = Math.PI / 2;
    }
    g.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.renderOrder = 2 } });
    return { g, up, fo, el, hand, fingers, s };
  }

  const root = new THREE.Group(); camera.add(root);
  const A = [arm(1), arm(-1)];
  A.forEach(a => root.add(a.g));
  root.visible = false;

  // breaststroke keyframes for the right hand in camera space: [x, y, z, palm roll, finger curl, wrist pitch]
  const K = [
    [0.0, 0.04, -0.2, -0.58, 0.25, 0.05, -0.1],
    [0.28, 0.34, -0.2, -0.5, 1.05, 0.08, -0.05],
    [0.52, 0.30, -0.37, -0.3, 0.35, 0.35, 0.25],
    [0.74, 0.07, -0.33, -0.32, -0.55, 0.3, 0.3],
    [1.0, 0.04, -0.2, -0.58, 0.25, 0.05, -0.1],
  ];
  function key(p) {
    for (let i = 0; i < K.length - 1; i++) if (p <= K[i + 1][0]) {
      const a = K[i], b = K[i + 1], t = sm((p - a[0]) / (b[0] - a[0]));
      return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t);
    }
    return K[0].slice(1);
  }

  const st = { p: 1, on: false, speed: 1 / 0.95, t: 0, bank: 0, pitch: 0 };
  const S = new THREE.Vector3(), H = new THREE.Vector3(), E = new THREE.Vector3(), d = new THREE.Vector3(), pole = new THREE.Vector3(), tmp = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const L1 = 0.31, L2 = 0.29;

  function place(seg, a, b) {
    d.subVectors(b, a); const l = d.length();
    seg.position.copy(a); seg.quaternion.setFromUnitVectors(Y, d.normalize()); seg.scale.set(1, l, 1);
  }

  return {
    root,
    stroke() { if (st.p > 0.62 || st.p >= 1) st.p = 0 },
    set visible(v) { root.visible = v },
    get visible() { return root.visible },
    update(dt, bank = 0, pitch = 0, air = 100, depth = 0) {
      st.t += dt;
      if (st.p < 1) st.p = Math.min(1, st.p + dt * st.speed);
      if (this.freeze != null) st.p = this.freeze;
      st.bank += (bank - st.bank) * Math.min(1, dt * 5); st.pitch += (pitch - st.pitch) * Math.min(1, dt * 5);
      const asp = camera.aspect, kx = clamp(asp / 1.6, 0.62, 1), ky = 1;
      // narrow portrait screens: hold the arms a little further out so they don't fill the view
      const far = clamp((1.1 - asp) / 0.6, 0, 1); root.position.set(0, -0.03 * far, -0.16 * far);
      const k = key(st.p);
      const idle = st.p >= 1 ? 1 : 0;
      for (const a of A) {
        const s = a.s;
        const sway = Math.sin(st.t * 1.3 + (s > 0 ? 0 : 1.7)) * 0.012 * (0.4 + idle);
        S.set(0.2 * s * Math.max(kx, 0.8), -0.31, 0.16);
        H.set(k[0] * s * kx + 0.07 * s * kx + st.bank * 0.03, k[1] * ky - st.pitch * 0.025 + sway, k[2] + sway * 0.5);
        // reach: two-bone IK, elbow pointing out and down
        d.subVectors(H, S); let dl = d.length();
        if (dl > L1 + L2 - 0.002) { d.setLength(L1 + L2 - 0.002); H.copy(S).add(d); dl = L1 + L2 - 0.002 }
        d.normalize();
        const aa = (L1 * L1 - L2 * L2 + dl * dl) / (2 * dl), h = Math.sqrt(Math.max(0, L1 * L1 - aa * aa));
        pole.set(0.75 * s, -0.65, 0.15); pole.addScaledVector(d, -pole.dot(d)).normalize();
        E.copy(S).addScaledVector(d, aa).addScaledVector(pole, h);
        place(a.up, S, E); place(a.fo, E, H); a.el.position.copy(E);
        // hand: fingers continue the forearm, palm down, rolled by the stroke
        tmp.subVectors(H, E).normalize();
        const z = tmp.clone().negate();
        const x = new THREE.Vector3().crossVectors(Y, z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
        m4.makeBasis(x, y, z); q.setFromRotationMatrix(m4);
        q2.setFromAxisAngle(tmp.set(0, 0, 1), k[3] * s + st.bank * 0.25); q.multiply(q2);
        q2.setFromAxisAngle(tmp.set(1, 0, 0), k[5]); q.multiply(q2);
        a.hand.position.copy(H); a.hand.quaternion.copy(q);
        const curl = clamp(k[4] + Math.sin(st.t * 0.9 + s) * 0.04, 0, 1);
        a.fingers.forEach(f => { f.base.rotation.x = -curl * (0.35 + f.i * 0.06) - 0.05; f.mid.rotation.x = -curl * 0.55 - 0.08 });
      }
      if (root.visible) drawScreen(air, depth);
    },
  };
}
