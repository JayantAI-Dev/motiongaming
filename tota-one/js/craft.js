// Aircraft and machines: loads the baked models, paints them, and lights them with sky, sun and baked shade.
import * as THREE from 'three';
import { base, mat, VER } from './gfx.js?v=2';
import { noise, FIRE, FIRE_FN } from './shared.js?v=2';
const cache = {}, C = h => new THREE.Color(h);
export async function load(n) {
  if (cache[n]) return cache[n]; return cache[n] = (async () => {
    const r = await fetch(`${base}models/${n}.bin?v=${VER}`); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.arrayBuffer(), L = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), o = 4 + L;
    H.geo = {}; for (const p of H.parts) { const g = new THREE.BufferGeometry(), at = o + p.off, buf = b.slice(at, at + p.v * 12), f = new Float32Array(p.v * 3), I = new Int16Array(buf); for (let i = 0; i < p.v; i++) { f[i * 3] = I[i * 6] * p.k; f[i * 3 + 1] = I[i * 6 + 1] * p.k; f[i * 3 + 2] = I[i * 6 + 2] * p.k } const nb = new THREE.InterleavedBuffer(new Int8Array(buf), 12), sb = new THREE.InterleavedBuffer(new Uint8Array(buf), 12); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 6, true)); g.setAttribute('slot', new THREE.InterleavedBufferAttribute(sb, 1, 9)); g.setAttribute('shade', new THREE.InterleavedBufferAttribute(sb, 1, 10, true)); const ia = at + p.v * 12; g.setIndex(new THREE.BufferAttribute(p.w === 4 ? new Uint32Array(b.slice(ia, ia + p.i * 4)) : new Uint16Array(b.slice(ia, ia + p.i * 2)), 1)); g.computeBoundingSphere(); H.geo[p.name] = g } return H;
  })();
}
// panel lines, rivets and patchy paint for the helicopters
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let panelT = null; function panels() {
  if (panelT) return panelT; const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = rnd(5); x.fillStyle = '#008000'; x.fillRect(0, 0, N, N);
  const cut = (a, b, w, h, d) => { if (d > 6 || w * h < 9000 || d > 2 && r() < .18) { x.fillStyle = `rgb(0,${100 + r() * 56 | 0},0)`; x.fillRect(a, b, w, h); x.strokeStyle = '#ff8000'; x.lineWidth = 2.4; x.strokeRect(a, b, w, h); if (r() < .7) { x.fillStyle = 'rgba(0,0,255,.7)'; for (let i = 10; i < w - 6; i += 15) for (const y of [b + 8, b + h - 8]) x.fillRect(a + i, y, 2.6, 2.6); for (let i = 10; i < h - 6; i += 15) for (const X of [a + 8, a + w - 8]) x.fillRect(X, b + i, 2.6, 2.6) } if (r() < .12 && w > 60 && h > 60) { x.strokeStyle = '#c08000'; x.lineWidth = 2; x.strokeRect(a + w * .3, b + h * .3, w * .35, h * .3) } return } const k = .3 + r() * .4; if (w > h * (r() < .5 ? .8 : 1.3)) { cut(a, b, w * k, h, d + 1); cut(a + w * k, b, w * (1 - k), h, d + 1) } else { cut(a, b, w, h * k, d + 1); cut(a, b + h * k, w, h * (1 - k), d + 1) } }; cut(0, 0, N, N, 0);
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const X = r() * N, Y = r() * N, l = 60 + r() * 220, g = x.createLinearGradient(0, Y, 0, Y + l); g.addColorStop(0, 'rgba(70,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X, Y, 2 + r() * 7, l) }
  panelT = new THREE.CanvasTexture(c); panelT.wrapS = panelT.wrapT = THREE.RepeatWrapping; panelT.anisotropy = 8; return panelT;
}
//            primary   belly     accent    dark      glass     glow      steel
const L = (a, b, c, g, o = {}) => ({ pal: [a, b, c, o.dark || '#23262b', '#0d1a26', g, o.steel || '#8b8f96', '#050607'], ...o });
export const PAINT = {
  tota: L('#1c9a3f', '#f3c62c', '#d9241b', '#fff0c0', { panel: 1 }), neel: L('#1f62b8', '#f1ede2', '#ff8a1e', '#fff0c0', { panel: 1 }), sona: L('#c9982f', '#7a1515', '#fff0c0', '#fff0c0', { panel: 1, shiny: 1 }), raat: L('#20263a', '#7ad0e0', '#e6532a', '#bfeaff', { panel: 1 }), mor: L('#0d6a72', '#2747b8', '#e7b53c', '#fff0c0', { panel: 1 }),
  bucket: L('#f0641a', '#f7d9a0', '#c93a12', '#fff', {}), basket: L('#e8e4d8', '#caa15a', '#e4531c', '#fff', {}), pad: L('#8d8a84', '#f1ede2', '#d9241b', '#ffd27a', { steel: '#6f6c68' }),
  stone: L('#d9cdb4', '#7f5a3a', '#4d5560', '#ffb45a', { steel: '#8d877c', dark: '#4a3323' }), white: L('#ece6d8', '#3f7f8f', '#5a4a44', '#ffb45a', { steel: '#958d80', dark: '#56402e' }), blue: L('#7fa6b8', '#e9dcc0', '#6b3f30', '#ffb45a', { steel: '#8d877c', dark: '#4a3323' }), pink: L('#d79a86', '#f0e2c8', '#535b52', '#ffb45a', { steel: '#8d877c', dark: '#503625' }),
  mud: L('#c98a55', '#f0e2c8', '#a8552f', '#ffb45a', { steel: '#8f6a48', dark: '#4a3323' }), mud2: L('#b9b06a', '#e9d9b0', '#93502f', '#ffb45a', { steel: '#8f6a48', dark: '#4a3323' }), red: L('#c26a44', '#efd9b4', '#7d3a26', '#ffb45a', { steel: '#a0603f', dark: '#46281a' }),
  mandir: L('#e0b27a', '#c0683c', '#e8641c', '#ffc060', { steel: '#b9774c', dark: '#4a2a1a' }), tower: L('#5b7f4e', '#e9dcc0', '#8f3524', '#ffd27a', { steel: '#77706a', dark: '#5a412e' }), school: L('#f0d58a', '#f3ecdc', '#b5502f', '#ffc46a', { steel: '#98897a', dark: '#5a412e' }), hosp: L('#eef0ee', '#f7f6f0', '#c9322a', '#ffe3a8', { steel: '#8f9490', dark: '#44566a' }),
  tank: L('#e9e9e4', '#c9a53a', '#d93a22', '#fff', { steel: '#80858a' }), bus: L('#e8a21c', '#f3ecdc', '#c22f3a', '#ffe9b0', { steel: '#a8acb0' }), truck: L('#cf2a1c', '#f3ecdc', '#f0c030', '#7ab8ff', { steel: '#b9bdc0' }), tentA: L('#e07a2a', '#f0d8a0', '#333', '#fff', {}), tentB: L('#3a8fa0', '#e8e0c8', '#333', '#fff', {}), hathi: L('#756a64', '#8a7a72', '#f0e6d0', '#fff', { skin: 1, dark: '#3a322e' }),
  p0: L('#e4572e', '#3a4668', '#8a5a3c', '#fff', { dark: '#17110e' }), p1: L('#2aa198', '#efe6d2', '#9c6a48', '#fff', { dark: '#17110e' }), p2: L('#f2b134', '#8c2f5c', '#7a4c32', '#fff', { dark: '#17110e' }), p3: L('#d6336c', '#f2c14e', '#a87450', '#fff', { dark: '#1c1512' }), p4: L('#f5efe2', '#c8b890', '#8a5a3c', '#fff', { dark: '#8f8a86' }), ranger: L('#6c6a3c', '#4d4b2c', '#8a5a3c', '#fff', { dark: '#4a4527' }),
  bridge: L('#b9b2a4', '#999', '#c23a22', '#fff', { steel: '#a89f90', dark: '#6a655c' }),
};
const PR = [[.42, .10, 0], [.50, .10, 0], [.38, .15, 0], [.62, .55, 0], [.05, .0, 0], [.5, 0, 1], [.34, .9, 0], [.95, 0, 0]].map(v => new THREE.Vector3(...v)), mats = {};
export function material(paint, scale = 5) {
  const k = paint + scale; if (mats[k]) return mats[k]; const p = PAINT[paint], pr = PR.map(v => v.clone()); if (p.shiny) { pr[0].set(.24, .85, 0); pr[2].set(.2, .8, 0) } const U = { pal: { value: p.pal.map(C) }, prp: { value: pr }, panT: { value: panels() }, nT: { value: noise() }, plain: { value: p.panel ? 0 : 1 }, wetK: { value: 0 }, psc: { value: 1 / scale }, glow: { value: p.panel ? 5 : 1.5 }, ...FIRE, flash: { value: 0 }, scorch: { value: 0 } };
  const m = mat(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, metalness: 1 }), s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float slot, shade; flat varying float vSl; varying float vSh; varying vec3 vO, vOn, vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSl = slot; vSh = shade * shade; vO = position; vOn = normal; vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying float vSl; varying float vSh; varying vec3 vO, vOn, vWp; ${FIRE_FN} uniform vec3 pal[8], prp[8]; uniform sampler2D panT, nT; uniform float plain, psc, glow, flash, scorch; vec3 pP; vec3 pan;`)
      .replace('#include <color_fragment>', `int si = int(vSl + .5); vec3 bc = pal[si]; pP = prp[si]; vec3 an = abs(vOn); vec2 pu = an.y > an.x && an.y > an.z ? vO.xz : an.x > an.z ? vO.zy : vO.xy; pan = texture2D(panT, pu * psc).rgb; pan.r = max(pan.r, 0.);
        if (plain > .5) { vec3 g = texture2D(nT, pu * .11).rgb, h = texture2D(nT, pu * .53).rgb; float k = (g.r - .5) + (h.g - .5) * .9; if (si < 4 || si == 6) bc *= 1. + k * .7; pP.x = clamp(pP.x + .38 + k * .3, .1, 1.); pP.y *= .25; } else
        if (si < 4 || si == 6) { bc *= .80 + .40 * pan.g; bc *= 1. - .62 * smoothstep(.25, .9, pan.r) - .25 * pan.b; pP.x = clamp(pP.x + (pan.g - .5) * .35, .08, 1.); } bc = mix(bc, vec3(.018, .015, .013), scorch * smoothstep(.2, .5, texture2D(nT, vO.zy * .05 + vO.x * .03).r + scorch * .35)); diffuseColor.rgb = bc * (.35 + .65 * vSh);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pP.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pP.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = pal[si] * pP.z * glow + bc * glowAt(vWp) * (.55 + .45 * vSh) + flash * vec3(.75, .5, .28);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vSh; reflectedLight.indirectSpecular *= .25 + .75 * vSh;');
  }, 'craft'); m.U = U; return mats[k] = m;
}
// one object in the world; own = its own material, so it can flash alone
export function build(H, paint, { scale = 5, shadow = false, only = null, own = false } = {}) {
  let m = material(paint, scale); if (own) m = cloneMat(m); const g = new THREE.Group(); g.part = {}; for (const p of H.parts) { if (only && !only.includes(p.name)) continue; const o = new THREE.Mesh(H.geo[p.name], m); o.position.set(...p.at); o.castShadow = o.receiveShadow = shadow; g.add(o); g.part[p.name] = o } g.mat = m; g.meta = H; return g;
}
function cloneMat(m) { const n = m.clone(), U = { ...m.U, pal: { value: m.U.pal.value.map(c => c.clone()) }, flash: { value: 0 }, scorch: { value: 0 }, glow: { value: m.U.glow.value } }, f = m.onBeforeCompile; n.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, U) }; n.customProgramCacheKey = m.customProgramCacheKey; n.U = U; return n }
