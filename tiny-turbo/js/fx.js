// Particles (sparks, dust, flour puffs, splashes) and skid marks.
import * as THREE from 'three';
import { softDot } from './scene.js?v=3';

function pointsSystem(scene, max, additive) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), sz = new Float32Array(max), al = new Float32Array(max);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
  const U = { map: { value: softDot() }, uPx: { value: 600 } };
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
    vertexShader: 'uniform float uPx; attribute float size; attribute float alpha; varying vec3 vC; varying float vA; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uPx / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }',
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  const P = Array.from({ length: max }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.2, s1: 0.4, a0: 1, r: 1, g: 1, b: 1, grav: 0, drag: 1 }));
  let head = 0;
  return {
    U, pts,
    emit(x, y, z, vx, vy, vz, life, s0, s1, c, a0 = 1, grav = 0, drag = 1.5) {
      const p = P[head]; head = (head + 1) % max;
      Object.assign(p, { life, max: life, x, y, z, vx, vy, vz, s0, s1, a0, r: c.r, g: c.g, b: c.b, grav, drag });
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = P[i];
        if (p.life <= 0) { al[i] = 0; continue }
        p.life -= dt; const k = 1 - Math.max(0, p.life) / p.max, dr = Math.exp(-p.drag * dt);
        p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr - p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3 }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
        sz[i] = p.s0 + (p.s1 - p.s0) * k; al[i] = p.a0 * (1 - k) * Math.min(1, (p.max - p.life) * 12);
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.size.needsUpdate = g.attributes.alpha.needsUpdate = true;
    },
  };
}

export function makeFx(scene) {
  const glow = pointsSystem(scene, 700, true), soft = pointsSystem(scene, 900, false);
  const C = new THREE.Color();
  // skid marks: a pool of thin dark quads laid on the floor
  const SK = 900, skGeo = new THREE.PlaneGeometry(0.09, 0.32); skGeo.rotateX(-Math.PI / 2);
  const skid = new THREE.InstancedMesh(skGeo, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.2, depthWrite: false }), SK);
  skid.count = 0; skid.frustumCulled = false; skid.renderOrder = 1; scene.add(skid);
  let sh = 0; const d = new THREE.Object3D();
  return {
    glow, soft,
    sparks(p, n, col, speed = 2, size = 0.12, life = 0.5) { C.set(col); for (let k = 0; k < n; k++) glow.emit(p.x, p.y, p.z, (Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed, life * (0.6 + Math.random() * 0.6), size, size * 0.3, C, 1, 6, 2) },
    puff(p, n, col, size = 0.4, spread = 0.6, life = 0.8, alpha = 0.5) { C.set(col); for (let k = 0; k < n; k++) soft.emit(p.x + (Math.random() - 0.5) * 0.3, p.y + 0.05, p.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread, life * (0.7 + Math.random() * 0.6), size * 0.5, size * 1.6, C, alpha, 0, 2.5) },
    trail(p, col, size = 0.25) { C.set(col); glow.emit(p.x, p.y, p.z, 0, 0.1, 0, 0.35, size, size * 0.2, C, 0.8, 0, 1) },
    skid(x, y, z, a) { d.position.set(x, y + 0.016, z); d.rotation.set(0, a, 0); d.updateMatrix(); skid.setMatrixAt(sh, d.matrix); sh = (sh + 1) % SK; skid.count = Math.max(skid.count, sh === 0 ? SK : sh); skid.instanceMatrix.needsUpdate = true },
    clear() { skid.count = 0; sh = 0 },
    update(dt, px) { glow.U.uPx.value = px; soft.U.uPx.value = px; glow.update(dt); soft.update(dt) },
  };
}
