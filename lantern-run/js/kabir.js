// Small round pictures of Kabir's face for his notes (made with Gemini). Story scenes use the 3D Kabir in kabir3d.js.
const FACES = ['grin', 'smirk', 'shout', 'scared'];
const base = new URL('../img/', import.meta.url).href;

export function preloadKabir() { FACES.forEach(f => { const i = new Image(); i.src = base + 'f-' + f + '.jpg' }) }

export function kabirFace(mood = 'grin') {
  const m = FACES.includes(mood) ? mood : 'grin';
  return `<img class="kface" src="${base}f-${m}.jpg" width="192" height="192" alt="">`;
}
