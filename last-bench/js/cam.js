// The camera: finds up to four hands, reads their number, and remembers the last two seconds so a throw can be judged over several
// pictures instead of one. Everything runs on this device (MediaPipe Hands, shared with the other games); no picture leaves it here.
import { NET } from './fingers.js?v=2';
import { readHand } from './hand.js?v=2';
import { CFG } from './config.js?v=2';
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href, MODEL = new URL('../../monsoon-glide/vendor/mediapipe/hand_landmarker.task', import.meta.url).href;
let clk = () => performance.now(); export const setClock = f => clk = f;
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

// 21 points -> how likely each sign is
export function signs(w, right) {
  const s = [], o = w.map(p => [p.x - w[0].x, p.y - w[0].y, p.z - w[0].z]), len = a => Math.hypot(...a) + 1e-6, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], k = len(o[9]); for (const p of o) for (let i = 0; i < 3; i++) p[i] /= k;
  const y = o[9], a = o[17].map((v, i) => v - o[5][i]), ay = dot(a, y); let x = a.map((v, i) => v - y[i] * ay); const lx = len(x); x = x.map(v => v / lx); let z = [y[1] * a[2] - y[2] * a[1], y[2] * a[0] - y[0] * a[2], y[0] * a[1] - y[1] * a[0]]; const lz = len(z) * (right ? 1 : -1); z = z.map(v => v / lz);
  const f = []; for (let i = 1; i < 21; i++) f.push(dot(o[i], x), dot(o[i], y), dot(o[i], z)); const h = NET.a.map((r, i) => Math.tanh(r.reduce((t, v, j) => t + v * f[j], NET.b[i]))), e = NET.c.map((r, i) => r.reduce((t, v, j) => t + v * h[j], NET.d[i])), m = Math.max(...e), p = e.map(v => Math.exp(v - m)), t = p.reduce((q, v) => q + v, 0); return p.map(v => v / t);
}

export class Cam {
  constructor() { this.st = { on: false, err: '', fps: 0, delegate: '' }; this.players = 1; this.hist = []; this.now = []; this.active = true; this.video = null; this.stream = null; this.lm = null; this.view = document.createElement('canvas'); this.view.width = 640; this.view.height = 480; this.g = this.view.getContext('2d'); this.last = -1; this.lastRun = 0; this.hide = false }
  async start(say = () => { }, mic = false) {
    if (this.st.on) return true; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
    if (!this.stream) { say('Asking for the camera'); const pic = { width: { ideal: CFG.video.w }, height: { ideal: CFG.video.h }, frameRate: { ideal: CFG.video.fps }, facingMode: 'user' }, ask = a => navigator.mediaDevices.getUserMedia({ video: pic, audio: a }); this.stream = mic ? await ask({ echoCancellation: true, noiseSuppression: true }).catch(() => ask(false)) : await ask(false); const v = this.video = document.createElement('video'); v.playsInline = true; v.muted = true; v.srcObject = this.stream; await v.play(); this.stream.getVideoTracks()[0].onended = () => { this.stop(); this.onLost && this.onLost() } }
    this.run = true; this.loop(); let stage = 'Learning to see hands'; const t0 = performance.now(), iv = setInterval(() => say(stage + ', ' + Math.round((performance.now() - t0) / 1000) + ' s'), 500); say(stage);
    const wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]);
    try {
      const { FilesetResolver, HandLandmarker } = await import(base + 'vision_bundle.mjs'), fs = await FilesetResolver.forVisionTasks(base + 'wasm'), opt = d => ({ baseOptions: { modelAssetPath: MODEL, delegate: d }, runningMode: 'VIDEO', numHands: 2 * this.players, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 });
      const cpu = async () => { stage = 'Learning to see hands the slow way'; this.st.delegate = 'CPU'; const l = await wait(HandLandmarker.createFromOptions(fs, opt('CPU')), 120000, 'slow'); try { localStorage.setItem('lb-camdel', 'CPU') } catch (e) { } return l };
      if (localStorage.getItem('lb-camdel') === 'CPU') this.lm = await cpu(); else try { this.lm = await wait(HandLandmarker.createFromOptions(fs, opt('GPU')), 9000, 'gpu'); this.st.delegate = 'GPU' } catch (e) { this.lm = await cpu() }
    } finally { clearInterval(iv) }
    this.st.on = true; return true;
  }
  async setPlayers(n) { this.players = n; if (this.lm) try { await this.lm.setOptions({ numHands: 2 * n }) } catch (e) { } }
  stop() { this.run = false; this.st.on = false; if (this.stream) this.stream.getTracks().forEach(t => t.stop()); if (this.lm) try { this.lm.close() } catch (e) { } this.stream = this.video = this.lm = null; this.hist = []; this.now = [] }
  loop() { if (!this.run) return; requestAnimationFrame(() => this.loop()); const v = this.video, t = performance.now(); if (!v || v.readyState < 2) return; if (this.lm && v.currentTime !== this.last && (this.active || t - this.lastRun > 110)) { this.last = v.currentTime; this.lastRun = t; try { const r = this.lm.detectForVideo(v, t), H = r.handedness || r.handednesses || []; this.feed(r.landmarks.map((p, i) => ({ p, w: r.worldLandmarks[i], label: H[i] && H[i][0].categoryName })), v.videoWidth / v.videoHeight) } catch (e) { this.st.err = String(e) } } this.draw() }
  // hands: image points, metre points and MediaPipe's label (it expects a mirrored picture, so its "Left" is a right hand here)
  feed(hands, ar = 4 / 3) {
    const t = clk(), L = [];
    for (const h of hands) { const right = h.label === 'Left', r = readHand(h.w, right), pr = signs(h.w, right), xs = h.p.map(q => q.x), ys = h.p.map(q => q.y), cx = 1 - (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, size = Math.hypot((h.p[9].x - h.p[0].x) * ar, h.p[9].y - h.p[0].y); if (size < .035) continue; const a = r.along, m = r.palm; L.push({ left: !right, cx, cy, size, pr, n: pr.indexOf(Math.max(...pr)), sure: Math.max(...pr), pose: r.pose, along: a.clone().set(-a.x, -a.y, a.z), palm: m.clone().set(-m.x, -m.y, m.z), p: h.p, pl: this.players > 1 && cx > .5 ? 1 : 0 }) }
    // one hand reported twice: keep the surer one
    L.sort((a, b) => b.size - a.size); const K = []; for (const h of L) if (!K.some(k => Math.hypot(k.cx - h.cx, k.cy - h.cy) < .07)) K.push(h); for (const pl of [0, 1]) { const o = K.filter(h => h.pl === pl); if (o.length > 1 && o[0].left === o[1].left) { const [a, b] = o[0].cx < o[1].cx ? o : [o[1], o[0]]; a.left = true; b.left = false } if (o.length > 2) o.slice(2).forEach(h => K.splice(K.indexOf(h), 1)) }
    const big = {}; for (const h of K) big[h.pl] = Math.max(big[h.pl] || 0, h.size); this.now = K.filter(h => h.size > big[h.pl] * .45); this.hist.push({ t, h: this.now }); while (this.hist.length && t - this.hist[0].t > 2600) this.hist.shift(); const n = this.hist.length; if (n > 5) this.st.fps = (n - 1) / (t - this.hist[0].t) * 1000; this.seenT = this.seenT || [0, 0]; for (const h of this.now) this.seenT[h.pl] = t;
  }
  hands(pl = 0) { const l = this.hist[this.hist.length - 1]; return l && clk() - l.t < 400 ? l.h.filter(h => h.pl === pl) : [] }
  level(pl) { const h = this.hands(pl); return h.length > 1 && Math.abs(h[0].cy - h[1].cy) < .24 && Math.max(h[0].cy, h[1].cy) < .86 }
  // for how long (s) has this player shown at least k hands without a gap?
  seen(pl, k = 1) { let a = null; const t = clk(); let gap = t; for (let i = this.hist.length - 1; i >= 0; i--) { const f = this.hist[i]; if (f.h.filter(h => h.pl === pl).length >= k) { a = f.t; gap = f.t } else if (gap - f.t > 170) break } return a == null || t - (this.lastOf(pl, k) || 0) > 350 ? 0 : (t - a) / 1000 }
  lastOf(pl, k) { for (let i = this.hist.length - 1; i >= 0; i--) if (this.hist[i].h.filter(h => h.pl === pl).length >= k) return this.hist[i].t }
  // the throw after "show" (t0, ms). Open fingers count once they have shown one number without a break; a fist counts only when it
  // stayed shut, because every hand starts as a fist and needs about half a second to open. Returns {n: [..]}, or {fist: 0..1} while waiting
  settle(pl, t0, both) {
    const t = clk(), A = t - CFG.steady * 1000, from = t0 - CFG.early * 1000, by = { L: [], R: [] }; for (const f of this.hist) if (f.t >= from) for (const h of f.h) if (h.pl === pl) by[h.left ? 'L' : 'R'].push({ t: f.t, n: h.n, p: h.sure, y: h.cy });
    const one = a => { if (!a.length) return null; const e = a[a.length - 1]; if (t - e.t > 250) return null; let i = a.length - 1, odd = 0; while (i > 0 && a[i - 1].t >= from && a[i].t - a[i - 1].t < 260) { if (a[i - 1].n !== e.n) { if (e.n || ++odd > 2) break } i-- } const r = a.slice(i).filter(x => x.n === e.n), d = e.t - r[0].t, sure = r.reduce((s, x) => s + x.p, 0) / r.length; if (e.n === 0) { const k = Math.min(1, (t - t0) / 1000 / CFG.fistHold); return { n: 0, k, ok: k >= 1 && d > 600 && r.length > 2, sure } } return { n: e.n, k: 0, ok: r.length > 2 && sure > .6 && (e.n === 6 ? d >= CFG.thumb * 1000 - 40 && t - t0 > 950 : r[0].t <= A + 40), sure } };
    const l = one(by.L), r = one(by.R); if (both) return l && r && l.ok && r.ok ? { n: [r.n, l.n] } : { fist: 0 };
    // one hand throws: the one held up, not a hand that reaches for the mouse
    const use = a => a.reduce((q, x) => q + 1.2 - x.y, 0), s = l && r ? (use(by.R) >= use(by.L) ? 'R' : 'L') : r ? 'R' : 'L', u = s === 'R' ? r : l; if (!u) return { fist: 0 }; return u.ok && t - t0 > 350 ? { n: s === 'R' ? [u.n] : [null, u.n] } : { fist: u.k };
  }
  // a number held still long enough to be a choice. returns {n, k}: k = how far along (0..1)
  held(pl, ok) { const h = this.hands(pl)[0], t = clk(); if (!h || h.sure < .6 || !ok(h.n)) { this.hd = null; return null } if (!this.hd || this.hd.n !== h.n || this.hd.pl !== pl) this.hd = { n: h.n, pl, t }; return { n: h.n, k: Math.min(1, (t - this.hd.t) / 1000 / CFG.holdPick) } }
  // the player's own picture, mirrored, with what the camera understood drawn on top
  draw() {
    const g = this.g, v = this.video, W = this.view.width, H = this.view.height; g.save(); g.translate(W, 0); g.scale(-1, 1); if (v && v.videoWidth) { const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; this.ox = (W - w) / 2; this.oy = (H - h) / 2; this.vw = w; this.vh = h; g.drawImage(v, this.ox, this.oy, w, h) } else { g.fillStyle = '#22382e'; g.fillRect(0, 0, W, H); this.ox = this.oy = 0; this.vw = W; this.vh = H }
    const C = ['#ffd23c', '#7fd6ff'], X = p => this.ox + p.x * this.vw, Y = p => this.oy + p.y * this.vh; if (this.players > 1) { g.fillStyle = '#fffbea'; g.fillRect(W / 2 - 1.5, 0, 3, H) }
    for (const h of this.now) { g.strokeStyle = C[h.pl]; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (const [a, b] of LINKS) { g.moveTo(X(h.p[a]), Y(h.p[a])); g.lineTo(X(h.p[b]), Y(h.p[b])) } g.stroke(); g.fillStyle = '#fff'; for (const p of h.p) { g.beginPath(); g.arc(X(p), Y(p), 4.4, 0, 7); g.fill() } } g.restore();
    if (!this.hide) for (const h of this.now) { const x = W - X({ x: 1 - h.cx }), y = Math.max(66, this.oy + Math.min(...h.p.map(p => p.y)) * this.vh - 12); g.font = '400 84px "Patrick Hand",sans-serif'; g.textAlign = 'center'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#1b2a66'; g.strokeText(h.n, x, y); g.fillStyle = C[h.pl]; g.fillText(h.n, x, y) }
  }
}
