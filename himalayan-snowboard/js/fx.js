// Powder spray, the board's track in the snow, sparkling ice crystals in the air, and the avalanche cloud.
import * as THREE from 'three';
import { ground, SUN, softDot, cx, halfW, H } from './world.js?v=2';

export const fxU = { uSun: { value: SUN.dir }, uLit: { value: new THREE.Color(0xfff1e4) }, uShade: { value: new THREE.Color(0xb7c4e4) }, uGlow: { value: new THREE.Color(0xffc596) }, uPx: { value: 600 } };

// ---------- powder: soft puffs, lit warm on the sun side and glowing when the sun is behind them
export function makePowder(N = 2400) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), size = new Float32Array(N), aL = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.BufferAttribute(aL, 1)); g.setAttribute('aS', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({ map: { value: softDot() } }, fxU), transparent: true, depthWrite: false,
    vertexShader: `attribute float aL, aS; uniform vec3 uSun, uLit, uShade, uGlow; uniform float uPx; varying vec4 vC;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float grow = 1.0 + aL * 2.2;
  gl_PointSize = aS * grow * uPx / max(-mv.z, 0.5);
  vec3 V = normalize(position - cameraPosition);
  float back = pow(max(dot(V, uSun), 0.0), 3.0);
  vec3 c = mix(uShade, uLit, 0.55 + 0.3 * (1.0 - aL)) + uGlow * back * 0.9;
  float a = aL > 0.999 ? 0.0 : pow(1.0 - aL, 1.4) * smoothstep(0.0, 0.06, aL) * 0.42;
  vC = vec4(c, a);
}`,
    fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5;
  let head = 0; aL.fill(1);
  return {
    mesh: pts,
    emit(p, v, n, spread = 1, sz = 0.5, lifeS = 1.1) {
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % N;
        pos[i * 3] = p.x + (Math.random() - 0.5) * 0.4; pos[i * 3 + 1] = p.y + Math.random() * 0.15; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.4;
        vel[i * 3] = v.x + (Math.random() - 0.5) * spread * 2; vel[i * 3 + 1] = v.y + Math.random() * spread * 1.4; vel[i * 3 + 2] = v.z + (Math.random() - 0.5) * spread * 2;
        life[i] = 0; max[i] = lifeS * (0.6 + Math.random() * 0.8); size[i] = sz * (0.6 + Math.random() * 0.9); aL[i] = 0;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (aL[i] >= 1) continue;
        life[i] += dt; const t = life[i] / max[i]; if (t >= 1) { aL[i] = 1; continue }
        aL[i] = t;
        const dr = Math.exp(-dt * 2.6);
        vel[i * 3] *= dr; vel[i * 3 + 2] *= dr; vel[i * 3 + 1] = vel[i * 3 + 1] * dr - 3.2 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true; g.attributes.aL.needsUpdate = true; g.attributes.aS.needsUpdate = true;
    },
    clear() { aL.fill(1); g.attributes.aL.needsUpdate = true },
  };
}

// ---------- the board's track: a soft groove ribbon behind you
export function makeTrail(N = 220) {
  const pos = new Float32Array(N * 2 * 3), al = new Float32Array(N * 2), idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aA', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: {}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vA; void main(){ gl_FragColor = vec4(0.42, 0.5, 0.72, vA * 0.22); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1;
  const pts = []; // {x,y,z,px,pz,on}
  return {
    mesh,
    push(p, side, on) {
      pts.unshift({ x: p.x, y: p.y, z: p.z, px: side.x, pz: side.z, on }); if (pts.length > N) pts.pop();
      for (let i = 0; i < N; i++) {
        const q = pts[i] || pts[pts.length - 1], w = 0.17;
        if (!q) continue;
        pos[i * 6] = q.x - q.px * w; pos[i * 6 + 1] = q.y + 0.03; pos[i * 6 + 2] = q.z - q.pz * w;
        pos[i * 6 + 3] = q.x + q.px * w; pos[i * 6 + 4] = q.y + 0.03; pos[i * 6 + 5] = q.z + q.pz * w;
        const a = pts[i] && q.on ? 1 - i / N : 0; al[i * 2] = al[i * 2 + 1] = a;
      }
      g.attributes.position.needsUpdate = true; g.attributes.aA.needsUpdate = true;
    },
    clear() { pts.length = 0; al.fill(0); g.attributes.aA.needsUpdate = true },
  };
}

// ---------- diamond dust: tiny ice crystals glinting in the morning air around you
export function makeDust(N = 500) {
  const pos = new Float32Array(N * 3), ph = new Float32Array(N), B = 36;
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * B; pos[i * 3 + 1] = (Math.random() - 0.3) * B * 0.5; pos[i * 3 + 2] = (Math.random() - 0.5) * B; ph[i] = Math.random() * 100 }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(ph, 1));
  const u = { uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uPx: fxU.uPx, uSun: fxU.uSun };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aP; uniform float uT, uPx; uniform vec3 uC, uSun; varying float vA;
void main(){
  vec3 p = position; p.y -= uT * 0.25 + aP * 0.1; p.x += sin(uT * 0.4 + aP) * 1.5;
  vec3 r = mod(p - uC + 18.0, 36.0) - 18.0; vec3 w = uC + r;
  vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv;
  vec3 V = normalize(w - cameraPosition);
  float tw = pow(max(0.0, sin(uT * 3.0 + aP * 7.0)), 12.0);
  vA = tw * (0.35 + pow(max(dot(V, uSun), 0.0), 4.0)) * smoothstep(18.0, 6.0, length(r));
  gl_PointSize = 2.2 * uPx / 600.0 * (1.0 + tw);
}`,
    fragmentShader: `varying float vA; void main(){ vec2 d = abs(gl_PointCoord - 0.5); float s = max(0.0, 1.0 - (d.x + d.y) * 2.2) + max(0.0, 1.0 - min(d.x, d.y) * 18.0) * max(0.0, 1.0 - max(d.x, d.y) * 2.0) * 0.6; gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * s * vA, 1.0); }`,
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false;
  return { mesh, update(t, cam) { u.uT.value = t; u.uC.value.copy(cam) } };
}

// ---------- the avalanche: a wall of churning snow cloud right across the run
export function makeAvalanche(N = 90) {
  const grp = new THREE.Group(), tex = softDot(), sprites = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: 0xf2f4fa, transparent: true, opacity: 0.85, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(m); sp.userData = { u: (Math.random() - 0.5) * 2.2, d: Math.random() * 30, h: Math.random(), ph: Math.random() * 6.28, sz: 14 + Math.random() * 26 }; grp.add(sp); sprites.push(sp);
  }
  grp.visible = false;
  return {
    mesh: grp,
    update(s, t, sunC) {
      grp.visible = true;
      for (const sp of sprites) {
        const q = sp.userData, ss = s - q.d * 0.8, W = halfW(ss) + 30, x = cx(ss) + q.u * W;
        const roll = Math.sin(t * 0.9 + q.ph);
        sp.position.set(x + roll * 3, H(x, ss) + q.h * 30 + 6 + roll * 2, -ss);
        const k = q.sz * (1 + 0.15 * Math.sin(t * 1.3 + q.ph)); sp.scale.set(k, k, 1);
        sp.material.rotation = t * 0.2 + q.ph; if (sunC) sp.material.color.copy(sunC).lerp(new THREE.Color(0xdfe6f6), 0.55 + q.h * 0.3);
      }
    },
    hide() { grp.visible = false },
  };
}

// ---------- valley mist: soft banks of cloud hanging in the valley ahead, lit by the low sun
function mistTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = 24 + Math.random() * 80, y = 40 + Math.random() * 48, r = 14 + Math.random() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}
const _w = new THREE.Color(0xe8eef8);
export function makeMist(N = 26) {
  const grp = new THREE.Group(), tex = mistTex(), list = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, color: 0xfff4ee, transparent: true, opacity: 0, depthWrite: false, fog: true });
    const sp = new THREE.Sprite(m); sp.userData = { s: -1e9, u: 0, h: 0, a: 0 }; grp.add(sp); list.push(sp);
  }
  const place = (sp, s0) => {
    const q = sp.userData; q.s = s0 + 260 + Math.random() * 380; q.u = (Math.random() - 0.5) * 2.6; q.h = 4 + Math.random() * 18; q.a = 0.12 + Math.random() * 0.16;
    const k = 60 + Math.random() * 90; sp.scale.set(k * 1.8, k * 0.7, 1);
  };
  return {
    mesh: grp,
    update(s, col) {
      for (const sp of list) {
        const q = sp.userData;
        if (q.s < s + 150) place(sp, s);
        const W = halfW(q.s) + 25, x = cx(q.s) + q.u * W;
        sp.position.set(x, H(x, q.s) + q.h, -q.s);
        const near = Math.min(1, (q.s - s - 150) / 120);
        sp.material.opacity = q.a * Math.max(0, near);
        if (col) sp.material.color.copy(col).lerp(_w, 0.5);
      }
    },
    reset() { list.forEach(sp => sp.userData.s = -1e9) },
  };
}
