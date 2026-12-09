// Kabir, drawn in SVG: a Class 8 boy in school uniform with a big orange backpack and hair that never sits flat.
// kabirScene(pose) gives a small illustrated scene for the story cards; kabirFace(mood) a round portrait for his notes.
const C = { skin: '#c68a5c', skinD: '#a26c45', hair: '#1c130e', shirt: '#f2eee5', shirtD: '#d6cfc0', tie: '#b3303a', pants: '#2b3450', shoe: '#17130f', bag: '#e0782f', bagD: '#b45a1d', blush: '#e0866a' };

function face(mood) {
  const ey = 76;
  let eyes, brows, mouth;
  const dot = (x) => `<ellipse cx="${x}" cy="${ey}" rx="4.2" ry="5.2" fill="#1a110c"/><circle cx="${x + 1.4}" cy="${ey - 1.8}" r="1.4" fill="#fff"/>`;
  if (mood === 'happy') {
    eyes = `<path d="M81 ${ey + 1}q6-7 12 0M107 ${ey + 1}q6-7 12 0" stroke="#1a110c" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    brows = `<path d="M80 63q7-4 13-1M107 62q6-3 13 1" stroke="${C.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    mouth = `<path d="M85 88q15 18 30 0z" fill="#7a2420"/><path d="M88 89h24l-2 4h-20z" fill="#fff"/>`;
  } else if (mood === 'scared') {
    eyes = `<ellipse cx="87" cy="${ey}" rx="6" ry="7" fill="#fff"/><ellipse cx="113" cy="${ey}" rx="6" ry="7" fill="#fff"/><circle cx="87" cy="${ey + 1}" r="3" fill="#1a110c"/><circle cx="113" cy="${ey + 1}" r="3" fill="#1a110c"/>`;
    brows = `<path d="M79 64q6-6 14-2M107 62q8-4 14 2" stroke="${C.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    mouth = `<path d="M90 95q3-4 5 0t5 0 5 0 5 0" stroke="#5a1c18" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  } else if (mood === 'shout') {
    eyes = dot(87) + dot(113);
    brows = `<path d="M79 64q7-5 14-2M107 62q7-3 14 2" stroke="${C.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    mouth = `<ellipse cx="100" cy="94" rx="7.5" ry="9" fill="#7a2420"/><ellipse cx="100" cy="98" rx="4.5" ry="3.5" fill="#d0605a"/>`;
  } else if (mood === 'smirk') {
    eyes = dot(87) + dot(113);
    brows = `<path d="M80 65q7-3 13-1M107 60q7-5 14-1" stroke="${C.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    mouth = `<path d="M88 92q12 6 24-4" stroke="#5a1c18" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  } else { // grin
    eyes = dot(87) + dot(113);
    brows = `<path d="M80 64q7-4 13-1M107 63q6-3 13 1" stroke="${C.hair}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    mouth = `<path d="M86 89q14 15 28 0q-14 5-28 0z" fill="#7a2420"/><path d="M89 90q11 3 22 0l-1 3q-10 2-20 0z" fill="#fff"/>`;
  }
  return `<circle cx="64" cy="76" r="8" fill="${C.skin}"/><circle cx="136" cy="76" r="8" fill="${C.skin}"/>
    <circle cx="100" cy="72" r="36" fill="${C.skin}"/>
    <path d="M70 92q30 24 60 0q-8 18-30 18t-30-18z" fill="${C.skinD}" opacity=".35"/>
    <path d="M63 72c-4-30 16-44 38-43 24 0 42 14 36 43l-5-11-5 7-4-12-8 8-3-11-9 8-4-10-8 9-4-9-7 9-3-8-6 10z" fill="${C.hair}"/>
    <path d="M96 30l4-9 5 9M110 31l8-6 0 9" fill="${C.hair}"/>
    <circle cx="79" cy="87" r="5" fill="${C.blush}" opacity=".45"/><circle cx="121" cy="87" r="5" fill="${C.blush}" opacity=".45"/>
    ${brows}${eyes}<path d="M99 80q-3 6 1 7" stroke="${C.skinD}" stroke-width="2" fill="none" stroke-linecap="round"/>${mouth}`;
}

// an arm hanging from the shoulder, turned by a degrees (SVG rotate: + turns the hand toward the viewer's left)
function arm(sx, sy, a, prop = '') {
  return `<g transform="rotate(${a} ${sx} ${sy})"><rect x="${sx - 6}" y="${sy + 14}" width="12" height="32" rx="6" fill="${C.skin}"/>
    <rect x="${sx - 8.5}" y="${sy - 5}" width="17" height="25" rx="8" fill="${C.shirt}"/><path d="M${sx - 8} ${sy + 16}h16" stroke="${C.shirtD}" stroke-width="2"/>
    <circle cx="${sx}" cy="${sy + 48}" r="8" fill="${C.skin}"/>${prop}</g>`;
}
const PROPS = {
  match: (x, y) => `<rect x="${x - 1.6}" y="${y + 50}" width="3.2" height="22" rx="1" fill="#d9b27a"/><circle cx="${x}" cy="${y + 72}" r="3" fill="#8a2a1a"/><circle cx="${x}" cy="${y + 80}" r="16" fill="#ffb347" opacity=".18"/><ellipse cx="${x}" cy="${y + 80}" rx="5" ry="9" fill="#ffb347"/><ellipse cx="${x}" cy="${y + 78}" rx="2.6" ry="5" fill="#fff6d8"/>`,
  phone: (x, y) => `<rect x="${x - 7}" y="${y + 50}" width="14" height="24" rx="3" fill="#20242c" stroke="#555c68" stroke-width="1.5"/><rect x="${x - 5}" y="${y + 53}" width="10" height="17" rx="1.5" fill="#6d8fc4"/>`,
  chalk: (x, y) => `<rect x="${x - 2}" y="${y + 52}" width="4" height="13" rx="1.5" fill="#f5f2ea"/>`,
};

function body(pose) {
  const L = { run: [45, -125], chalk: [12, -100], selfie: [40, -165], shout: [8, -150], happy: [150, -150] }[pose] || [10, -10];
  const legs = pose === 'run'
    ? `<g transform="rotate(22 90 176)"><rect x="81" y="172" width="18" height="64" rx="8" fill="${C.pants}"/><ellipse cx="88" cy="238" rx="13" ry="7" fill="${C.shoe}"/></g>
       <g transform="rotate(-26 110 176)"><rect x="101" y="172" width="18" height="64" rx="8" fill="${C.pants}"/><ellipse cx="114" cy="238" rx="13" ry="7" fill="${C.shoe}"/></g>`
    : `<rect x="81" y="172" width="18" height="64" rx="8" fill="${C.pants}"/><rect x="101" y="172" width="18" height="64" rx="8" fill="${C.pants}"/>
       <ellipse cx="86" cy="238" rx="13" ry="7" fill="${C.shoe}"/><ellipse cx="114" cy="238" rx="13" ry="7" fill="${C.shoe}"/>`;
  const prop = { run: ['', PROPS.match(128, 116)], chalk: ['', PROPS.chalk(128, 116)], selfie: ['', PROPS.phone(128, 116)] }[pose] || ['', ''];
  return `<ellipse cx="100" cy="244" rx="46" ry="7" fill="#000" opacity=".35"/>
    <rect x="60" y="112" width="80" height="62" rx="16" fill="${C.bag}"/><rect x="60" y="150" width="80" height="10" fill="${C.bagD}"/>
    ${legs}
    <rect x="94" y="100" width="12" height="16" fill="${C.skinD}"/>
    <rect x="70" y="110" width="60" height="68" rx="15" fill="${C.shirt}"/><path d="M70 160h60v4h-60z" fill="${C.shirtD}"/>
    <path d="M76 112l-2 52M124 112l2 52" stroke="${C.bagD}" stroke-width="7" stroke-linecap="round"/>
    <path d="M88 109l12 10 12-10" fill="${C.shirt}" stroke="${C.shirtD}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M100 118l-5 5 3 26 2 4 2-4 3-26z" fill="${C.tie}"/>
    ${arm(72, 118, L[0], prop[0])}${arm(128, 118, L[1], prop[1])}
    <g transform="translate(0 ${pose === 'shout' ? -2 : 0})">${face({ run: 'grin', chalk: 'smirk', selfie: 'grin', shout: 'shout', happy: 'happy' }[pose] || 'grin')}</g>`;
}

function hugging() {
  return `<ellipse cx="100" cy="226" rx="70" ry="22" fill="#3a2a20"/><ellipse cx="100" cy="220" rx="62" ry="14" fill="#4b372a"/>
    <rect x="60" y="116" width="80" height="62" rx="16" fill="${C.bag}"/>
    <rect x="94" y="102" width="12" height="16" fill="${C.skinD}"/>
    <rect x="70" y="112" width="60" height="80" rx="15" fill="${C.shirt}"/>
    <path d="M88 111l12 10 12-10" fill="${C.shirt}" stroke="${C.shirtD}" stroke-width="2" stroke-linejoin="round"/>
    <rect x="74" y="136" width="52" height="66" rx="22" fill="${C.pants}"/><path d="M100 140v58" stroke="#1d2438" stroke-width="2"/>
    <ellipse cx="86" cy="206" rx="13" ry="7" fill="${C.shoe}"/><ellipse cx="114" cy="206" rx="13" ry="7" fill="${C.shoe}"/>
    <rect x="66" y="152" width="68" height="13" rx="6.5" fill="${C.skin}"/><rect x="62" y="148" width="14" height="20" rx="7" fill="${C.shirt}"/><rect x="124" y="148" width="14" height="20" rx="7" fill="${C.shirt}"/>
    <circle cx="94" cy="158" r="7.5" fill="${C.skin}"/><circle cx="106" cy="158" r="7.5" fill="${C.skin}"/>
    <g transform="translate(0 6)">${face('scared')}</g>`;
}

function backdrop(pose, id) {
  if (pose === 'happy') return `<defs><linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fc3ec"/><stop offset=".7" stop-color="#f6dcb0"/><stop offset="1" stop-color="#e9b77a"/></linearGradient></defs>
    <rect width="320" height="280" fill="url(#sky${id})"/><circle cx="250" cy="60" r="26" fill="#fff4cf"/><circle cx="250" cy="60" r="44" fill="#fff4cf" opacity=".25"/>
    <path d="M0 220q60-40 120-18t110-6 90 10v74H0z" fill="#6f8a4a"/><path d="M0 250q80-26 160-6t160-4v40H0z" fill="#5a733a"/>
    <path d="M0 0h70q-18 90 6 200l-76 30z" fill="#3b2c22"/><path d="M320 0h-46q22 80-6 170l52 30z" fill="#3b2c22"/>`;
  return `<defs><radialGradient id="glow${id}" cx="${pose === 'hug' ? 0.82 : 0.5}" cy=".55" r=".75"><stop offset="0" stop-color="#7a4a24"/><stop offset=".45" stop-color="#3a2416"/><stop offset="1" stop-color="#0d0806"/></radialGradient></defs>
    <rect width="320" height="280" fill="url(#glow${id})"/>
    <path d="M0 0h320v40q-40 22-90 8t-80 12-90-6-60 10z" fill="#120b07" opacity=".85"/>
    <path d="M0 280v-40q50-14 110-4t100-2 110 8v38z" fill="#1d130d"/>
    <path d="M0 40q26 60 10 120t14 90H0z" fill="#150d09"/><path d="M320 46q-30 70-12 130t-8 80h20z" fill="#150d09"/>
    ${pose === 'chalk' ? `<g stroke="#efe9dc" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".9"><path d="M232 96h54M272 84l14 12-14 12"/></g><text x="230" y="78" fill="#efe9dc" font-family="Comic Sans MS,Chalkboard,cursive" font-size="15" opacity=".9">THIS WAY</text>` : ''}
    ${pose === 'shout' ? `<g fill="#ffd9a0" font-family="Georgia,serif" font-size="22" opacity=".85"><text x="210" y="70">♪</text><text x="240" y="100">♫</text><text x="222" y="130">♪</text></g>` : ''}
    ${pose === 'hug' ? `<g transform="translate(280 210)"><ellipse rx="40" ry="40" fill="#ffb15a" opacity=".12"/><rect x="-5" y="-2" width="10" height="22" fill="#f1e2c2"/><ellipse cy="-9" rx="4.5" ry="9" fill="#ffc062"/></g>` : ''}
    ${pose === 'selfie' ? `<g opacity=".7"><circle cx="248" cy="90" r="2" fill="#fff"/><circle cx="262" cy="78" r="1.4" fill="#fff"/><path d="M234 60l6 10M276 70l-8 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>` : ''}`;
}

let uid = 0;
export function kabirScene(pose) {
  const id = ++uid;
  const fig = pose === 'hug' ? hugging() : body(pose);
  const tilt = pose === 'run' ? 'rotate(-6 100 180)' : '';
  return `<svg class="kabir" viewBox="0 0 320 280" role="img" aria-label="Kabir"><g>${backdrop(pose, id)}</g><g transform="translate(${pose === 'hug' ? 50 : 60} 20) ${tilt}">${fig}</g></svg>`;
}

export function kabirFace(mood = 'grin') {
  return `<svg class="kface" viewBox="52 22 96 96" aria-hidden="true"><circle cx="100" cy="70" r="48" fill="#3a2416"/>${face(mood)}</svg>`;
}
