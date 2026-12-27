// A jet ski and its rider. The paint is worked out from the shape itself, so any colours fit; the rider is moved with
// inverse kinematics: hands stay on the bar, feet stay in the wells, and the body answers every bump.
import * as THREE from 'three';
import { mat, AIR } from './gfx.js?v=1';
import { shape } from './geo.js?v=1';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), cl = (v, a, b) => Math.max(a, Math.min(b, v)), ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const label = t => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.font = 'italic 800 92px Bungee, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(t.toUpperCase(), 256, 70, 490); const q = new THREE.CanvasTexture(c); q.anisotropy = 4; return q };
const PAINT = `uniform vec3 c0, c1, c2, c3; varying vec3 oP; varying vec4 vK; float bandE(float a, float w){ return smoothstep(w + .008, w - .008, abs(a)); }`;
const VS = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ck; varying vec3 oP; varying vec4 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; vK = ck;') };
const AO = s => s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vK.r; reflectedLight.indirectSpecular *= smoothstep(.1, .8, vK.r); reflectedLight.directDiffuse *= .4 + .6 * vK.r;');
function skiMat(u) {
  return mat(new THREE.MeshStandardMaterial({ roughness: .3, metalness: 0, envMapIntensity: 1.15 }), s => {
    Object.assign(s.uniforms, u); VS(s); AO(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D lbl; uniform float wetK;\n' + PAINT).replace('#include <color_fragment>', `
      float part = floor(vK.b * 10.2 + .5), rg = .24, mt = 0.; vec3 p = oP; float ax = abs(p.x); vec3 a = c0;
      if (part < .5) { float up = p.y - mix(-.07, .23, smoothstep(.5, 1.6, p.z)); a = mix(c2 * 1.2, c0, smoothstep(-.012, .012, up)); float sw = p.y - .02 - .055 * sin(p.z * 1.6 + .8) - .10 * smoothstep(.3, 1.5, p.z); a = mix(a, c1, bandE(sw, .022) * step(-.9, p.z) * smoothstep(1.35, 1.2, p.z) * step(0., up)); a = mix(a, c3, bandE(sw + .045, .010) * step(-1.2, p.z) * smoothstep(1.2, 1.0, p.z) * step(0., up)); vec2 q = vec2(p.x > 0. ? .5 - (p.z + .62) / 1.05 : .5 + (p.z + .62) / 1.05, (p.y + .045) / .19); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. && ax > .3) a = mix(a, c1, texture2D(lbl, q).a); }
      else if (part < 1.5) { a = vec3(.018); rg = .62; }
      else if (part < 2.5) { float well = smoothstep(.36, .30, p.z) * step(.255, ax) * step(p.y, .16) + step(p.z, -1.22); if (well > .5) { a = vec3(.03) + .025 * step(.5, fract(p.z * 14.)) ; rg = .85; } else { float hood = smoothstep(.30, .42, p.z); float cut = ax - .20 + .11 * (p.z - .5); a = mix(c1, c0, hood); a = mix(a, c1, hood * smoothstep(.012, -.012, abs(cut + .015) - .032)); a = mix(a, c2, hood * smoothstep(.01, -.01, abs(ax - .055 - .03 * (1.5 - p.z)) - .008) * step(.62, p.z)); a = mix(a, c3, hood * bandE(ax - .335 + .20 * (p.z - .4), .010)); a = mix(a, c2, smoothstep(.01, -.01, abs(p.z - 1.02 - ax * .9) - .012) * step(ax, .24) * hood); if (p.z < .3) a = mix(a, c0, smoothstep(.01, -.01, abs(p.y - .24) - .035)); } }
      else if (part < 3.5) { a = c2; rg = .55; a = mix(a, c1, smoothstep(.012, -.012, abs(ax - .115 - .02 * p.z) - .016)); a = mix(a, c0, smoothstep(.02, .0, abs(p.z + .40) - .03)); a *= .92 + .08 * sin(p.z * 60.) * step(ax, .1); }
      else if (part < 4.5) { a = mix(c0, c2, smoothstep(.008, -.008, ax - .075)); a = mix(a, c1, bandE(ax - .10, .012)); }
      else if (part < 5.5) { a = vec3(.42, .43, .45); rg = .28; mt = .9; }
      else { a = vec3(.012, .018, .024); rg = .06; }
      diffuseColor.rgb = a; `).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mt;');
  }, 'ski');
}
function riderMat(u) {
  return mat(new THREE.MeshStandardMaterial({ roughness: .7 }), s => {
    Object.assign(s.uniforms, u); VS(s); AO(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PAINT).replace('#include <color_fragment>', `
      float part = floor(vK.b * 10.2 + .5), rg = .62; vec3 p = oP; float ax = abs(p.x); vec3 a = c0;
      if (part < .5) { a = c0; float arm = step(.20, ax) * step(.12, p.y); a = mix(a, c1, arm * smoothstep(.008, -.008, abs(p.y - .33 + (ax - .24) * .5) - .014)); a = mix(a, c0 * .45, arm * smoothstep(.01, -.01, abs(p.z - .33) - .05)); float leg = step(p.y, .07); a = mix(a, c1, leg * smoothstep(.006, -.006, abs(p.y - .012 - p.z * .04) - .012) * step(.12, p.z)); a = mix(a, c0 * .4, leg * smoothstep(.02, -.02, length(p - vec3(sign(p.x) * .225, -.01, .47)) - .085)); a = mix(a, c1, leg * smoothstep(.006, -.006, abs(p.y + .27) - .012)); if (p.y > .49) a = c0 * .5; rg = .5; }
      else if (part < 1.5) { a = c2; float y = p.y - p.z * .28; a = mix(a, vec3(.03), smoothstep(.006, -.006, abs(y - .16) - .015)); a = mix(a, vec3(.03), smoothstep(.006, -.006, abs(y - .27) - .015)); a = mix(a, c1, step(.40, y)); a = mix(a, vec3(.03), smoothstep(.004, -.004, ax - .006) * step(.12, p.z)); rg = .78; }
      else if (part < 2.5) { a = c3; float y = p.y - .67; a = mix(a, c1, smoothstep(.006, -.006, abs(ax - .040) - .012) * step(.0, y)); a = mix(a, vec3(.02), step(y, -.075) * step(.23, p.z) * step(ax, .06)); rg = .16; }
      else if (part < 3.5) { a = vec3(.010, .014, .022); rg = .04; }
      else if (part < 4.5) { a = mix(vec3(.025), c1, step(.52, p.z) * step(.27, p.y)); rg = .7; }
      else { a = mix(vec3(.03), c1, smoothstep(.006, -.006, abs(p.y + .515) - .008)); rg = .7; }
      diffuseColor.rgb = a;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rg;');
  }, 'rider');
}
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const frame = (d, pole, out) => { _y.copy(d).normalize(); _x.crossVectors(_y, pole).normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)) };
export class Craft {
  static async make(o) { const l = o.lod ? 1 : 0; return new Craft(await shape('ski' + l), await shape('rider' + l), o) }
  constructor(sg, rg, { ski, suit, name = '' }) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); const col = a => ({ c0: { value: new THREE.Color(a[0]) }, c1: { value: new THREE.Color(a[1]) }, c2: { value: new THREE.Color(a[2]) }, c3: { value: new THREE.Color(a[3]) } }); this.us = { ...col(ski), lbl: { value: label(name) }, wetK: { value: 0 } }; this.ur = col(suit);
    const s = this.ski = new THREE.Mesh(sg, skiMat(this.us)); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; this.body.add(s); const h = rg.userData; this.J = {}; for (const k in h.joints) this.J[k] = V(...h.joints[k]); this.bn = h.bones; const B = this.B = {}, bones = h.bones.map(n => { const b = new THREE.Bone(); b.position.copy(this.J[n]); B[n] = b; return b }), inv = h.bones.map(n => new THREE.Matrix4().makeTranslation(-this.J[n].x, -this.J[n].y, -this.J[n].z)); const g = this.man = new THREE.Group(); g.position.set(0, .685, -.27); this.body.add(g);
    const m = this.mesh = new THREE.SkinnedMesh(rg, riderMat(this.ur)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; bones.forEach(b => g.add(b)); g.add(m); m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4()); this.sk = m.skeleton;
    this.R = {}; for (const [a, b, c, p] of [['arm', 'fore', 'hand', [1, -.7, -.2]], ['thigh', 'shin', 'foot', [.35, .9, .7]]]) for (const s of 'LR') { const A = this.J[a + s], M = this.J[b + s], E = this.J[c + s], pole = V(p[0] * (s === 'L' ? 1 : -1), p[1], p[2]), d1 = M.clone().sub(A), d2 = E.clone().sub(M), bend = V().crossVectors(d1, d2).normalize(), P1 = V().crossVectors(bend, d1).normalize(), P2 = V().crossVectors(bend, d2).normalize(); this.R[a + s] = { a: a + s, b: b + s, l1: d1.length(), l2: d2.length(), q1: frame(d1, P1, new THREE.Quaternion()).invert(), q2: frame(d2, P2, new THREE.Quaternion()).invert(), pole, hs: P1.dot(d2) > 0 ? 1 : -1 } }
    this.p = { lean: 0, stand: 0, low: 0, bar: 0, up: 0, look: 0, bump: 0, vb: 0, kick: 0 }; this.t = Math.random() * 9;
  }
  paint(ski, suit, name) { ski.forEach((c, i) => this.us['c' + i].value.set(c)); if (suit) suit.forEach((c, i) => this.ur['c' + i].value.set(c)); if (name) { this.us.lbl.value.dispose(); this.us.lbl.value = label(name) } }
  limb(R, A, T) { const D = V().subVectors(T, A), L = cl(D.length(), .05, R.l1 + R.l2 - .004); D.normalize(); const c = cl((R.l1 * R.l1 + L * L - R.l2 * R.l2) / (2 * R.l1 * L), -1, 1), pl = R.pole.clone().addScaledVector(D, -R.pole.dot(D)).normalize(), M = A.clone().addScaledVector(D, c * R.l1).addScaledVector(pl, Math.sqrt(1 - c * c) * R.l1), E = A.clone().addScaledVector(D, L), d1 = M.clone().sub(A), d2 = E.clone().sub(M), bend = V().crossVectors(d1, d2).normalize(), a = this.B[R.a], b = this.B[R.b]; a.position.copy(A); frame(d1, V().crossVectors(bend, d1).normalize(), a.quaternion).multiply(R.q1); b.position.copy(M); frame(d2, V().crossVectors(bend, d2).normalize(), b.quaternion).multiply(R.q2) }
  // lean -1..1 (right is +), stand 0..1, low = tucked behind the bar, up = arm in the air, acc = vertical jolt, kick = superman
  pose(dt, { lean = 0, stand = 0, low = 0, up = 0, acc = 0, look = 0, kick = 0, bar = lean } = {}) {
    const p = this.p, B = this.B, J = this.J; this.t += dt; const T = this.t; p.lean = damp(p.lean, lean, 7, dt); p.stand = damp(p.stand, stand, 9, dt); p.low = damp(p.low, low, 5, dt); p.bar = damp(p.bar, bar, 12, dt); p.up = damp(p.up, up, 8, dt); p.look = damp(p.look, look, 6, dt); p.kick = damp(p.kick, kick, 9, dt); p.vb += (-acc * .012 - p.bump * 160 - p.vb * 16) * dt; p.bump = cl(p.bump + p.vb * dt, -.12, .10);
    const L = p.lean, S = p.stand, K = p.kick, br = Math.sin(T * 2.1) * .004, hip = V(-L * .13, S * .23 + p.bump + br + K * .55, -.02 - S * .10 - p.low * .03 - K * .75), pit = .02 + p.low * .30 + S * .30 - p.up * .22 + K * .85 - p.bump * .8, qh = new THREE.Quaternion().setFromEuler(new THREE.Euler(pit * .5, -L * .10, L * .16)), qc = new THREE.Quaternion().setFromEuler(new THREE.Euler(pit, -L * .28, L * .30)), qd = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pit * .25 + p.low * .1, -L * .45 - p.look, L * .10)); if (!isFinite(hip.y)) { p.bump = p.vb = 0; return }
    B.hips.position.copy(hip); B.hips.quaternion.copy(qh); const ch = J.chest.clone().applyQuaternion(qh).add(hip); B.chest.position.copy(ch); B.chest.quaternion.copy(qc); const at = n => J[n].clone().sub(J.chest).applyQuaternion(qc).add(ch); B.head.position.copy(at('head')); B.head.quaternion.copy(qd);
    const sb = -p.bar * .42, piv = V(0, .885, .44).sub(this.man.position), g = this.man; for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, h = V(k * .335, .025, -.075).applyAxisAngle(_y.set(0, 1, .25).normalize(), sb).add(piv); if (s === 'R' && p.up > .01) h.lerp(V(-.30 + Math.sin(T * 7) * .05, 1.02 + Math.sin(T * 14) * .03, .10), ss(0, 1, p.up)); this.limb(this.R['arm' + s], at('arm' + s), h); const f = V(k * .385, .155, .06).sub(g.position); if (K > .01) f.lerp(V(k * .16, .62 + Math.sin(T * 5 + k) * .06, -1.55), ss(0, 1, K)); this.limb(this.R['thigh' + s], J['thigh' + s].clone().applyQuaternion(qh).add(hip), f) }
  }
  free() { this.root.removeFromParent(); this.ski.material.dispose(); this.mesh.material.dispose(); this.us.lbl.value.dispose(); this.sk.dispose() }
}
