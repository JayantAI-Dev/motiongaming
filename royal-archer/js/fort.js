// The places: one mesh each, with sunlight worked out beforehand (tools/forts.py) and fourteen painted surfaces.
import * as THREE from 'three';
import { AIR, FOG_FN, base, VER } from './gfx.js?v=1';
const N = 14; let surf = null;
export async function loadSurf(r, half) {
  if (surf) return surf; const S = half ? 512 : 1024, d = new Uint8Array(S * S * 4 * N), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true });
  await Promise.all([0, 1].map(async k => { const im = new Image(); im.src = base + `img/surf${k}.webp?v=` + VER; await im.decode(); for (let i = 0; i < 7; i++) { g.clearRect(0, 0, S, S); g.save(); g.translate(0, S); g.scale(1, -1); g.drawImage(im, 0, i * 1024, 1024, 1024, 0, 0, S, S); g.restore(); d.set(g.getImageData(0, 0, S, S).data, (k * 7 + i) * S * S * 4) } }));
  const t = surf = new THREE.DataArrayTexture(d, S, S, N); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = half ? 4 : 8; t.needsUpdate = true; r.initTexture(t); t.onUpdate = () => { t.image.data = null }; return t;
}
const tl = new THREE.TextureLoader(), lm = u => tl.loadAsync(u).then(t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.flipY = false; t.colorSpace = THREE.NoColorSpace; return t });
export async function loadFort(name) {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer() }); const [b, l0, l1] = await Promise.all([get(base + `img/${name}.fort?v=` + VER), lm(base + `img/${name}-lm0.webp?v=` + VER), name === 'night' ? lm(base + `img/${name}-lm1.webp?v=` + VER) : null]);
  const hl = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))); let o = 4 + hl; const n = h.v, G = new THREE.BufferGeometry(), at = (T, s, k, norm, Bt = THREE.BufferAttribute) => { const a = new Bt(new T(b, o, n * s), s, norm); o += n * s * T.BYTES_PER_ELEMENT; G.setAttribute(k, a) };
  at(Uint16Array, 4, 'pq', true); at(Uint16Array, 2, 'uv', false, THREE.Float16BufferAttribute); at(Uint16Array, 2, 'lm', true); at(Uint8Array, 4, 'col', false); at(Uint8Array, 4, 'ex', false); G.setIndex(new THREE.BufferAttribute(new Uint32Array(b.slice(o, o + h.i * 4)), 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const u = { surf: { value: surf }, l0: { value: l0 }, l1: { value: l1 || l0 }, lit: { value: 0 }, lo: { value: new THREE.Vector3(...h.lo) }, sz: { value: new THREE.Vector3(...h.hi.map((v, i) => v - h.lo[i])) }, rg: { value: h.range }, fogColor: { value: new THREE.Color() }, cut: { value: 0 }, ...AIR };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `attribute vec4 pq; attribute vec2 lm; attribute vec4 col, ex; uniform vec3 lo, sz; uniform float uT, uWind; varying vec3 vFogP, vc, vP; varying vec2 vu, vl; varying float vL, vE; vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
    void main(){ vec3 p = lo + pq.xyz * sz; float s = ex.x * .01; if (s > 0.) { float t = uT * (1.6 + uWind * 1.6); p.x += s * uWind * .22 * (sin(t * 1.7 + p.z * .9 + p.y * 1.3) + .5 * sin(t * 3.1 + p.x * 2.1)); p.z += s * (.10 + uWind * .20) * sin(t * 1.3 + p.x * 1.4 + p.y * .8); p.y += s * .05 * sin(t * 2.3 + p.x + p.z); }
    vc = lin(col.rgb / 255.); vL = floor(col.a + .5); vu = uv; vl = lm; vE = ex.y * .1; vP = p; vec4 v = modelViewMatrix * vec4(p, 1.); vFogP = v.xyz; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray surf; uniform sampler2D l0, l1; uniform float lit, rg, cut; uniform vec3 fogColor; varying vec3 vFogP, vc, vP; varying vec2 vu, vl; varying float vL, vE; ${FOG_FN}
    void main(){ if (cut > .5 && abs(vP.z + 10.) < .3 && abs(vP.x) < 6.9 && vP.y > 3.) discard;   // the first garland hangs in front of the Lamp
    float L = floor(vL + .5); vec4 t = texture(surf, vec3(vu, L)); if (L == 8.) { float a = (t.a - .42) / max(fwidth(t.a), .001) + .5; if (a < .4) discard; } vec3 q = texture2D(l0, vl).rgb, e = q * q * rg; if (lit > 0.) { vec3 r = texture2D(l1, vl).rgb; e = mix(e, r * r * rg, lit); }
    vec3 c = vc * t.rgb * e * (1. + vE * 14.); vec4 air = airAt(vFogP, fogColor); gl_FragColor = vec4(mix(c, air.rgb, air.a), 1.); }` });
  const mesh = new THREE.Mesh(G, m); mesh.frustumCulled = false; mesh.userData = { h, u, free() { G.dispose(); m.dispose(); l0.dispose(); if (l1) l1.dispose() } }; return mesh;
}
