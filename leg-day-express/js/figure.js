// The runners from Jayant's Gemini drawings: one rigged 3D body each (models/male.glb, models/female.glb),
// painted with the drawing from the front and a matching painted back. Every bone points straight up at
// rest (identity rotation), so the game's pose code turns them exactly like its old joint groups.
// Clothes can be recoloured (outfits, pedestrians, long sleeves and track pants in the cold) through a
// region mask: R = top, G = shorts, B = bare arms and legs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/jsm/libs/meshopt_decoder.module.js'; // models are packed with meshoptimizer's gltfpack (about half the download)
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// measured from the drawings (see the model build notes in the README)
const META = {
  male: { top: '#85af75', shorts: '#3a3834', skin: '#ce9772', cx: 0.496, legHalf: 0.299, vHip: 0.512, headTop: 0.29, headR: 0.125, hair: '#302c26' },
  female: { top: '#7eafab', shorts: '#383937', skin: '#d09c7a', cx: 0.506, legHalf: 0.283, vHip: 0.512, headTop: 0.34, headR: 0.12, hair: '#57453a' },
};
let FIG = null, loading = null, PROPS = null;
// parts of a CAD prop as { part: BufferGeometry (a fresh copy) }, or null before they load
export function propParts(k) { const p = PROPS && !/[?&]props=0\b/.test(location.search) && PROPS[k]; if (!p) return null; const o = {}; for (const n in p) o[n] = p[n].clone(); return o }
export const figuresReady = () => !!FIG;

export function loadFigures(base = new URL('../models/', import.meta.url).href) {
  if (loading) return loading;
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tex = async (f, srgb = true) => {
    const t = await tl.loadAsync(base + f + '?v=49');
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; return t;
  };
  const one = async k => {
    // the male drawing wears a race bib; people on the pavement get a copy with it painted out
    const [g, front, back, mask, plain] = await Promise.all([gl.loadAsync(base + k + '.glb?v=49'), tex(k + '-front.webp'), tex(k + '-back.webp'), tex(k + '-mask.webp', false), k === 'male' ? tex(k + '-plain.webp') : null]);
    return { scene: g.scene, front, back, mask, plain: plain || front, meta: META[k] };
  };
  // street props modelled in CAD (build123d, tools/props): nodes named <prop>_<part>
  const props = gl.loadAsync(base + 'props.glb?v=49').then(g => {
    const out = {}; g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (!o.isMesh) return; const [k, part] = (o.name || o.parent.name).split('_'); const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.deleteAttribute('uv'); (out[k] = out[k] || {})[part] = geo });
    PROPS = out;
  }).catch(e => console.warn('[props]', e));
  loading = Promise.all([one('male'), one('female'), props]).then(([male, female]) => { FIG = { male, female }; return FIG });
  return loading;
}

const lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// a body: { root, bones, setTint({top, bottom, sleeves, pants}), meta }
export function makeFigure(female, opts = {}) {
  const F = FIG[female ? 'female' : 'male'], m = F.meta;
  const root = cloneSkinned(F.scene);
  const base = { top: new THREE.Color(m.top), bot: new THREE.Color(m.shorts), skin: new THREE.Color(m.skin) };
  const U = {
    figMask: { value: F.mask },
    figTop: { value: base.top.clone() }, figTopL: { value: lum(base.top) }, figTopOn: { value: 0 },
    figBot: { value: base.bot.clone() }, figBotL: { value: lum(base.bot) }, figBotOn: { value: 0 },
    figPants: { value: base.bot.clone() }, figSkinL: { value: lum(base.skin) }, figSleeveOn: { value: 0 }, figPantsOn: { value: 0 },
    figCx: { value: m.cx }, figLegHalf: { value: m.legHalf }, figVHip: { value: m.vHip },
  };
  const paint = map => {
    const mt = new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0 });
    mt.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D figMask; uniform vec3 figTop, figBot, figPants; uniform float figTopL, figBotL, figSkinL, figTopOn, figBotOn, figSleeveOn, figPantsOn, figCx, figLegHalf, figVHip;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 mk = texture2D(figMask, vMapUv).rgb;
          float l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          diffuseColor.rgb = mix(diffuseColor.rgb, min(figTop * (l / figTopL), vec3(1.2)), mk.r * figTopOn);
          diffuseColor.rgb = mix(diffuseColor.rgb, min(figBot * (l / figBotL), vec3(1.2)), mk.g * figBotOn);
          bool leg = vMapUv.y > figVHip && abs(vMapUv.x - figCx) < figLegHalf;
          float w = mk.b * (leg ? figPantsOn : figSleeveOn);
          diffuseColor.rgb = mix(diffuseColor.rgb, min((leg ? figPants : figTop) * (l / figSkinL) * 0.85, vec3(1.2)), w);
        }`);
    };
    mt.customProgramCacheKey = () => 'lde-figure';
    return mt;
  };
  const mats = { front: paint(opts.plain ? F.plain : F.front), back: paint(F.back), shoe: new THREE.MeshStandardMaterial({ color: '#efeeea', roughness: 0.7 }), sole: new THREE.MeshStandardMaterial({ color: '#7d828a', roughness: 0.8 }), hair: new THREE.MeshStandardMaterial({ color: m.hair, roughness: 0.75 }) };
  const bones = {};
  root.traverse(o => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const nm = ms.map(x => mats[x.name] || x);
      o.material = Array.isArray(o.material) ? nm : nm[0];
      o.castShadow = opts.cast !== false; o.receiveShadow = false; o.frustumCulled = false;
    }
  });
  function setTint(t = {}) {
    if (t.top) { U.figTop.value.set(t.top); U.figTopOn.value = 1 } else { U.figTop.value.copy(base.top); U.figTopOn.value = 0 }
    if (t.bottom) { U.figBot.value.set(t.bottom); U.figBotOn.value = 1 } else { U.figBot.value.copy(base.bot); U.figBotOn.value = 0 }
    U.figSleeveOn.value = t.sleeves ? 1 : 0;
    U.figPantsOn.value = t.pants ? 1 : 0; U.figPants.value.set(typeof t.pants === 'string' ? t.pants : t.bottom || m.shorts);
  }
  return { root, bones, setTint, meta: m, mats };
}
