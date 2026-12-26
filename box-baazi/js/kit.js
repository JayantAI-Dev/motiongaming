// Team colours, slogans and numbers. Every model wears neutral cloth (red channel = shirt shading, blue = trousers);
// the shader lays a front and a back picture over the shirt, measured on the body at rest, so prints bend with the cloth.
import * as THREE from 'three';
const W = 512, H = 512;
const cache = new Map();
function fit(g, text, font, size, max) { g.font = `${size}px ${font}`; const w = g.measureText(text).width; if (w > max) g.font = `${Math.floor(size * max / w)}px ${font}` }
// k: { base, trim, style, num, name, say: [line, line], ink }
function side(g, k, back) {
  const { base, trim, ink = trim } = k;
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const st = k.style || 'fade';
  if (st === 'fade') { const q = g.createLinearGradient(0, H * .42, 0, H); q.addColorStop(0, base); q.addColorStop(1, k.mid || trim); g.fillStyle = q; g.fillRect(0, 0, W, H) }
  if (st === 'hoops') { g.fillStyle = k.mid || trim; for (let y = 40; y < H; y += 104) g.fillRect(0, y, W, 46) }
  if (st === 'stripes') { g.fillStyle = k.mid || trim; for (let x = -20; x < W; x += 86) g.fillRect(x, 0, 38, H) }
  if (st === 'sash') { g.save(); g.translate(W / 2, H / 2); g.rotate(back ? .6 : -.6); g.fillStyle = k.mid || trim; g.fillRect(-W, -52, W * 2, 104); g.fillStyle = trim; g.fillRect(-W, 62, W * 2, 10); g.restore() }
  if (st === 'halves') { g.fillStyle = k.mid || trim; g.fillRect(back ? 0 : W / 2, 0, W / 2, H) }
  if (st === 'zig') { g.fillStyle = k.mid || trim; for (let r = 0; r < 3; r++) { g.beginPath(); const y = 300 + r * 70; g.moveTo(0, y); for (let x = 0; x <= W; x += 32) g.lineTo(x, y + ((x / 32) % 2 ? -22 : 22)); for (let x = W; x >= 0; x -= 32) g.lineTo(x, y + 26 + ((x / 32) % 2 ? -22 : 22)); g.fill() } }
  if (st === 'yoke') { g.fillStyle = k.mid || trim; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 190); g.lineTo(W / 2, 132); g.lineTo(0, 190); g.fill() }
  // collar and sleeve ends
  g.fillStyle = trim; g.beginPath(); g.ellipse(W / 2, 28, back ? 66 : 70, back ? 26 : 50, 0, 0, 7); g.fill();
  g.fillRect(28, 0, 16, H); g.fillRect(W - 44, 0, 16, H);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = ink; g.strokeStyle = k.edge || base; g.lineWidth = 9;
  const put = (t, y) => { g.strokeText(t, W / 2, y); g.fillText(t, W / 2, y) };
  if (back) { if (k.name) { fit(g, k.name, 'Bungee', 40, 190); put(k.name, 128) } g.font = '600 210px Teko'; if (k.num != null) put(String(k.num), 262) }
  else if (k.say) { const n = k.say.length; k.say.forEach((t, i) => { fit(g, t, 'Bungee', n > 2 ? 34 : 46, 168); put(t, 226 + (i - (n - 1) / 2) * (n > 2 ? 42 : 50)) }) }
}
export function kitTexture(k) {
  const id = JSON.stringify(k); if (cache.has(id)) return cache.get(id);
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H; const g = c.getContext('2d');
  for (const b of [0, 1]) { g.save(); g.beginPath(); g.rect(b * W, 0, W, H); g.clip(); g.translate(b * W, 0); side(g, k, !!b); g.restore() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(id, t); return t;
}
export function kitMaterial(m0, k, body) {
  const m = m0.clone(); m.onBeforeCompile = s => {
    s.uniforms.kT = { value: kitTexture(k) }; s.uniforms.kB = { value: new THREE.Color(k.bottom || '#20242e') }; s.uniforms.kS = { value: new THREE.Color(k.stripe || k.trim) };
    s.uniforms.kM = { value: new THREE.Vector3(body.hip - .10, body.sh + .10, .40) };
    s.vertexShader = 'varying vec3 vRP, vRN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRP = position; vRN = normal;');
    s.fragmentShader = 'varying vec3 vRP, vRN; uniform sampler2D kT; uniform vec3 kB, kS, kM;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 t = diffuseColor.rgb; float f = step(0., vRN.z), u = clamp(.5 + vRP.x / (2. * kM.z) * (f > .5 ? 1. : -1.), .004, .996); vec2 q = vec2(u * .5 + (f > .5 ? 0. : .5), clamp((vRP.y - kM.x) / (kM.y - kM.x), 0., 1.)); vec2 g0 = vec2(.25 / kM.z, 1. / (kM.y - kM.x)); vec3 top = textureGrad(kT, q, dFdx(vRP.xy) * g0, dFdy(vRP.xy) * g0).rgb;
        vec3 bot = mix(kB, kS, smoothstep(.955, .97, abs(vRN.x))); float w = smoothstep(.35, .65, t.r / max(.001, t.r + t.b)); diffuseColor.rgb = mix(bot * min(1.25, t.b * 1.22), top * min(1.2, t.r * 1.22), w); }`);
  }; m.customProgramCacheKey = () => 'kit'; m.userData.done = 1; m.roughness = .82; return m;
}
