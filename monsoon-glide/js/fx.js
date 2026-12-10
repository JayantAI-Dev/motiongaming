// Rain streaks, lightning bolts and the lens: water drops on the camera, grade, vignette, grain.
import * as THREE from 'three';

export function makeRain(n) {
  const g = new THREE.BufferGeometry();
  const seed = new Float32Array(n * 2 * 3), end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = Math.random(), b = Math.random(), c = Math.random();
    seed.set([a, b, c, a, b, c], i * 6); end[i * 2] = 0; end[i * 2 + 1] = 1;
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const uni = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uVel: { value: new THREE.Vector3() }, uAmt: { value: 1 }, uFlash: { value: 0 }, uWind: { value: 3 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aSeed; attribute float aEnd; uniform vec3 uCam, uVel; uniform float uTime, uAmt, uWind; varying float vA;
      void main(){
        vec3 box = vec3(70., 46., 90.);
        vec3 F = vec3(uWind, -26. - aSeed.y*6., 0.);
        vec3 p = aSeed*box + F*uTime;
        p = uCam + mod(p - uCam + box*0.5, box) - box*0.5;
        p.z -= 18.; // bias ahead of the camera
        vec3 rel = F - uVel;
        p -= rel * 0.028 * aEnd;
        float d = length(p - uCam);
        vA = smoothstep(2., 7., d) * (1. - smoothstep(25., 45., d)) * step(fract(aSeed.x*91.7), uAmt) * mix(1., 0.25, aEnd);
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `uniform float uFlash; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.55,0.6,0.75)*vA*(0.35+uFlash*1.2), 1.); }`,
  });
  const mesh = new THREE.LineSegments(g, mat); mesh.frustumCulled = false;
  return { mesh, uni };
}

export function makeBolt(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.2, 4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh);
  let life = 0;
  return {
    strike(from, camPos) {
      // a jagged ribbon from the clouds to the ground, with a couple of forks
      const pos = [];
      const view = new THREE.Vector3().subVectors(camPos, from); view.y = 0; view.normalize();
      const side = new THREE.Vector3(-view.z, 0, view.x);
      const branch = (p0, len, w, depth) => {
        let p = p0.clone();
        const steps = Math.floor(len / 18);
        for (let i = 0; i < steps; i++) {
          const q = p.clone().add(new THREE.Vector3(0, -18, 0)).addScaledVector(side, (Math.random() - 0.5) * 22);
          const a = side.clone().multiplyScalar(w), b = side.clone().multiplyScalar(w * 0.92);
          pos.push(p.x - a.x, p.y, p.z - a.z, p.x + a.x, p.y, p.z + a.z, q.x + b.x, q.y, q.z + b.z,
            p.x - a.x, p.y, p.z - a.z, q.x + b.x, q.y, q.z + b.z, q.x - b.x, q.y, q.z - b.z);
          if (depth < 2 && Math.random() < 0.12) branch(q, len * 0.35, w * 0.5, depth + 1);
          p = q; w *= 0.97;
          if (p.y < 0) break;
        }
      };
      branch(from, from.y + 10, 1.6, 0);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      mesh.visible = true; life = 0.32;
    },
    update(dt) {
      if (!mesh.visible) return;
      life -= dt;
      mat.opacity = life > 0 ? (Math.random() < 0.7 ? 1 : 0.25) : 0;
      if (life <= 0) mesh.visible = false;
    },
  };
}

export const LensShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uWet: { value: 0.6 }, uRes: { value: new THREE.Vector2(1, 1) }, uHit: { value: 0 }, uDrops: { value: 1 }, uDry: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uWet, uHit, uDrops, uDry; uniform vec2 uRes; varying vec2 vUv;
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    vec2 drops(vec2 uv, float scale, float t, float amt){
      vec2 a = vec2(uRes.x/uRes.y, 1.);
      vec2 st = uv*a*scale; st.y += t*0.12;
      vec2 id = floor(st); vec2 f = fract(st) - 0.5;
      float n = h21(id), n2 = h21(id+7.3);
      if (n2 > amt) return vec2(0.);
      float life = fract(t*0.08 + n);
      vec2 c = vec2((n-0.5)*0.6, 0.35 - life*0.7);
      vec2 d = (f - c)*vec2(1., 1.25);
      float r = 0.08 + 0.1*n2;
      float m = smoothstep(r, r*0.55, length(d));
      // a short wet trail behind each sliding drop
      float tr = smoothstep(0.05, 0.0, abs(f.x - c.x)) * smoothstep(c.y, c.y + 0.35, f.y) * smoothstep(0.5, c.y+0.1, f.y) * 0.35;
      return d*m*-1.8/scale + vec2(0., tr*0.004);
    }
    void main(){
      vec2 uv = vUv;
      vec2 off = vec2(0.);
      if (uDrops > 0.5) {
        off += drops(uv, 6., uTime, uWet*0.22);
        off += drops(uv*1.37+0.21, 11., uTime*1.3, uWet*0.18);
      }
      vec2 q = uv + off;
      vec2 cc = q - 0.5;
      float ab = 0.0018 + uHit*0.012;
      vec3 col;
      col.r = texture2D(tDiffuse, q + cc*ab).r;
      col.g = texture2D(tDiffuse, q).g;
      col.b = texture2D(tDiffuse, q - cc*ab).b;
      // drops catch light
      col += length(off)*vec3(1.2,1.1,1.0)*1.2;
      // grade: cool shadows, warm highlights
      float lum = dot(col, vec3(0.299,0.587,0.114));
      col = mix(col, col*vec3(0.85,0.95,1.12) + vec3(0.0,0.008,0.02), smoothstep(0.4,0.0,lum));
      col = mix(col, col*vec3(1.08,1.0,0.9), smoothstep(0.3,0.9,lum));
      // hit flash red, soaked = desaturate
      col = mix(col, vec3(lum), uDry*0.55);
      col += vec3(0.6,0.05,0.02)*uHit*0.35*smoothstep(0.2,0.8,length(cc));
      float vig = smoothstep(0.95, 0.25, length(cc*vec2(1.,0.85)));
      col *= mix(0.45, 1., vig);
      col += (h21(uv*uRes + fract(uTime)*91.) - 0.5)*0.035;
      gl_FragColor = vec4(col, 1.);
    }`,
};

// Diwali fireworks: bursts of coloured sparks far ahead that fall and fade.
export function makeFireworks(scene, glowTex, N = 2400) {
  const pos = new Float32Array(N * 3).fill(-9999), col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), base = new Float32Array(N * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 4.5, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  let head = 0, next = 0.5;
  const c = new THREE.Color();
  return {
    set on(v) { pts.visible = v; if (!v) { life.fill(0); pos.fill(-9999); g.attributes.position.needsUpdate = true } },
    get on() { return pts.visible },
    update(dt, cam, onBurst) {
      if (!pts.visible) return;
      next -= dt;
      if (next <= 0) {
        next = 0.35 + Math.random() * 1.1;
        const ahead = 170 + Math.random() * 330, side = (Math.random() - 0.5) * 520;
        const cx = cam.x + side, cy = cam.y + 25 + Math.random() * 90, cz = cam.z - ahead;
        const n = 140 + Math.floor(Math.random() * 120), sp = 22 + Math.random() * 22;
        const kind = Math.random();
        c.setHSL(Math.random(), 1, 0.6);
        const c2 = new THREE.Color().setHSL(Math.random(), 1, 0.65);
        for (let i = 0; i < n; i++) {
          const k = head; head = (head + 1) % N;
          // even spread on a sphere; some bursts are rings
          let u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2;
          if (kind < 0.25) u = (Math.random() - 0.5) * 0.15;
          const r = Math.sqrt(1 - u * u), s = sp * (0.85 + Math.random() * 0.3);
          vel[k * 3] = r * Math.cos(a) * s; vel[k * 3 + 1] = u * s; vel[k * 3 + 2] = r * Math.sin(a) * s;
          pos[k * 3] = cx; pos[k * 3 + 1] = cy; pos[k * 3 + 2] = cz;
          life[k] = 1.6 + Math.random() * 0.9;
          const cc = (kind > 0.6 && i % 2) ? c2 : c;
          base[k * 3] = cc.r * 2.4; base[k * 3 + 1] = cc.g * 2.4; base[k * 3 + 2] = cc.b * 2.4;
        }
        if (onBurst) onBurst(Math.hypot(ahead, side));
      }
      for (let k = 0; k < N; k++) {
        if (life[k] <= 0) continue;
        life[k] -= dt;
        const i = k * 3, drag = Math.exp(-dt * 1.6);
        vel[i] *= drag; vel[i + 1] = vel[i + 1] * drag - 9 * dt; vel[i + 2] *= drag;
        pos[i] += vel[i] * dt; pos[i + 1] += vel[i + 1] * dt; pos[i + 2] += vel[i + 2] * dt;
        const f = Math.max(0, Math.min(1, life[k] / 1.2)) * (0.75 + 0.25 * Math.random());
        col[i] = base[i] * f; col[i + 1] = base[i + 1] * f; col[i + 2] = base[i + 2] * f;
        if (life[k] <= 0) pos[i + 1] = -9999;
      }
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
    },
  };
}
