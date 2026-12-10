// The endless rain-soaked city. It is built in chunks along the flight line; each chunk owns a
// fixed range of slots in a handful of instanced meshes, so recycling a chunk only rewrites matrices.
import * as THREE from 'three';
import { rng, pathX, pathY, pathParams } from './path.js';

export const L = 40;                       // chunk length in metres
const ROADS = [-112, -64, 60, 106];       // long avenues that run the whole way (x centre, 10 m wide)
const PALETTE = ['#d9a39c', '#7cb8ae', '#e2c475', '#e9e3d6', '#98b2d9', '#c98a66', '#b7afa2', '#8fbd88', '#d4bfe6', '#f0d9b0', '#c7d6d0', '#e6a8b8']
  .map(c => new THREE.Color(c));
const WARM = new THREE.Color(1.0, 0.62, 0.3), TUBE = new THREE.Color(0.85, 1.0, 0.92);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);

class Slots {
  constructor(mesh, per, nch, extra) {
    this.mesh = mesh; this.per = per; this.extra = extra || null;
    mesh.count = per * nch; mesh.frustumCulled = false;
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, ZERO);
  }
  begin(ci) { this.base = ci * this.per; this.n = 0 }
  add(m, color, ex) {
    if (this.n >= this.per) return -1;
    const i = this.base + this.n++;
    this.mesh.setMatrixAt(i, m);
    if (color && this.mesh.instanceColor) this.mesh.setColorAt(i, color);
    if (ex !== undefined && this.extra) this.extra.setX(i, ex);
    return i;
  }
  end() {
    for (let i = this.n; i < this.per; i++) this.mesh.setMatrixAt(this.base + i, ZERO);
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.extra) this.extra.needsUpdate = true;
  }
}

function facadeMaterial(time, lit) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.0, envMapIntensity: 0.9 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time; sh.uniforms.uLit = lit;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aSeed; varying float vSeed; varying vec3 vLoc; varying vec3 vNo; varying vec3 vSc;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSeed = aSeed; vNo = normal;
        vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vLoc = position * vSc;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uLit; varying float vSeed; varying vec3 vLoc; varying vec3 vNo; varying vec3 vSc;
        float hh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
        float gWin, gLit, gRoof, gShop; vec3 gWinCol;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float sd = vSeed;
          gRoof = step(0.5, vNo.y);
          float side = step(0.5, abs(vNo.x));
          vec2 f = mix(vec2(vLoc.x, vLoc.y), vec2(vLoc.z, vLoc.y), side);
          float half_ = mix(vSc.x, vSc.z, side)*0.5;
          float H = vSc.y;
          float fh = 3.2;
          float ww = 2.6 + fract(sd*7.31)*1.6;
          vec2 g = vec2((f.x + 100.)/ww, f.y/fh);
          vec2 cell = floor(g), cf = fract(g);
          float face = floor(dot(vNo, vec3(1.,2.,3.)) + 0.5);
          float wx = 0.24 + 0.1*fract(sd*3.7), wy = 0.3 + 0.08*fract(sd*5.3);
          float inW = step(wx,cf.x)*step(cf.x,1.-wx)*step(wy,cf.y)*step(cf.y,0.86-wy*0.4);
          inW *= step(1., cell.y) * step(f.y, H-1.3) * step(abs(f.x), half_-0.5) * (1.-gRoof);
          float r = hh(cell + vec2(sd*31.7, face*7.1));
          float litP = min(0.85, (0.12 + 0.26*fract(sd*13.7)) * uLit);
          float lit = step(r, litP) * inW;
          // a few tube lights stutter
          if (r < 0.03) lit *= step(0.25, fract(sin(uTime*7.+cell.x)*43758.5));
          gWinCol = mix(WARMC, TUBEC, step(0.62, hh(cell+sd)));
          gWinCol = mix(gWinCol, vec3(0.35,0.55,1.0), step(0.95, hh(cell*1.7+sd)));
          gWin = inW; gLit = lit * (0.6 + 0.7*hh(cell+3.1));
          // ground floor shops with open shutters
          float shopCell = floor((f.x + 100.)/4.);
          gShop = (1.-gRoof) * step(f.y, 2.7) * step(0.4, f.y) * step(0.45, hh(vec2(shopCell, sd*9.))) * step(abs(f.x), half_-0.3)
                  * step(0.08, fract((f.x+100.)/4.)) * step(fract((f.x+100.)/4.), 0.92);
          // monsoon stains run down the walls; floor ledges cast a dark line
          float stain = vn(vec2(f.x*0.9 + sd*40., f.y*0.06));
          stain = mix(stain, vn(vec2(f.x*3.1, f.y*0.4 + sd*5.)), 0.35);
          float ledge = smoothstep(0.06, 0.0, cf.y) * step(1., cell.y);
          vec3 base = diffuseColor.rgb * (0.55 + 0.45*stain) * (1. - 0.45*ledge);
          base = mix(base, base*0.55, smoothstep(H-2.0, H, f.y)*0.0 + smoothstep(3.0, 0.0, f.y)*0.5);
          vec3 glass = vec3(0.02,0.03,0.05);
          base = mix(base, glass, inW);
          base = mix(base, vec3(0.08,0.07,0.07), gShop);
          // wet roofs
          float puddle = smoothstep(0.45, 0.7, vn(vLoc.xz*0.35 + sd*20.));
          base = mix(base, vec3(0.06,0.06,0.065)*(0.8+0.4*puddle), gRoof);
          diffuseColor.rgb = base;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, max(gWin, gRoof*0.75));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += gWinCol * gLit * 0.9 + vec3(1.0,0.66,0.35) * gShop * 1.3 + vec3(0.02,0.025,0.04)*gWin;`)
      .replace(/WARMC/g, `vec3(${WARM.r},${WARM.g},${WARM.b})`).replace(/TUBEC/g, `vec3(${TUBE.r},${TUBE.g},${TUBE.b})`);
  };
  return mat;
}

export function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const WORDS = [['CHAI', '#ff4fd8'], ['चाय', '#4ff3ff'], ['PAAN', '#7dff6a'], ['HOTEL', '#ff5a3c'], ['मिठाई', '#ffd23f'], ['MOBILE REPAIR', '#4fa3ff'], ['STD · ISD', '#ff7ad1'], ['दवाई', '#59ff9e'], ['LODGE', '#ffb347'], ['VADA PAV', '#ff4f6b']];
function signAtlas() {
  const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H * WORDS.length;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  WORDS.forEach(([w, col], i) => {
    const y = i * H + H / 2;
    g.strokeStyle = col; g.lineWidth = 5; g.globalAlpha = 0.85;
    g.strokeRect(14, i * H + 14, W - 28, H - 28);
    g.globalAlpha = 1;
    const fs = w.length > 9 ? 54 : 74;
    g.font = `700 ${fs}px "Noto Sans Devanagari", "Nirmala UI", "Mangal", system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillText(w, W / 2, y + 4);
    g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.75; g.fillText(w, W / 2, y + 4); g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function kiteGeometry() {
  const g = new THREE.BufferGeometry();
  // diamond kite (patang) facing +z, with a small tail triangle
  const v = [0, 0.9, 0, -0.7, 0.1, 0, 0, -0.75, 0, 0.7, 0.1, 0, 0, -0.75, 0, -0.18, -1.15, 0, 0.18, -1.15, 0];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]);
  g.computeVertexNormals();
  return g;
}

export function makeCity(scene, opts) {
  const NCH = opts.chunks, time = opts.time;
  const group = new THREE.Group(); scene.add(group);

  // --- instanced meshes
  const boxG = new THREE.BoxGeometry(1, 1, 1); boxG.translate(0, 0.5, 0);
  const BPER = 120;
  const bMesh = new THREE.InstancedMesh(boxG, facadeMaterial(time, opts.lit), BPER * NCH);
  bMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BPER * NCH * 3), 3);
  const seedAttr = new THREE.InstancedBufferAttribute(new Float32Array(BPER * NCH), 1);
  boxG.setAttribute('aSeed', seedAttr);
  const bS = new Slots(bMesh, BPER, NCH, seedAttr);
  group.add(bMesh);

  const tankG = new THREE.CylinderGeometry(1, 1, 1, 14); tankG.translate(0, 0.5, 0);
  const tMesh = new THREE.InstancedMesh(tankG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.1 }), 70 * NCH);
  tMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(70 * NCH * 3), 3);
  const tS = new Slots(tMesh, 70, NCH); group.add(tMesh);

  const beadG = new THREE.IcosahedronGeometry(1, 0);
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
  beadMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vTw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat id = float(gl_InstanceID); vTw = 0.45 + 0.55*step(0.35, fract(id*0.25 - uTime*1.2 + floor(id/40.)*0.37));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTw;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTw;');
  };
  const BEAD = 900;
  const beadMesh = new THREE.InstancedMesh(beadG, beadMat, BEAD * NCH);
  beadMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BEAD * NCH * 3), 3);
  const beadS = new Slots(beadMesh, BEAD, NCH); group.add(beadMesh);

  const signMat = new THREE.MeshBasicMaterial({ map: signAtlas(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(1.7, 1.7, 1.7), side: THREE.DoubleSide });
  const signG = new THREE.PlaneGeometry(1, 1);
  const signAttr = new THREE.InstancedBufferAttribute(new Float32Array(14 * NCH), 1);
  signG.setAttribute('aSign', signAttr);
  signMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSign;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vec2(vMapUv.x, (vMapUv.y + ${WORDS.length - 1}.0 - aSign) / ${WORDS.length}.0);`);
  };
  const signMesh = new THREE.InstancedMesh(signG, signMat, 14 * NCH);
  const signS = new Slots(signMesh, 14, NCH, signAttr); group.add(signMesh);

  const coneG = new THREE.ConeGeometry(1, 1, 8); coneG.translate(0, 0.5, 0);
  const coneMesh = new THREE.InstancedMesh(coneG, new THREE.MeshStandardMaterial({ color: 0xc98a5c, roughness: 0.6 }), 3 * NCH);
  const coneS = new Slots(coneMesh, 3, NCH); group.add(coneMesh);

  const kiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.12 });
  kiteMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= diffuseColor.rgb;') };
  const KPER = 6;
  const kiteMesh = new THREE.InstancedMesh(kiteGeometry(), kiteMat, KPER * NCH);
  kiteMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(KPER * NCH * 3), 3);
  const kiteS = new Slots(kiteMesh, KPER, NCH); group.add(kiteMesh);

  // lanterns (akash kandil): glowing paper lamps you collect
  const lanG = new THREE.CylinderGeometry(0.42, 0.55, 1.1, 8, 1);
  const lanMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  lanMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.6, 0.55, vY + 0.5);');
  };
  const LPER = 10;
  const lanMesh = new THREE.InstancedMesh(lanG, lanMat, LPER * NCH);
  lanMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LPER * NCH * 3), 3);
  const lanS = new Slots(lanMesh, LPER, NCH); group.add(lanMesh);
  const glowTex = glowTexture();

  // halo sprites around lanterns, golden pages and updraft fires
  const HALO = LPER + 4;
  const haloPos = new Float32Array(HALO * NCH * 3).fill(-9999), haloCol = new Float32Array(HALO * NCH * 3);
  const haloG = new THREE.BufferGeometry();
  haloG.setAttribute('position', new THREE.BufferAttribute(haloPos, 3)); haloG.setAttribute('color', new THREE.BufferAttribute(haloCol, 3));
  const halo = new THREE.Points(haloG, new THREE.PointsMaterial({ size: 4.2, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  halo.frustumCulled = false; group.add(halo);

  // golden page (restores a fold)
  const pageG = new THREE.PlaneGeometry(1.2, 1.6);
  const pageMesh = new THREE.InstancedMesh(pageG, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.7), side: THREE.DoubleSide }), NCH);
  const pageS = new Slots(pageMesh, 1, NCH); group.add(pageMesh);

  // wires (light strings and kite strings) as line segments
  const WSEG = 90;
  const wirePos = new Float32Array(WSEG * 2 * 3 * NCH).fill(0);
  const wireG = new THREE.BufferGeometry(); wireG.setAttribute('position', new THREE.BufferAttribute(wirePos, 3));
  const wires = new THREE.LineSegments(wireG, new THREE.LineBasicMaterial({ color: 0x8a8076, transparent: true, opacity: 0.75 }));
  wires.frustumCulled = false; group.add(wires);
  const KSEG = KPER * 6;
  const kstrPos = new Float32Array(KSEG * 2 * 3 * NCH);
  const kstrG = new THREE.BufferGeometry(); kstrG.setAttribute('position', new THREE.BufferAttribute(kstrPos, 3));
  const kstr = new THREE.LineSegments(kstrG, new THREE.LineBasicMaterial({ color: 0xf2dcc0, transparent: true, opacity: 0.55 }));
  kstr.frustumCulled = false; group.add(kstr);

  // street lamps + temple lamps + aircraft beacons (static glows)
  const LAMP = 40;
  const lampPos = new Float32Array(LAMP * NCH * 3).fill(-9999), lampCol = new Float32Array(LAMP * NCH * 3);
  const lampG = new THREE.BufferGeometry();
  lampG.setAttribute('position', new THREE.BufferAttribute(lampPos, 3)); lampG.setAttribute('color', new THREE.BufferAttribute(lampCol, 3));
  const lamps = new THREE.Points(lampG, new THREE.PointsMaterial({ size: 6, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  lamps.frustumCulled = false; group.add(lamps);

  // traffic: moving head and tail lights on the avenues far below
  const CARS = 12;
  const carPos = new Float32Array(CARS * 2 * NCH * 3).fill(-9999), carCol = new Float32Array(CARS * 2 * NCH * 3);
  const carG = new THREE.BufferGeometry();
  carG.setAttribute('position', new THREE.BufferAttribute(carPos, 3)); carG.setAttribute('color', new THREE.BufferAttribute(carCol, 3));
  const cars = new THREE.Points(carG, new THREE.PointsMaterial({ size: 3.2, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  cars.frustumCulled = false; group.add(cars);

  // updrafts: chai-stall steam columns you can ride up, drawn as rising sparks + a soft light shaft
  const UPP = 90;
  const upBase = new Float32Array(UPP * NCH * 3), upRnd = new Float32Array(UPP * NCH * 4), upH = new Float32Array(UPP * NCH);
  const upG = new THREE.BufferGeometry();
  upG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(UPP * NCH * 3), 3));
  upG.setAttribute('aBase', new THREE.BufferAttribute(upBase, 3)); upG.setAttribute('aRnd', new THREE.BufferAttribute(upRnd, 4)); upG.setAttribute('aH', new THREE.BufferAttribute(upH, 1));
  const upMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uMap: { value: glowTex }, uPx: { value: opts.pixel } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aBase; attribute vec4 aRnd; attribute float aH; uniform float uTime, uPx; varying float vA;
      void main(){
        float t = fract(aRnd.w + uTime*(0.12+0.08*aRnd.z));
        float r = 1.0 + 3.2*aRnd.x*(0.4+t);
        float a = aRnd.y*6.283 + uTime*0.6;
        vec3 p = aBase + vec3(cos(a)*r, t*aH, sin(a)*r);
        vA = (aH > 0. ? 1. : 0.) * smoothstep(0.,0.1,t) * (1.-t);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position = projectionMatrix*mv;
        gl_PointSize = (2.2 + 4.*aRnd.z) * uPx * 300. / -mv.z;
      }`,
    fragmentShader: `uniform sampler2D uMap; varying float vA; void main(){ vec4 c = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(1.0,0.78,0.5)*c.a*vA*0.6, 1.); }`,
  });
  const ups = new THREE.Points(upG, upMat); ups.frustumCulled = false; group.add(ups);
  const shaftG = new THREE.CylinderGeometry(1, 1.4, 1, 20, 1, true); shaftG.translate(0, 0.5, 0);
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y; vec4 wp = modelMatrix*instanceMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform float uTime; varying float vY; varying vec3 vN; varying vec3 vV;
      void main(){ float rim = 1.-abs(dot(vN,vV)); float a = (1.-vY)*(0.35+0.65*smoothstep(0.,0.15,vY)) * pow(rim,1.5) * (0.8+0.2*sin(vY*30.-uTime*4.));
        gl_FragColor = vec4(vec3(1.0,0.6,0.28)*a*0.38, 1.); }`,
  });
  const shaftMesh = new THREE.InstancedMesh(shaftG, shaftMat, NCH);
  const shaftS = new Slots(shaftMesh, 1, NCH); group.add(shaftMesh);

  // sea wall pieces (Marine Drive)
  const wallMesh = new THREE.InstancedMesh(boxG, new THREE.MeshStandardMaterial({ color: 0x5a5a60, roughness: 0.7 }), 12 * NCH);
  const wallS = new Slots(wallMesh, 12, NCH); group.add(wallMesh);
  // the Arabian Sea: a reflective plane with rolling waves, cut along the shoreline
  const pathU = { value: new THREE.Vector3() };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000, 1, 1), new THREE.MeshStandardMaterial({ color: 0x07101e, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.7 }));
  water.material.onBeforeCompile = sh => {
    sh.uniforms.uTime = time; sh.uniforms.uP = pathU;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; uniform float uTime; uniform vec3 uP;
      float pathXs(float s){ float k = clamp(s/400.,0.,1.); return k*(17.*sin(s*0.0058+uP.x)+11.*sin(s*0.0131+uP.y)+4.*sin(s*0.029+uP.z)); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (vWP.x < pathXs(-vWP.z) + 26.2) discard;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec2 p = vWP.xz; vec2 gr = vec2(0.);
        vec2 D[4]; D[0]=normalize(vec2(-1.,0.3)); D[1]=normalize(vec2(-0.7,-0.6)); D[2]=normalize(vec2(-0.2,1.)); D[3]=normalize(vec2(-1.,-0.1));
        float F[4]; F[0]=0.11; F[1]=0.23; F[2]=0.47; F[3]=1.1;
        float A[4]; A[0]=0.35; A[1]=0.18; A[2]=0.08; A[3]=0.03;
        for (int i=0;i<4;i++){ float ph = dot(D[i],p)*F[i] + uTime*(1.2+float(i)*0.6); gr += D[i]*A[i]*F[i]*cos(ph); }
        vec3 wn = normalize(vec3(-gr.x*2.2, 1., -gr.y*2.2));
        normal = normalize((viewMatrix*vec4(wn,0.)).xyz);
      }`);
  };
  water.rotation.x = -Math.PI / 2; water.position.y = 0.15; water.visible = false; group.add(water);

  // wet street plane that follows the camera
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: 0x0d0c12, roughness: 0.18, metalness: 0.0, envMapIntensity: 1.2 }));
  ground.rotation.x = -Math.PI / 2; group.add(ground);

  // --- chunk data
  const chunks = new Array(NCH).fill(null);
  let seed = 1;
  let TH = { sea: 0, beads: 6 };

  function build(k, slot) {
    const r = rng(seed * 100003 + k * 7919);
    const rr = (a, b) => a + (b - a) * r();
    const s0 = k * L, s1 = s0 + L;
    const ch = { k, slot, s0, s1, boxes: [], hazards: [], lanterns: [], pages: [], updraft: null, kites: [], cars: [] };
    const diff = Math.min(1, k / 90);   // 0 → 1 over ~3.6 km
    const grace = k < 3;
    [bS, tS, beadS, signS, coneS, kiteS, lanS, pageS, shaftS, wallS].forEach(s => s.begin(slot));
    let hN = 0, lampN = 0, wN = 0, kN = 0;
    const hb = slot * HALO, lb = slot * LAMP, wb = slot * WSEG * 2, kb = slot * KSEG * 2;
    const halo3 = (p, c) => { if (hN >= HALO) return -1; const i = hb + hN++; haloPos.set([p.x, p.y, p.z], i * 3); haloCol.set([c.r, c.g, c.b], i * 3); return i };
    const lamp3 = (x, y, z, c) => { if (lampN >= LAMP) return; const i = lb + lampN++; lampPos.set([x, y, z], i * 3); lampCol.set([c.r, c.g, c.b], i * 3) };
    const seg = (a, b) => { if (wN >= WSEG) return; const i = (wb + wN * 2) * 3; wirePos.set([a.x, a.y, a.z, b.x, b.y, b.z], i); wN++ };
    const roofs = [];

    // --- buildings
    const narrow = 10 - 3 * diff;
    let s = s0;
    while (s < s1 - 4) {
      if (r() < 0.22) s += rr(5, 8);                 // cross street
      const depth = Math.min(rr(9, 15), s1 - s);
      if (depth < 5) break;
      const cs = s + depth / 2, px = pathX(cs), py = pathY(cs);
      let x = -150;
      while (x < 150) {
        const w = rr(7, 15);
        let blocked = false;
        for (const rx of ROADS) if (x + w > rx - 5 && x < rx + 5) { x = rx + 5; blocked = true; break }
        if (blocked) continue;
        const cx = x + w / 2, dx = Math.max(0, Math.abs(cx - px) - w / 2);
        if (TH.sea && x + w > px + 19) { x += w; continue }   // the sea begins here
        let h;
        if (dx < narrow) h = rr(6, Math.max(7, py - 13));
        else if (dx < 24) h = r() < 0.3 ? rr(12, py + 4) : rr(8, py - 8);
        else if (dx > 34 && r() < 0.07) h = rr(45, 80);
        else h = r() < 0.75 ? rr(8, 24) : rr(20, 36);
        h = Math.max(2, Math.round((h - 1) / 3.2)) * 3.2 + 1;
        const d = depth - rr(0.6, 1.6), bw = w - rr(0.5, 1.4);
        const z = -cs;
        _m.compose(_v.set(cx, 0, z), _q.identity(), _s.set(bw, h, d));
        _c.copy(PALETTE[Math.floor(r() * PALETTE.length)]).multiplyScalar(rr(0.85, 1.15));
        bS.add(_m, _c, r());
        const box = [cx - bw / 2, cx + bw / 2, h, z - d / 2, z + d / 2];
        if (dx < 50) ch.boxes.push(box);
        roofs.push({ cx, z, w: bw, d, h, dx });
        // rooftop: black water tanks, stair cabins
        if (bw > 5 && d > 5 && r() < 0.75) {
          const nt = r() < 0.4 ? 2 : 1;
          for (let i = 0; i < nt; i++) {
            const tr = rr(0.8, 1.25), th = rr(1.7, 2.5);
            const tx = cx + rr(-bw / 2 + 1.5, bw / 2 - 1.5), tz = z + rr(-d / 2 + 1.5, d / 2 - 1.5);
            _m.compose(_v.set(tx, h, tz), _q.identity(), _s.set(tr, th, tr));
            _c.set(r() < 0.85 ? 0x101010 : (r() < 0.5 ? 0x2f6fb0 : 0xd8d0c0));
            tS.add(_m, _c);
            if (dx < 50) ch.boxes.push([tx - tr, tx + tr, h + th, tz - tr, tz + tr]);
          }
        }
        if (bw > 6 && d > 6 && r() < 0.3) {
          const cw = 2.6, cd = 3;
          const ox = cx + (r() < 0.5 ? -1 : 1) * (bw / 2 - cw / 2 - 0.3), oz = z + (r() < 0.5 ? -1 : 1) * (d / 2 - cd / 2 - 0.3);
          _m.compose(_v.set(ox, h - 0.01, oz), _q.identity(), _s.set(cw, 2.8, cd));
          _c.copy(PALETTE[Math.floor(r() * PALETTE.length)]).multiplyScalar(0.5);
          bS.add(_m, _c, r());
          if (dx < 50) ch.boxes.push([ox - cw / 2, ox + cw / 2, h + 2.8, oz - cd / 2, oz + cd / 2]);
        }
        // neon signs on walls that face the flight line
        if (dx > 4 && dx < 40 && h > 10 && r() < 0.28) {
          const face = cx > px ? -1 : 1;
          const sw = rr(5, 8), sy = rr(5, Math.min(h - 3, 20));
          _m.compose(_v.set(cx + face * (bw / 2 + 0.08), sy, z), _q.setFromAxisAngle(UP, face * Math.PI / 2), _s.set(sw, sw / 4, 1));
          signS.add(_m, null, Math.floor(r() * WORDS.length));
        }
        // temple shikhara on some roofs away from the line
        if (dx > 26 && h < 30 && bw > 7 && d > 7 && r() < 0.05) {
          const th = rr(7, 11);
          _m.compose(_v.set(cx, h, z), _q.identity(), _s.set(2.8, th, 2.8)); coneS.add(_m);
          lamp3(cx, h + th + 0.8, z, new THREE.Color(1.6, 0.6, 0.1));
          lamp3(cx + 2.5, h + 0.8, z + 2.5, new THREE.Color(1.2, 0.7, 0.2));
        }
        if (h > 60) lamp3(cx, h + 1.5, z, new THREE.Color(1.4, 0.08, 0.05));
        x += w;
      }
      s += depth;
    }

    // --- the Queen's Necklace: lamps and a sea wall along the promenade
    if (TH.sea) {
      for (let ss = s0 + 2; ss < s1; ss += 8) lamp3(pathX(ss) + 24.2, 6.5, -ss, new THREE.Color(1.7, 1.25, 0.6));
      for (let ss = s0; ss < s1; ss += 4) {
        const xa = pathX(ss) + 25.5, xb = pathX(ss + 4) + 25.5;
        _m.compose(_v.set((xa + xb) / 2, 0, -ss - 2), _q.setFromAxisAngle(UP, Math.atan2(xb - xa, 4)), _s.set(1.6, 1.6, 4.3));
        wallS.add(_m);
      }
    }
    // --- street lamps along the avenues
    for (const rx of ROADS) for (let ss = s0 + 4; ss < s1; ss += 13) {
      if (TH.sea && rx > 0) continue;
      const side = (Math.floor(ss / 13) % 2) ? 1 : -1;
      lamp3(rx + side * 4.2, 7, -ss, new THREE.Color(1.3, 0.62, 0.22));
    }
    // --- cars
    for (let i = 0; i < CARS; i++) {
      const sea = TH.sea && r() < 0.5;
      const rx = TH.sea ? ROADS[Math.floor(r() * 2)] : ROADS[Math.floor(r() * ROADS.length)], dir = r() < 0.5 ? 1 : -1;
      ch.cars.push({ x: rx + dir * 2.2, s: rr(s0, s1), dir, v: rr(4, 10), sea });
    }

    // --- decorative fairy lights between nearby roofs (away from the line)
    const far = roofs.filter(f => f.dx > 16);
    for (let i = 0; i < TH.beads && far.length > 2; i++) {
      const a = far[Math.floor(r() * far.length)];
      let b = null, bd = 1e9;
      for (const f of far) { if (f === a) continue; const dd = Math.hypot(f.cx - a.cx, f.z - a.z); if (dd > 8 && dd < 30 && dd < bd) { bd = dd; b = f } }
      if (!b) continue;
      const pa = new THREE.Vector3(a.cx, a.h + 2.5, a.z), pb = new THREE.Vector3(b.cx, b.h + 2.5, b.z);
      const multi = r() < 0.6, base = new THREE.Color().setHSL(r(), 0.9, 0.6);
      stringLights(pa, pb, 1.4, multi, base, 0.13, false);
    }

    // --- hazards on the line
    const hazardStr = !grace && r() < 0.3 + 0.45 * diff;
    const routeY = ss => pathY(ss);
    if (hazardStr) {
      const ss = rr(s0 + 8, s1 - 8), px = pathX(ss), py = pathY(ss);
      const above = r() < 0.5;
      const cy = above ? py + rr(3.5, 5) : py - rr(4, 5.5);
      const half = rr(26, 40), sag = rr(2, 3.5);
      const skew = rr(-0.35, 0.35);
      const pa = new THREE.Vector3(px - half, cy + sag, -ss - half * skew), pb = new THREE.Vector3(px + half, cy + sag, -ss + half * skew);
      const pts = stringLights(pa, pb, 1.3, r() < 0.5, new THREE.Color(1.6, 0.85, 0.35), 0.2, true, sag);
      ch.hazards.push({ type: 'wire', pts });
      // posts at both ends so the line reads clearly
      for (const p of [pa, pb]) { _m.compose(_v.set(p.x, 0, p.z), _q.identity(), _s.set(0.35, p.y + 0.5, 0.35)); bS.add(_m, _c.set(0x1a1a1a), 0.5) }
    }
    const nk = grace ? 0 : Math.floor(rr(0, 1.4 + 2.2 * diff));
    for (let i = 0; i < nk && i < KPER; i++) {
      const ss = rr(s0, s1), px = pathX(ss), py = pathY(ss);
      const kx = px + (r() < 0.5 ? -1 : 1) * rr(2.5, 14), ky = py + rr(-5, 7);
      const col = new THREE.Color().setHSL(r(), 0.85, 0.55);
      const anchor = new THREE.Vector3(kx + rr(-25, 25), rr(12, 22), -ss + rr(15, 40));
      const kite = { base: new THREE.Vector3(kx, ky, -ss), anchor, ph: r() * 6.28, amp: rr(1, 2.8), col, slot: -1, pos: new THREE.Vector3(kx, ky, -ss), kb: kb + kN * 2, kseg: 6 };
      kite.slot = kiteS.add(ZERO, col);
      kN += 6;
      ch.kites.push(kite); ch.hazards.push({ type: 'kite', kite });
    }

    // --- updraft (chai stall steam) on a low roof near the line
    const wantUp = !grace && (k - lastUp) >= 3 && (r() < 0.18 || (k - lastUp) >= 8);
    if (wantUp || k === 5) {
      lastUp = k;
      const ss = rr(s0 + 8, s1 - 8), px = pathX(ss) + rr(-6, 6), py = pathY(ss);
      let top = 6;
      for (const b of ch.boxes) if (px > b[0] && px < b[1] && -ss > b[3] && -ss < b[4]) top = Math.max(top, b[2]);
      const h1 = py + 12 - top;
      ch.updraft = { x: px, z: -ss, y0: top, y1: py + 12, r: 5 };
      _m.compose(_v.set(px, top, -ss), _q.identity(), _s.set(4.4, h1, 4.4)); shaftS.add(_m);
      const ub = slot * UPP;
      for (let i = 0; i < UPP; i++) {
        upBase.set([px, top, -ss], (ub + i) * 3); upH[ub + i] = h1;
        upRnd.set([r(), r(), r(), r()], (ub + i) * 4);
      }
      halo3(new THREE.Vector3(px, top + 0.6, -ss), new THREE.Color(1.4, 0.55, 0.15));
      lamp3(px, top + 0.5, -ss, new THREE.Color(1.6, 0.5, 0.1));
    } else {
      const ub = slot * UPP; for (let i = 0; i < UPP; i++) upH[ub + i] = 0;
    }

    // --- lanterns trace the line (and dodge the light string)
    const nL = grace && k < 1 ? 0 : Math.floor(rr(4, LPER));
    const lStart = rr(s0, s1 - nL * 4);
    const weave = rr(-1, 1) * 6, wph = r() * 6.28;
    for (let i = 0; i < nL; i++) {
      const ss = lStart + i * 4.2;
      const p = new THREE.Vector3(pathX(ss) + Math.sin(i * 0.5 + wph) * weave, routeY(ss) + Math.cos(i * 0.45 + wph) * 2, -ss);
      let ok = true;
      for (const hz of ch.hazards) if (hz.type === 'wire') for (const q of hz.pts) if (q.distanceTo(p) < 3.2) ok = false;
      if (ch.updraft && Math.hypot(p.x - ch.updraft.x, p.z - ch.updraft.z) < 3) ok = false;
      if (!ok) continue;
      const col = r() < 0.15 ? new THREE.Color(1.0, 0.45, 0.85) : new THREE.Color(1.0, 0.55, 0.18);
      const L1 = { pos: p, taken: false, slot: -1, halo: -1, ph: r() * 6.28, col };
      L1.slot = lanS.add(_m.compose(p, _q.identity(), _s.set(1, 1, 1)), col);
      L1.halo = halo3(p, col.clone().multiplyScalar(0.45));
      ch.lanterns.push(L1);
    }
    if (k > 8 && r() < 0.06) {
      const ss = rr(s0, s1), p = new THREE.Vector3(pathX(ss), pathY(ss) + 1, -ss);
      const pg = { pos: p, taken: false, slot: pageS.add(_m.compose(p, _q.identity(), _s.set(1, 1, 1))), halo: halo3(p, new THREE.Color(1.2, 0.9, 0.3)) };
      ch.pages.push(pg);
    }

    // clear unused slots
    for (let i = hN; i < HALO; i++) haloPos.set([0, -9999, 0], (hb + i) * 3);
    for (let i = lampN; i < LAMP; i++) lampPos.set([0, -9999, 0], (lb + i) * 3);
    for (let i = wN; i < WSEG; i++) wirePos.fill(0, (wb + i * 2) * 3, (wb + i * 2 + 2) * 3);
    for (let i = kN; i < KSEG; i++) kstrPos.fill(0, (kb + i * 2) * 3, (kb + i * 2 + 2) * 3);
    [bS, tS, beadS, signS, coneS, kiteS, lanS, pageS, shaftS, wallS].forEach(s => s.end());
    haloG.attributes.position.needsUpdate = haloG.attributes.color.needsUpdate = true;
    lampG.attributes.position.needsUpdate = lampG.attributes.color.needsUpdate = true;
    wireG.attributes.position.needsUpdate = true;
    upG.attributes.aBase.needsUpdate = upG.attributes.aRnd.needsUpdate = upG.attributes.aH.needsUpdate = true;
    return ch;

    // a sagging string of bulbs from a to b; returns sample points for collision
    function stringLights(a, b, gap, multi, base, size, hazard, sagIn) {
      const len = a.distanceTo(b), n = Math.max(2, Math.floor(len / gap));
      const sag = sagIn ?? len * 0.08;
      const pts = [];
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= sag * 4 * t * (1 - t);
        if (prev) seg(prev, p);
        prev = p;
        if (i % 3 === 0) pts.push(p.clone());
        const c = multi ? _c.setHSL((i * 0.13) % 1, 1, 0.6).multiplyScalar(1.8) : _c.copy(base).multiplyScalar(hazard ? 1 : 1.6);
        beadS.add(_m.compose(p, _q.identity(), _s.setScalar(size)), c);
      }
      return pts;
    }
  }

  let lastUp = 0;
  let head = 0; // next chunk index to build

  return {
    group, chunks, ground,
    setTheme(t) { TH = t; water.visible = !!t.sea },
    reset(newSeed) {
      const P = pathParams(); pathU.value.set(P[0], P[1], P[2]);
      seed = newSeed; head = 0; lastUp = 0;
      for (let i = 0; i < NCH; i++) chunks[i] = null;
      for (let i = 0; i < NCH; i++) { chunks[i] = build(head, i); head++ }
    },
    // keep chunks from just behind the glider to far ahead
    update(sNow, t, dt, cam) {
      for (let i = 0; i < NCH; i++) {
        const ch = chunks[i];
        if (ch && ch.s1 < sNow - 30) { chunks[i] = build(head, i); head++ }
      }
      ground.position.set(cam.x, 0, cam.z); water.position.set(cam.x, 0.15, cam.z);
      // lanterns bob and spin, kites dance, cars drive
      let lanDirty = false;
      for (const ch of chunks) {
        if (!ch) continue;
        for (const ln of ch.lanterns) {
          if (ln.slot < 0) continue;
          if (ln.taken) {
            ln.fade = Math.max(0, (ln.fade ?? 1) - dt * 3);
            const sc = ln.fade;
            ln.pos.y += dt * 6;
            lanMesh.setMatrixAt(ln.slot, _m.compose(ln.pos, _q.identity(), _s.setScalar(sc * 1.4 + 0.0001)));
            if (ln.halo >= 0) haloPos.set([ln.pos.x, ln.pos.y, ln.pos.z], ln.halo * 3), haloCol.set([ln.col.r * sc * 2, ln.col.g * sc * 2, ln.col.b * sc * 2], ln.halo * 3);
            if (sc <= 0) { lanMesh.setMatrixAt(ln.slot, ZERO); if (ln.halo >= 0) haloPos.set([0, -9999, 0], ln.halo * 3); ln.slot = -1 }
            lanDirty = true; continue;
          }
          if (Math.abs(-ln.pos.z - sNow) > 160) continue;
          const y = ln.pos.y + Math.sin(t * 1.7 + ln.ph) * 0.25;
          lanMesh.setMatrixAt(ln.slot, _m.compose(_v.set(ln.pos.x, y, ln.pos.z), _q.setFromAxisAngle(UP, t * 0.8 + ln.ph), _s.setScalar(1)));
          if (ln.halo >= 0) haloPos[ln.halo * 3 + 1] = y;
          lanDirty = true;
        }
        for (const pg of ch.pages) {
          if (pg.slot < 0) continue;
          if (pg.taken) { pageMesh.setMatrixAt(pg.slot, ZERO); if (pg.halo >= 0) haloPos.set([0, -9999, 0], pg.halo * 3); pg.slot = -1; continue }
          pageMesh.setMatrixAt(pg.slot, _m.compose(pg.pos, _q.setFromEuler(new THREE.Euler(0.3, t * 2, Math.sin(t) * 0.3)), _s.setScalar(1)));
          pageMesh.instanceMatrix.needsUpdate = true;
        }
        for (const kt of ch.kites) {
          const p = kt.pos.copy(kt.base);
          p.x += Math.sin(t * 0.7 + kt.ph) * kt.amp; p.y += Math.sin(t * 1.3 + kt.ph * 2) * kt.amp * 0.6;
          const look = _v.copy(kt.anchor).sub(p).normalize();
          _q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, kt.anchor, UP));
          const roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 2.1 + kt.ph) * 0.35);
          _q.multiply(roll);
          kiteMesh.setMatrixAt(kt.slot, _m.compose(p, _q, _s.set(2.2, 2.2, 2.2)));
          // the string droops from the kite to the flyer on a roof
          let prev = p.clone();
          for (let i = 1; i <= kt.kseg; i++) {
            const u = i / kt.kseg;
            const q = new THREE.Vector3().lerpVectors(p, kt.anchor, u); q.y -= 3 * 4 * u * (1 - u);
            const j = (kt.kb + (i - 1) * 2) * 3;
            kstrPos.set([prev.x, prev.y, prev.z, q.x, q.y, q.z], j);
            prev = q;
          }
        }
        const cb = ch.slot * CARS * 2;
        ch.cars.forEach((c, i) => {
          c.s += c.v * c.dir * dt;
          if (c.s < ch.s0) c.s += L; if (c.s > ch.s1) c.s -= L;
          const j = (cb + i * 2) * 3;
          const cxx = c.sea ? pathX(c.s) + 21.5 + c.dir * 1.3 : c.x;
          carPos.set([cxx, 0.9, -c.s + c.dir * 1.6, cxx, 0.9, -c.s - c.dir * 1.6], j);
          const toCam = c.dir < 0; // heading toward the glider shows headlights
          carCol.set(toCam ? [1.6, 1.4, 1.0, 1.2, 0.08, 0.04] : [1.2, 0.08, 0.04, 1.6, 1.4, 1.0], j);
        });
      }
      if (lanDirty) { lanMesh.instanceMatrix.needsUpdate = true; haloG.attributes.position.needsUpdate = true; haloG.attributes.color.needsUpdate = true }
      kiteMesh.instanceMatrix.needsUpdate = true; kstrG.attributes.position.needsUpdate = true;
      carG.attributes.position.needsUpdate = true; carG.attributes.color.needsUpdate = true;
    },
  };
}
