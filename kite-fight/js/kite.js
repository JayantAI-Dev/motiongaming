// A paper fighter kite (patang): bowed diamond of tissue paper on a bamboo spine and bow, a little
// paper tail, painted designs. The paper glows when the sun is behind it. Strings are drawn with
// screen-space lines so they stay crisp and thin at any distance.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { canvasTex } from './scene.js?v=1';

const texCache = new Map();
// designs are drawn in the kite's own square: the diamond fills it corner to corner
export function kiteTexture(design, col, col2) {
  const key = design + col + col2; if (texCache.has(key)) return texCache.get(key);
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    // paper fibres
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1) }
    g.fillStyle = col2;
    const cx = w / 2, cy = h / 2;
    if (design === 'moon') { g.beginPath(); g.arc(cx, cy * 0.92, 46, 0, 7); g.fill() }
    else if (design === 'half') { g.beginPath(); g.moveTo(cx, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(cx, h); g.fill() }
    else if (design === 'stripe') { for (const y of [0.3, 0.5, 0.7]) g.fillRect(0, h * y - 11, w, 22) }
    else if (design === 'tri') { g.beginPath(); g.moveTo(cx, 0); g.lineTo(w, cy * 0.75); g.lineTo(0, cy * 0.75); g.fill() }
    else if (design === 'eye') {
      g.beginPath(); g.ellipse(cx, cy * 0.95, 60, 80, 0, 0, 7); g.fill();
      g.fillStyle = '#0f766e'; g.beginPath(); g.ellipse(cx, cy * 0.95, 38, 52, 0, 0, 7); g.fill();
      g.fillStyle = '#facc15'; g.beginPath(); g.ellipse(cx, cy * 0.95, 18, 24, 0, 0, 7); g.fill();
    } else if (design === 'cheel') {
      g.fillStyle = col2; g.lineWidth = 7; g.strokeStyle = col2;
      g.beginPath(); g.moveTo(cx, 30); g.lineTo(cx + 70, cy); g.lineTo(cx, h - 30); g.lineTo(cx - 70, cy); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(cx - 60, cy + 6); g.quadraticCurveTo(cx, cy - 40, cx + 60, cy + 6); g.quadraticCurveTo(cx, cy - 10, cx - 60, cy + 6); g.fill();
    } else if (design === 'sultan') {
      g.beginPath(); g.moveTo(cx, 0); g.lineTo(w, cy); g.lineTo(cx, cy * 1.1); g.lineTo(0, cy); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy * 0.62, 20, 0, 7); g.fill();
      g.strokeStyle = col2; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy * 0.62, 30, 0, 7); g.stroke();
    }
    // a pasted border strip along the edges
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(cx, 3); g.lineTo(w - 3, cy); g.lineTo(cx, h - 3); g.lineTo(3, cy); g.closePath(); g.stroke();
  }, { aniso: 4 });
  texCache.set(key, t); return t;
}

// bowed diamond: the square (u,v) maps to the diamond, curved back along the bow
function kiteGeometry() {
  const N = 10, pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = i / N, v = j / N;
    // diamond corners: top (0,1), right (1,0.12), bottom (0,-1), left (-1,0.12)
    const a = u - v, b = u + v - 1; // -1..1
    const x = a * 0.95, y = b + 0.12 * (1 - Math.abs(b));
    const z = -0.22 * (1 - x * x) * (y > 0 ? 1 : 0.6) + 0.05 * y; // bowed back, more at the top
    pos.push(x, y, z);
    // uv in the square texture: top corner at (0.5,0)
    uv.push((a + 1) / 2, (b + 1) / 2);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
let KG = null, STICK = null, BOW = null, TAILG = null;
const bambooMat = new THREE.MeshStandardMaterial({ color: '#c9a66b', roughness: 0.7 });

export function makeKite({ design = 'moon', col = '#f43f5e', col2 = '#fff4d6', scale = 1.6 } = {}) {
  if (!KG) {
    KG = kiteGeometry();
    STICK = new THREE.CylinderGeometry(0.018, 0.022, 2.05, 5); STICK.translate(0, 0.02, 0.03);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.95, 0.12, 0), new THREE.Vector3(0, 0.72, -0.5), new THREE.Vector3(0.95, 0.12, 0));
    BOW = new THREE.TubeGeometry(curve, 16, 0.016, 4, false);
    TAILG = new THREE.BufferGeometry();
    TAILG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.22, -0.38, 0, 0.22, -0.38, 0, 0, -0.3, 0], 3));
    TAILG.setIndex([0, 1, 3, 0, 3, 2]); TAILG.computeVertexNormals();
  }
  const tex = kiteTexture(design, col, col2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.1, roughness: 0.82, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const paper = new THREE.Mesh(KG, mat); paper.castShadow = true; body.add(paper);
  body.add(new THREE.Mesh(STICK, bambooMat));
  body.add(new THREE.Mesh(BOW, bambooMat));
  // tail: two small paper flags hinged at the bottom tip
  const tailMat = new THREE.MeshStandardMaterial({ color: col2, emissive: col2, emissiveIntensity: 0.15, side: THREE.DoubleSide, roughness: 0.8 });
  const tail = new THREE.Group(); tail.position.set(0, -1.0, 0.02); body.add(tail);
  const t1 = new THREE.Mesh(TAILG, tailMat); tail.add(t1);
  const t2 = new THREE.Mesh(TAILG, tailMat); t2.position.y = -0.32; t2.scale.setScalar(0.8); t1.add(t2);
  g.scale.setScalar(scale);
  g.userData = { body, tail, t1, t2, mat, tailMat, phase: Math.random() * 10 };
  return g;
}
// per-frame: flutter, bank toward the nose, paper glow when the sun is behind it
const _v = new THREE.Vector3();
export function animKite(k, t, ang, speed, camPos, sunDir, nightGlow = 0, backK = 1) {
  const u = k.userData, ph = u.phase;
  u.body.rotation.z = -ang;
  u.body.rotation.x = Math.sin(t * 7 + ph) * 0.05 * (1 + speed * 0.04);
  u.body.rotation.y = Math.sin(t * 5.3 + ph) * 0.06;
  u.tail.rotation.x = Math.sin(t * 13 + ph) * 0.35;
  u.tail.rotation.z = Math.sin(t * 9 + ph) * 0.25 + ang * 0.4;
  u.t2.rotation.z = Math.sin(t * 15 + ph + 1) * 0.4;
  _v.copy(k.position).sub(camPos).normalize();
  const back = Math.max(0, _v.dot(sunDir));
  u.mat.emissiveIntensity = 0.08 + Math.pow(back, 3) * 0.9 * backK + nightGlow;
  u.tailMat.emissiveIntensity = 0.12 + Math.pow(back, 3) * 0.6 * backK + nightGlow;
}

// A string: anchor (hand on the terrace) to the kite, sagging when slack, optionally through a
// crossing point when two strings are tangled in a pech.
export function makeString(color, width = 1.6) {
  const N = 22;
  const geo = new LineGeometry(); geo.setPositions(new Float32Array((N + 1) * 3));
  const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity: 0.92, depthWrite: false, worldUnits: false });
  const line = new Line2(geo, mat); line.frustumCulled = false; line.renderOrder = 2;
  const pts = new Float32Array((N + 1) * 3);
  const P = new THREE.Vector3(), Q = new THREE.Vector3();
  return {
    line, mat, pts, N,
    // a, b: anchor and kite; sag in world units; via: optional point on the line to pass through
    set(a, b, sag, via = null, viaT = 0.6) {
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        if (via) {
          if (t <= viaT) { const s = t / viaT; P.lerpVectors(a, via, s); P.y -= sag * 0.6 * 4 * s * (1 - s) }
          else { const s = (t - viaT) / (1 - viaT); P.lerpVectors(via, b, s); P.y -= sag * 0.25 * 4 * s * (1 - s) }
        } else { P.lerpVectors(a, b, t); P.y -= sag * 4 * t * (1 - t) * (1 - t * 0.35) }
        pts[i * 3] = P.x; pts[i * 3 + 1] = P.y; pts[i * 3 + 2] = P.z;
      }
      geo.setPositions(pts);
    },
    point(t, out = Q) { const f = t * N, i = Math.min(N - 1, Math.floor(f)), r = f - i; out.set(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]).lerp(_v.set(pts[i * 3 + 3], pts[i * 3 + 4], pts[i * 3 + 5]), r); return out },
  };
}
export function setLineRes(mats, w, h) { mats.forEach(m => m.resolution.set(w, h)) }
