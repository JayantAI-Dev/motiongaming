// The paper glider, folded from a page of a Hindi evening paper, plus two faint wingtip trails.
import * as THREE from 'three';

function paperTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ece4d2'; g.fillRect(0, 0, 512, 512);
  // fibres
  for (let i = 0; i < 2200; i++) { g.fillStyle = `rgba(120,100,70,${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1) }
  g.fillStyle = '#2a2622';
  g.font = '700 54px "Noto Sans Devanagari", "Nirmala UI", Mangal, serif';
  g.fillText('संध्या समाचार', 40, 70);
  g.font = '700 30px Georgia, serif'; g.fillText('MONSOON ARRIVES EARLY', 40, 118);
  g.fillRect(40, 132, 432, 3);
  for (let col = 0; col < 3; col++) for (let ln = 0; ln < 26; ln++) {
    const w = 120 + Math.random() * 12 - (ln % 7 === 6 ? 60 : 0);
    g.fillStyle = `rgba(40,36,32,${0.45 + Math.random() * 0.2})`;
    g.fillRect(40 + col * 148, 150 + ln * 13, w, 5);
  }
  g.fillStyle = 'rgba(40,36,32,.55)'; g.fillRect(188, 300, 130, 90);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function makeGlider() {
  // nose at -z. A classic dart: two wings and a keel fold underneath.
  const N = [0, 0.02, -1.45], C = [0, 0.04, 0.75], LW = [-1.05, 0.14, 0.78], RW = [1.05, 0.14, 0.78], K = [0, -0.32, 0.62], LF = [-0.16, 0.06, 0.74], RF = [0.16, 0.06, 0.74];
  const tri = [];
  const uv = [];
  const P = (p, u, v) => { tri.push(...p); uv.push(u, v) };
  // left wing (two triangles with a slight fold line)
  P(N, 0.5, 0); P(LF, 0.44, 1); P(LW, 0, 1);
  P(N, 0.5, 0); P(C, 0.5, 1); P(LF, 0.44, 1);
  // right wing
  P(N, 0.5, 0); P(RW, 1, 1); P(RF, 0.56, 1);
  P(N, 0.5, 0); P(RF, 0.56, 1); P(C, 0.5, 1);
  // keel
  P(N, 0.5, 0); P(K, 0.3, 1); P(C, 0.5, 1);
  P(N, 0.5, 0); P(C, 0.5, 1); P(K, 0.7, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color(0.32, 0.24, 0.2), emissiveIntensity: 0.22, envMapIntensity: 0.6 });
  mat.emissiveMap = mat.map;
  const mesh = new THREE.Mesh(g, mat);
  const root = new THREE.Group();
  mesh.scale.setScalar(1.25);
  root.add(mesh);
  // a warm lamp that rides with the glider so the paper always reads against the dark
  const lamp = new THREE.PointLight(0xffc58a, 2.5, 7, 2);
  lamp.position.set(0, 1.6, 1.2); root.add(lamp);

  // wingtip trails
  const TN = 40;
  const trails = [];
  for (let s = 0; s < 2; s++) {
    const pos = new Float32Array(TN * 3), al = new Float32Array(TN);
    for (let i = 0; i < TN; i++) al[i] = 1 - i / (TN - 1);
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('aA', new THREE.BufferAttribute(al, 1));
    const tm = new THREE.ShaderMaterial({
      uniforms: { uO: { value: 0.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.75,0.82,1.0)*vA*vA*uO, 1.); }',
    });
    const line = new THREE.Line(tg, tm); line.frustumCulled = false;
    trails.push({ line, pos, tip: s ? RW : LW, init: false });
  }
  const _w = new THREE.Vector3();
  return {
    root, mesh, mat, trails: trails.map(t => t.line),
    setWet(w) {
      // soaked paper goes darker and greyer
      mat.color.setRGB(1 - w * 0.45, 1 - w * 0.42, 1 - w * 0.35);
      mat.emissiveIntensity = 0.22 - w * 0.12;
    },
    updateTrails(opacity) {
      for (const t of trails) {
        _w.set(...t.tip); mesh.localToWorld(_w);
        if (!t.init) { for (let i = 0; i < TN; i++) t.pos.set([_w.x, _w.y, _w.z], i * 3); t.init = true }
        t.pos.copyWithin(3, 0, (TN - 1) * 3);
        t.pos.set([_w.x, _w.y, _w.z], 0);
        t.line.geometry.attributes.position.needsUpdate = true;
        t.line.material.uniforms.uO.value = opacity;
      }
    },
    resetTrails() { trails.forEach(t => t.init = false) },
  };
}
