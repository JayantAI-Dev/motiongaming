// Ground for the skies outside the city: one height function written twice (JS for collisions and
// placing things, GLSL for the mesh) so they always agree. The mesh is a grid that rides with the camera.
// Biomes: 1 Thar desert, 2 Himalayan valley, 3 Kerala backwaters, 4 Goa beach, 5 Varanasi ghats.
import * as THREE from 'three';
import { pathX, pathParams } from './path.js';

const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) };

export function terrainH(b, x, z) {
  const dx = x - pathX(-z);
  switch (b) {
    case 1: { // dunes with sharp crests, rising away from the line
      const d1 = 1 - Math.abs(Math.sin(x * 0.03 + z * 0.011));
      return 2 + 8 * d1 * d1 + 4 * Math.sin(z * 0.013 + x * 0.004) + Math.max(0, Math.abs(dx) - 30) * 0.2;
    }
    case 2: { // a valley between steep hills
      const a = Math.max(0, Math.abs(dx) - 16);
      return 6 + 95 * ss(0, 130, a) + 4 * Math.sin(x * 0.021 + z * 0.017) * Math.sin(z * 0.011 + 1.3) + 10 * ss(60, 130, a) * Math.sin(z * 0.02 + x * 0.013);
    }
    case 3: { // a wide river with flat fields on both banks
      const a = Math.abs(dx);
      return -3 + 4.4 * ss(13, 21, a) + 0.5 * Math.sin(x * 0.05) * Math.sin(z * 0.04) * ss(21, 30, a) + Math.max(0, a - 90) * 0.15;
    }
    case 4: { // sea on the right, a sand beach, then green hills inland
      const d = dx - 6;
      if (d > 0) return Math.max(-7, 0.9 - d * 0.14);
      return Math.min(2.6, 0.9 - d * 0.06) + Math.min(28, Math.max(0, -d - 45) * 0.3) + 0.4 * Math.sin(z * 0.05 + x * 0.03);
    }
    case 5: { // the Ganga on the left, stone steps (ghats), the old city on top
      if (dx < -10) return -3;
      if (dx < 9) return Math.floor((dx + 10) / 1.6) * 0.72;
      return 8.6 + Math.max(0, dx - 60) * 0.05;
    }
  }
  return 0;
}

const GLSL_H = `
uniform vec3 uP; uniform float uB;
float pathXs(float s){ float k = clamp(s/400.,0.,1.); return k*(17.*sin(s*0.0058+uP.x)+11.*sin(s*0.0131+uP.y)+4.*sin(s*0.029+uP.z)); }
float terrainH(vec2 p){
  float x = p.x, z = p.y, dx = x - pathXs(-z);
  if (uB < 1.5) { float d1 = 1. - abs(sin(x*0.03 + z*0.011)); return 2. + 8.*d1*d1 + 4.*sin(z*0.013 + x*0.004) + max(0., abs(dx)-30.)*0.2; }
  if (uB < 2.5) { float a = max(0., abs(dx)-16.); return 6. + 95.*smoothstep(0.,130.,a) + 4.*sin(x*0.021+z*0.017)*sin(z*0.011+1.3) + 10.*smoothstep(60.,130.,a)*sin(z*0.02 + x*0.013); }
  if (uB < 3.5) { float a = abs(dx); return -3. + 4.4*smoothstep(13.,21.,a) + 0.5*sin(x*0.05)*sin(z*0.04)*smoothstep(21.,30.,a) + max(0., a-90.)*0.15; }
  if (uB < 4.5) { float d = dx - 6.; if (d > 0.) return max(-7., 0.9 - d*0.14);
    return min(2.6, 0.9 - d*0.06) + min(28., max(0., -d-45.)*0.3) + 0.4*sin(z*0.05 + x*0.03); }
  if (dx < -10.) return -3.;
  if (dx < 9.) return floor((dx+10.)/1.6)*0.72;
  return 8.6 + max(0., dx-60.)*0.05;
}`;

export function makeTerrain(scene, time) {
  const SIZE = 1400, SEG = 220;
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); g.rotateX(-Math.PI / 2);
  const uni = { uP: { value: new THREE.Vector3() }, uB: { value: 1 }, uOff: { value: new THREE.Vector3() }, uTime: time, uNight: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, envMapIntensity: 0.5 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uOff; varying vec3 vWP; varying float vH;' + GLSL_H)
      .replace('#include <beginnormal_vertex>', `
        vec2 wp0 = position.xz + uOff.xz;
        float e = 1.2;
        float hC = terrainH(wp0), hX = terrainH(wp0 + vec2(e,0.)), hZ = terrainH(wp0 + vec2(0.,e));
        vec3 objectNormal = normalize(vec3(-(hX-hC)/e, 1., -(hZ-hC)/e));
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1.,0.,0.);
        #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = hC; vWP = vec3(wp0.x, hC, wp0.y); vH = hC;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uB, uTime, uNight; uniform vec3 uP; varying vec3 vWP; varying float vH;
        float th(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float tn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(th(i),th(i+vec2(1,0)),f.x),mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x),f.y);}
        float pathXs(float s){ float k = clamp(s/400.,0.,1.); return k*(17.*sin(s*0.0058+uP.x)+11.*sin(s*0.0131+uP.y)+4.*sin(s*0.029+uP.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vWP.xz; float h = vH; float n = tn(p*0.15), n2 = tn(p*0.9);
          vec3 c = vec3(0.5);
          float rough = 0.92;
          if (uB < 1.5) { // sand with wind ripples
            float rip = 0.5 + 0.5*sin(p.x*1.7 + p.y*0.6 + n*6.);
            c = mix(vec3(0.62,0.46,0.30), vec3(0.78,0.60,0.40), n) * (0.88 + 0.12*rip);
          } else if (uB < 2.5) { // tea terraces low, pine forest higher, snow on top
            float rows = smoothstep(0.35, 0.5, abs(fract(h*0.55) - 0.5));
            vec3 tea = mix(vec3(0.20,0.34,0.14), vec3(0.30,0.46,0.18), n) * (0.75 + 0.25*rows);
            vec3 forest = mix(vec3(0.10,0.18,0.12), vec3(0.16,0.24,0.14), n2);
            vec3 rock = vec3(0.34,0.33,0.32)*(0.8+0.3*n2);
            c = mix(tea, forest, smoothstep(18., 34., h + n*6.));
            c = mix(c, rock, smoothstep(55., 70., h + n*8.));
            c = mix(c, vec3(0.92,0.94,1.0), smoothstep(84., 94., h + n*6.));
          } else if (uB < 3.5) { // paddy fields with bunds, muddy banks
            vec2 f = abs(fract(p/vec2(14.,9.)) - 0.5);
            float bund = smoothstep(0.46, 0.49, max(f.x, f.y));
            vec3 paddy = mix(vec3(0.22,0.40,0.12), vec3(0.42,0.55,0.16), th(floor(p/vec2(14.,9.))));
            c = mix(paddy, vec3(0.30,0.24,0.16), bund);
            c = mix(vec3(0.24,0.19,0.13), c, smoothstep(0.6, 1.2, h));
            rough = mix(0.75, 0.95, bund);
          } else if (uB < 4.5) { // wet sand, dry sand, then green
            vec3 dry = mix(vec3(0.78,0.68,0.50), vec3(0.86,0.76,0.58), n);
            vec3 wet = vec3(0.45,0.38,0.28);
            c = mix(wet, dry, smoothstep(0.6, 1.6, h));
            c = mix(c, mix(vec3(0.18,0.32,0.14), vec3(0.28,0.40,0.18), n), smoothstep(2.4, 4.0, h + n*1.5));
            rough = mix(0.25, 0.95, smoothstep(0.6, 1.4, h));
          } else { // sandstone ghats with dark step edges
            float stepE = smoothstep(0.04, 0.0, fract((vWP.x - pathXs(-vWP.z) + 10.)/1.6));
            c = mix(vec3(0.62,0.52,0.40), vec3(0.72,0.60,0.46), n) * (1. - 0.45*stepE);
            c = mix(c, vec3(0.30,0.26,0.22), smoothstep(8.4, 8.8, h) * 0.6);
          }
          diffuseColor.rgb = c;
          gRough = rough;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace('void main() {', 'float gRough = 0.92;\nvoid main() {');
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = false;
  scene.add(mesh);
  return {
    mesh,
    set(b) { uni.uB.value = b; mesh.visible = b > 0; const P = pathParams(); uni.uP.value.set(P[0], P[1], P[2]) },
    syncPath() { const P = pathParams(); uni.uP.value.set(P[0], P[1], P[2]) },
    follow(cam) {
      // snap to the grid spacing so vertices don't swim
      const step = SIZE / SEG;
      const x = Math.round(cam.x / step) * step, z = Math.round((cam.z - SIZE * 0.3) / step) * step;
      mesh.position.set(x, 0, z); uni.uOff.value.set(x, 0, z);
    },
  };
}
