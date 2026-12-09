// Kabir's pictures (made with Gemini from our prompt set): one scene per story card and a small round face for each note.
const SCENES = { run: 'k1-chalk', chalk: 'k2-grin', selfie: 'k3-selfie', shout: 'k4-shout', hug: 'k5-hug', happy: 'k6-out' };
const FACES = ['grin', 'smirk', 'shout', 'scared'];
const base = new URL('../img/', import.meta.url).href;

// warm the cache so cards and notes never pop in
export function preloadKabir() { [...Object.values(SCENES), ...FACES.map(f => 'f-' + f)].forEach(n => { const i = new Image(); i.src = base + n + '.jpg' }) }

export function kabirScene(pose) {
  const n = SCENES[pose]; if (!n) return '';
  return `<img class="kabir" src="${base}${n}.jpg" width="960" height="720" alt="Kabir">`;
}

export function kabirFace(mood = 'grin') {
  const m = FACES.includes(mood) ? mood : 'grin';
  return `<img class="kface" src="${base}f-${m}.jpg" width="192" height="192" alt="">`;
}
