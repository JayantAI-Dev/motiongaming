// Particles in two point clouds: soft smoke/dust (normal blend) and glowing sparks (additive).
import * as THREE from 'three';

function cloud(max, additive) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const uni = { uScale: { value: 400 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `uniform float uScale; attribute float size; attribute vec4 color; varying vec4 vC; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*uScale/max(-mv.z,0.1); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec4 vC; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p); if(r>.5) discard; float a=${additive ? 'pow(1.-r*2.,1.6)' : 'smoothstep(.5,.15,r)'}; gl_FragColor=vec4(vC.rgb,vC.a*a);
#include <colorspace_fragment>
}`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  const P = Array.from({ length: max }, () => ({ life: 0 }));
  let head = 0;
  return {
    pts, uni,
    emit(x, y, z, vx, vy, vz, life, s0, s1, c, a = 1, grav = 0, drag = 1) {
      const p = P[head]; head = (head + 1) % max;
      Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, s0, s1, r: c.r, g: c.g, b: c.b, a, grav, drag });
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = P[i];
        if (p.life <= 0) { size[i] = 0; continue }
        p.life -= dt; const k = 1 - p.life / p.max;
        p.vy -= p.grav * dt; const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy *= dr; p.vz *= dr;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        size[i] = p.s0 + (p.s1 - p.s0) * k;
        col[i * 4] = p.r; col[i * 4 + 1] = p.g; col[i * 4 + 2] = p.b; col[i * 4 + 3] = p.a * (1 - k) * Math.min(1, k * 8);
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.size.needsUpdate = true;
    },
  };
}

export function makeFx(scene, q) {
  const smoke = cloud([500, 1000, 1600][q], false), spark = cloud([400, 800, 1200][q], true);
  scene.add(smoke.pts); scene.add(spark.pts);
  const C = (h) => new THREE.Color(h);
  const COL = { dust: C('#cdb58c'), smoke: C('#e8e8ec'), teal: C('#5ff5e0'), pink: C('#ff6ad5'), gold: C('#fff1a8'), white: C('#ffffff'), lassi: C('#fbfbf2') };
  const confettiC = ['#e63946', '#ffd166', '#06d6a0', '#2b6fd6', '#ef476f', '#ffffff', '#8a4dff'].map(C);
  return {
    smoke, spark, COL,
    setScale(px) { smoke.uni.uScale.value = px; spark.uni.uScale.value = px },
    update(dt) { smoke.update(dt); spark.update(dt) },
    dust(x, y, z, vx, vz, c = COL.dust, s = 1) { smoke.emit(x, y + 0.2, z, vx * 0.2 + (Math.random() - 0.5) * 2, 1 + Math.random(), vz * 0.2 + (Math.random() - 0.5) * 2, 0.9, 0.6 * s, 2.4 * s, c, 0.45) },
    sparkle(x, y, z, c, n = 2) { for (let i = 0; i < n; i++) spark.emit(x, y, z, (Math.random() - 0.5) * 5, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.35, 0.35, 0.05, c, 1, 14, 1) },
    burst(x, y, z, c = COL.gold, n = 30) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), sp = 5 + Math.random() * 7; spark.emit(x, y, z, Math.cos(a) * r * sp, u * sp + 3, Math.sin(a) * r * sp, 0.7, 0.7, 0.1, c, 1, 9, 2) } },
    flame(x, y, z, vx, vz, c) { spark.emit(x, y, z, vx + (Math.random() - 0.5), 0.5 + Math.random(), vz + (Math.random() - 0.5), 0.22, 0.7, 0.15, c, 0.9, 0, 3) },
    confetti(x, y, z, n = 60) { for (let i = 0; i < n; i++) { const c = confettiC[i % confettiC.length]; smoke.emit(x + (Math.random() - 0.5) * 18, y + 6 + Math.random() * 6, z + (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 3.5, 0.35, 0.3, c, 1, 2.5, 0.6) } },
  };
}
