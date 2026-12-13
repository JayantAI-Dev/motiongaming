// Light shafts from the surface, the rippling surface seen from below, drifting marine snow,
// bubbles, and a final lens pass (soft vignette, slight edge blur and colour fringing).
import * as THREE from 'three';
import { U, GLSL_COMMON } from './uw.js?v=4';

// ---------- god rays: long soft additive quads hanging from the surface, slanted along the sun
export function makeRays(n = 36) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 8); g.translate(0, -0.5, 0);
  const off = new Float32Array(n * 4);
  const geo = new THREE.InstancedBufferGeometry().copy(g); geo.instanceCount = n;
  geo.setAttribute('iRay', new THREE.InstancedBufferAttribute(off, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uCam: { value: new THREE.Vector3() }, uStr: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `${GLSL_COMMON} attribute vec4 iRay; uniform vec3 uCam; varying vec2 vUv2; varying float vA; varying vec3 vWP;
      void main(){
        // iRay: x,z offset around the camera (wrapped), width, phase
        float span = 70.0;
        vec2 o = mod(iRay.xy - uCam.xz + span * 0.5, span) - span * 0.5;
        vec3 top = vec3(uCam.x + o.x, uSurfaceY, uCam.z + o.y);
        float len = 46.0;
        vec3 dir = -normalize(uSunDir + vec3(0.0, 0.6, 0.0));
        vec3 toCam = normalize(vec3(uCam.x - top.x, 0.0, uCam.z - top.z));
        vec3 side = normalize(cross(dir, toCam));
        vec3 p = top + dir * (-position.y) * len + side * position.x * iRay.z;
        vWP = p; vUv2 = vec2(position.x + 0.5, -position.y);
        float dc = length(o);
        vA = smoothstep(2.0, 9.0, distance(p, uCam)) * (1.0 - smoothstep(span * 0.32, span * 0.5, dc));
        vA *= 0.55 + 0.45 * sin(uTime * 0.35 + iRay.w * 6.28);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${GLSL_COMMON} uniform float uStr; varying vec2 vUv2; varying float vA; varying vec3 vWP;
      void main(){
        float x = vUv2.x, y = vUv2.y;
        float edge = smoothstep(0.0, 0.35, x) * smoothstep(1.0, 0.65, x);
        float fall = pow(1.0 - y, 1.6) * smoothstep(0.0, 0.06, y);
        float flick = 0.7 + 0.3 * sin(x * 9.0 + uTime * 0.8) * sin(x * 5.0 - uTime * 0.5);
        float d = distance(vWP, cameraPosition);
        float a = edge * fall * flick * vA * uStr * exp(-d * 0.02);
        gl_FragColor = vec4(uSunCol * vec3(0.55, 0.85, 0.85) * a * 0.12, 1.0);
      }`,
  });
  for (let i = 0; i < n; i++) { off[i * 4] = Math.random() * 70; off[i * 4 + 1] = Math.random() * 70; off[i * 4 + 2] = 0.8 + Math.random() * 3.5; off[i * 4 + 3] = Math.random() }
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}

// ---------- surface seen from below: Snell's window with the bright sky, total reflection outside it
export function makeSurface() {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, depthWrite: false, transparent: true,
    vertexShader: `uniform float uSurfaceY; varying vec3 vWP; void main(){ vec3 p = position; p.xz += cameraPosition.xz; p.y = uSurfaceY; vWP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${GLSL_COMMON} varying vec3 vWP;
      float h(vec2 p){ float s = 0.0; float a = 0.5; mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) { s += a * sin(p.x + uTime * (1.0 + float(i) * 0.3)) * cos(p.y * 1.1 - uTime * 0.7); p = r * p * 1.9 + 3.1; a *= 0.5; }
        return s; }
      void main(){
        vec2 q = vWP.xz; float e = 0.15;
        vec3 n = normalize(vec3(h(q - vec2(e, 0.0)) - h(q + vec2(e, 0.0)), 2.4, h(q - vec2(0.0, e)) - h(q + vec2(0.0, e))));
        vec3 V = normalize(vWP - cameraPosition);
        float cosI = dot(-V, -n); // looking up through the surface
        float d = length(vWP - cameraPosition);
        // inside Snell's window (~48.6 deg) the sky shows, outside the water below is reflected
        float sinT = sqrt(max(0.0, 1.0 - cosI * cosI)) * 1.333;
        float win = smoothstep(1.02, 0.9, sinT);
        vec3 sky = vec3(0.55, 0.85, 0.95) * 1.6 + uSunCol * pow(max(dot(refract(V, -n, 1.333), uSunDir), 0.0), 60.0) * 6.0;
        vec3 refl = uwWater(reflect(V, -n), vWP.y) * 0.9;
        vec3 c = mix(refl, sky, win);
        c += vec3(0.6, 0.9, 0.9) * pow(max(0.0, h(q * 1.7) - 0.6), 3.0) * win * 0.6;
        vec3 T = exp(-uExt * d);
        c = mix(uwWater(V, cameraPosition.y), c, T);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 1, 1).rotateX(-Math.PI / 2), m);
  mesh.frustumCulled = false; mesh.renderOrder = -5;
  return mesh;
}

// ---------- marine snow: tiny drifting particles in a box that wraps around the camera
export function makeSnow(n = 2500, box = 26) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * box; p[i * 3 + 1] = Math.random() * box; p[i * 3 + 2] = Math.random() * box; s[i] = Math.random() }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uBox: { value: box }, uPR: { value: 1 }, uNightSpark: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${GLSL_COMMON} uniform float uBox; uniform float uPR; attribute float aS; varying float vA; varying float vS;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.2 + aS * 30.0) * 0.4, -uTime * (0.05 + aS * 0.08), cos(uTime * 0.17 + aS * 20.0) * 0.4);
        p = mod(p - cameraPosition + uBox * 0.5, uBox) - uBox * 0.5 + cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = smoothstep(0.3, 1.5, d) * (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d)); vS = aS;
        gl_PointSize = uPR * (0.6 + aS * 1.8) * 26.0 / max(d, 0.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `${GLSL_COMMON} uniform float uNightSpark; varying float vA; varying float vS;
      void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)) * vA;
        vec3 col = vec3(0.55, 0.7, 0.7) * 0.22;
        float spark = uNightSpark * step(0.82, vS) * (0.5 + 0.5 * sin(uTime * 3.0 + vS * 80.0));
        col += vec3(0.2, 0.9, 1.0) * spark * 1.6;
        gl_FragColor = vec4(col * a, 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6;
  return pts;
}

// ---------- bubbles (rise and wobble); spawn() releases a burst at a point
export function makeBubbles(n = 300) {
  const g = new THREE.BufferGeometry();
  const p = new Float32Array(n * 3), life = new Float32Array(n), sz = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aL', new THREE.BufferAttribute(life, 1)); g.setAttribute('aSz', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uPR: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uPR; attribute float aL; attribute float aSz; varying float vL;
      void main(){ vL = aL; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aL > 0.0 ? uPR * aSz * 60.0 / max(-mv.z, 0.3) : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vL; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5) discard;
      float ring = smoothstep(0.32, 0.46, r) * smoothstep(0.5, 0.45, r); float hl = smoothstep(0.12, 0.0, length(c - vec2(-0.15, -0.15)));
      gl_FragColor = vec4(vec3(0.7, 0.9, 1.0) * (ring * 0.6 + hl * 0.9) * min(vL, 1.0), 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
  const vel = new Float32Array(n * 3); let next = 0;
  pts.userData = {
    // o (optional): { size, rise, life } scales; tiny = small fizz bubbles that rise slowly
    spawn(pos, k = 8, spread = 0.3, o = null) {
      const S = o ? o.size || 1 : 1, Ri = o ? o.rise || 1 : 1, L = o ? o.life || 1 : 1;
      for (let j = 0; j < k; j++) {
        const i = next; next = (next + 1) % n;
        p[i * 3] = pos.x + (Math.random() - 0.5) * spread; p[i * 3 + 1] = pos.y + (Math.random() - 0.5) * spread; p[i * 3 + 2] = pos.z + (Math.random() - 0.5) * spread;
        const cv = o && o.vel; vel[i * 3] = (Math.random() - 0.5) * 0.3 * Ri + (cv ? cv.x : 0); vel[i * 3 + 1] = (0.8 + Math.random() * 0.8) * Ri + (cv ? cv.y : 0); vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3 * Ri + (cv ? cv.z : 0);
        life[i] = (2.5 + Math.random() * 2) * L; sz[i] = (0.03 + Math.random() * 0.07) * S;
      }
    },
    update(dt, t) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        const dr = Math.exp(-dt * 1.2); vel[i * 3] *= dr; vel[i * 3 + 2] *= dr;
        p[i * 3] += (vel[i * 3] + Math.sin(t * 6 + i) * 0.15) * dt; p[i * 3 + 1] += vel[i * 3 + 1] * dt; p[i * 3 + 2] += (vel[i * 3 + 2] + Math.cos(t * 5 + i) * 0.15) * dt;
        if (p[i * 3 + 1] > U.uSurfaceY.value) life[i] = 0;
      }
      g.attributes.position.needsUpdate = true; g.attributes.aL.needsUpdate = true; g.attributes.aSz.needsUpdate = true;
    },
  };
  return pts;
}

// ---------- final lens pass (after tone mapping): vignette, soft edge blur, faint colour fringes
export const LensShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uHit: { value: 0 }, uAir: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uHit; uniform float uAir; uniform float uAspect; varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      // gentle refraction wobble, stronger at the edges like a dive mask
      vec2 c = uv - 0.5; float r2 = dot(c, c);
      uv += vec2(sin(uv.y * 14.0 + uTime * 1.2), cos(uv.x * 12.0 + uTime) ) * 0.0012 * (0.4 + r2 * 3.0);
      vec2 dir = c * (0.001 + r2 * 0.005);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + dir).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - dir).b;
      float vig = smoothstep(0.95, 0.25, length(c * vec2(uAspect * 0.75, 1.0)));
      col *= mix(0.55, 1.0, vig);
      // low air: the edges close in, a cold blue tint
      col = mix(col, col * vec3(0.5, 0.65, 0.9), uAir * (1.0 - vig * 0.6));
      // sting flash
      col = mix(col, vec3(0.9, 0.35, 0.55), uHit * 0.35 * (1.0 - vig * 0.5));
      gl_FragColor = vec4(col, 1.0);
    }`,
};
