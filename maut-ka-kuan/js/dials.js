// The three drawn instruments: the speed dial, the balance arc, and the strip that shows the wall unrolled ahead of you.
import { STUNTS, cl } from './ride.js?v=1';
import { wrap, TAU } from './well.js?v=1';
const RED = '#d8382a', YEL = '#f2b01e', PAPER = '#f6ead0', DARK = '#1c0c09', NOTE = ['#4fd67c', '#4fb4ff', '#d07cff', '#ffcc3a'];
function fit(c) { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (!w) return null; if (c.width !== w || c.height !== h) { c.width = w; c.height = h } const x = c.x || (c.x = c.getContext('2d')); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h] }
// red: too slow to stick. blue: fast enough to let go of the bar. dark: too many g
export function drawGauge(c, r, R) {
  const f = fit(c); if (!f) return; const [x, w, h] = f, k = w / 230; x.scale(k, k); const cx = 115, cy = 112, rad = 92, A = v => Math.PI + cl(v / 23, 0, 1) * Math.PI, arc = (a, b, col, wd = 14) => { x.strokeStyle = col; x.lineWidth = wd; x.beginPath(); x.arc(cx, cy, rad, A(a), A(b)); x.stroke() }, vg = R.vg / Math.sqrt(r.grip), rd = R.vg * 1.06; x.fillStyle = 'rgba(28,12,9,.72)'; x.beginPath(); x.arc(cx, cy, 107, Math.PI, 0); x.lineTo(222, 128); x.lineTo(8, 128); x.fill();
  arc(0, vg, RED); arc(vg, rd, PAPER); arc(rd, 18.4, '#2f97a3'); arc(18.4, 23, '#6a4a86'); const a = A(r.v), s = Math.sin(a), q = Math.cos(a); x.strokeStyle = PAPER; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx + q * 52, cy + s * 52); x.lineTo(cx + q * 88, cy + s * 88); x.stroke(); x.lineCap = 'butt'; x.fillStyle = r.v < vg && r.p.a > 1.2 ? RED : PAPER; x.font = '40px "Yatra One"'; x.textAlign = 'center'; x.fillText(Math.round(r.v * 3.6), cx, cy - 4); x.font = '700 15px Mukta'; x.fillText('km/h', cx, cy + 11);
}
// the bike on its fingertip: steer against the ball. Name, steps and the money waiting
export function drawBalance(c, r, R) {
  if (!r.st) { if (c.on) { c.on = 0; fit(c) } return } const f = fit(c); if (!f) return; c.on = 1; const [x, w] = f, k = w / 440; x.scale(k, k); const cx = 220, cy = 420, rad = 330, A = t => -Math.PI / 2 + t * .52, bad = Math.abs(r.tip), slow = r.v < R.vg * 1.16;
  x.lineCap = 'round'; x.strokeStyle = 'rgba(28,12,9,.78)'; x.lineWidth = 24; x.beginPath(); x.arc(cx, cy, rad, A(-1), A(1)); x.stroke(); x.strokeStyle = RED; x.lineWidth = 12; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx, cy, rad, Math.min(A(s * .68), A(s)), Math.max(A(s * .68), A(s))); x.stroke() } x.strokeStyle = PAPER; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy - rad - 9); x.lineTo(cx, cy - rad + 9); x.stroke();
  const a = A(cl(r.tip, -1.05, 1.05)); x.fillStyle = bad > .68 ? RED : YEL; x.strokeStyle = DARK; x.lineWidth = 3; x.beginPath(); x.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 15, 0, 7); x.fill(); x.stroke();
  x.textAlign = 'center'; x.lineWidth = 6; x.lineJoin = 'round'; const T = (t, y, s, col) => { x.font = `${s}px "Yatra One"`; x.strokeStyle = 'rgba(28,12,9,.85)'; x.strokeText(t, cx, y); x.fillStyle = col; x.fillText(t, cx, y) }; T(slow ? 'Let go!' : STUNTS[r.st].n, 46, 32, slow ? '#ff8a6a' : PAPER); T('₹' + Math.round(r.pot * R.mult(r)), 138, 30, YEL);
  const n = R.L.max || 5; for (let i = 1; i <= n; i++) { x.fillStyle = i <= r.st ? YEL : 'rgba(246,234,208,.35)'; x.beginPath(); x.arc(cx + (i - (n + 1) / 2) * 17, 60, 5, 0, 7); x.fill() }
}
// one lap of the wall, laid flat: you are at the left, what comes next is to the right
export function drawStrip(c, r, R) {
  const f = fit(c); if (!f) return; const [x, w, h] = f, k = h / 66, W = w / k; x.scale(k, k); const back = .55, X = th => (((wrap(th - r.th) + back + TAU * 2) % TAU) / TAU) * W, Y = y => 62 - cl((y - 1.4) / 7.1, 0, 1) * 58; x.fillStyle = 'rgba(28,12,9,.35)'; x.fillRect(0, 0, W, 66); x.fillStyle = 'rgba(246,234,208,.6)'; x.fillRect(0, Y(5), W, 1.5); x.fillStyle = RED; x.fillRect(0, Y(8), W, 2.5); x.fillStyle = 'rgba(246,234,208,.16)'; for (let i = 1; i < 8; i++) x.fillRect(W * i / 8, 4, 1, 58);
  for (const q of R.haz) { if (q.off) continue; const a = X(q.th), hw = Math.max(4, q.w / TAU * W); x.fillStyle = q.k === 'gap' ? '#000' : q.k === 'oil' ? '#5f86a8' : '#d99a1a'; x.strokeStyle = q.k === 'gap' ? RED : DARK; x.lineWidth = 1.5; const t = Y(q.y + q.h), b = Y(q.y - q.h); x.fillRect(a - hw, t, hw * 2, b - t); x.strokeRect(a - hw, t, hw * 2, b - t) }
  for (const n of R.notes) { if (n.gone) continue; const a = X(n.th), y = Y(n.y); x.fillStyle = NOTE[n.v]; x.fillRect(a - 7, y - 4, 14, 8); x.strokeStyle = DARK; x.lineWidth = 1; x.strokeRect(a - 7, y - 4, 14, 8) }
  for (const q of R.r) { if (q === r) continue; const a = X(q.th), y = Y(q.p.y); x.fillStyle = q.kind === 'car' ? '#e8e0cc' : q.bike ? q.bike[1] : PAPER; x.beginPath(); x.arc(a, y, q.kind === 'car' ? 7 : 5, 0, 7); x.fill(); x.strokeStyle = DARK; x.lineWidth = 2; x.stroke(); if (q.note) { x.fillStyle = NOTE[q.note.v]; x.fillRect(a + 7, y - 4, 12, 8) } }
  const a = X(r.th), y = Y(r.p.y); x.fillStyle = PAPER; x.strokeStyle = DARK; x.lineWidth = 2; x.beginPath(); x.moveTo(a + 11, y); x.lineTo(a - 7, y - 7); x.lineTo(a - 7, y + 7); x.closePath(); x.fill(); x.stroke();
}
