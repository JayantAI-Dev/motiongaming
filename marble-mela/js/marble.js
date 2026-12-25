// The glass marble: light bends through it, so you see the fair upside down, the wood underneath, and the coloured twist inside turning as it rolls.
import * as THREE from 'three';
import { LIT } from './gfx.js?v=1';
import { R } from './physics.js?v=1';
// each marble: three colours for the twist, tint of the glass, twist tightness, number of ribbons
export const MARBLES = [
  { id: 'kancha', n: 'Kancha', s: 'Mithi’s own', need: 0, c: ['#1f6fff', '#ffffff', '#ffb52e'], g: '#dff1ff', tw: 2.1, k: 3 },
  { id: 'jalebi', n: 'Jalebi', s: 'Sticky orange swirl', need: 5, c: ['#ff7a00', '#ffc21a', '#ff3d00'], g: '#fff0d6', tw: 5.2, k: 2 },
  { id: 'mor', n: 'Mor', s: 'Peacock blue and green', need: 10, c: ['#00a878', '#0a4bd6', '#f2c230'], g: '#d6fff1', tw: 3.0, k: 4 },
  { id: 'gulab', n: 'Gulab', s: 'Rose petals in ice', need: 16, c: ['#ff2f6d', '#ffd4e2', '#c4003f'], g: '#ffeef4', tw: 1.4, k: 5 },
  { id: 'raat', n: 'Raat', s: 'A night with stars in it', need: 23, c: ['#5b2bd9', '#19c6ff', '#ff5fd0'], g: '#c9c4ff', tw: 3.6, k: 3, stars: 1 },
  { id: 'sona', n: 'Sona', s: 'Gold leaf. Show-off.', need: 31, c: ['#ffcf4a', '#fff3c4', '#d98a00'], g: '#fff6dd', tw: 2.6, k: 6, stars: 1 },
];
export const PCOL = ['#2f7bff', '#ff8a1c', '#19b37a', '#ff3f7f'];
const VS = 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';
const FSM = `
varying vec3 vW, vN; uniform sampler2D pano, floorT; uniform vec3 c0, c1, c2, glass, ctr, key, keyC; uniform mat3 rot, tilt; uniform vec4 fl; uniform float hasF, tw, kn, stars, steel, coat, uDark, envI, glow, far; uniform vec3 bp;
vec3 sky(vec3 d, float l){ return textureLod(pano, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5), l).rgb * envI; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
// what a ray sees after leaving the glass: the board below or the fair around
vec3 outside(vec3 p, vec3 d, float l){ vec3 q = p * tilt, e = d * tilt; if (e.y < -.03 && hasF > .5) { float t = (-1. - q.y) / e.y; vec2 xz = bp.xz + (q.xz + e.xz * t) * ${R.toFixed(2)}; vec2 uv = (xz + fl.xy) * fl.zw; vec4 w = texture2D(floorT, uv); float s = smoothstep(.0, 1.6, length(q.xz + e.xz * t)); vec3 c = w.rgb * w.a * (.34 + .66 * s) * 1.15; return mix(c, sky(d, l + 2.), smoothstep(3., 26., t)); } return sky(d, l); }
float hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.7))) * 43758.5); }
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), P = N; float nv = max(dot(N, V), 0.); vec3 Rf = reflect(-V, N); float F = .04 + .96 * pow(1. - nv, 5.); vec3 col; vec3 H = normalize(V + key); float sp = pow(max(dot(N, H), 0.), 900.) * 26. + pow(max(dot(N, H), 0.), 90.) * .5;
  if (steel > .5) { col = outside(P, Rf, 1.2) * vec3(.82, .85, .9) * (.75 + .25 * nv); col += keyC * sp * .8; }
  else {
    vec3 d = refract(-V, N, 1. / 1.5); float L = 2. * dot(-N, d) * 1.; vec3 a = vec3(0.); float al = 0.; float st = L / 20.; vec3 lo = rot * d; vec3 po = rot * P;
    for (int i = 0; i < 20; i++) { vec3 q = po + lo * (st * (float(i) + .5)); float r = length(q.xz), an = atan(q.z, q.x) + q.y * tw, s = an * kn / 6.2831853, f = abs(fract(s) - .5) * 2.; float w = smoothstep(.115, .045, f * r * 3.1416 / kn) * smoothstep(.66, .56, length(q)) * smoothstep(.03, .16, r); float id = mod(floor(s), 3.); vec3 c = id < .5 ? c0 : id < 1.5 ? c1 : c2; float lt = .55 + .75 * max(dot(normalize(q), key * 1.) * .5 + .5, 0.); w = 1. - pow(1. - w * .97, st * 13.); a += (1. - al) * w * lin(c) * lt * 1.15; al += (1. - al) * w;
      if (stars > .5 && r < .85) { vec3 g = floor(q * 9.); float z = hs(g); if (z > .93) { float m = smoothstep(.32, .0, length(fract(q * 9.) - .5)); a += (1. - al) * m * vec3(2.2, 1.9, 1.2); } } }
    vec3 E = P + d * L; vec3 n2 = -normalize(E); vec3 o = refract(d, n2, 1.5); if (dot(o, o) < .01) o = reflect(d, n2); vec3 bg; bg = outside(E, normalize(o), .0); vec3 tn = mix(vec3(1.), lin(glass), .75) * mix(1., .55, pow(1. - nv, 2.5)); col = a + (1. - al) * bg * tn; col = mix(col, outside(P, Rf, 0.), F); col += keyC * sp;
    // light gathered on the far side of the glass
    col += keyC * lin(mix(glass, c0, .35)) * pow(max(dot(N, -key), 0.), 5.) * .55;
  }
  if (coat > .5) { float r = pow(1. - nv, 2.); col = mix(col, vec3(.9, .10, .05) * (.5 + sky(Rf, 1.)), .25 + .5 * r); }
  col *= mix(1., .55, uDark); col += lin(mix(glass, c0, .5)) * glow * (.25 + .8 * pow(nv, 1.5));
  gl_FragColor = vec4(col, 1.);
}`;
const geo = new THREE.SphereGeometry(1, 48, 32);
export class Marble {
  constructor(gfx, skin = MARBLES[0]) {
    this.gfx = gfx; const v = x => ({ value: x }); this.u = { pano: v(null), floorT: v(null), c0: v(new THREE.Color()), c1: v(new THREE.Color()), c2: v(new THREE.Color()), glass: v(new THREE.Color()), ctr: v(new THREE.Vector3()), key: v(new THREE.Vector3(0, 1, 0)), keyC: v(new THREE.Color()), rot: v(new THREE.Matrix3()), tilt: v(new THREE.Matrix3()), fl: v(new THREE.Vector4()), hasF: v(0), tw: v(2), kn: v(3), stars: v(0), steel: v(0), coat: v(0), uDark: LIT.uDark, envI: v(1), glow: v(0), far: v(9), bp: v(new THREE.Vector3()) };
    this.m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FSM })); this.m.scale.setScalar(R); this.m.castShadow = true; this.q = new THREE.Quaternion(); this.skin(skin); this.g = new THREE.Group(); this.g.add(this.m);
    // the bright spot a lens throws, and the dark touch where glass meets wood
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); const rg = x.createRadialGradient(64, 64, 0, 64, 64, 62); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.25, 'rgba(255,255,255,.5)'); rg.addColorStop(.6, 'rgba(255,255,255,.12)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = rg; x.fillRect(0, 0, 128, 128); const t = this.blob = new THREE.CanvasTexture(cv), pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.ca = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); this.ao = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: t, color: '#000', transparent: true, opacity: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })); this.ca.renderOrder = 3; this.ao.renderOrder = 2; this.ca.scale.setScalar(.42); this.ao.scale.setScalar(.55); this.g.add(this.ao, this.ca);
  }
  skin(s) { this.s = s; const u = this.u; s.c.forEach((c, i) => u['c' + i].value.set(c).convertLinearToSRGB()); u.glass.value.set(s.g).convertLinearToSRGB(); u.tw.value = s.tw; u.kn.value = s.k; u.stars.value = s.stars ? 1 : 0 }
  spin(wx, wy, wz, dt) { const l = Math.hypot(wx, wy, wz); if (l > .001) this.q.premultiply(_q.setFromAxisAngle(_v.set(wx / l, wy / l, wz / l), l * dt)); this.q.normalize() }
  // p: place in the board's frame. fy: height of the floor under it, or null over a hole. board: {tex,w,d,group}
  update(p, fy, board, dt) {
    const g = this.gfx, u = this.u; if (!g.hdr) return; this.m.position.set(p.x, p.y, p.z); u.pano.value = g.hdr; u.envI.value = g.envI * 1.15; u.key.value.copy(g.key); u.keyC.value.set(g.P.keyC).multiplyScalar(g.sunI * .5); _m.makeRotationFromQuaternion(_q.copy(this.q).invert()); u.rot.value.setFromMatrix4(_m); u.bp.value.set(p.x, p.y, p.z);
    if (board) { u.floorT.value = board.tex; u.hasF.value = 1; u.fl.value.set(board.tw / 2, board.td / 2, 1 / board.tw, 1 / board.td); u.tilt.value.setFromMatrix4(_m.extractRotation(board.group.matrixWorld)) } else u.hasF.value = 0;
    const on = fy != null; this.ao.visible = on; this.ca.visible = on && LIT.uDark.value < .5 && !u.steel.value; if (on) { const h = Math.max(0, p.y - R - fy); this.ao.position.set(p.x, fy + .012, p.z); this.ao.material.opacity = .62 * Math.exp(-h * 3); const k = u.key.value; this.ca.position.set(p.x - k.x * .24, fy + .016, p.z - k.z * .24); this.ca.material.color.set(this.s.c[0]).lerp(_c.set(this.s.g), .62).multiplyScalar(1.5 * Math.exp(-h * 2)) }
  }
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color();
