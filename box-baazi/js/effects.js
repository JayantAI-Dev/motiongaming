// Fireworks and hit flashes, drawn by Effekseer (MIT, github.com/effekseer/EffekseerForWebGL) into the same bright picture as the
// rest of the scene, so they glow. Effects: samples that ship with Effekseer (CC0), fireworks from its basics, the hit by Hanmado.
import * as THREE from 'three';
const base = new URL('../', import.meta.url).href; let E = null, r = null, wait = null; const fx = {};
const FILES = { fireworks: ['fx/fireworks.efkefc', .5], hit: ['fx/Effect/hit.efkefc', .1] };
export const loadEffects = renderer => wait = wait || (async () => {
  if (!window.effekseer) await new Promise((y, n) => { const s = document.createElement('script'); s.src = base + 'vendor/effekseer.min.js'; s.onload = y; s.onerror = n; document.head.appendChild(s) });
  await new Promise((y, n) => effekseer.initRuntime(base + 'vendor/effekseer.wasm', y, n)); const c = effekseer.createContext(); r = renderer; c.init(r.getContext(), { instanceMaxCount: 1500, squareMaxCount: 3000 }); c.setRestorationOfStatesFlag(false);
  await Promise.all(Object.entries(FILES).map(([k, [f, s]]) => new Promise(y => { const e = c.loadEffect(base + f, s, () => { fx[k] = e; y() }, () => y()) }))); r.resetState(); E = c;
})().catch(() => { });
let live = 0, dirty = false;
export function burst(name, p, { scale = 1, speed = 1, t = 2.5, ry = 0, tint } = {}) { if (!E || !fx[name]) return null; const h = E.play(fx[name], p.x, p.y, p.z); if (!h) return null; if (scale !== 1) h.setScale(scale, scale, scale); if (ry) h.setRotation(0, ry, 0); if (speed !== 1) h.setSpeed(speed); if (tint) h.setAllColor(...tint); live = Math.max(live, t); return h }

export function stepEffects(dt) { if (!E || live <= 0) return; live -= dt; E.update(dt * 60); if (live <= 0) E.stopAll() }
// the last thing drawn in a scene, while its own (multisampled) picture is still being painted
export function effectsLayer(gfx) { const o = new THREE.Mesh(new THREE.PlaneGeometry(.001, .001), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 999; o.onAfterRender = (_, s, cam) => { if (gfx.main) drawEffects(cam) }; return o }
function drawEffects(cam) { if (!E || live <= 0) return; E.setProjectionMatrix(cam.projectionMatrix.elements); E.setCameraMatrix(cam.matrixWorldInverse.elements); const gl = r.getContext(), f = gl.getParameter(gl.FRAMEBUFFER_BINDING); E.draw(); r.state.reset(); r.state.bindFramebuffer(gl.FRAMEBUFFER, f); dirty = true }
// Effekseer leaves its own settings behind; three.js forgets what it thought was set
export function tidy() { if (dirty) { dirty = false; r.resetState() } }
