import * as THREE from 'three';
import { dotTexture, wingTexture } from './textures.js';

const NOISE = `
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
`;

// ---------- candle flame (a camera-facing card with a shaped, flickering shader)
const flames = [];
export function makeFlame(scale = 1) {
  const geo = new THREE.PlaneGeometry(0.04, 0.1, 1, 1); geo.translate(0, 0.043, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSize: { value: 1 }, uLean: { value: 0 }, uSeed: { value: Math.random() * 50 }, uOut: { value: 0 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: NOISE + `
      uniform float uT,uSize,uLean,uSeed,uOut;varying vec2 vUv;
      void main(){
        float y=vUv.y; float x=(vUv.x-.5)*2.;
        float hgt=.3+.7*uSize;
        float yy=y/hgt; if(yy>1.){discard;}
        float fl=(vn(vec2(yy*2.5-uT*5.,uSeed))-.5)*.5*yy*yy + (vn(vec2(uT*9.,uSeed+3.))-.5)*.06*yy;
        x-=uLean*yy*yy*1.6+fl;
        float w=pow(max(0.,yy),.45)*pow(max(0.,1.-yy),.85)*1.35*(.55+.45*uSize);
        float d=abs(x)/max(w,1e-3);
        float body=smoothstep(1.,.35,d)*smoothstep(0.,.1,yy);
        float core=smoothstep(.65,0.,d)*smoothstep(.8,.15,yy)*smoothstep(.04,.22,yy);
        float blue=smoothstep(.3,.02,yy)*smoothstep(1.1,.2,d)*(1.-core);
        float tip=smoothstep(.55,1.,yy);
        vec3 c=mix(vec3(1.,.42,.08),vec3(.9,.18,.03),tip)*body*1.8+vec3(1.,.8,.5)*core*3.2+vec3(.12,.28,1.)*blue*1.6;
        float a=clamp(body+blue*.6,0.,1.)*(1.-uOut);
        // smouldering wick when out
        float wick=uOut*smoothstep(.12,0.,length(vec2(x*.5,yy-.02)))*(.6+.4*vn(vec2(uT*3.,uSeed)));
        gl_FragColor=vec4(c*a+vec3(1.,.15,.02)*wick*3.,a+wick);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat); m.scale.setScalar(scale); m.renderOrder = 10; m.frustumCulled = false;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xff8a3a, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(0.28); halo.position.y = 0.03; m.add(halo); m.userData.halo = halo;
  flames.push(m); return m;
}
let _halo; function haloTex() { return _halo || (_halo = dotTexture(128)) }

export function tickFlames(t, camera) {
  const cp = camera.getWorldPosition(new THREE.Vector3()), wp = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const f of flames) {
    if (!f.visible || !f.parent) continue;
    f.material.uniforms.uT.value = t;
    // face the camera, but stay upright
    f.getWorldPosition(wp); const yaw = Math.atan2(cp.x - wp.x, cp.z - wp.z);
    f.parent.getWorldQuaternion(q); f.quaternion.copy(q.invert()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  }
}
export function pruneFlames(scene) {
  for (let i = flames.length - 1; i >= 0; i--) { let o = flames[i]; while (o.parent) o = o.parent; if (o !== scene) flames.splice(i, 1) }
}

// ---------- dust motes that only show where the light reaches
export class Dust {
  constructor(n = 1400) {
    this.n = n; this.box = new THREE.Vector3(7, 4, 9);
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); const sz = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.p.set([(Math.random() - .5) * 7, Math.random() * 4 - 1, (Math.random() - .5) * 9], i * 3); sz[i] = 0.4 + Math.random() * Math.random() * 1.6 }
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uLight: { value: new THREE.Vector3() }, uPow: { value: 1 }, uMap: { value: dotTexture(32) }, uPx: { value: 1 } },
      vertexShader: `attribute float size;uniform vec3 uLight;uniform float uPow,uPx;varying float vB;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vec3 wp=(modelMatrix*vec4(position,1.)).xyz;float d=distance(wp,uLight);
        vB=min(1.,uPow*1.2/(1.+d*d*1.6));gl_PointSize=min(size*uPx*5./-mv.z,12.*uPx);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform sampler2D uMap;varying float vB;void main(){float a=texture2D(uMap,gl_PointCoord).a;gl_FragColor=vec4(vec3(1.,.72,.45)*vB*a*.8,a*vB);}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.geo = g;
  }
  update(dt, centre, wind, light, pow, t) {
    const { p, v, n, box } = this; this.mat.uniforms.uLight.value.copy(light); this.mat.uniforms.uPow.value = pow;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      v[k] += ((Math.random() - .5) * 0.05 + wind.x * 0.9 - v[k] * 0.9) * dt * 3;
      v[k + 1] += ((Math.random() - .5) * 0.04 + Math.sin(t * .3 + i) * 0.003 - v[k + 1] * 0.5) * dt * 3;
      v[k + 2] += ((Math.random() - .5) * 0.05 + wind.z * 0.9 - v[k + 2] * 0.9) * dt * 3;
      p[k] += v[k] * dt; p[k + 1] += v[k + 1] * dt; p[k + 2] += v[k + 2] * dt;
      // keep the cloud around the player
      for (let a = 0; a < 3; a++) { const c = centre.getComponent(a), h = box.getComponent(a) / 2; if (p[k + a] < c - h) p[k + a] += h * 2; else if (p[k + a] > c + h) p[k + a] -= h * 2 }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

// ---------- moths: two textured wings that flap, lit by the candle, casting shadows
let _wing;
export function makeMoth() {
  const map = _wing || (_wing = wingTexture());
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  const dist = new THREE.MeshDistanceMaterial({ map, alphaTest: 0.5 });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.03, 3, 6), new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: 1 }));
  body.rotation.x = Math.PI / 2; g.add(body);
  const wg = new THREE.PlaneGeometry(0.05, 0.05); wg.translate(0.025, 0, 0); wg.rotateX(-Math.PI / 2);
  const L = new THREE.Mesh(wg, mat), R = new THREE.Mesh(wg, mat); R.scale.x = -1;
  for (const w of [L, R]) { w.castShadow = true; w.customDistanceMaterial = dist; g.add(w) }
  g.userData = { L, R, ph: Math.random() * 6, ang: Math.random() * 6, rad: 0.25 + Math.random() * 0.2, hgt: Math.random() * 0.2, state: 'wait', x: 0 };
  return g;
}
export function flap(m, t, speed = 1) { const a = Math.sin(t * 38 * speed + m.userData.ph) * 0.9; m.userData.L.rotation.z = a; m.userData.R.rotation.z = -a }

// ---------- water drop
export function makeDrop() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), new THREE.MeshPhysicalMaterial({ color: 0xbfd2e0, roughness: 0.02, metalness: 0, clearcoat: 1, transmission: 0, transparent: true, opacity: 0.85, emissive: 0x223344, emissiveIntensity: 0.15 }));
  m.scale.set(1, 1.5, 1); return m;
}

// ---------- final screen pass: heat shimmer above the flame, vignette, film grain, fade
export const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uFlame: { value: new THREE.Vector2(.6, .3) }, uHeat: { value: 1 }, uFade: { value: 0 }, uAspect: { value: 1 }, uCold: { value: 0 } },
  vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: NOISE + `uniform sampler2D tDiffuse;uniform float uT,uHeat,uFade,uAspect,uCold;uniform vec2 uFlame;varying vec2 vUv;
    void main(){
      vec2 uv=vUv; vec2 d=uv-uFlame; d.x*=uAspect;
      float m=exp(-d.x*d.x*900.)*smoothstep(-.01,.03,d.y)*exp(-max(d.y,0.)*7.)*uHeat;
      uv.x+=(vn(vec2(uv.y*60.-uT*7.,uT))-.5)*.006*m; uv.y+=(vn(vec2(uv.x*50.,uT*6.))-.5)*.004*m;
      vec3 c=texture2D(tDiffuse,uv).rgb;
      vec2 v=vUv-.5; v.x*=uAspect; float vig=smoothstep(1.05,.25,length(v));
      c*=mix(.55,1.,vig);
      c=mix(c,c*vec3(.85,.95,1.15),uCold*.5);
      float gr=h1(vUv*vec2(1931.,1337.)+fract(uT)*91.)-.5; c+=gr*.035*(1.-c*.6);
      c*=1.-uFade;
      gl_FragColor=vec4(c,1.);
    }`,
};
