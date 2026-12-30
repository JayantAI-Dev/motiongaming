// The kids: rigged 3D models sculpted in Blender (tools/kids.py + tools/rig.py), 11 bones that all point
// straight up at rest, so a limb hangs along -y from its bone and turning a bone works like turning a joint.
// Each kid gets its own colours (materials are recoloured by name) and a procedural animation:
// stand, bat (stance, backlift, swing), bowl (run-up and delivery), run, field, catch, throw, cheer, sit.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { bat as makeBat } from './world.js?v=1';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DOWN = V(0, -1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export const VARIANTS = ['boy', 'boy2', 'girl', 'girlcap', 'capboy', 'glasses', 'dadi'];
const MODELS = {};
let loading = null;
export function loadKids(onProgress) {
  if (loading) return loading;
  const gl = new GLTFLoader(); let n = 0;
  loading = Promise.all(VARIANTS.map(k => gl.loadAsync(new URL(`../models/${k}.glb?v=1`, import.meta.url).href).then(g => { MODELS[k] = g.scene; n++; onProgress && onProgress(n / VARIANTS.length) })));
  return loading;
}

// the cast and team kits
export const SKINS = ['#8d5a3b', '#a36b45', '#7a4a2e', '#b77d55', '#6b4129', '#9a6440'];
export const CAST = {
  golu: { v: 'boy', skin: '#a36b45', shirt: '#2bb3a3', shorts: '#2a3350', hair: '#15100c', h: 1.48, num: 11 },
  meera: { v: 'girlcap', skin: '#b77d55', shirt: '#f2f2f2', shorts: '#16a394', hair: '#1a120d', cap: '#16a394', h: 1.5 },
  pappu: { v: 'glasses', skin: '#6b4129', shirt: '#ffd23f', shorts: '#3c3c48', hair: '#0e0b08', h: 1.46 },
  bunty: { v: 'capboy', skin: '#7a4a2e', shirt: '#c7354a', shorts: '#1b1b22', hair: '#0e0b08', cap: '#1b1b22', band: '#ffd23f', h: 1.62 },
  dadi: { v: 'dadi', skin: '#b77d55', shirt: '#b06ad9', shorts: '#b06ad9', hair: '#d8d8d8', h: 1.42 },
};

// team kit: shirt colour per team
export function teamKid(team, i, extra = {}) {
  const v = ['boy2', 'girl', 'boy', 'capboy', 'boy2', 'girl', 'glasses'][i % 7];
  return Object.assign({ v, skin: SKINS[(i * 3 + team.shirt.length) % SKINS.length], shirt: team.shirt, shorts: team.shorts || '#2a3350', hair: '#15100c', cap: team.cap || '#2a3350', band: team.shirt, h: 1.4 + ((i * 37) % 20) / 100 }, extra);
}

// IK: turn a 2-bone limb (bone + its child) so its end reaches target (both in the limb's parent space)
function point(b, d) { b.quaternion.setFromUnitVectors(DOWN, d.lengthSq() > 1e-8 ? d.clone().normalize() : DOWN) }
const _t = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion();
function reach(up, lo, a, b, target, pole) {
  const S = up.position, D = _t.copy(target).sub(S); const d = clamp(D.length(), 0.02, (a + b) * 0.999); D.normalize();
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const perp = pole.clone().sub(D.clone().multiplyScalar(pole.dot(D))); if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1); perp.normalize();
  const E = _e.copy(S).addScaledVector(D, a * cosA).addScaledVector(perp, a * sinA);
  point(up, E.clone().sub(S));
  const H = S.clone().addScaledVector(D, d);
  point(lo, H.sub(E).applyQuaternion(_q.copy(up.quaternion).invert()));
}

const ARM = [0.2, 0.3], LEG = [0.224, 0.476];
// swing key frames in the batter's own space (bowler towards +x, off side +z, up +y): hand position + bat direction
const SW = {
  stance: [V(-0.02, 0.84, 0.3), V(-0.12, -1, 0.1)],
  back: [V(-0.16, 1.2, 0.2), V(-0.5, 0.78, -0.35)],
  hit: [V(0.14, 0.86, 0.36), V(0.3, -0.92, 0.2)],
  follow: [V(0.1, 1.38, 0.05), V(-0.25, 0.55, -0.8)],
};
const _m = new THREE.Matrix4();

export class Kid {
  constructor(o) {
    this.o = o;
    const src = MODELS[o.v] || MODELS.boy;
    this.model = cloneSkinned(src);
    this.root = new THREE.Group(); this.root.add(this.model);
    const sc = (o.h || 1.5) / 1.5; this.model.scale.setScalar(sc); this.sc = sc;
    this.bones = {};
    this.model.traverse(m => {
      if (m.isBone) this.bones[m.name] = m;
      if (m.isMesh) {
        m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
        const mt = m.material.clone(); const n = mt.name;
        const col = { skin: o.skin, shirt: o.shirt, shorts: o.shorts, hair: o.hair, brow: o.hair === '#d8d8d8' ? '#9a9a9a' : o.hair, cap: o.cap, band: o.band }[n];
        if (col) mt.color.set(col);
        m.material = mt;
      }
    });
    this.b = this.bones;
    this.anim = 'idle'; this.t = 0; this.phase = Math.random() * 6; this.prm = {};
    this.bat = null; this.look = null; this.speed = 0;
  }
  holdBat() { if (!this.bat) { this.bat = makeBat(); this.root.add(this.bat) } return this.bat }
  dropBat() { if (this.bat) { this.root.remove(this.bat); this.bat = null } }
  set(anim, prm = {}) { if (this.anim !== anim) { this.anim = anim; this.t = 0 } this.prm = Object.assign(this.prm, prm) }
  play(anim, prm = {}) { this.anim = anim; this.t = 0; this.prm = prm }
  // model-space point -> parent space of a bone
  toLocal(bone, p) { return bone.parent.worldToLocal(this.model.localToWorld(p.clone().divideScalar(1))) }
  handTo(side, p, pole) {
    const up = this.b['arm' + side], lo = this.b['fore' + side]; this.model.updateMatrixWorld(true);
    reach(up, lo, ARM[0], ARM[1], this.toLocal(up, p), pole || V(side === 'L' ? 0.4 : -0.4, -1, -0.4));
  }
  footTo(side, p, pole) {
    const up = this.b['leg' + side], lo = this.b['shin' + side]; this.model.updateMatrixWorld(true);
    reach(up, lo, LEG[0], LEG[1], this.toLocal(up, p), pole || V(0, 0, 1));
  }
  rest() { for (const k in this.b) this.b[k].quaternion.identity(); this.b.hips.position.y = 0.74; this.model.position.set(0, 0, 0) }
  // simple forward kinematics helpers (directions in parent space)
  limb(name, up, lo) { point(this.b[name === 'L' || name === 'R' ? 'arm' + name : name], up); }
  arm(side, up, lo) { point(this.b['arm' + side], up); point(this.b['fore' + side], lo) }
  leg(side, up, lo) { point(this.b['leg' + side], up); point(this.b['shin' + side], lo) }
  spine(yaw = 0, pitch = 0, roll = 0) { this.b.spine.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')) }
  head(yaw = 0, pitch = 0) { this.b.head.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')) }
  hips(yaw = 0, pitch = 0, drop = 0) { this.b.hips.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ')); this.b.hips.position.y = 0.74 - drop }
  runCycle(ph, amt = 1) {
    const s = Math.sin(ph), c = Math.cos(ph);
    const th = 0.75 * amt;
    this.leg('L', V(0, -Math.cos(s * th), Math.sin(s * th)), V(0, -1, -clamp(-c, 0, 1) * 1.6 * amt - 0.15));
    this.leg('R', V(0, -Math.cos(-s * th), Math.sin(-s * th)), V(0, -1, -clamp(c, 0, 1) * 1.6 * amt - 0.15));
    this.arm('L', V(0.12, -1, -s * 0.9 * amt), V(0, -0.4, 1));
    this.arm('R', V(-0.12, -1, s * 0.9 * amt), V(0, -0.4, 1));
    this.b.hips.position.y = 0.74 - 0.03 * amt + Math.abs(Math.sin(ph)) * 0.04 * amt;
    this.spine(0, 0.18 * amt, 0); this.head(0, -0.12 * amt);
  }
  update(dt) {
    this.t += dt; const t = this.t, p = this.prm;
    this.rest();
    const A = this.anim;
    if (A === 'idle' || A === 'watch') {
      const br = Math.sin(this.phase + t * 2) * 0.02;
      this.arm('L', V(0.25, -1, 0.02), V(0.05, -1, 0.15)); this.arm('R', V(-0.25, -1, 0.02), V(-0.05, -1, 0.15));
      this.leg('L', V(0.06, -1, 0), V(0, -1, 0)); this.leg('R', V(-0.06, -1, 0), V(0, -1, 0));
      this.spine(0, br, 0); this.head(p.look || 0, -0.05);
    } else if (A === 'field') {
      // ready crouch, hands on knees
      const k = 0.12 + Math.sin(this.phase + t * 3) * 0.01;
      this.hips(0, 0.25, k); this.spine(0, 0.35, 0); this.head(0, -0.5);
      this.footTo('L', V(0.16, 0.0, 0.06)); this.footTo('R', V(-0.16, 0.0, 0.06));
      this.handTo('L', V(0.13, 0.5, 0.22)); this.handTo('R', V(-0.13, 0.5, 0.22));
    } else if (A === 'run') {
      this.phase += dt * (p.rate || 11); this.runCycle(this.phase, p.amt ?? 1);
    } else if (A === 'cheer') {
      const j = Math.abs(Math.sin(this.phase + t * 7)) * 0.08;
      this.model.position.y = j;
      this.arm('L', V(0.45, 1, 0.1), V(0.2, 1, 0.1)); this.arm('R', V(-0.45, 1, 0.1), V(-0.2, 1, 0.1));
      this.leg('L', V(0.08, -1, 0.05), V(0, -1, -0.1)); this.leg('R', V(-0.08, -1, 0.05), V(0, -1, -0.1)); this.head(0, -0.2);
    } else if (A === 'sad') {
      this.spine(0, 0.3, 0); this.head(0, 0.5);
      this.arm('L', V(0.1, -1, 0.1), V(0, -1, 0.1)); this.arm('R', V(-0.1, -1, 0.1), V(0, -1, 0.1));
    } else if (A === 'sit') {
      this.model.position.y = p.seat ?? 0.45;
      this.hips(0, 0, 0); this.leg('L', V(0.08, -0.15, 1), V(0, -1, 0.05)); this.leg('R', V(-0.08, -0.15, 1), V(0, -1, 0.05));
      this.arm('L', V(0.2, -1, 0.3), V(0, -1, 0.5)); this.arm('R', V(-0.2, -1, 0.3), V(0, -1, 0.5)); this.head(p.look || 0, -0.1);
    } else if (A === 'appeal') {
      this.arm('L', V(0.3, 1, 0.3), V(0.1, 1, 0.2)); this.arm('R', V(-0.3, 1, 0.3), V(-0.1, 1, 0.2)); this.spine(0, -0.15, 0); this.head(0, -0.3);
      this.leg('L', V(0.1, -1, 0.2), V(0, -1, 0)); this.leg('R', V(-0.1, -1, -0.15), V(0, -1, -0.2));
    } else if (A === 'catch') {
      // hands up together in front, towards p.at (model space)
      const at = p.at || V(0, 1.6, 0.5);
      this.handTo('L', at.clone().add(V(0.06, 0, 0))); this.handTo('R', at.clone().add(V(-0.06, 0, 0)));
      this.head(0, -0.4);
    } else if (A === 'pick') {
      this.hips(0, 0.5, 0.25); this.spine(0, 0.6, 0); this.head(0, -0.6);
      this.footTo('L', V(0.15, 0, 0.18)); this.footTo('R', V(-0.15, 0, -0.12));
      this.handTo('R', V(-0.05, 0.1, 0.45)); this.handTo('L', V(0.1, 0.15, 0.42));
    } else if (A === 'throw') {
      const u = clamp(t / 0.45, 0, 1), th = lerp(0.45, 1.5, ease(u)) * Math.PI;
      this.arm('R', V(-0.15, -Math.cos(th), -Math.sin(th)), V(0, -Math.cos(th), -Math.sin(th) + 0.3));
      this.arm('L', V(0.3, 0.2 - u, 0.9), V(0, 0, 1)); this.spine(lerp(0.4, -0.4, u), 0.1, 0);
      this.leg('L', V(0, -1, 0.3), V(0, -1, 0)); this.leg('R', V(0, -1, -0.3), V(0, -1, 0));
    } else if (A === 'bat') this.batPose(p);
    else if (A === 'bowl') this.bowlPose(p, dt);
    else if (A === 'umpire') {
      this.arm('L', V(0.2, -1, 0.1), V(0, -1, 0.2)); this.arm('R', p.out ? V(-0.1, 1, 0.3) : V(-0.2, -1, 0.1), p.out ? V(0, 1, 0.1) : V(0, -1, 0.2)); this.head(p.look || 0, 0);
    }
    if (this.look && A !== 'bat') { }
  }
  // batting: p.u = swing progress (0 = backlift, 0.5 = contact, 1 = follow through); p.aim -1 leg .. 1 off; p.loft 0..1
  batPose(p) {
    const bat = this.holdBat();
    // stance: side on, knees bent a little, looking down the pitch (+x)
    this.hips(0.25, 0.05, 0.05); this.spine(0.15, 0.2, 0);
    this.footTo('L', V(0.2, 0, 0.12), V(1, 0, 0.6)); this.footTo('R', V(-0.18, 0, 0.1), V(1, 0, 0.6));
    let h, d;
    const mode = p.mode || 'ready';
    const key = k => [SW[k][0].clone(), SW[k][1].clone()];
    if (mode === 'ready') {
      const w = clamp(p.w ?? 0, 0, 1); // 0 = bat grounded, 1 = backlift
      const a = key('stance'), b = key('back');
      h = a[0].lerp(b[0], ease(w)); d = a[1].lerp(b[1], ease(w)).normalize();
    } else {
      const u = clamp(p.u, 0, 1), aim = clamp(p.aim || 0, -1, 1), loft = p.loft || 0;
      const hit = key('hit'), fol = key('follow');
      // aim turns the contact and follow-through around the batter
      const rot = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -aim * 0.8);
      hit[1].applyQuaternion(rot); fol[0].applyQuaternion(rot); fol[1].applyQuaternion(rot);
      fol[0].y += loft * 0.12;
      if (u < 0.5) { const k = ease(u / 0.5); const b = key('back'); h = b[0].lerp(hit[0], k); d = b[1].lerp(hit[1], k).normalize() }
      else { const k = ease((u - 0.5) / 0.5); h = hit[0].lerp(fol[0], k); d = hit[1].lerp(fol[1], k).normalize() }
      this.spine(lerp(0.15, 0.15 + 0.9 * clamp((u - 0.35) / 0.6, 0, 1), 1), 0.15, 0);
      this.hips(lerp(0.25, 0.7, clamp((u - 0.4) / 0.6, 0, 1)), 0.05, 0.05);
    }
    // hands at the top of the handle; the bat hangs from them
    bat.position.copy(h).add(V(0, 0.02, 0));
    bat.quaternion.setFromUnitVectors(DOWN, d);
    this.batTip = h.clone().addScaledVector(d, 0.8);
    this.handTo('R', h.clone().addScaledVector(d, 0.1), V(-0.3, -1, -0.5));
    this.handTo('L', h.clone().addScaledVector(d, -0.0), V(0.4, -1, 0.3));
    this.head(1.25 - (this.b.spine.rotation.y + this.b.hips.rotation.y) * 0.9, -0.1);
  }
  // bowling: p.u 0..1 through the delivery (release at 0.62); right-arm over
  bowlPose(p, dt) {
    const u = clamp(p.u ?? 0, 0, 1);
    if (p.running) { this.phase += dt * 12; this.runCycle(this.phase, 0.9); return }
    const th = lerp(0.15, 1.95, ease(u)) * Math.PI;
    this.arm('R', V(-0.12, -Math.cos(th), -Math.sin(th)), V(0, -Math.cos(th), -Math.sin(th)));
    const fa = clamp(u * 2, 0, 1);
    this.arm('L', V(0.25, lerp(0.9, -0.6, fa), lerp(0.4, 0.5, fa)), V(0.1, lerp(1, -0.8, fa), 0.4));
    this.spine(lerp(0.5, -0.4, u), lerp(-0.15, 0.35, u), 0);
    this.leg('L', V(0, -1, lerp(0.5, 0.25, u)), V(0, -1, 0.1)); this.leg('R', V(0, -1, lerp(-0.4, -0.15, u)), V(0, -1, -lerp(0.6, 0.2, u)));
    this.head(0, -0.1);
  }
  // world position of the right hand (for ball release / ball in hand)
  handWorld(side = 'R', out = new THREE.Vector3()) { this.model.updateMatrixWorld(true); return this.b['fore' + side].localToWorld(out.set(0, -0.31, 0)) }
}
