// What lies beyond the nets: a night scene rendered in Blender (tools/places.py) and laid on a box of walls and ground
// around the turf, so near and far move against each other when the camera travels. The same picture lights people and metal.
// The picture keeps lamps brighter than white: stored = (x / (1 + x)) ^ (1 / 2.2).
import * as THREE from 'three';
export const EYE = new THREE.Vector3(0, 3, -10), SHELL = { x: 24, z0: -50, z1: 30, h: 64 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), base = new URL('../img/', import.meta.url).href, cache = {}, envs = {}, loader = new THREE.TextureLoader();
// a one-pixel stand-in until the picture has arrived
const picture = (file, o = {}) => cache[file] = cache[file] || (() => { const u = { value: null }, on = { value: 0 }, cbs = []; const t = loader.load(base + file, () => { on.value = 1; cbs.splice(0).forEach(f => f()) }); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = o.tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.an || 4; t.userData.keep = 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; u.value = t; return { t: u, on, ready: f => on.value ? f() : cbs.push(f) } })();
export const panorama = (place, q) => picture(place + (q > 1 && Math.min(innerWidth, innerHeight) > 500 ? '' : '-s') + '.webp');
export const turfPic = () => picture('turf.webp', { tile: 1, an: 8 }), floorPic = () => picture('floor.webp'), wearPic = () => picture('wear.webp');
// paving around the box, made in Material Maker (its own sample materials "floor2" and "stone_wall"): red = shade, green and blue = slope
export const pavingPic = place => picture(place === 'old' ? 'stones.webp' : 'slabs.webp', { tile: 1, an: 8 });
export const PANO = `uniform sampler2D panT; uniform float panOn; uniform vec3 panC; vec3 pano(vec3 w){ vec3 d = normalize(w - vec3(0., 3., -10.)); vec2 q = vec2(.5 + atan(d.x, -d.z) / 6.2831853, (degrees(asin(clamp(d.y, -1., 1.))) + 10.) / 57.); vec2 a = dFdx(q), b = dFdy(q); a.x -= floor(a.x + .5); b.x -= floor(b.x + .5); vec3 s = textureGrad(panT, vec2(q.x, clamp(q.y, .002, .998)), a, b).rgb, e = pow(max(s, vec3(1e-4)), vec3(2.2)); e = min(e / (1.004 - e), vec3(16.)); return mix(panC, mix(e, panC * .35, smoothstep(.90, 1.06, q.y)), panOn); }\n`;
const uni = (P, c) => ({ panT: P.t, panOn: P.on, panC: { value: new THREE.Color(c) }, k: { value: 1 } });
function shellMat(P, c) { return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...uni(P, c), off: { value: V() } }, vertexShader: 'varying vec3 w; uniform vec3 off; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz + off; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; uniform float k;' + PANO + 'void main(){ gl_FragColor = vec4(pano(w) * k, 1.); }' }) }
// walls and lid
export function shell(place, q, haze) {
  const g = new THREE.BoxGeometry(SHELL.x * 2, SHELL.h + 4, SHELL.z1 - SHELL.z0); g.translate(0, SHELL.h / 2 - 2, (SHELL.z0 + SHELL.z1) / 2); const o = new THREE.Mesh(g, shellMat(panorama(place, q), haze)); o.renderOrder = -10; o.frustumCulled = false; return o;
}
// light from the surroundings, for skin, cloth, metal and the wet floor of the box
export function surroundings(r, scene, place, q, L) {
  const P = panorama(place, q); P.ready(() => {
    if (!envs[place]) {
      const s = new THREE.Scene(), d = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), shellMat(P, L.fog[0])); d.material.uniforms.off.value.copy(EYE); d.material.uniforms.k.value = 1.1; const g = new THREE.Group(); g.position.set(0, -1.4, 6); s.add(d, g); const fl = new THREE.Mesh(new THREE.CircleGeometry(14, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(L.turf[0]).lerp(new THREE.Color('#6b665c'), .5).multiplyScalar(1.1) })); fl.position.set(0, .2, -10); g.add(fl);
      const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(L.light).multiplyScalar(26), side: THREE.DoubleSide }); for (const x of [-9.5, 9.5]) for (const z of [-26, -16, -5, 6]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .8), lm); m.position.set(x, 9.4, z); m.lookAt(EYE); g.add(m) }
      const cam = new THREE.PMREMGenerator(r); envs[place] = cam.fromScene(s, .01, .1, 100).texture; cam.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } });
    } scene.environment = envs[place]; scene.environmentIntensity = L.env ?? .8;
  });
}
