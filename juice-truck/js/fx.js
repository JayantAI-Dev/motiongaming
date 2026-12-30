// Effects: juice droplets (some fly into the glass), the knife trails, cut flashes,
// pomegranate seeds you can catch, the bee swarm and the zapper's lightning.
import * as THREE from 'three';
import { softDot } from './scene.js?v=3';

const V = () => new THREE.Vector3();

// ---------------------------------------------------------------------------------------------
// juice droplets: one Points cloud. kind 0 = spray (falls), 1 = stream (flies into a jar), 2 = spark
// ---------------------------------------------------------------------------------------------
export function makeJuice(scene, N = 2400) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: softDot() }, uScale: { value: 500 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: `attribute float size; attribute float alpha; varying vec3 vC; varying float vA;
      uniform float uScale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uTex; varying vec3 vC; varying float vA;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
        float a = smoothstep(0.5, 0.32, r); float hl = smoothstep(0.22, 0.0, length(d - vec2(-0.14, -0.14)));
        gl_FragColor = vec4(vC * (0.85 + 0.25 * (1.0 - r * 2.0)) + hl * 0.9, a * vA); }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 50000; scene.add(pts);
  const P = []; for (let i = 0; i < N; i++) P.push({ on: false, p: V(), v: V(), c: new THREE.Color(), life: 0, max: 1, s: 0.1, kind: 0, a: V(), b: V(), t: 0, dur: 1, onDone: null });
  let head = 0;
  const take = () => { for (let k = 0; k < N; k++) { const i = (head + k) % N; if (!P[i].on) { head = (i + 1) % N; return P[i] } } const p = P[head]; head = (head + 1) % N; return p };
  const tmp = new THREE.Color();
  return {
    mat,
    spray(at, dir, n, color, speed = 5, sizeK = 1) {
      for (let i = 0; i < n; i++) {
        const p = take(); p.on = true; p.kind = 0; p.p.copy(at).add(V().randomDirection().multiplyScalar(0.2));
        p.v.copy(V().randomDirection().multiplyScalar(speed * (0.3 + Math.random()))).addScaledVector(dir, speed * (Math.random() - 0.3));
        p.v.z = p.v.z * 0.4 + 1.2; p.life = 0; p.max = 0.6 + Math.random() * 0.7; p.s = (0.05 + Math.random() * 0.16) * sizeK;
        p.c.set(color).offsetHSL((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.12);
      }
    },
    // juice that flies in an arc into a jar
    stream(at, to, n, color, onDone) {
      for (let i = 0; i < n; i++) {
        const p = take(); p.on = true; p.kind = 1; p.a.copy(at).add(V().randomDirection().multiplyScalar(0.25)); p.b.copy(to).add(V((Math.random() - 0.5) * 0.25, 0, 0));
        p.t = -i * 0.012; p.dur = 0.55 + Math.random() * 0.25; p.s = 0.08 + Math.random() * 0.1; p.c.set(color); p.p.copy(p.a); p.life = 0; p.max = 9;
        p.onDone = i === n - 1 ? onDone : null;
      }
    },
    sparks(at, n, color, speed = 6) {
      for (let i = 0; i < n; i++) {
        const p = take(); p.on = true; p.kind = 2; p.p.copy(at); p.v.copy(V().randomDirection().multiplyScalar(speed * (0.4 + Math.random())));
        p.life = 0; p.max = 0.3 + Math.random() * 0.4; p.s = 0.04 + Math.random() * 0.06; p.c.set(color).multiplyScalar(2.2);
      }
    },
    update(dt, grav, scale) {
      mat.uniforms.uScale.value = scale;
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (!p.on) { alpha[i] = 0; size[i] = 0; continue }
        if (p.kind === 1) {
          p.t += dt; const u = Math.max(0, Math.min(1, p.t / p.dur));
          if (p.t < 0) { alpha[i] = 0; continue }
          const mid = V().lerpVectors(p.a, p.b, 0.5); mid.y = Math.max(p.a.y, p.b.y) + 1.4;
          const w = 1 - u; p.p.set(w * w * p.a.x + 2 * w * u * mid.x + u * u * p.b.x, w * w * p.a.y + 2 * w * u * mid.y + u * u * p.b.y, w * w * p.a.z + 2 * w * u * mid.z + u * u * p.b.z);
          if (u >= 1) { p.on = false; if (p.onDone) { const f = p.onDone; p.onDone = null; f() } }
          alpha[i] = 1; size[i] = p.s * (1 - u * 0.4);
        } else {
          p.life += dt; if (p.life > p.max) { p.on = false; alpha[i] = 0; continue }
          if (p.kind === 0) p.v.y -= grav * dt; else p.v.multiplyScalar(1 - 3 * dt);
          p.p.addScaledVector(p.v, dt);
          const k = p.life / p.max; alpha[i] = p.kind === 2 ? 1 - k : Math.min(1, (1 - k) * 2.2); size[i] = p.s * (p.kind === 2 ? 1 - k * 0.6 : 1);
        }
        pos[i * 3] = p.p.x; pos[i * 3 + 1] = p.p.y; pos[i * 3 + 2] = p.p.z;
        col[i * 3] = p.c.r; col[i * 3 + 1] = p.c.g; col[i * 3 + 2] = p.c.b;
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// knife styles (unlocked by stars). cols: the trail goes from the first colour at the tip to the last
// ---------------------------------------------------------------------------------------------
export const KNIVES = [
  { key: 'chamki', name: 'Chamki', line: 'Nanu\'s old brass knife. Still the sharpest on the truck.', need: 0, cols: ['#fff6d8', '#ffd36a', '#ff9a2a'], spark: '#ffd36a' },
  { key: 'mor', name: 'Mor Pankh', line: 'Peacock blue and green, like the sea at Marine Drive.', need: 6, cols: ['#e8fff8', '#3ee0c8', '#2a5cff'], spark: '#5af0d0' },
  { key: 'diya', name: 'Diya', line: 'A diya flame from the ghats of Kashi. It never goes out.', need: 12, cols: ['#fffbe8', '#ffb43a', '#ff3a1a'], spark: '#ff9a2a' },
  { key: 'lehariya', name: 'Lehariya', line: 'Rainbow waves, like the kites over Jaipur.', need: 18, cols: ['#ffffff', '#ff4fa0', '#ffc83a', '#3ad06a', '#3a8aff'], spark: '#ff7ac8' },
  { key: 'chandni', name: 'Chandni', line: 'Moonlight silver from the top of Howrah bridge.', need: 24, cols: ['#ffffff', '#cfe0ff', '#8a9aff'], spark: '#dfe8ff' },
  { key: 'holi', name: 'Holi', line: 'Every colour at once. Messy and happy.', need: 30, cols: ['#ffffff', '#ff3aa0', '#7a3aff', '#18d0ff', '#4aff6a', '#ffe03a'], spark: '#ff6ad0', rainbow: true },
];

// a knife trail: a ribbon through the last few points of a blade, fading toward the tail
export function makeTrail(scene) {
  const M = 24;
  const pos = new Float32Array(M * 2 * 3), uv = new Float32Array(M * 2 * 2), idx = [];
  for (let i = 0; i < M - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const U = { uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uRain: { value: 0 }, uT: { value: 0 }, uFire: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uC0, uC1, uC2; uniform float uRain, uT, uFire; varying vec2 vUv;
      vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){ float u = vUv.x; float e = abs(vUv.y - 0.5) * 2.0;
        float core = smoothstep(1.0, 0.0, e); float hot = smoothstep(0.45, 0.0, e);
        vec3 c = mix(uC1, uC2, u); if (uRain > 0.5) c = hue(u * 1.3 + uT * 0.6) * 1.2;
        c = mix(c, vec3(1.0, 0.45, 0.1), uFire * 0.7);
        vec3 col = c * core * 1.6 + uC0 * hot * 2.2 * (1.0 - u * 0.7);
        float a = (1.0 - u) * core;
        gl_FragColor = vec4(col * a, a); }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 60000; scene.add(mesh);
  return {
    mesh, U,
    style(k, fire) { U.uC0.value.set(k.cols[0]); U.uC1.value.set(k.cols[1]); U.uC2.value.set(k.cols[k.cols.length - 1]); U.uRain.value = k.rainbow ? 1 : 0; U.uFire.value = fire ? 1 : 0 },
    // pts: world points newest first; width in world units
    set(pts, width, camPos) {
      const n = Math.min(M, pts.length);
      mesh.visible = n >= 2; if (n < 2) return;
      const side = V(), d = V(), toCam = V();
      for (let i = 0; i < M; i++) {
        const k = Math.min(i, n - 1), p = pts[k], q = pts[Math.min(k + 1, n - 1)], o = pts[Math.max(k - 1, 0)];
        d.subVectors(o, q); if (d.lengthSq() < 1e-8) d.set(1, 0, 0); d.normalize();
        toCam.subVectors(camPos, p).normalize(); side.crossVectors(d, toCam).normalize();
        const u = k / (n - 1), w = width * (i < 2 ? 0.55 + i * 0.25 : 1) * Math.pow(1 - u, 0.8);
        pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], i * 6);
        uv.set([u, 0, u, 1], i * 4);
      }
      g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true; g.computeBoundingSphere();
    },
    hide() { mesh.visible = false },
    dispose() { scene.remove(mesh); g.dispose(); mat.dispose() },
  };
}

// flash: a quick bright streak across the fruit where it was cut
export function makeFlashes(scene) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const list = [];
  const tex = softDot();
  return {
    add(at, dir, len, color) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(color).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
      m.position.copy(at); m.position.z += 0.8; m.rotation.z = Math.atan2(dir.y, dir.x); m.scale.set(len * 2.6, len * 0.22, 1); m.renderOrder = 59000;
      scene.add(m); list.push({ m, t: 0 });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i]; f.t += dt; const k = f.t / 0.28;
        if (k >= 1) { scene.remove(f.m); f.m.material.dispose(); list.splice(i, 1); continue }
        f.m.material.opacity = 1 - k; f.m.scale.y *= 1 - dt * 3;
      }
    },
  };
}

// pomegranate seeds: little glossy rubies that you can swipe to catch
export function makeSeeds(scene, N = 260) {
  const geo = new THREE.SphereGeometry(0.075, 10, 8); geo.scale(1, 1.25, 1);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#e0102e', roughness: 0.12, clearcoat: 1, transmission: 0, emissive: '#5a0010', emissiveIntensity: 0.6 });
  const inst = new THREE.InstancedMesh(geo, mat, N); inst.frustumCulled = false; inst.count = 0; scene.add(inst);
  const S = []; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  return {
    list: S,
    burst(at, n, speed) { for (let i = 0; i < n && S.length < N; i++) S.push({ p: at.clone(), v: V().randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6)).add(V(0, speed * 0.6, 0)).setZ(Math.random() * 0.8), life: 0, max: 2.2 + Math.random() * 0.8, rot: Math.random() * 6 }) },
    update(dt, grav) {
      for (let i = S.length - 1; i >= 0; i--) { const s = S[i]; s.life += dt; s.v.y -= grav * 0.6 * dt; s.p.addScaledVector(s.v, dt); s.rot += dt * 4; if (s.life > s.max) S.splice(i, 1) }
      inst.count = S.length;
      S.forEach((s, i) => { q.setFromAxisAngle(V(0.3, 1, 0.2).normalize(), s.rot); sc.setScalar(Math.min(1, (s.max - s.life) * 3)); m4.compose(s.p, q, sc); inst.setMatrixAt(i, m4) });
      inst.instanceMatrix.needsUpdate = true;
    },
    clear() { S.length = 0; inst.count = 0 },
  };
}

// a swarm of bees out of a cut hive. They chase the knife for a while and then fly off.
export function makeBees(scene, N = 40) {
  const body = new THREE.SphereGeometry(0.09, 10, 8); body.scale(1.35, 1, 1);
  const stripes = document.createElement('canvas'); stripes.width = 64; stripes.height = 8; const g = stripes.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1a1206' : '#ffc21a'; g.fillRect(i * 8, 0, 8, 8) }
  const tex = new THREE.CanvasTexture(stripes); tex.colorSpace = THREE.SRGBColorSpace;
  const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
  const wing = new THREE.PlaneGeometry(0.16, 0.09); wing.translate(0, 0.05, 0);
  const wm = new THREE.MeshBasicMaterial({ color: '#e8f4ff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  const ib = new THREE.InstancedMesh(body, bm, N), iw = new THREE.InstancedMesh(wing, wm, N * 2); ib.count = 0; iw.count = 0; ib.frustumCulled = iw.frustumCulled = false; ib.renderOrder = iw.renderOrder = 58000;
  scene.add(ib, iw);
  const B = []; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), t0 = V();
  let t = 0;
  return {
    get active() { return B.length },
    release(at, n) { for (let i = 0; i < n && B.length < N; i++) B.push({ p: at.clone().add(V().randomDirection().multiplyScalar(0.3)), v: V().randomDirection().multiplyScalar(3), life: 0, max: 4 + Math.random() * 1.5, ph: Math.random() * 6 }) },
    update(dt, target, ext) {
      t += dt;
      for (let i = B.length - 1; i >= 0; i--) {
        const b = B[i]; b.life += dt;
        const leaving = b.life > b.max;
        if (leaving) t0.set(b.p.x > 0 ? ext.x * 2 : -ext.x * 2, ext.y * 1.5, 0); else t0.copy(target).add(V(Math.sin(t * 3 + b.ph) * 1.2, Math.cos(t * 2.3 + b.ph * 2) * 0.9, Math.sin(t + b.ph) * 0.6));
        const acc = t0.sub(b.p).multiplyScalar(leaving ? 4 : 7);
        b.v.addScaledVector(acc, dt).multiplyScalar(1 - 1.6 * dt); b.p.addScaledVector(b.v, dt);
        if (leaving && (Math.abs(b.p.x) > ext.x * 1.5 || b.p.y > ext.y * 1.4)) B.splice(i, 1);
      }
      ib.count = B.length; iw.count = B.length * 2;
      B.forEach((b, i) => {
        e.set(0, 0, Math.atan2(b.v.y, b.v.x)); q.setFromEuler(e); m4.compose(b.p, q, one); ib.setMatrixAt(i, m4);
        const fl = Math.sin(t * 70 + b.ph) * 0.9;
        for (let s = 0; s < 2; s++) { e.set((s ? 1 : -1) * (0.6 + fl), 0, Math.atan2(b.v.y, b.v.x)); q.setFromEuler(e); m4.compose(b.p, q, one); iw.setMatrixAt(i * 2 + s, m4) }
      });
      ib.instanceMatrix.needsUpdate = iw.instanceMatrix.needsUpdate = true;
    },
    clear() { B.length = 0; ib.count = 0; iw.count = 0 },
  };
}

// the zapper's lightning: jagged blue lines from the racket to every bug, flickering for a moment
export function makeBolts(scene) {
  const list = [];
  return {
    add(a, b, color = '#8ae8ff') {
      const n = 10, pos = new Float32Array((n + 1) * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
      m.renderOrder = 59500; m.frustumCulled = false; scene.add(m); list.push({ m, g, pos, a: a.clone(), b: b.clone(), n, t: 0 });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const L = list[i]; L.t += dt;
        if (L.t > 0.4) { scene.remove(L.m); L.g.dispose(); L.m.material.dispose(); list.splice(i, 1); continue }
        const d = L.a.distanceTo(L.b) * 0.08;
        for (let k = 0; k <= L.n; k++) { const u = k / L.n, j = k && k < L.n ? 1 : 0; L.pos.set([L.a.x + (L.b.x - L.a.x) * u + (Math.random() - 0.5) * d * j, L.a.y + (L.b.y - L.a.y) * u + (Math.random() - 0.5) * d * j, 1], k * 3) }
        L.g.attributes.position.needsUpdate = true; L.m.material.opacity = 1 - L.t / 0.4;
      }
    },
  };
}
