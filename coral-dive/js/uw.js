// Underwater look shared by every material: light absorbed by distance and depth (reds go first),
// in-scattered water colour, animated caustics on upward faces, and the background water volume.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.25, 1, 0.35).normalize() }, // toward the sun
  uSunCol: { value: new THREE.Color(1.0, 0.97, 0.88) },
  uWaterUp: { value: new THREE.Color(0.10, 0.46, 0.58) },
  uWaterMid: { value: new THREE.Color(0.014, 0.16, 0.27) },
  uWaterDeep: { value: new THREE.Color(0.001, 0.018, 0.05) },
  uExt: { value: new THREE.Vector3(0.06, 0.03, 0.024) }, // extinction per metre r,g,b
  uDepthDark: { value: 0.32 },
  uCaustic: { value: 1.0 },
  uSurfaceY: { value: 0 },
  uGlow: { value: 1.0 }, // bioluminescence boost (night zone)
};

export const GLSL_COMMON = /* glsl */`
uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec3 uWaterUp; uniform vec3 uWaterMid; uniform vec3 uWaterDeep;
uniform vec3 uExt; uniform float uDepthDark; uniform float uCaustic; uniform float uSurfaceY; uniform float uGlow;
vec3 uwWater(vec3 dir, float camY){
  float up = dir.y;
  vec3 c = mix(uWaterDeep, uWaterMid, smoothstep(-0.95, 0.15, up));
  c = mix(c, uWaterUp, smoothstep(0.15, 1.0, up));
  float s = max(dot(dir, uSunDir), 0.0);
  c += uSunCol * (pow(s, 6.0) * 0.10 + pow(s, 40.0) * 0.25) * smoothstep(-0.2, 0.6, up);
  float depth = max(uSurfaceY - camY, 0.0);
  c *= exp(-depth * vec3(0.030, 0.016, 0.012));
  return c;
}
float uwH31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float uwN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(uwH31(i), uwH31(i + vec3(1,0,0)), f.x), mix(uwH31(i + vec3(0,1,0)), uwH31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(uwH31(i + vec3(0,0,1)), uwH31(i + vec3(1,0,1)), f.x), mix(uwH31(i + vec3(0,1,1)), uwH31(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec2 uwH22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float uwVor(vec2 p, float t){
  vec2 i = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = uwH22(i + g);
    o = 0.5 + 0.42 * sin(t + 6.2831 * o);
    float d = length(g + o - f);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
  }
  return f2 - f1;
}
float uwCaustic(vec3 wp){
  vec2 p = (wp.xz - uSunDir.xz / max(uSunDir.y, 0.3) * (uSurfaceY - wp.y)) * 0.42;
  p += 0.55 * sin(p.yx * 1.3 + uTime * 0.35) + 0.25 * sin(p.yx * 2.9 - uTime * 0.5);
  float t = uTime * 0.8;
  float a = uwVor(p, t);
  float b = uwVor(p * 1.63 + vec2(3.1, 7.7), t * 1.3 + 2.0);
  float k = pow(1.0 - smoothstep(0.0, 0.3, a), 4.0) * 0.9 + 0.5 * pow(1.0 - smoothstep(0.0, 0.25, b), 4.0);
  float var = 0.55 + 0.45 * sin(p.x * 0.37 + uTime * 0.2) * sin(p.y * 0.29 - uTime * 0.15);
  return k * var;
}
`;

// Patch a built-in material (Standard/Physical/Lambert) with the water look.
// opts: {caustic:1, sway:fn-name-free GLSL to bend 'transformed', vertexHead, fragHead, fragColor}
export function underwater(mat, opts = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, U, opts.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\nvarying vec3 vUwWP;\n${opts.vertexHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${opts.vertex || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 uwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    uwp = instanceMatrix * uwp;
  #endif
    vUwWP = (modelMatrix * uwp).xyz; }`);
    if (opts.normalVertex) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${opts.normalVertex}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_COMMON}\nvarying vec3 vUwWP;\nfloat uwBump = 0.0;\n${opts.fragHead || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${opts.color || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${opts.normal || ''}\n${opts.bump ? `{
    vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(uwBump), hy = dFdy(uwBump);
    vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
    vec3 gr = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - gr * ${opts.bump.toFixed(3)});
  }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${opts.emissive || ''}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  {
    vec3 nW = inverseTransformDirection(normal, viewMatrix);
    float up = clamp(dot(nW, uSunDir), 0.0, 1.0);
    float dO = max(uSurfaceY - vUwWP.y, 0.0);
    float dC = distance(vUwWP, cameraPosition);
    float ck = ${opts.caustic === 0 ? '0.0' : 'uwCaustic(vUwWP)'} * up * uCaustic * ${(opts.caustic ?? 1).toFixed(2)};
    ck *= exp(-dO * 0.045) * (1.0 - smoothstep(30.0, 75.0, dC));
    reflectedLight.directDiffuse += uSunCol * ck * diffuseColor.rgb * 1.6;
  }`)
      .replace('#include <fog_fragment>', `
  {
    vec3 V = vUwWP - cameraPosition; float d = length(V); vec3 dir = V / max(d, 1e-4);
    float dO = max(uSurfaceY - vUwWP.y, 0.0);
    gl_FragColor.rgb *= exp(-uExt * dO * uDepthDark);
    vec3 T = exp(-uExt * d);
    gl_FragColor.rgb = mix(uwWater(dir, cameraPosition.y), gl_FragColor.rgb, T);
    gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 64.0);
    if (any(isnan(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.0);
  }`);
    if (prev) prev(sh, r);
    mat.userData.shader = sh;
  };
  mat.customProgramCacheKey = () => (opts.key || '') + (opts.caustic ?? 1);
  return mat;
}

// GLSL fog for custom ShaderMaterials (god rays, particles, jellies): returns transmittance
export const GLSL_FOG = /* glsl */`
vec3 uwFog(vec3 col, vec3 wp){
  vec3 V = wp - cameraPosition; float d = length(V);
  vec3 T = exp(-uExt * d);
  return mix(uwWater(V / max(d, 1e-4), cameraPosition.y), col, T);
}`;

// Big inside-out sphere showing the open water in every direction.
export function makeBackground() {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main(){ vD = (modelMatrix * vec4(position, 0.0)).xyz; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `${GLSL_COMMON} varying vec3 vD; void main(){ gl_FragColor = vec4(uwWater(normalize(vD), cameraPosition.y), 1.0); }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

// Environment map for shiny fish scales and wet surfaces, made from the water volume itself.
export function makeEnv(renderer) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${GLSL_COMMON} varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = uwWater(d, -6.0) * 1.6; c += vec3(0.6, 0.8, 0.8) * smoothstep(0.75, 0.98, d.y); gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), m));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.02);
  pm.dispose();
  return rt.texture;
}
