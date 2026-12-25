// Aircraft and machines: loads the baked models, paints them, and lights them with sky, sun and baked shade.
import * as THREE from 'three';
import { base, mat, VER } from './gfx.js?v=1';
const cache = {}, C = h => new THREE.Color(h);
export async function load(n) {
  if (cache[n]) return cache[n]; return cache[n] = (async () => {
    const r = await fetch(`${base}models/${n}.bin?v=${VER}`); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.arrayBuffer(), L = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), o = 4 + L;
    H.geo = {}; for (const p of H.parts) { const g = new THREE.BufferGeometry(), at = o + p.off, buf = b.slice(at, at + p.v * 12), f = new Float32Array(p.v * 3), I = new Int16Array(buf); for (let i = 0; i < p.v; i++) { f[i * 3] = I[i * 6] * p.k; f[i * 3 + 1] = I[i * 6 + 1] * p.k; f[i * 3 + 2] = I[i * 6 + 2] * p.k } const nb = new THREE.InterleavedBuffer(new Int8Array(buf), 12), sb = new THREE.InterleavedBuffer(new Uint8Array(buf), 12); g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 6, true)); g.setAttribute('slot', new THREE.InterleavedBufferAttribute(sb, 1, 9)); g.setAttribute('shade', new THREE.InterleavedBufferAttribute(sb, 1, 10, true)); const ia = at + p.v * 12; g.setIndex(new THREE.BufferAttribute(p.w === 4 ? new Uint32Array(b.slice(ia, ia + p.i * 4)) : new Uint16Array(b.slice(ia, ia + p.i * 2)), 1)); g.computeBoundingSphere(); H.geo[p.name] = g } return H;
  })();
}
// panel lines, rivets and patchy paint, shared by everything that flies
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
let panelT = null; function panels() {
  if (panelT) return panelT; const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), r = rnd(5); x.fillStyle = '#008000'; x.fillRect(0, 0, N, N);
  const cut = (a, b, w, h, d) => { if (d > 6 || w * h < 9000 || d > 2 && r() < .18) { x.fillStyle = `rgb(0,${100 + r() * 56 | 0},0)`; x.fillRect(a, b, w, h); x.strokeStyle = '#ff8000'; x.lineWidth = 2.4; x.strokeRect(a, b, w, h); if (r() < .7) { x.fillStyle = 'rgba(0,0,255,.7)'; for (let i = 10; i < w - 6; i += 15) for (const y of [b + 8, b + h - 8]) x.fillRect(a + i, y, 2.6, 2.6); for (let i = 10; i < h - 6; i += 15) for (const X of [a + 8, a + w - 8]) x.fillRect(X, b + i, 2.6, 2.6) } if (r() < .12 && w > 60 && h > 60) { x.strokeStyle = '#c08000'; x.lineWidth = 2; x.strokeRect(a + w * .3, b + h * .3, w * .35, h * .3) } return } const k = .3 + r() * .4; if (w > h * (r() < .5 ? .8 : 1.3)) { cut(a, b, w * k, h, d + 1); cut(a + w * k, b, w * (1 - k), h, d + 1) } else { cut(a, b, w, h * k, d + 1); cut(a, b + h * k, w, h * (1 - k), d + 1) } }; cut(0, 0, N, N, 0);
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const X = r() * N, Y = r() * N, l = 60 + r() * 220, g = x.createLinearGradient(0, Y, 0, Y + l); g.addColorStop(0, 'rgba(70,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X, Y, 2 + r() * 7, l) }
  panelT = new THREE.CanvasTexture(c); panelT.wrapS = panelT.wrapT = THREE.RepeatWrapping; panelT.anisotropy = 8; return panelT;
}
// paint seen from above: feathers for Garuda's jets, scales for Sarpa's
const SPAN = 20; function paintTop(p) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), k = N / SPAN; x.translate(N / 2, N / 2); x.scale(k, k); const both = f => { f(); x.save(); x.scale(-1, 1); f(); x.restore() };
  if (p.art === 'feather') both(() => {   // three rows of feathers sweep back along the wing
    for (const [n, x0, z0, dx, dz, L, W, col] of [[9, 1.7, 1.2, .62, .36, 3.6, .40, p.f1], [8, 1.7, -.2, .60, .38, 2.5, .38, p.f2], [7, 1.6, -1.3, .58, .42, 1.7, .36, p.f3]]) for (let i = n - 1; i >= 0; i--) { const X = x0 + i * dx, Z = z0 + i * dz; x.save(); x.translate(X, Z); x.rotate(-.30 - i * .035); x.beginPath(); x.moveTo(-W, 0); x.lineTo(-W, L * .72); x.quadraticCurveTo(-W * .8, L, W * .2, L); x.quadraticCurveTo(W, L * .9, W, L * .6); x.lineTo(W, 0); x.closePath(); x.fillStyle = col; x.fill(); x.strokeStyle = p.line; x.lineWidth = .07; x.stroke(); x.beginPath(); x.moveTo(0, .1); x.lineTo(0, L * .8); x.lineWidth = .035; x.stroke(); x.restore() }
    x.fillStyle = p.f1; x.beginPath(); x.moveTo(0, -5.2); x.quadraticCurveTo(1.0, -3.6, .34, -1.2); x.lineTo(0, -1.2); x.fill(); x.fillStyle = p.f3; x.beginPath(); x.moveTo(0, 3.4); x.lineTo(1.0, 6.6); x.lineTo(.65, 8.6); x.lineTo(0, 7.4); x.fill();
  }); else if (p.art === 'scale') both(() => { for (let j = 0; j < 26; j++) for (let i = 0; i < 16; i++) { const X = i * .62 + (j % 2) * .31, Z = -8 + j * .66, t = Math.max(0, 1 - Math.abs(X - 2.6 - Math.max(0, Z) * .35) / 2.4); if (t <= 0) continue; x.beginPath(); x.moveTo(X, Z + .5); x.quadraticCurveTo(X + .36, Z + .2, X + .3, Z - .2); x.lineTo(X - .3, Z - .2); x.quadraticCurveTo(X - .36, Z + .2, X, Z + .5); x.globalAlpha = .25 + .75 * t; x.fillStyle = (i + j) % 3 ? p.f1 : p.f2; x.fill(); x.strokeStyle = p.line; x.lineWidth = .05; x.stroke() } x.globalAlpha = 1 });
  else if (p.art === 'bolt') both(() => { for (const [o, w, col] of [[0, .9, p.f1], [1.3, .5, p.f2], [2.1, .24, p.f3]]) { x.beginPath(); x.moveTo(1.2, 1 + o); x.lineTo(7, 4 + o * 1.05); x.lineTo(7, 4 + o * 1.05 + w); x.lineTo(1.2, 1 + o + w); x.fillStyle = col; x.fill() } x.fillStyle = p.f1; x.fillRect(0, -4.6, .22, 10); x.fillStyle = p.f2; x.fillRect(.30, -4.2, .1, 9) });
  else if (p.art === 'band') both(() => { x.fillStyle = p.f1; for (const z of [-7, 4]) x.fillRect(0, z, 10, 1.2) });
  if (p.disc) both(() => { const X = 4.05, Z = 3.0; for (const [r, col] of [[.78, '#fff6e0'], [.64, p.disc], [.2, '#fff6e0']]) { x.beginPath(); x.arc(X, Z, r, 0, 7); x.fillStyle = col; x.fill() } x.fillStyle = '#fff6e0'; for (let i = 0; i < 5; i++) { x.save(); x.translate(X, Z); x.rotate(i * 1.2566); x.beginPath(); x.moveTo(-.09, -.18); x.lineTo(0, -.56); x.lineTo(.09, -.18); x.fill(); x.restore() } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
//            primary   belly     accent    dark      glass     glow      steel
const L = (a, b, c, g, o = {}) => ({ pal: [a, b, c, '#23262b', '#0d1a26', g, '#8b8f96', '#050607'], ...o });
export const PAINT = {
  garuda: L('#e9e6dd', '#b9bfc4', '#d8901a', '#ff7a2a', { art: 'feather', f1: '#0f6f74', f2: '#e0a02a', f3: '#b8322a', line: '#0c2f35', disc: '#0f6f74' }),
  monsoon: L('#2e4a63', '#9fb4c2', '#7fd0e0', '#5fb8ff', { art: 'bolt', f1: '#cfeaf2', f2: '#58b4c9', f3: '#cfeaf2', line: '#10202c', disc: '#1d6f8c' }),
  baaz: L('#5a5147', '#cdbfa2', '#e9dcc0', '#ff8a3a', { art: 'feather', f1: '#3a2c20', f2: '#a8794a', f3: '#ecdcb8', line: '#1c130c', disc: '#8c2f22' }),
  dhruv: L('#1b1e2b', '#4a4f66', '#8d7bff', '#9a7bff', { art: 'bolt', f1: '#8d7bff', f2: '#4ed0d6', f3: '#e8e6ff', line: '#07080d', disc: '#5a48c8' }),
  gold: L('#c9982f', '#7a1f1f', '#fff0c0', '#ffc24a', { art: 'feather', f1: '#8c1d1d', f2: '#f4d27a', f3: '#fff2cc', line: '#4a1010', disc: '#8c1d1d', shiny: 1 }),
  wing: L('#7f97a8', '#c7d0d6', '#d8901a', '#ff7a2a', { art: 'bolt', f1: '#d8901a', f2: '#f1ede2', f3: '#0f6f74', line: '#223', disc: '#0f6f74' }),
  cobra: L('#15181a', '#2c3330', '#b9e021', '#9dff3a', { art: 'scale', f1: '#46631a', f2: '#8fb81f', line: '#0a0d0a' }),
  viper: L('#33383a', '#50575a', '#a11d3a', '#ff2e4a', { art: 'scale', f1: '#5a1828', f2: '#8c2038', line: '#141414' }),
  drone: L('#454b4e', '#6b7174', '#c2303c', '#ff3344', { art: 'band', f1: '#8c2030', line: '#111' }),
  bomber: L('#2c3133', '#474e50', '#a11d3a', '#ff3a3a', {}), thief: L('#4a5359', '#2f373c', '#a11d3a', '#48e0ff', {}), haul: L('#e6e2d6', '#0f6f74', '#d8901a', '#ff9a4a', {}),
  naag: L('#26322d', '#46564d', '#b9a021', '#ffcf3a', {}), ajgar: L('#5b3a24', '#8d6a42', '#1f7f78', '#ff8a24', {}), taksh: L('#23262f', '#3b4150', '#7c2b48', '#ff3f7a', {}), ring: L('#dfe5e6', '#8b979c', '#d8901a', '#55f0dc', {}), miss: L('#e8e8e4', '#d9d9d4', '#c23a22', '#ffb060', {}),
};
const PR = [[.42, .10, 0], [.50, .10, 0], [.38, .15, 0], [.62, .55, 0], [.05, .0, 0], [.5, 0, 1], [.34, .9, 0], [.95, 0, 0]].map(v => new THREE.Vector3(...v)), mats = {};
export function material(paint, scale = 5) {
  const k = paint + scale; if (mats[k]) return mats[k]; const p = PAINT[paint], pr = PR.map(v => v.clone()); if (p.shiny) { pr[0].set(.24, .85, 0); pr[2].set(.2, .8, 0) } const U = { pal: { value: p.pal.map(C) }, prp: { value: pr }, panT: { value: panels() }, topT: { value: p.art ? paintTop(p) : null }, hasTop: { value: p.art ? 1 : 0 }, psc: { value: 1 / scale }, glow: { value: 5 }, flash: { value: 0 }, scorch: { value: 0 } };
  const m = mat(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, metalness: 1 }), s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float slot, shade; flat varying float vSl; varying float vSh; varying vec3 vO, vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSl = slot; vSh = shade * shade; vO = position; vOn = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
flat varying float vSl; varying float vSh; varying vec3 vO, vOn; uniform vec3 pal[8], prp[8]; uniform sampler2D panT, topT; uniform float hasTop, psc, glow, flash, scorch; vec3 pP; vec3 pan;`)
      .replace('#include <color_fragment>', `int si = int(vSl + .5); vec3 bc = pal[si]; pP = prp[si]; vec3 an = abs(vOn); vec2 pu = an.y > an.x && an.y > an.z ? vO.xz : an.x > an.z ? vO.zy : vO.xy; pan = texture2D(panT, pu * psc).rgb; pan.r = max(pan.r, 0.);
        if (si == 0 && hasTop > .5) { if (vOn.y < -.25) bc = pal[1]; else { vec4 tp = texture2D(topT, vec2(vO.x, -vO.z) / ${SPAN.toFixed(1)} + .5); bc = mix(bc, tp.rgb, tp.a); } }
        if (si < 4 || si == 6) { bc *= .80 + .40 * pan.g; bc *= 1. - .62 * smoothstep(.25, .9, pan.r) - .25 * pan.b; pP.x = clamp(pP.x + (pan.g - .5) * .35, .08, 1.); } bc *= 1. - scorch * smoothstep(.35, .65, texture2D(panT, vO.zx * .11).g + vO.z * .02) * .75; diffuseColor.rgb = bc * (.35 + .65 * vSh);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pP.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = pP.y;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = pal[si] * pP.z * glow + flash * vec3(.75, .5, .28);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vSh; reflectedLight.indirectSpecular *= .25 + .75 * vSh;');
  }, 'craft'); m.U = U; return mats[k] = m;
}
// one object in the world; own = its own material, so it can flash alone
export function build(H, paint, { scale = 5, shadow = false, only = null, own = false } = {}) {
  let m = material(paint, scale); if (own) m = cloneMat(m); const g = new THREE.Group(); g.part = {}; for (const p of H.parts) { if (only && !only.includes(p.name)) continue; const o = new THREE.Mesh(H.geo[p.name], m); o.position.set(...p.at); o.castShadow = o.receiveShadow = shadow; g.add(o); g.part[p.name] = o } g.mat = m; g.meta = H; return g;
}
function cloneMat(m) { const n = m.clone(), U = { ...m.U, pal: { value: m.U.pal.value.map(c => c.clone()) }, flash: { value: 0 }, scorch: { value: 0 }, glow: { value: m.U.glow.value } }, f = m.onBeforeCompile; n.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, U) }; n.customProgramCacheKey = m.customProgramCacheKey; n.U = U; return n }
