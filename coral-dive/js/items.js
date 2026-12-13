// Things to swim through: glowing pearls, air bubble pockets (above vents), ghost nets to cut free,
// and warm currents that carry you. Laid out ahead of the diver in 40 m blocks.
import * as THREE from 'three';
import { underwater, U, GLSL_COMMON } from './uw.js?v=3';
import { pathX, pathY, floorH, zoneW, zoneAt } from './world.js?v=3';
import { rng, clamp } from './noise.js?v=3';

const BLOCK = 40;

function netTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.clearRect(0, 0, 256, 256); x.strokeStyle = '#fff'; x.lineWidth = 2.2;
  const R = rng(5);
  for (let i = -4; i < 20; i++) {
    x.beginPath(); for (let j = 0; j <= 16; j++) { const px = i * 16 + j * 8 + (R() - 0.5) * 3, py = j * 16 + (R() - 0.5) * 3; j ? x.lineTo(px, py) : x.moveTo(px, py) } x.stroke();
    x.beginPath(); for (let j = 0; j <= 16; j++) { const px = i * 16 - j * 8 + 128 + (R() - 0.5) * 3, py = j * 16 + (R() - 0.5) * 3; j ? x.lineTo(px, py) : x.moveTo(px, py) } x.stroke();
  }
  // torn holes and a frayed edge
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 6; i++) { x.beginPath(); x.ellipse(R() * 256, R() * 256, 12 + R() * 22, 8 + R() * 16, R() * 3, 0, 7); x.fill() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function makeItems(scene, env, Q) {
  // ---- pearls
  const PN = 260;
  const pearlGeo = new THREE.SphereGeometry(0.2, 16, 12);
  const pearlMat = underwater(new THREE.MeshStandardMaterial({ color: 0xf4f1ff, roughness: 0.12, metalness: 0.2, envMap: env, envMapIntensity: 2.2, emissive: 0x9fe8ff, emissiveIntensity: 0.9 }), {
    key: 'pearl', caustic: 0.2,
    vertexHead: 'varying vec3 vPN;', vertex: 'vPN = normal;', fragHead: 'varying vec3 vPN;',
    emissive: `{ float ir = 0.5 + 0.5 * sin(dot(vPN, vec3(3.0, 5.0, 2.0)) + uTime * 2.0); totalEmissiveRadiance *= mix(vec3(0.7, 0.9, 1.3), vec3(1.2, 0.8, 1.2), ir) * (0.9 + 0.3 * sin(uTime * 4.0 + vUwWP.z)); }`,
  });
  const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, PN); pearls.frustumCulled = false;
  pearls.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(pearls);
  const P = []; for (let i = 0; i < PN; i++) P.push({ on: false, p: new THREE.Vector3(), ph: Math.random() * 6, gold: false });
  // halo sprites so pearls read from far away
  const haloGeo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  const haloOff = new Float32Array(PN * 4); haloGeo.setAttribute('iP', new THREE.InstancedBufferAttribute(haloOff, 4)); haloGeo.instanceCount = PN;
  const halo = new THREE.Mesh(haloGeo, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${GLSL_COMMON} attribute vec4 iP; varying vec2 vQ; varying float vA;
      void main(){ vQ = position.xy; vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); float d = -mv.z; float s = (0.9 + 0.15 * sin(uTime * 3.0 + iP.x)) * iP.w * (1.0 + d * 0.025);
        mv.xy += position.xy * s; vA = iP.w > 0.0 ? exp(-d * 0.025) : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float r = length(vQ) * 2.0; float a = exp(-r * r * 5.0) * vA; gl_FragColor = vec4(vec3(0.5, 0.9, 1.0) * a * 0.7, 1.0); }`,
  }));
  halo.frustumCulled = false; halo.renderOrder = 8; scene.add(halo);

  // ---- air pockets: big wobbling silver bubbles above a vent
  const AN = 8;
  const airMat = new THREE.ShaderMaterial({
    uniforms: { ...U, envMap: { value: env } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 p = position * (1.0 + 0.06 * sin(uTime * 3.0 + position.y * 4.0) + 0.04 * sin(uTime * 4.3 + position.x * 5.0));
        vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} varying vec3 vN; varying vec3 vW;
      void main(){ vec3 V = normalize(cameraPosition - vW); float fr = pow(1.0 - max(dot(normalize(vN), V), 0.0), 3.0);
        vec3 R = reflect(-V, normalize(vN));
        vec3 c = uwWater(R, vW.y) * 2.5 + vec3(0.8, 0.95, 1.0) * smoothstep(0.6, 1.0, R.y) * 0.9;
        float hl = pow(max(dot(R, normalize(vec3(0.3, 1.0, 0.2))), 0.0), 60.0) * 2.0;
        float d = distance(vW, cameraPosition);
        float a = clamp(fr * 0.95 + 0.06 + hl, 0.0, 1.0) * exp(-d * 0.02);
        gl_FragColor = vec4(c + hl, a); }`,
  });
  const airGeo = new THREE.SphereGeometry(1, 32, 20);
  const A = [];
  for (let i = 0; i < AN; i++) {
    const g = new THREE.Group();
    const big = new THREE.Mesh(airGeo, airMat); g.add(big);
    for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(airGeo, airMat); s.scale.setScalar(0.18 + Math.random() * 0.2); s.position.set((Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 2.4); g.add(s) }
    g.visible = false; scene.add(g);
    A.push({ g, on: false, p: new THREE.Vector3(), floor: 0, popT: 0 });
  }

  // ---- ghost nets
  const NN = 4;
  const netMat = underwater(new THREE.MeshStandardMaterial({ color: 0x8a9a88, roughness: 0.9, map: netTexture(), alphaTest: 0.35, side: THREE.DoubleSide }), {
    key: 'net', caustic: 0.4,
    vertex: `transformed.z += sin(uTime * 0.9 + position.x * 0.7) * 0.25 + sin(uTime * 1.3 + position.y * 1.1) * 0.15;`,
  });
  const netGeo = new THREE.PlaneGeometry(7, 5, 14, 10);
  const nuv = netGeo.attributes.uv; for (let i = 0; i < nuv.count; i++) nuv.setXY(i, nuv.getX(i) * 2.2, nuv.getY(i) * 1.6);
  const N = [];
  for (let i = 0; i < NN; i++) {
    const m = new THREE.Mesh(netGeo, netMat); m.visible = false; scene.add(m);
    // floats along the top rope
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 7, 5).rotateZ(Math.PI / 2), underwater(new THREE.MeshStandardMaterial({ color: 0x5a5040, roughness: 0.9 }), { key: 'rope' }));
    rope.position.y = 2.5; m.add(rope);
    for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), underwater(new THREE.MeshStandardMaterial({ color: 0xc8d0c0, roughness: 0.5 }), { key: 'float' })); f.position.set(-2.6 + k * 1.75, 2.6, 0); m.add(f) }
    N.push({ m, on: false, p: new THREE.Vector3(), done: false });
  }

  // ---- currents: streaks flowing along a stretch of the route
  const CN = Q === 0 ? 260 : 520;
  const cg = new THREE.BufferGeometry(); const cp = new Float32Array(CN * 6), ca = new Float32Array(CN * 2);
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('aA', new THREE.BufferAttribute(ca, 1));
  const curMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aA; varying float vA; varying vec3 vW; void main(){ vA = aA; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${GLSL_COMMON} varying float vA; varying vec3 vW; void main(){ float d = distance(vW, cameraPosition); gl_FragColor = vec4(vec3(0.45, 0.95, 1.0) * vA * 0.5 * exp(-d * 0.03) * smoothstep(0.5, 2.5, d), 1.0); }`,
  });
  const cur = new THREE.LineSegments(cg, curMat); cur.frustumCulled = false; cur.renderOrder = 7; scene.add(cur);
  const CP = []; for (let i = 0; i < CN; i++) CP.push({ t: Math.random(), a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * 1.8, sp: 0.6 + Math.random() * 0.6 });
  const C = { on: false, z0: 0, z1: 0, ox: 0, oy: 0, amp: 0 };

  const blocks = new Set();
  const offAt = (z, base, amp, f, ph) => base + Math.sin(z * f + ph) * amp;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3();

  function freeSlot(list) { return list.find(o => !o.on) }
  function spawnBlock(b, dist) {
    const R = rng(b * 131 + 7), z0 = -b * BLOCK, d = b * BLOCK;
    if (d < 30) return;
    const drop = zoneW(d, 'dropoff'), night = zoneW(d, 'night');
    // pearls: a gently curving line or an arc to follow
    const kind = R();
    if (kind < 0.8) {
      const n = 6 + Math.floor(R() * 6), base = (R() - 0.5) * 14, amp = 2 + R() * 4, f = 0.05 + R() * 0.08, ph = R() * 6, yb = (R() - 0.5) * 4, ya = R() * 2.5;
      for (let i = 0; i < n; i++) {
        const s = freeSlot(P); if (!s) break;
        const z = z0 - 6 - i * 2.6, x = pathX(z) + offAt(z, base, amp, f, ph);
        const y = Math.max(floorH(x, z) + 1.3, Math.min(-2, pathY(z) + yb + Math.sin(i * 0.6) * ya));
        s.on = true; s.p.set(x, y, z); s.gold = i === n - 1 && R() < 0.3;
      }
    }
    // an air pocket every so often (more often deeper and at night)
    if (R() < 0.42 + drop * 0.1 + night * 0.1) {
      const s = freeSlot(A);
      if (s) {
        const z = z0 - 10 - R() * 20, x = pathX(z) + (R() - 0.5) * 12, y = Math.max(floorH(x, z) + 2.2, pathY(z) + (R() - 0.5) * 3);
        s.on = true; s.p.set(x, y, z); s.floor = floorH(x, z); s.g.visible = true; s.g.scale.setScalar(1); s.g.position.copy(s.p); s.popT = 0;
      }
    }
    // a ghost net drifting across part of the route
    if (d > items.cfg.netMin && R() < items.cfg.nets) {
      const s = freeSlot(N);
      if (s) {
        const z = z0 - 20, x = pathX(z) + (R() < 0.5 ? -1 : 1) * (2 + R() * 3), y = Math.max(floorH(x, z) + 3, pathY(z) + (R() - 0.5) * 2);
        s.on = true; s.done = false; s.p.set(x, y, z); s.m.position.copy(s.p); s.m.rotation.set(0, (R() - 0.5) * 0.5, (R() - 0.5) * 0.3); s.m.visible = true; s.m.scale.setScalar(1);
      }
    }
    // a current
    if (!C.on && d > items.cfg.curMin && R() < items.cfg.cur) {
      C.on = true; C.z0 = z0 - 5; C.z1 = C.z0 - 90 - R() * 50; C.ox = (R() - 0.5) * 8; C.oy = (R() - 0.5) * 2; C.amp = 3 + R() * 4;
    }
  }
  const curAt = (z, out) => out.set(pathX(z) + C.ox + Math.sin(z * 0.06) * C.amp, pathY(z) + C.oy + Math.sin(z * 0.09) * 0.8, z);

  const items = {
    P, A, N, C, pearls,
    cfg: { nets: 0.16, netMin: 250, cur: 0.12, curMin: 150 },
    setCfg(c = {}) { this.cfg = { nets: 0.16, netMin: 250, cur: 0.12, curMin: 150, ...c } },
    reset() {
      blocks.clear(); P.forEach(p => p.on = false); A.forEach(a => { a.on = false; a.g.visible = false }); N.forEach(n => { n.on = false; n.m.visible = false }); C.on = false;
    },
    // keep blocks spawned ahead, drop what is far behind
    update(dt, t, pos) {
      const cb = Math.floor(-pos.z / BLOCK);
      for (let b = cb; b <= cb + 4; b++) if (!blocks.has(b)) { blocks.add(b); spawnBlock(b) }
      for (const b of blocks) if (b < cb - 2) blocks.delete(b);
      // pearls
      let k = 0;
      for (let i = 0; i < PN; i++) {
        const p = P[i];
        if (p.on && p.p.z > pos.z + 12) p.on = false;
        if (p.on) {
          _q.setFromAxisAngle(_v.set(0, 1, 0), t * 1.5 + p.ph);
          _s.setScalar(p.gold ? 1.7 : 1);
          _m.compose(_v.copy(p.p).setY(p.p.y + Math.sin(t * 2 + p.ph) * 0.12), _q, _s);
          haloOff[i * 4] = p.p.x; haloOff[i * 4 + 1] = p.p.y + Math.sin(t * 2 + p.ph) * 0.12; haloOff[i * 4 + 2] = p.p.z; haloOff[i * 4 + 3] = p.gold ? 2.2 : 1.3;
        } else { _m.makeScale(0, 0, 0); haloOff[i * 4 + 3] = 0 }
        pearls.setMatrixAt(i, _m);
      }
      pearls.instanceMatrix.needsUpdate = true; haloGeo.attributes.iP.needsUpdate = true;
      // air pockets
      for (const a of A) {
        if (!a.on) continue;
        if (a.p.z > pos.z + 15) { a.on = false; a.g.visible = false; continue }
        if (a.popT > 0) { a.popT -= dt; a.g.scale.setScalar(Math.max(0.01, a.popT / 0.3)); if (a.popT <= 0) { a.on = false; a.g.visible = false } continue }
        a.g.position.set(a.p.x + Math.sin(t * 0.7) * 0.2, a.p.y + Math.sin(t * 1.1) * 0.25, a.p.z);
        a.g.children.forEach((c, i) => { if (i) c.position.y += Math.sin(t * 2 + i) * 0.003 });
      }
      for (const n of N) if (n.on && n.p.z > pos.z + 15) { n.on = false; n.m.visible = false }
      // current streaks
      cur.visible = C.on;
      if (C.on) {
        if (C.z1 > pos.z + 20) C.on = false;
        const len = C.z0 - C.z1;
        for (let i = 0; i < CN; i++) {
          const q = CP[i]; q.t = (q.t + dt * q.sp * 6 / len) % 1;
          const z = C.z0 - q.t * len; curAt(z, _v);
          const ox = Math.cos(q.a) * q.r, oy = Math.sin(q.a) * q.r * 0.6;
          cp[i * 6] = _v.x + ox; cp[i * 6 + 1] = _v.y + oy; cp[i * 6 + 2] = z;
          cp[i * 6 + 3] = _v.x + ox; cp[i * 6 + 4] = _v.y + oy; cp[i * 6 + 5] = z - 0.9 * q.sp;
          const edge = Math.min(q.t, 1 - q.t) * 8; ca[i * 2] = 0; ca[i * 2 + 1] = clamp(edge, 0, 1);
        }
        cg.attributes.position.needsUpdate = true; cg.attributes.aA.needsUpdate = true;
      }
    },
    // how strongly the current carries you here (0..1)
    current(pos) {
      if (!C.on || pos.z > C.z0 || pos.z < C.z1) return 0;
      curAt(pos.z, _v);
      const d = Math.hypot(pos.x - _v.x, (pos.y - _v.y) * 1.4);
      return clamp(1.3 - d / 2.4, 0, 1);
    },
    currentPoint(z, out) { return curAt(z, out) },
    // the vents: spawn rising bubbles below each air pocket
    vents(bubbles, dt) {
      for (const a of A) if (a.on && a.popT <= 0 && Math.random() < dt * 14) bubbles.userData.spawn(_v.set(a.p.x + (Math.random() - 0.5) * 0.4, a.floor + 0.2 + Math.random() * (a.p.y - a.floor - 1), a.p.z + (Math.random() - 0.5) * 0.4), 1, 0.2);
    },
  };
  return items;
}
