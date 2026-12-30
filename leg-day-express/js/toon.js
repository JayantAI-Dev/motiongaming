// Painted look to match the watercolour key art: soft cel shading (three light bands, the darkest
// one kept fairly light so nothing goes muddy), ink lines and paper grain in the screen pass.
// Off by default since v43 (soft shading); ?toon=1 turns the ink-and-paper look back on.
import * as THREE from 'three';

export const TOON = /[?&]toon=1\b/.test(location.search);
let grad = null;
export function ramp() {
  if (!grad) {
    const d = new Uint8Array([150, 150, 150, 255, 212, 212, 212, 255, 255, 255, 255, 255]);
    grad = new THREE.DataTexture(d, 3, 1); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
  }
  return grad;
}
const DROP = ['roughness', 'metalness', 'envMapIntensity', 'roughnessMap', 'metalnessMap', 'envMap', 'clearcoat', 'transmission', 'thickness', 'ior'];
// cel-shaded stand-in for MeshStandardMaterial / MeshLambertMaterial (same options, PBR-only ones ignored)
export function toon(o = {}, fallback = THREE.MeshLambertMaterial) {
  if (!TOON) return new fallback(o);
  const p = Object.assign({}, o); for (const k of DROP) delete p[k];
  p.gradientMap = ramp();
  return new THREE.MeshToonMaterial(p);
}

// full-screen pass: soft ink outlines where colour or depth jumps, watercolour blotches and paper grain.
// Kept light on purpose; strength 0 = off.
export const StylizeShader = {
  uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, ink: { value: 0.55 }, paper: { value: 1 }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 texel; uniform float ink, paper; varying vec2 vUv;
    float lum(vec2 o){ return dot(texture2D(tDiffuse, vUv + o*texel).rgb, vec3(0.299,0.587,0.114)); }
    float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
      return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec3 g = c.rgb;
      // ink: Sobel on brightness, only strong edges, drawn as a warm dark brown rather than black
      float tl=lum(vec2(-1,1)), t=lum(vec2(0,1)), tr=lum(vec2(1,1)), l=lum(vec2(-1,0)), r=lum(vec2(1,0)), bl=lum(vec2(-1,-1)), b=lum(vec2(0,-1)), br=lum(vec2(1,-1));
      float gx = (tr+2.*r+br)-(tl+2.*l+bl), gy = (tl+2.*t+tr)-(bl+2.*b+br);
      float e = smoothstep(0.16, 0.42, sqrt(gx*gx+gy*gy)) * ink;
      g = mix(g, g*vec3(0.32,0.26,0.24), e);
      // watercolour: slightly softer saturation, gentle warm lift in the shadows like paper showing through
      float y = dot(g, vec3(0.299,0.587,0.114));
      g = mix(vec3(y), g, 0.9);
      g = mix(g, g*0.94 + vec3(0.045,0.038,0.03), paper);
      // pigment blotches (big, slow) and paper tooth (fine), both stuck to the screen like a sheet of paper
      vec2 px = vUv / texel;
      float blot = vn(px/180.)*0.6 + vn(px/70.)*0.4;
      float tooth = vn(px/2.2)*0.55 + h21(px)*0.45;
      g *= 1. + paper*((blot-0.5)*0.07 + (tooth-0.5)*0.05);
      // a touch of contrast and darker corners (the old grade)
      g = mix(g, g*g*(3.0-2.0*g), 0.12);
      float d = distance(vUv, vec2(0.5)); g *= mix(1.0, 0.82, smoothstep(0.5, 0.9, d));
      gl_FragColor = vec4(g, c.a); }`,
};

// phones run without the screen pass: a faint grain sheet over the picture instead (costs nothing per frame)
export function paperOverlay(parent) {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d'), im = x.createImageData(160, 160);
  for (let i = 0; i < im.data.length; i += 4) { const v = 200 + Math.random() * 55; im.data[i] = v; im.data[i + 1] = v * 0.97; im.data[i + 2] = v * 0.92; im.data[i + 3] = 255 }
  x.putImageData(im, 0, 0);
  const d = document.createElement('div'); d.id = 'paper';
  d.style.cssText = `position:absolute;inset:0;pointer-events:none;background:url(${c.toDataURL()});opacity:.07;mix-blend-mode:multiply;z-index:1`;
  parent.appendChild(d); return d;
}
