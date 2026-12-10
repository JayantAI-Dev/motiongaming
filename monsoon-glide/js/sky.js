// Dusk monsoon sky: gradient with a sunset glow ahead, heavy moving clouds lit from below,
// lightning flashes, and a far skyline ring of lit towers that follows the camera.
import * as THREE from 'three';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
`;

export const SKY = {
  zenith: new THREE.Color('#0d1230'),
  mid: new THREE.Color('#3a2b55'),
  horizon: new THREE.Color('#e8634a'),
  glow: new THREE.Color('#ff9a5c'),
  fog: new THREE.Color('#3b2c48'),
};

// Shared sky settings; themes write into these.
export const SKYU = {
  uTime: { value: 0 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0.3, 0.3, -1).normalize() },
  uZen: { value: SKY.zenith }, uMid: { value: SKY.mid }, uHor: { value: SKY.horizon }, uGlow: { value: SKY.glow },
  uFog: { value: SKY.fog }, uDrift: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0.15, -0.04, -1).normalize() }, uSunDisc: { value: 0 },
  uStars: { value: 0 }, uMoon: { value: 0 }, uMoonDir: { value: new THREE.Vector3(-0.35, 0.32, -1).normalize() },
  uCloudAmt: { value: 1 }, uCloudDark: { value: new THREE.Color(0.05, 0.05, 0.10) }, uCloudLit: { value: 0.55 },
};

export function makeSky(scale = 1800) {
  const uni = SKYU;
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: NOISE + `
      uniform float uTime,uFlash,uDrift,uSunDisc,uStars,uMoon,uCloudAmt,uCloudLit; uniform vec3 uFlashDir,uZen,uMid,uHor,uGlow,uFog,uSunDir,uMoonDir,uCloudDark; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 sun = normalize(uSunDir);
        float sd = max(dot(d,sun),0.);
        vec3 col = mix(uHor, uMid, smoothstep(0.0,0.16,y));
        col = mix(col, uZen, smoothstep(0.18,0.75,y));
        col += (uGlow*pow(sd,8.)*0.7 + uHor*pow(sd,2.)*0.15) * (1. - 0.45*min(uSunDisc,1.));
        // stars
        if (uStars > 0. && y > 0.) {
          vec2 sp = vec2(atan(d.x,d.z)*120., d.y*190.);
          vec2 id = floor(sp); vec2 f = fract(sp)-0.5;
          float h = h21(id);
          float star = step(0.985, h) * smoothstep(0.32, 0.0, length(f)) * (0.5+0.5*sin(uTime*(1.5+h*4.)+h*40.));
          col += vec3(0.85,0.9,1.)*star*uStars*smoothstep(0.02,0.25,y)*1.6;
          // a faint milky band
          col += vec3(0.25,0.28,0.4)*uStars*0.12*smoothstep(0.35,0.,abs(d.x*0.6+d.y-0.55))*vn(sp*0.05);
        }
        // moon
        if (uMoon > 0.) {
          float md = dot(d, normalize(uMoonDir));
          col += vec3(1.,0.97,0.88)*smoothstep(0.99955,0.9997,md)*2.2*uMoon;
          col += vec3(0.45,0.5,0.7)*pow(max(md,0.),300.)*0.6*uMoon + vec3(0.2,0.25,0.4)*pow(max(md,0.),12.)*0.25*uMoon;
        }
        // visible sun disc for sunsets and dawns
        if (uSunDisc > 0.) col += vec3(1.,0.85,0.6)*smoothstep(0.9993,0.9996,sd)*1.5*uSunDisc + uGlow*pow(sd,60.)*0.35*uSunDisc;
        col = mix(col, uFog*1.1, smoothstep(0.02,-0.12,y));
        if (y > -0.05 && uCloudAmt > 0.) {
          vec2 cp = d.xz/(y+0.18)*1.4 + vec2(uDrift*0.02, uDrift*0.05);
          float n = fbm(cp*1.1 + vec2(uTime*0.004,0.));
          float n2 = fbm(cp*3.1 - vec2(uTime*0.01,uTime*0.006));
          float c = smoothstep(0.38 + (1.-uCloudAmt)*0.3, 0.78 + (1.-uCloudAmt)*0.15, n*0.75+n2*0.35);
          float under = pow(sd,3.)*1.3 + 0.15;
          vec3 cloudCol = mix(uCloudDark, uHor*uCloudLit, clamp(under*(1.-smoothstep(0.,0.5,y)),0.,1.));
          cloudCol += uGlow*pow(sd,10.)*0.6*(1.-n2)*(1. - 0.4*min(uSunDisc,1.));
          float fl = uFlash * (0.35 + 1.4*pow(max(dot(d,uFlashDir),0.),5.));
          cloudCol += vec3(0.75,0.8,1.0)*fl*(0.5+n2);
          float fade = smoothstep(-0.05,0.12,y);
          col = mix(col, cloudCol, c*0.92*fade);
        }
        col += vec3(0.5,0.55,0.75)*uFlash*0.12;
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat);
  mesh.scale.setScalar(scale);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, uni };
}

// A tall ring of far-off towers drawn in a shader. It rides with the camera so it never ends.
export function makeSkyline() {
  const uni = { uFog: { value: SKY.fog }, uHor: { value: SKY.horizon }, uFlash: { value: 0 }, uTime: { value: 0 }, uSea: { value: 0 }, uLit: { value: 1 }, uMode: { value: 0 }, uSide: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec2 vUv; varying vec3 vDir; void main(){ vUv=uv; vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: NOISE + `
      uniform vec3 uFog,uHor; uniform float uFlash,uTime,uSea,uLit,uMode,uSide; varying vec2 vUv; varying vec3 vDir;
      void main(){
        if (uSide > 0.5 && vDir.x > 0.1) discard;
        if (uSide < -0.5 && vDir.x < -0.1) discard;
        if (uMode > 0.5) {
          float u = vUv.x, y = vUv.y; vec3 c;
          if (uMode < 1.5) { // Himalaya: a far snowy range and a nearer dark ridge
            float far = 0.16 + 0.22*vn(vec2(u*9.,1.)) + 0.07*vn(vec2(u*31.,2.)) + 0.02*vn(vec2(u*90.,5.));
            float near = 0.07 + 0.09*vn(vec2(u*17.,7.)) + 0.03*vn(vec2(u*60.,9.));
            if (y > far) discard;
            bool isNear = y < near;
            c = isNear ? mix(uFog*0.55, uFog*0.75, y/near) : mix(uFog*0.85, mix(uFog, vec3(0.95,0.93,1.0), 0.55), smoothstep(far-0.06, far-0.01, y));
            if (isNear) { vec2 w = vec2(u*900., y*500.); vec2 wc = floor(w); c += vec3(1.,0.75,0.4)*step(0.996, h21(wc))*0.6*uLit; }
          } else if (uMode < 2.5) { // low dunes
            float hgt = 0.045 + 0.03*vn(vec2(u*24.,1.)) + 0.012*vn(vec2(u*70.,3.));
            if (y > hgt) discard;
            c = mix(uFog*0.6, uFog*0.85, y/hgt);
          } else { // treeline with palms
            float hgt = 0.05 + 0.012*vn(vec2(u*60.,1.));
            float pc = fract(u*420.); float palm = step(0.7, h21(vec2(floor(u*420.),4.)));
            hgt += palm * (0.03 * smoothstep(0.5,0.45,abs(pc-0.5)) + 0.012*smoothstep(0.5,0.0,abs(pc-0.5)));
            if (y > hgt) discard;
            c = mix(uFog*0.5, uFog*0.7, y/hgt);
            vec2 w = vec2(u*1400., y*600.); c += vec3(1.,0.7,0.35)*step(0.997, h21(floor(w)))*0.6*uLit;
          }
          c += vec3(0.6,0.65,0.9)*uFlash*0.15;
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
          return;
        }
        if (uSea > 0.5 && vDir.x > 0.12 + 0.25*smoothstep(-1.,0.,vDir.z)) discard;
        float x = vUv.x*170.;
        float col = floor(x);
        float h = 0.12 + 0.36*pow(h21(vec2(col,3.)),3.);
        h *= 0.55 + 0.45*vn(vec2(col*0.07,1.));
        float x2 = vUv.x*90.;
        float h2 = 0.10 + 0.3*pow(h21(vec2(floor(x2),9.)),2.);
        float y = vUv.y;
        float a1 = step(y,h), a2 = step(y,h2);
        if (a1+a2 < 0.5) discard;
        bool front = a2 > 0.5;
        vec3 sil = front ? mix(uFog*0.55, uFog*0.8, y/h2) : mix(uFog*0.75, mix(uFog,uHor,0.25), y/h);
        // tiny lit windows
        vec2 w = front ? vec2(x2*7., y*160.) : vec2(x*3., y*220.);
        vec2 wc = floor(w); vec2 wf = fract(w);
        float lit = step(1. - 0.28*uLit, h21(wc + (front?17.:0.))) * step(0.25,wf.x)*step(wf.x,0.75)*step(0.3,wf.y)*step(wf.y,0.7);
        vec3 wcol = mix(vec3(1.,0.72,0.4), vec3(0.75,0.9,1.), step(0.8,h21(wc+3.)));
        sil += wcol*lit*(front?0.55:0.35);
        // red aircraft lamps on the tallest
        if (!front && h > 0.5 && y > h-0.008) sil += vec3(1.,0.1,0.05)*step(0.5,sin(uTime*3.+col));
        sil += vec3(0.6,0.65,0.9)*uFlash*0.15;
        gl_FragColor = vec4(sil,1.);
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true);
  g.translate(0, 0.5, 0);
  const mesh = new THREE.Mesh(g, mat);
  mesh.scale.set(1500, 900, 1500);
  mesh.position.y = -40;
  mesh.frustumCulled = false; mesh.renderOrder = -9;
  return { mesh, uni };
}
