// The painted 2D view: a side-on street in the style of the watercolour key art.
// The runner runs left to right; the three lanes are the far, middle and near strips of the road
// (lean or swipe left = move away from you, right = come nearer). Game logic is unchanged: this only
// draws R (the runner), obs (obstacles, coins, power-ups, snacks) and the friend's ghost.
//
// Layers, back to front: painted sky panorama, painted buildings and shop fronts (slower parallax),
// pavement with lamps, trees and people, the road with everything on it, then light and weather.
// Every figure is drawn as flat colour with a warm ink outline; ?3d=1 brings back the 3D view.
import { sign as signTex, awning as awnTex, shop as shopTex, banner as bannerTex, SIGN_N } from './tex.js?v=43';
import { SNACKS } from './obstacles.js?v=43';

const INK = '#3a2a22';
const TAU = Math.PI * 2;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) };
const ITEM_ICON = { tiffin: '🍱', marigold: '🌼', water: '💧', banana: '🍌', electro: '🧃', glucose: '⚡', key: '🔑', letter: '✉️' };
const POW_ICON = { magnet: '🧲', x2: '✖️2', shield: '🛡️', shoe: '👟' };
const POW_COL = { magnet: '#ff8fa3', x2: '#9ff0c0', shield: '#a6dcff', shoe: '#ffe27a' };
// light and colour for each time of day: a multiply wash over the whole picture, and how lit the lamps are
const LOOK = {
  dawn: { wash: '#fff4ec', a: 0, lamps: 0.25, sky: '#f6c9a8' },
  morning: { wash: '#eef4ff', a: 0.35, lamps: 0, sky: '#bcd8f2' },
  noon: { wash: '#fbfdff', a: 0.25, lamps: 0, sky: '#a9d0f0' },
  evening: { wash: '#ffd9b0', a: 0.55, lamps: 0.35, sky: '#f4b183' },
  dusk: { wash: '#a487a8', a: 0.85, lamps: 0.8, sky: '#7c6a96' },
  night: { wash: '#3a4470', a: 1, lamps: 1, sky: '#1b2140' },
};
const WXL = { clear: { grey: 0, rain: 0 }, cloudy: { grey: 0.35, rain: 0 }, drizzle: { grey: 0.4, rain: 0.35 }, rain: { grey: 0.55, rain: 1 }, storm: { grey: 0.75, rain: 1.4 }, fog: { grey: 0.3, rain: 0, fog: 1 } };
const SKIN = ['#b47552', '#8d5a3b', '#c98e6b', '#6e4630', '#d9a27e'];
const CLOTH = ['#e9e4d8', '#3d6fb6', '#c0392b', '#f2c14e', '#6b8f71', '#8e5a9b', '#2d3142', '#e07a5f', '#f4f1de', '#5aa9a3'];
const WOOL = ['#c8423a', '#2f6fd0', '#e7b416', '#3a7d44', '#6b4a8f', '#d9d4c7'];
const UMB = ['#1b1e24', '#c0392b', '#2f6fd0', '#f4c81e', '#7d3c98', '#16a085', '#e8e2d6'];

export function createPainted(parent, opts = {}) {
  const cv = document.createElement('canvas'); cv.id = 'paint';
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  parent.appendChild(cv);
  const g = cv.getContext('2d');
  const img = n => { const i = new Image(); i.decoding = 'async'; i.src = new URL('../img/' + n, import.meta.url).href; return i };
  const pano = img('sky-pano.webp'), facade = img('facade-paint.webp'), chai = img('chai.webp');
  const ok = i => i.complete && i.naturalWidth > 0;
  // tinted copies of the painted facade, so the street isn't one building over and over
  const TINTS = [null, 'rgba(120,170,220,.28)', 'rgba(230,170,110,.26)', 'rgba(150,200,150,.26)', 'rgba(210,140,170,.24)'];
  let facs = null;
  const makeFacs = () => {
    facs = TINTS.map(t => {
      const c = document.createElement('canvas'); c.width = 384; c.height = 768; const x = c.getContext('2d');
      x.drawImage(facade, 0, 0, 384, 768);
      if (t) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = t; x.globalCompositeOperation = 'color'; x.fillRect(0, 0, 384, 768); x.globalCompositeOperation = 'destination-in'; x.drawImage(facade, 0, 0, 384, 768) }
      return c;
    });
  };
  const shops = Array.from({ length: 4 }, (_, i) => shopTex(i).image), signs = Array.from({ length: SIGN_N }, (_, i) => signTex(i).image);
  const awns = Array.from({ length: 6 }, (_, i) => awnTex(i).image), banners = Array.from({ length: 6 }, (_, i) => bannerTex(i).image);

  let W = 1, H = 1, dpr = 1, maxDpr = opts.maxDpr || 2;
  let u = 60, sx = 36, runX = 300, yN = 600, yF = 450, yM = 525, curbY = 420, baseY = 380, port = false;
  function resize() {
    W = innerWidth; H = innerHeight; port = W < H * 0.9;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (!port) { u = Math.min(H * 0.095, W * 0.06); sx = u * 0.58; runX = W * 0.22; yN = H * 0.83 }
    else { sx = W * 0.8 / 16; u = Math.min(sx / 0.42, H * 0.065); runX = W * 0.14; yN = H * 0.78 }
    yF = yN - 2.3 * u; yM = (yN + yF) / 2; curbY = yF - 0.85 * u; baseY = curbY - 0.95 * u;
  }
  const setDpr = d => { d = Math.max(0.75, Math.min(maxDpr, d)); if (d !== dpr) { dpr = d; resize() } };
  dpr = Math.min(devicePixelRatio || 1, maxDpr); resize();

  let sky = { time: 'morning', wx: 'clear', temp: 24 }, wear = { feel: 'mild', wet: false };
  const setSky = s => { sky = s };
  const setWear = (feel, wet) => { wear = { feel, wet } };

  // ---------- helpers
  // a point on the road: d = metres along the run, lx = across (-2.4 far .. 2.4 near), h = metres up
  let D0 = 0; // runner's distance this frame
  const RX = d => runX + (d - D0) * sx;
  const laneK = lx => 1 + lx * 0.035; // far things a touch smaller
  const PY = (lx, h = 0) => yM + lx * (yN - yF) / 4.8 - h * u * laneK(lx);
  const PX = (d, lx) => RX(d) - lx * 0.5 * u; // far things shifted right a little (seen from the front-left)
  function ink(w) { g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w }
  function shape(pts, fill, lw = 2) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); ink(lw); g.stroke() }
  function rrect(x, y, w, h, r, fill, lw = 2) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); g.fillStyle = fill; g.fill(); if (lw) { ink(lw); g.stroke() } }
  function disc(x, y, r, fill, lw = 2) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (lw) { ink(lw); g.stroke() } }
  // a limb: ink first, colour on top, so every part has a soft outline
  function limb(pts, w, col) {
    g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w + 2.4; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke();
  }
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})` };

  // ---------- a person, side on, facing right (dir 1) or left (dir -1)
  // p: { ph (stride phase), sp (m/s), air, roll (0..1), fall, rest ('drink'|'knees'|'breathe'), tired, walk, ride }
  // look: { shirt, shorts, shoe, skin, hair, fem, long, pants, hood, beanie, cap, umbrella, umbCol, bib }
  function person(x, y, s, p, look, dir = 1, alpha = 1) {
    g.save(); g.translate(x, y); g.scale(dir * s / 100, s / 100); g.globalAlpha = alpha; // 100 units = 1 m
    const lw = 100 / s; // keeps ink width steady in pixels
    const run = !p.walk && p.sp > 2.5, A = p.air ? 0 : run ? Math.min(0.95, 0.4 + p.sp * 0.05) : p.sp > 0.3 ? 0.42 : 0;
    const ph = p.ph || 0;
    if (p.fall) { g.rotate(-Math.PI / 2 * p.fall); g.translate(-20 * p.fall, -12 * p.fall) }
    if (p.roll) { g.translate(0, -48); g.rotate(p.roll * TAU); g.translate(0, 30) }
    const crouch = p.roll ? 1 : p.rest === 'knees' ? 0.55 : 0;
    const bob = run ? -Math.abs(Math.cos(ph)) * 5 : 0;
    const hipY = -92 + bob + crouch * 34 - (p.air ? 6 : 0), lean = (run ? 0.12 + p.sp * 0.008 : 0.03) + (p.tired || 0) * 0.12 + crouch * 0.5;
    const shX = Math.sin(lean) * 50, shY = hipY - Math.cos(lean) * 50;
    const skin = look.skin || '#b47552';
    const leg = (phase, back) => {
      let th, kn;
      if (p.air) { th = back ? 0.2 : 1.05; kn = back ? 1.2 : 1.7 }
      else if (crouch) { th = back ? 1.2 : 1.45; kn = 2.3 }
      else { th = A * Math.sin(phase); kn = A ? 0.25 + (run ? 1.45 : 0.6) * Math.max(0, Math.sin(phase - 1.9)) + 0.15 : 0.05 }
      const kx = Math.sin(th) * 45, ky = hipY + Math.cos(th) * 45;
      const ax = kx + Math.sin(th - kn) * 45, ay = ky + Math.cos(th - kn) * 45;
      const pants = look.pants ? (back ? shade(look.pantsCol || '#3d4454', 0.8) : look.pantsCol || '#3d4454') : null;
      limb([0, hipY, kx, ky, ax, ay], 12.5, back ? shade(pants || skin, 0.82) : pants || skin);
      if (!look.pants) limb([0, hipY, kx * 0.45, hipY + (ky - hipY) * 0.45], 15, back ? shade(look.shorts, 0.8) : look.shorts);
      // shoe
      g.save(); g.translate(ax, ay); g.rotate(-(th - kn) * 0.6 + (p.air ? 0.3 : 0));
      rrect(-5, -3, 19, 8, 3, back ? shade(look.shoe, 0.8) : look.shoe, 1.6 * lw); g.restore();
    };
    const arm = (phase, back) => {
      let a, e;
      if (p.rest === 'drink' && !back) { a = 2.5; e = 1.6 }
      else if (p.rest === 'knees') { a = 0.9; e = 0.2 }
      else if (p.air) { a = back ? -0.6 : 1.9; e = 0.9 }
      else if (look.umbrella && !back) { a = 1.2; e = 1.3 }
      else if (p.ride) { a = 1.15; e = 0.3 }
      else { a = -(A ? A * 0.9 : 0.05) * Math.sin(phase) + lean * 0.5; e = run ? 1.5 : A ? 0.5 : 0.25 }
      const ex = shX + Math.sin(a) * 30, ey = shY + Math.cos(a) * 30, hx = ex + Math.sin(a + e) * 28, hy = ey + Math.cos(a + e) * 28;
      const sleeve = look.long ? look.shirt : null;
      limb([shX, shY, ex, ey, hx, hy], 9, back ? shade(sleeve || skin, 0.8) : sleeve || skin);
      if (!look.long) limb([shX, shY, shX + (ex - shX) * 0.4, shY + (ey - shY) * 0.4], 11.5, back ? shade(look.shirt, 0.8) : look.shirt);
      if (sleeve) disc(hx, hy, 4.5, back ? shade(skin, 0.8) : skin, 1.2 * lw);
      if (p.rest === 'drink' && !back) rrect(hx - 4, hy - 16, 8, 18, 3, '#bfe6ff', 1.4 * lw);
      return [hx, hy];
    };
    // far side first
    arm(ph + Math.PI, true); leg(ph + Math.PI, true);
    // torso
    g.save(); g.translate(0, hipY); g.rotate(lean);
    rrect(-14, -54, 29, 58, 10, look.shirt, 2 * lw);
    if (look.hood) rrect(-17, -58, 12, 16, 6, shade(look.shirt, 0.85), 1.4 * lw);
    if (look.bib) { rrect(3, -40, 12, 10, 2, '#f7f4ea', 1.2 * lw); g.fillStyle = INK; g.font = '700 7px system-ui'; g.textAlign = 'center'; g.fillText('11', 9, -32) }
    rrect(-14, -6, 29, 14, 5, look.pants ? (look.pantsCol || '#3d4454') : look.shorts, 1.8 * lw);
    if (look.scarf) rrect(-10, -58, 22, 8, 4, look.scarf, 1.4 * lw);
    g.restore();
    // head
    const hx = shX + Math.sin(lean) * 16 + 2, hy = shY - 15;
    limb([shX, shY, hx - 1, hy + 6], 8, skin);
    disc(hx, hy, 11.5, skin, 2 * lw);
    g.fillStyle = look.hair || '#1a1210';
    g.beginPath(); g.arc(hx - 1, hy - 2, 12, Math.PI * 0.85, Math.PI * 2.05); g.closePath(); g.fill(); ink(1.6 * lw); g.stroke();
    if (look.fem) { const sw = Math.sin(ph * 2) * 4; g.beginPath(); g.moveTo(hx - 10, hy - 6); g.quadraticCurveTo(hx - 24, hy - 4 + sw, hx - 22, hy + 10 + sw); g.lineWidth = 6; g.strokeStyle = look.hair || '#1a1210'; g.stroke() }
    if (look.beanie) { g.beginPath(); g.arc(hx, hy - 3, 12.5, Math.PI, TAU); g.fillStyle = look.beanie; g.fill(); ink(1.6 * lw); g.stroke() }
    if (look.cap) { g.beginPath(); g.arc(hx, hy - 4, 12, Math.PI, TAU); g.fillStyle = look.cap; g.fill(); ink(1.4 * lw); g.stroke(); rrect(hx + 6, hy - 6, 12, 3.5, 1.5, look.cap, 1.2 * lw) }
    if (look.band && !look.cap && !look.beanie) limb([hx - 11, hy - 5, hx + 10, hy - 7], 3.2, look.band);
    disc(hx + 6, hy - 1, 1.5, INK, 0); // eye
    // near side
    leg(ph, false); const hand = arm(ph, false);
    if (look.umbrella) {
      const ux = hand[0] + 2, uy = hand[1] - 70;
      limb([hand[0], hand[1], ux, uy], 2.5, '#333');
      g.beginPath(); g.moveTo(ux - 52, uy + 14); g.quadraticCurveTo(ux, uy - 32, ux + 52, uy + 14);
      for (let k = 0; k < 4; k++) g.quadraticCurveTo(ux + 52 - k * 26 - 13, uy + 6, ux + 52 - (k + 1) * 26, uy + 14);
      g.fillStyle = look.umbCol || '#1b1e24'; g.fill(); ink(2 * lw); g.stroke();
    }
    g.restore();
  }

  // ---------- things on the road
  function across(d, lx, half, h0, h1) { // a flat board across a lane (parallelogram), returns its 4 corners
    const a = lx - half, b = lx + half;
    return [PX(d, a), PY(a, h1), PX(d, b), PY(b, h1), PX(d, b), PY(b, h0), PX(d, a), PY(a, h0)];
  }
  function barrier(ob, t) {
    const lx = ob.x, k = ob.knock || 0, half = ob.wide ? 2.9 : 1.0;
    g.save(); if (k) { const px = PX(ob.d, lx), py = PY(lx); g.translate(px, py); g.rotate(k * 1.35); g.translate(-px, -py) }
    for (const e of [lx - half + 0.1, lx + half - 0.1]) { limb([PX(ob.d, e), PY(e), PX(ob.d, e), PY(e, 1.05)], 0.09 * u, '#d9d4cc') }
    const q = across(ob.d, lx, half, 0.55, 1.02); shape(q, '#f4efe6', 2);
    // red stripes, clipped to the board
    g.save(); g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < 8; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.clip();
    g.strokeStyle = '#d23a2f'; g.lineWidth = 0.22 * u; const x0 = Math.min(q[0], q[6]) - u, y0 = Math.min(q[1], q[3]), y1 = Math.max(q[5], q[7]);
    for (let s = -4; s < 10; s++) { g.beginPath(); g.moveTo(x0 + s * 0.5 * u, y1 + u); g.lineTo(x0 + s * 0.5 * u + 1.6 * u, y0 - u); g.stroke() }
    g.restore(); shape(q, 'rgba(0,0,0,0)', 2);
    if (Math.floor(t * 2.5 + ob.d) % 2 === 0) disc(PX(ob.d, lx - half + 0.1), PY(lx - half + 0.1, 1.12), 0.07 * u, '#ff5a4a', 1.5);
    g.restore();
  }
  function pipe(ob) {
    const lx = ob.x, half = 1.05, r = 0.46;
    const q = across(ob.d, lx, half, 0, 0.92); shape(q, '#a8a49c', 2);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(q[0], q[1] + 0.12 * u); g.lineTo(q[2], q[3] + 0.12 * u); g.lineTo(q[2], q[3] + 0.3 * u); g.lineTo(q[0], q[1] + 0.3 * u); g.fill();
    // open end facing you
    const ex = PX(ob.d, lx + half), ey = PY(lx + half, r);
    g.beginPath(); g.ellipse(ex, ey, r * u * 0.55, r * u, 0, 0, TAU); g.fillStyle = '#bdb8ae'; g.fill(); ink(2); g.stroke();
    g.beginPath(); g.ellipse(ex, ey, r * u * 0.35, r * u * 0.68, 0, 0, TAU); g.fillStyle = '#4a4540'; g.fill();
  }
  function banner(ob) {
    const lx = ob.x, half = ob.wide ? 2.9 : 1.15;
    for (const e of [lx - half, lx + half]) limb([PX(ob.d, e), PY(e), PX(ob.d, e), PY(e, 2.15)], 0.08 * u, '#6f6a66');
    const q = across(ob.d, lx, half - 0.05, 1.32, 2.0);
    const im = banners[(ob.variant ?? Math.floor(hash(ob.d) * 6)) % 6];
    // map the banner picture onto the slanted cloth (a parallelogram is an affine map)
    g.save(); const [x1, y1, x0, y0, x3, y3] = q; // near-top is the picture's top-left, so the words read the right way
    g.beginPath(); g.moveTo(q[0], q[1]); for (let i = 2; i < 8; i += 2) g.lineTo(q[i], q[i + 1]); g.closePath(); g.clip();
    g.transform((x1 - x0) / im.width, (y1 - y0) / im.width, (x3 - x0) / im.height, (y3 - y0) / im.height, x0, y0);
    g.drawImage(im, 0, 0); g.restore();
    shape(q, 'rgba(0,0,0,0)', 2);
  }
  function cart(ob) {
    const x = PX(ob.d, ob.x), y = PY(ob.x), L = 2.3 * sx * 1.25, h = u;
    rrect(x, y - 1.0 * h, L, 0.32 * h, 4, '#9a6b43', 2);
    for (let i = 0; i < 9; i++) disc(x + 0.08 * L + i * L * 0.105, y - 1.08 * h, 0.13 * h, ['#e5443a', '#f2a93b', '#6ab04c', '#f4d35e'][i % 4], 1.2);
    limb([x + L, y - 0.8 * h, x + L + 0.5 * h, y - 0.55 * h], 0.06 * u, '#7a5233');
    for (const wx of [0.25, 0.75]) { disc(x + wx * L, y - 0.35 * h, 0.33 * h, '#5a4030', 2); disc(x + wx * L, y - 0.35 * h, 0.08 * h, '#c9a27a', 1) }
  }
  function cow(ob, t) {
    const f = ob.vx ? (ob.vx < 0 ? -1 : 1) : (hash(ob.d) < 0.5 ? -1 : 1), x = PX(ob.d, ob.x) + (f < 0 ? 0 : 1.4 * sx), y = PY(ob.x), h = u;
    g.save(); g.translate(x + 0.75 * h, y); g.scale(f, 1); g.translate(-0.75 * h, 0);
    const wk = ob.vx ? Math.sin(t * 6) * 0.15 : 0;
    for (const [lx, w] of [[0.15, wk], [0.3, -wk], [1.1, -wk], [1.25, wk]]) limb([lx * h, -0.8 * h, lx * h + w * h, -0.02 * h], 0.11 * h, lx === 0.3 || lx === 1.25 ? '#e9e4da' : '#d8d2c6');
    g.beginPath(); g.ellipse(0.7 * h, -0.95 * h, 0.75 * h, 0.32 * h, 0, 0, TAU); g.fillStyle = '#f1ece2'; g.fill(); ink(2); g.stroke();
    g.beginPath(); g.ellipse(0.95 * h, -1.05 * h, 0.25 * h, 0.15 * h, 0.3, 0, TAU); g.fillStyle = '#b99877'; g.fill();
    limb([0.1 * h, -1.1 * h, -0.15 * h, -1.3 * h], 0.2 * h, '#f1ece2');
    g.beginPath(); g.ellipse(-0.28 * h, -1.25 * h, 0.2 * h, 0.14 * h, -0.4, 0, TAU); g.fillStyle = '#efe8dc'; g.fill(); ink(2); g.stroke();
    limb([-0.2 * h, -1.38 * h, -0.12 * h, -1.58 * h], 0.05 * h, '#e8dcc0'); // horn
    limb([1.42 * h, -1.0 * h, 1.55 * h, -0.55 * h], 0.03 * h, '#d8d2c6'); // tail
    disc(-0.32 * h, -1.28 * h, 0.03 * h, INK, 0);
    g.restore();
  }
  function auto(ob) { // three-wheeler, coming towards you (faces left)
    const x = PX(ob.d, ob.x), y = PY(ob.x), L = 2.6 * sx * 1.1, h = u;
    g.beginPath(); g.moveTo(x, y - 0.35 * h); g.lineTo(x, y - 1.1 * h); g.quadraticCurveTo(x + 0.1 * L, y - 1.75 * h, x + 0.45 * L, y - 1.8 * h); g.lineTo(x + L, y - 1.75 * h); g.lineTo(x + L, y - 0.35 * h); g.closePath();
    g.fillStyle = '#2f7d4f'; g.fill(); ink(2); g.stroke();
    g.beginPath(); g.moveTo(x - 1, y - 1.75 * h); g.quadraticCurveTo(x + 0.5 * L, y - 2.15 * h, x + L + 2, y - 1.8 * h); g.lineTo(x + L + 2, y - 1.62 * h); g.lineTo(x - 1, y - 1.6 * h); g.closePath(); g.fillStyle = '#1c1f22'; g.fill(); ink(2); g.stroke();
    rrect(x + 0.04 * L, y - 1.45 * h, 0.25 * L, 0.45 * h, 4, '#cfe6ee', 1.6);
    rrect(x + 0.35 * L, y - 1.45 * h, 0.55 * L, 0.6 * h, 4, '#f3cf3c', 1.6);
    rrect(x, y - 0.55 * h, L, 0.2 * h, 3, '#f3cf3c', 1.6);
    for (const wx of [0.15, 0.82]) { disc(x + wx * L, y - 0.22 * h, 0.22 * h, '#1d1d1f', 2); disc(x + wx * L, y - 0.22 * h, 0.07 * h, '#aaa', 0) }
    disc(x + 0.02 * L, y - 0.95 * h, 0.08 * h, '#fff6c8', 1.4);
  }
  function bus(ob) { // the No. 11, side on
    const x = PX(ob.d, ob.x), y = PY(ob.x), L = 11 * sx * 1.05, h = Math.min(u * 2.9, L * 0.4);
    rrect(x, y - 1.0 * h, L, 0.88 * h, 0.08 * h, '#c8342b', 2.4);
    rrect(x, y - 0.38 * h, L, 0.06 * h, 0, '#f2ece0', 0);
    rrect(x, y - 1.0 * h, L, 0.08 * h, 0.06 * h, '#a3241d', 0);
    const n = Math.max(4, Math.round(L / (0.55 * h)));
    for (let i = 0; i < n; i++) { const wx = x + 0.2 * h + i * (L - 0.35 * h) / n; rrect(wx, y - 0.84 * h, (L - 0.35 * h) / n - 0.08 * h, 0.36 * h, 4, i === 0 ? '#9cc3d5' : '#7fa8bc', 1.6) }
    rrect(x + 0.02 * L, y - 0.98 * h, 0.22 * h, 0.12 * h, 2, '#151515', 1.2);
    g.fillStyle = '#ffc43a'; g.font = `800 ${0.1 * h}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('11', x + 0.02 * L + 0.11 * h, y - 0.92 * h);
    rrect(x + L * 0.12, y - 0.32 * h, 0.2 * h, 0.2 * h, 2, '#2a2a2a', 1.4);
    for (const wx of [0.16, 0.8]) { disc(x + wx * L, y - 0.13 * h, 0.15 * h, '#1d1d1f', 2.2); disc(x + wx * L, y - 0.13 * h, 0.06 * h, '#bbb', 0) }
    disc(x + 0.01 * L, y - 0.25 * h, 0.05 * h, '#fff3b8', 1.4);
  }
  function cyclist(ob, t, look) {
    const x = PX(ob.d, ob.x), y = PY(ob.x), h = u, ph = t * 7 + ob.d;
    for (const wx of [0.15, 1.35]) { g.beginPath(); g.arc(x + wx * h, y - 0.33 * h, 0.33 * h, 0, TAU); ink(0.05 * h); g.stroke() }
    limb([x + 0.15 * h, y - 0.33 * h, x + 0.7 * h, y - 0.35 * h, x + 1.35 * h, y - 0.33 * h, x + 1.2 * h, y - 0.85 * h, x + 0.6 * h, y - 0.85 * h, x + 0.7 * h, y - 0.35 * h], 0.05 * h, '#2a6fb0');
    person(x + 0.6 * h, y - 0.05 * h, u, { ph, sp: 2, ride: true, walk: true }, look, 1);
  }
  function arch(f) { // finish gate across the road
    const d = f.d, h = u;
    for (const e of [-3.4, 3.4]) { const x = PX(d, e), y = PY(e); rrect(x - 0.18 * h, y - 3.4 * h, 0.36 * h, 3.4 * h, 4, '#e8d6b8', 2) }
    const q = [PX(d, -3.6), PY(-3.6, 3.75), PX(d, 3.6), PY(3.6, 3.75), PX(d, 3.6), PY(3.6, 3.05), PX(d, -3.6), PY(-3.6, 3.05)];
    shape(q, '#c0392b', 2.4);
    g.save(); const cx = (q[0] + q[2]) / 2; g.translate(cx, (q[1] + q[3] + q[5] + q[7]) / 4); g.rotate(Math.atan2(q[1] - q[3], q[0] - q[2]));
    g.fillStyle = '#fff6d8'; g.font = `800 ${0.42 * h}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.text || 'FINISH', 0, 0); g.restore();
  }
  function bubble(x, y, r, icon, col) {
    disc(x, y, r, col, 2); g.font = `${r * 1.15}px system-ui, "Apple Color Emoji", "Segoe UI Emoji"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK; g.fillText(icon, x, y + r * 0.06);
  }

  // ---------- the street behind the road
  const SLOT = 10; // metres of street per building
  function street(dist, t, L) {
    const bs = sx * 0.78, off = dist * bs, slotPx = SLOT * bs;
    const i0 = Math.floor((off - runX - slotPx) / slotPx), i1 = Math.ceil((off + W - runX + slotPx) / slotPx);
    // far skyline silhouettes between the buildings
    g.fillStyle = 'rgba(120,110,140,.35)';
    for (let i = i0; i <= i1; i++) { const x = runX + i * slotPx - off, hh = (0.5 + hash(i * 3.1) * 0.5) * (baseY * 0.55); g.fillRect(x - 0.15 * slotPx, baseY - hh - baseY * 0.25, slotPx * 0.5, hh + baseY * 0.25) }
    for (let i = i0; i <= i1; i++) {
      const x = runX + i * slotPx - off, r = hash(i), r2 = hash(i + 0.37);
      const bw = slotPx * (0.78 + r2 * 0.14), bx = x + (slotPx - bw) / 2;
      const bh = Math.min(baseY * (0.5 + r * 0.38), bw * 2);
      // the painted facade (bottom part of the picture for shorter blocks), tinted and sometimes mirrored
      const src = facs ? facs[Math.floor(r * 13) % facs.length] : null;
      if (src) {
        const sh = Math.min(768, 384 * bh / bw);
        g.save(); if (r2 > 0.55) { g.translate(bx + bw, 0); g.scale(-1, 1); g.translate(-bx, 0) }
        g.drawImage(src, 0, 768 - sh, 384, sh, bx, baseY - bh, bw, bh); g.restore();
        if (sh < 768) { g.fillStyle = shade(['#d8b49a', '#9fb7cf', '#e0b07e', '#a9c4a0', '#d6a0b4'][Math.floor(r * 13) % 5], 0.8); g.fillRect(bx - 2, baseY - bh - 0.08 * u, bw + 4, 0.1 * u) }
      } else rrect(bx, baseY - bh, bw, bh, 0, '#d9c1ac', 2);
      // ground floor: the chai stall or a shop with an awning and a sign, on most blocks
      const kind = hash(i + 0.71);
      if (kind < 0.7) {
        const gh = Math.min(bh * 0.22, 1.25 * u * 1.4), gy = baseY - gh;
        const stall = kind < 0.2 && ok(chai);
        if (stall) { const cw = gh * 512 / 470; g.drawImage(chai, bx + bw * 0.08, gy, cw, gh); if (bw * 0.92 - cw > gh * 0.6) g.drawImage(shops[i & 3], bx + bw * 0.1 + cw, gy, bw * 0.82 - cw, gh) }
        else g.drawImage(shops[Math.floor(kind * 40) & 3], bx + bw * 0.04, gy, bw * 0.92, gh);
        g.strokeStyle = INK; g.lineWidth = 1.5; g.strokeRect(bx + bw * 0.04, gy, bw * 0.92, gh);
        if (!stall) {
          g.drawImage(awns[Math.floor(kind * 60) % 6], bx + bw * 0.02, gy - gh * 0.18, bw * 0.96, gh * 0.24);
          g.drawImage(signs[Math.floor(kind * 97) % signs.length], bx + bw * 0.1, gy - gh * 0.48, bw * 0.8, gh * 0.26);
        }
        // lit shop fronts after dark
        if (L.lamps > 0.3) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18 * L.lamps; g.fillStyle = '#ffb64d'; g.fillRect(bx + bw * 0.04, gy, bw * 0.92, gh); g.restore() }
      }
      g.strokeStyle = 'rgba(58,42,34,.55)'; g.lineWidth = 1.5; g.strokeRect(bx, baseY - bh, bw, bh);
    }
  }
  // pavement things at road speed * 0.92: lamps, trees, people
  function pavement(dist, t, L, lights) {
    const ps = sx * 0.92, off = dist * ps;
    // pavement
    const pg = g.createLinearGradient(0, baseY, 0, curbY); pg.addColorStop(0, '#b8ab9a'); pg.addColorStop(1, '#cfc3b0');
    g.fillStyle = pg; g.fillRect(0, baseY, W, curbY - baseY);
    g.strokeStyle = 'rgba(90,70,55,.25)'; g.lineWidth = 1;
    const tile = 1.4 * ps; for (let x = -((off % tile) + tile) % tile; x < W; x += tile) { g.beginPath(); g.moveTo(x, baseY); g.lineTo(x - 0.4 * u, curbY); g.stroke() }
    // kerb
    const ks = sx, ko = dist * ks, kw = 1.0 * ks;
    for (let x = -(((ko % (2 * kw)) + 2 * kw) % (2 * kw)) - 2 * kw; x < W + kw; x += kw) { g.fillStyle = Math.round((x + ko) / kw) % 2 ? '#1f1d1c' : '#f0c232'; g.fillRect(x, curbY, kw + 1, 0.18 * u) }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, curbY + 0.18 * u, W, 0.06 * u);
    // lamps every 24 m, trees in between
    const sp = 24, j0 = Math.floor((off - runX) / (sp * ps)) - 1, j1 = Math.ceil((off + W - runX) / (sp * ps)) + 1;
    for (let j = j0; j <= j1; j++) {
      const x = runX + j * sp * ps - off, y = curbY - 0.12 * u;
      if (hash(j + 5.5) < 0.6) { // tree
        const tx = x + 11 * ps, ty = y; limb([tx, ty, tx - 0.05 * u, ty - 1.8 * u], 0.22 * u, '#6b4b34');
        const cc = hash(j) < 0.3 ? '#d2452c' : hash(j) < 0.65 ? '#4f8f35' : '#6a9a2f';
        // watercolour canopy: a dark ink edge, then overlapping washes, lighter towards the top
        const blobs = [[-0.6, -2.4, 0.8], [0.5, -2.5, 0.75], [0, -3.0, 0.85], [-0.1, -2.2, 0.6], [0.7, -3.0, 0.5], [-0.8, -3.0, 0.5]];
        g.fillStyle = INK; for (const [ox, oy, rr] of blobs) { g.beginPath(); g.arc(tx + ox * u, ty + oy * u, rr * u + 1.5, 0, TAU); g.fill() }
        blobs.forEach(([ox, oy, rr], n) => { g.fillStyle = shade(cc, 0.85 + n * 0.05); g.beginPath(); g.arc(tx + ox * u, ty + oy * u, rr * u, 0, TAU); g.fill() });
        g.fillStyle = 'rgba(255,250,220,.16)'; for (const [ox, oy, rr] of [[-0.3, -3.2, 0.45], [0.45, -2.8, 0.3]]) { g.beginPath(); g.arc(tx + ox * u, ty + oy * u, rr * u, 0, TAU); g.fill() }
      }
      limb([x, y, x, y - 3.4 * u, x + 0.7 * u, y - 3.6 * u], 0.1 * u, '#5d6166');
      rrect(x + 0.5 * u, y - 3.7 * u, 0.45 * u, 0.16 * u, 3, '#e9e4d0', 1.5);
      if (L.lamps > 0.05) lights.push([x + 0.72 * u, y - 3.5 * u, L.lamps]);
    }
  }
  // people on the pavement (drawn by hash so they're stable), dressed for the weather
  function crowd(dist, t) {
    const ps = sx * 0.92, n = port ? 4 : 7, span = (W - runX + runX + 4 * u) / ps + 20;
    for (let k = 0; k < n; k++) {
      const r = hash(k * 9.7 + 1), v = (r < 0.5 ? -1 : 1) * (0.9 + hash(k + 3) * 0.6);
      // each person walks along a loop of the pavement ahead of and behind the runner
      const base = (hash(k * 4.1) * span + v * t) % span; const d = dist - runX / ps - 4 + ((base + span) % span);
      const x = runX + (d - dist) * ps, y = baseY + (curbY - baseY) * (0.35 + hash(k + 7) * 0.45);
      const look = pedLook(k);
      person(x, y, u * 0.92, { ph: t * 5.2 * Math.abs(v) + k, sp: Math.abs(v), walk: true }, look, v > 0 ? 1 : -1);
    }
  }
  const pedLooks = [];
  function pedLook(k) {
    const key = k + wear.feel + wear.wet;
    if (pedLooks[k] && pedLooks[k].key === key) return pedLooks[k];
    const r = n => hash(k * 13.3 + n), cold = wear.feel === 'cold', hot = wear.feel === 'hot';
    const look = { key, skin: SKIN[Math.floor(r(1) * SKIN.length)], shirt: cold ? WOOL[Math.floor(r(2) * WOOL.length)] : CLOTH[Math.floor(r(2) * CLOTH.length)], shorts: '#3d4454', shoe: '#2a2a2a', pants: true, pantsCol: ['#3d4454', '#6b5b4b', '#2d3142', '#8a7f72'][Math.floor(r(3) * 4)], hair: r(4) < 0.2 ? '#6d6d6d' : '#1a1210', fem: r(5) < 0.5, long: cold || r(6) < 0.4 };
    if (cold) { look.hood = r(7) < 0.4; look.beanie = !look.hood && r(8) < 0.5 ? WOOL[Math.floor(r(9) * WOOL.length)] : null; look.scarf = r(10) < 0.4 ? WOOL[Math.floor(r(11) * WOOL.length)] : null }
    if (hot && r(12) < 0.5) look.cap = CLOTH[Math.floor(r(13) * CLOTH.length)];
    if (wear.wet && r(14) < 0.75) { look.umbrella = true; look.umbCol = UMB[Math.floor(r(15) * UMB.length)] } else if (wear.wet) look.hood = true;
    return pedLooks[k] = look;
  }

  // ---------- the road
  function road(dist, wet) {
    const top = curbY + 0.24 * u;
    const rg = g.createLinearGradient(0, top, 0, H); rg.addColorStop(0, wet ? '#4b4f57' : '#6b6863'); rg.addColorStop(1, wet ? '#3b3e44' : '#57534f');
    g.fillStyle = rg; g.fillRect(0, top, W, H - top);
    // lane lines between the strips, dashed and moving
    const dash = 3 * sx, gap = 3 * sx, off = (dist * sx) % (dash + gap);
    for (const lx of [-0.8, 0.8]) {
      const y = PY(lx) + 0.15 * u; g.fillStyle = 'rgba(245,240,228,.75)';
      for (let x = -off - (dash + gap) - lx * 0.5 * u; x < W; x += dash + gap) { g.beginPath(); g.moveTo(x, y - 0.04 * u); g.lineTo(x + dash, y - 0.04 * u); g.lineTo(x + dash - 0.05 * u, y + 0.04 * u); g.lineTo(x - 0.05 * u, y + 0.04 * u); g.fill() }
    }
    g.fillStyle = 'rgba(240,200,60,.7)'; g.fillRect(0, top + 0.08 * u, W, 0.06 * u);
    // a few cracks and patches in the asphalt, for the hand-painted feel
    g.strokeStyle = 'rgba(30,25,20,.22)'; g.lineWidth = 1.2;
    const cs = 7, c0 = Math.floor((dist - runX / sx) / cs) - 1, c1 = c0 + Math.ceil(W / (cs * sx)) + 2;
    for (let c = c0; c <= c1; c++) { const x = RX(c * cs + hash(c) * cs), y = top + (H - top) * (0.15 + hash(c + 2) * 0.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.4 * u, y + 0.05 * u); g.lineTo(x + 0.7 * u, y - 0.04 * u); g.stroke() }
    if (wet) { g.save(); g.globalAlpha = 0.25; const sg = g.createLinearGradient(0, top, 0, H); sg.addColorStop(0, '#c8d4e4'); sg.addColorStop(0.4, 'rgba(200,212,228,0)'); g.fillStyle = sg; g.fillRect(0, top, W, H - top); g.restore() }
  }

  // ---------- rain, stars
  const drops = Array.from({ length: 160 }, () => [Math.random(), Math.random(), 0.6 + Math.random() * 0.4]);
  const stars = Array.from({ length: 70 }, () => [Math.random(), Math.random() * 0.5, Math.random()]);
  let flash = 0, flashT = 3;

  // ---------- draw one frame
  // s: { t, dt, R, obs, ghost, finish, look, pose, state }
  function draw(s) {
    const { R, obs, t } = s; D0 = R.dist;
    if (!facs && ok(facade)) makeFacs();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = LOOK[sky.time] || LOOK.morning, wx = WXL[sky.wx] || WXL.clear;
    const wet = wx.rain > 0, night = L.lamps;
    // sky: flat colour, then the painted panorama sliding very slowly
    g.fillStyle = L.sky; g.fillRect(0, 0, W, baseY + 2);
    if (ok(pano)) {
      const ph = baseY * 1.12, pw = ph * pano.naturalWidth / pano.naturalHeight, ox = (R.dist * sx * 0.06 + t * 2) % (pw * 2);
      g.globalAlpha = sky.time === 'night' ? 0.25 : 1;
      for (let k = -1; k < 3; k++) { const x = k * pw - ox; if (x > W || x + pw < 0) continue; g.save(); if (k & 1) { g.translate(x + pw, 0); g.scale(-1, 1); g.drawImage(pano, 0, 0, pw, ph) } else g.drawImage(pano, x, 0, pw, ph); g.restore() }
      g.globalAlpha = 1;
    }
    if (night > 0.6) { g.fillStyle = '#fff'; for (const [x, y, k] of stars) { g.globalAlpha = (0.4 + 0.6 * Math.abs(Math.sin(t * 0.7 + k * 20))) * (1 - wx.grey); g.fillRect(x * W, y * baseY, 1.6, 1.6) } g.globalAlpha = 1 }
    const lights = [];
    street(R.dist, t, L);
    pavement(R.dist, t, L, lights);
    crowd(R.dist, t);
    road(R.dist, wet);

    // everything on the road, far strip first, then left to right within a strip
    const list = [];
    const vis = d => RX(d) > -14 * sx && RX(d) < W + 2 * sx;
    for (const ob of obs.live) if (ob.o.visible !== false && vis(ob.d) || (ob.type === 'bus' && RX(ob.d + 11) > 0 && RX(ob.d) < W)) list.push([ob.x + (ob.type === 'banner' ? 0.01 : 0), 0, ob]);
    for (const c of obs.coins) if ((c.alive || c.fly > 0) && vis(c.d)) list.push([c.x + 0.02, 1, c]);
    for (const p of obs.pows) if (p.alive && vis(p.d)) list.push([LANES_X[p.lane] + 0.02, 2, p]);
    for (const it of obs.items) if ((it.alive || it.fly > 0) && vis(it.d)) list.push([LANES_X[it.lane] + 0.02, 3, it]);
    if (s.ghost) list.push([s.ghost.x - 0.01, 4, s.ghost]);
    list.push([R.x, 5, R]);
    if (s.finish && vis(s.finish.d)) list.push([3.5, 6, s.finish]);
    list.sort((a, b) => a[0] - b[0] || (a[2].d || 0) - (b[2].d || 0));
    for (const [, k, o] of list) {
      if (k === 0) {
        const ty = o.type;
        if (o.smash > 0) { g.save(); const px = PX(o.d, o.x), py = PY(o.x); const sc = Math.max(0.01, o.smash / 0.3); g.translate(px, py); g.scale(sc, sc); g.translate(-px, -py) }
        if (ty === 'barrier') barrier(o, t); else if (ty === 'pipe') pipe(o); else if (ty === 'banner') banner(o);
        else if (ty === 'cart') cart(o); else if (ty === 'cow') cow(o, t); else if (ty === 'auto') auto(o); else if (ty === 'bus') bus(o);
        else if (ty === 'cyclist') cyclist(o, t, cycLook);
        if (o.smash > 0) g.restore();
      } else if (k === 1) {
        const y = PY(o.x, o.y + Math.sin(t * 3 + o.d) * 0.06), x = PX(o.d, o.x), r = 0.2 * u, w = Math.abs(Math.cos(t * 3.2 + o.d * 0.3)) * 0.8 + 0.2;
        const sc = o.alive ? 1 : Math.max(0.01, o.fly / 0.25);
        g.beginPath(); g.ellipse(x, y - (o.alive ? 0 : (0.25 - o.fly) * 6 * u), r * w * sc, r * sc, 0, 0, TAU); g.fillStyle = '#f6c443'; g.fill(); ink(1.6); g.stroke();
        g.beginPath(); g.ellipse(x, y - (o.alive ? 0 : (0.25 - o.fly) * 6 * u), r * w * sc * 0.55, r * sc * 0.55, 0, 0, TAU); g.strokeStyle = '#b8862a'; g.lineWidth = 1.2; g.stroke();
      } else if (k === 2) {
        const lx = LANES_X[o.lane]; bubble(PX(o.d, lx), PY(lx, 1.25 + Math.sin(t * 2.5) * 0.15), 0.36 * u, POW_ICON[o.k] || '★', POW_COL[o.k] || '#fff');
      } else if (k === 3) {
        const lx = LANES_X[o.lane], sc = o.alive ? 1 : Math.max(0.01, (o.fly || 0) / 0.3);
        bubble(PX(o.d, lx), PY(lx, 0.7 + Math.sin(t * 2.4 + o.d) * 0.12 + (o.alive ? 0 : 1)), 0.34 * u * sc, ITEM_ICON[o.kind] || (SNACKS[o.kind] && SNACKS[o.kind].icon) || '⭐', o.snack ? '#fff7e0' : '#ffe9a8');
      } else if (k === 4) {
        const gh = o; person(PX(gh.d, gh.x), PY(gh.x, gh.y), u * laneK(gh.x), gh.pose, gh.look, 1, 0.6);
        const tx = PX(gh.d, gh.x), ty = PY(gh.x, gh.y + 2.25); g.font = `800 ${Math.max(11, 0.24 * u)}px system-ui`; const tw = g.measureText(gh.name).width + 16;
        rrect(tx - tw / 2, ty - 0.17 * u, tw, 0.34 * u, 0.17 * u, 'rgba(12,40,70,.85)', 0); g.fillStyle = '#9fd0ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(gh.name, tx, ty);
      } else if (k === 5) {
        const x = PX(R.dist, R.x), y = PY(R.x, R.y);
        // shadow on the road
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(PX(R.dist, R.x) + 0.05 * u, PY(R.x) + 0.04 * u, 0.42 * u * (1 - Math.min(0.6, R.y / 4)), 0.1 * u, 0, 0, TAU); g.fill();
        if (R.shield) { g.save(); g.globalAlpha = 0.25 + Math.sin(t * 6) * 0.06; disc(x, y - 0.9 * u, 1.05 * u, '#7cf0d0', 0); g.restore() }
        if (R.inv > 0 && Math.floor(t * 12) % 2) g.globalAlpha = 0.55;
        person(x, y, u * laneK(R.x), s.pose, s.look, 1); g.globalAlpha = 1;
      } else if (k === 6) arch(o);
    }
    // heads-up arrows for what's coming in each lane just past the right edge
    if (s.state === 'run') {
      for (const ob of obs.live) {
        const ahead = ob.d - R.dist, x = RX(ob.d);
        if (x < W - 0.2 * u || ahead > 60 || ob.cleared) continue;
        const lx = ob.wide ? 0 : ob.x, y = PY(lx, 0.6), a = 1 - Math.min(1, (x - W) / (30 * sx));
        g.save(); g.globalAlpha = 0.35 + 0.5 * a;
        const icon = ob.kind === 'jump' ? '⤴' : ob.kind === 'duck' ? '⤵' : '⛔';
        rrect(W - 0.85 * u, y - 0.3 * u, 0.7 * u, 0.6 * u, 0.25 * u, ob.kind === 'block' ? '#f3d6cf' : '#fff6d8', 1.6);
        g.fillStyle = INK; g.font = `700 ${0.38 * u}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, W - 0.5 * u, y + 0.02 * u); g.restore();
      }
    }

    // light: one wash for the time of day and the clouds, then glowing lamps on top
    const wash = L.a, grey = wx.grey;
    if (wash > 0) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = wash; g.fillStyle = L.wash; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
    if (grey > 0) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = grey * 0.55; g.fillStyle = '#9aa2ae'; g.fillRect(0, 0, W, H); g.globalAlpha = 1 }
    g.globalCompositeOperation = 'source-over';
    if (lights.length) {
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, k] of lights) {
        const r = 1.6 * u, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,214,150,${0.45 * k})`); gr.addColorStop(1, 'rgba(255,214,150,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
        // a soft pool on the pavement below
        const py = curbY - 0.1 * u, pr = 1.4 * u, pg2 = g.createRadialGradient(x, py, 0, x, py, pr); pg2.addColorStop(0, `rgba(255,200,130,${0.16 * k})`); pg2.addColorStop(1, 'rgba(255,200,130,0)');
        g.fillStyle = pg2; g.fillRect(x - pr, py - pr * 0.5, 2 * pr, pr);
      }
      g.globalCompositeOperation = 'source-over';
    }
    if (wx.fog) { const fg = g.createLinearGradient(0, 0, 0, H); fg.addColorStop(0, 'rgba(232,234,236,.75)'); fg.addColorStop(0.6, 'rgba(232,234,236,.35)'); fg.addColorStop(1, 'rgba(232,234,236,.08)'); g.fillStyle = fg; g.fillRect(0, 0, W, H) }
    if (wx.rain > 0) {
      g.strokeStyle = night > 0.5 ? 'rgba(200,210,230,.35)' : 'rgba(235,240,250,.5)'; g.lineWidth = 1.2; g.beginPath();
      const n = Math.floor(drops.length * Math.min(1, wx.rain)), len = 0.45 * u, vx = -0.12 * u;
      for (let i = 0; i < n; i++) { const d = drops[i]; const y = ((d[1] + t * 1.6 * d[2]) % 1) * H, x = ((d[0] - t * 0.05 + R.dist * sx / W * 0.0) % 1 + 1) % 1 * W; g.moveTo(x, y); g.lineTo(x + vx, y + len * d[2]) }
      g.stroke();
    }
    if (sky.wx === 'storm') { flashT -= s.dt; if (flashT < 0) { flash = 0.25; flashT = 4 + Math.random() * 7 } if (flash > 0) { flash -= s.dt; g.fillStyle = `rgba(235,240,255,${Math.max(0, flash) * 1.6})`; g.fillRect(0, 0, W, H) } }
  }
  const LANES_X = opts.lanes || [-2.4, 0, 2.4];
  const cycLook = { skin: '#8d5a3b', shirt: '#e9e4d8', shorts: '#3d4454', shoe: '#2a2a2a', pants: true, pantsCol: '#6b5b4b', hair: '#1a1210' };
  return { canvas: cv, get portrait() { return port }, draw, resize, setSky, setWear, setDpr, get dpr() { return dpr } };
}
