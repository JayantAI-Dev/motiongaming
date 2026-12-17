// Glowing shapes to trace in the air (spiral, wave, star, leaf, ring, crescent moon), and the
// glowing wand trails. Drawn on a 2D canvas over the 3D view.
// Tracing: bring your swarm to the bright start point, then follow the dotted line. The line fills
// in as you go; it can't be failed, but the closer you stay to it the more fully the sleeper wakes.
const TAU = Math.PI * 2;

function resample(pts, n) {
  const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = d[d.length - 1], out = []; let j = 0;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1) * L; while (j < pts.length - 2 && d[j + 1] < t) j++;
    const f = (t - d[j]) / Math.max(1e-6, d[j + 1] - d[j]); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * f, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * f]);
  }
  return out;
}
const SHAPES = {
  spiral() { const p = []; for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * TAU * 2.1, r = 0.08 + t * 0.92; p.push([Math.cos(a) * r, Math.sin(a) * r]) } return p },
  wave() { const p = []; for (let i = 0; i <= 160; i++) { const x = -1 + i / 80; p.push([x, Math.sin(x * Math.PI * 1.5) * 0.5]) } return p },
  star() { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * TAU / 10, r = i % 2 ? 0.42 : 1; p.push([Math.cos(a) * r, Math.sin(a) * r]) } return p },
  leaf() {
    const p = []; // from the stem, up the left edge to the tip, back down the right edge, then the midrib
    for (let i = 0; i <= 60; i++) { const t = i / 60; p.push([-Math.sin(t * Math.PI) * 0.55, -0.85 + t * 1.85]) }
    for (let i = 1; i <= 60; i++) { const t = 1 - i / 60; p.push([Math.sin(t * Math.PI) * 0.55, -0.85 + t * 1.85]) }
    for (let i = 1; i <= 30; i++) p.push([0, -0.85 + i / 30 * 1.6]);
    return p;
  },
  ring() { const p = []; for (let i = 0; i <= 120; i++) { const a = Math.PI / 2 + i / 120 * TAU; p.push([Math.cos(a), Math.sin(a)]) } return p },
  moon() {
    // a crescent: the outer arc of the moon, then the inner arc back (two circles that cross)
    const p = [], c = 0.42, ri = 0.78, x0 = (1 - ri * ri + c * c) / (2 * c), y0 = Math.sqrt(1 - x0 * x0);
    const a0 = Math.atan2(y0, x0), b0 = Math.atan2(y0, x0 - c);
    for (let i = 0; i <= 90; i++) { const a = a0 + i / 90 * (TAU - 2 * a0); p.push([Math.cos(a), Math.sin(a)]) }
    for (let i = 1; i <= 70; i++) { const a = (TAU - b0) - i / 70 * (TAU - 2 * b0); p.push([c + Math.cos(a) * ri, Math.sin(a) * ri]) }
    return p.map(([x, y]) => [x * 0.95 - 0.1, y * 0.95]);
  },
};
export const shapeNames = Object.keys(SHAPES);

export function makeTracer(cv) {
  const g = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const resize = () => { dpr = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px' };
  addEventListener('resize', resize); resize();
  let pts = null, idx = 0, started = false, dev = 0, devN = 0, cx = 0, cy = 0, size = 100, fade = 0, doneT = 0, name = '';
  const trails = new Map(); // player -> [{x,y,t}]
  const api = {
    active: false,
    start(shape, center) {
      name = shape; pts = resample(SHAPES[shape](), 140); idx = 0; started = false; dev = 0; devN = 0; fade = 0; doneT = 0; api.active = true;
      api.setCenter(center);
    },
    setCenter(c) { size = Math.min(W, H) * (W < H ? 0.36 : 0.3); cx = c ? c.x : W / 2; cy = c ? Math.max(size + 20, Math.min(H - size - 20, c.y)) : H * 0.45 },
    stop() { api.active = false; pts = null },
    get progress() { return pts ? idx / (pts.length - 1) : 0 },
    get accuracy() { return devN ? Math.max(0, Math.min(1, 1 - (dev / devN - 0.05) / 0.22)) : 0 },
    get started() { return started },
    // wands: [{x,y (css px), color}] ; returns true when the shape is complete
    update(dt, wands) {
      if (!pts) return false;
      fade = Math.min(1, fade + dt * 1.5);
      if (doneT) { doneT += dt; return doneT > 0.6 }
      const P = i => [cx + pts[i][0] * size, cy - pts[i][1] * size];
      for (const w of wands) {
        if (!started) {
          const [sx, sy] = P(0); if (Math.hypot(w.x - sx, w.y - sy) < size * 0.3) started = true; else continue;
        }
        // move along the line as far as the wand reaches within a short window ahead
        let best = -1, bd = 1e9;
        for (let k = idx; k < Math.min(pts.length, idx + 14); k++) { const [px, py] = P(k), d = Math.hypot(w.x - px, w.y - py) / size; if (d < bd) { bd = d; best = k } }
        if (best > idx && bd < 0.32) {
          for (let k = idx + 1; k <= best; k++) { dev += bd; devN++ }
          idx = best;
        }
      }
      if (idx >= pts.length - 2) { idx = pts.length - 1; doneT = 0.001 }
      return false;
    },
    pushWand(id, x, y, t) { let a = trails.get(id); if (!a) trails.set(id, a = []); a.push({ x, y, t }); while (a.length && t - a[0].t > 0.55) a.shift() },
    dropWand(id) { trails.delete(id) },
    draw(t, colors) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.lineCap = 'round'; g.lineJoin = 'round';
      // wand trails
      g.globalCompositeOperation = 'lighter';
      for (const [id, a] of trails) {
        if (a.length < 2) continue; const c = colors[id] || '#c8ff6a';
        for (let i = 1; i < a.length; i++) {
          const k = 1 - (t - a[i].t) / 0.55; if (k <= 0) continue;
          g.strokeStyle = c; g.globalAlpha = k * 0.22; g.lineWidth = 10 * k + 2; g.beginPath(); g.moveTo(a[i - 1].x, a[i - 1].y); g.lineTo(a[i].x, a[i].y); g.stroke();
          g.globalAlpha = k * 0.7; g.lineWidth = 2.2 * k + 0.6; g.stroke();
        }
      }
      g.globalAlpha = 1;
      if (pts) {
        const P = i => [cx + pts[i][0] * size, cy - pts[i][1] * size];
        const done = doneT ? Math.min(1, doneT / 0.6) : 0;
        // the whole shape, dotted and faint
        g.globalAlpha = fade * (1 - done) * 0.55; g.fillStyle = '#bff8ee';
        for (let i = idx; i < pts.length; i += 2) { const [x, y] = P(i), pulse = 0.6 + 0.4 * Math.sin(t * 3 - i * 0.25); g.beginPath(); g.arc(x, y, 2.2 * pulse + 0.8, 0, TAU); g.fill() }
        // the traced part, bright
        if (idx > 0) {
          g.beginPath(); for (let i = 0; i <= idx; i++) { const [x, y] = P(i); i ? g.lineTo(x, y) : g.moveTo(x, y) }
          g.globalAlpha = fade * (1 - done * 0.4) * 0.28; g.strokeStyle = '#7ff0dc'; g.lineWidth = 18 + done * 20; g.stroke();
          g.globalAlpha = fade * (1 - done * 0.4); g.strokeStyle = '#e8fff8'; g.lineWidth = 3.2; g.stroke();
        }
        // where to go next
        if (!doneT) {
          const k = started ? Math.min(pts.length - 1, idx + 6) : 0, [x, y] = P(k), r = (started ? 9 : 16) + 4 * Math.sin(t * 5);
          const gr = g.createRadialGradient(x, y, 0, x, y, r * 2.6); gr.addColorStop(0, 'rgba(230,255,248,.95)'); gr.addColorStop(0.35, 'rgba(127,240,220,.45)'); gr.addColorStop(1, 'rgba(127,240,220,0)');
          g.globalAlpha = fade; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.6, 0, TAU); g.fill();
          if (!started) { g.globalAlpha = fade * (0.5 + 0.5 * Math.sin(t * 4)); g.strokeStyle = '#e8fff8'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r * 1.8 + (t * 30 % 18), 0, TAU); g.stroke() }
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
    // where the line goes next (for tests and the attract mode)
    ahead(k = 4) { if (!pts) return null; const i = started ? Math.min(pts.length - 1, idx + k) : 0; return { x: cx + pts[i][0] * size, y: cy - pts[i][1] * size } },
    get name() { return name },
    get startPoint() { return pts ? { x: cx + pts[0][0] * size, y: cy - pts[0][1] * size } : null },
  };
  return api;
}
