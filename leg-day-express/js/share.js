// A picture card of today's steps that can be shared to WhatsApp and other apps.
const URL_ = 'https://jayantai-dev.github.io/motiongaming/leg-day-express/';
const fmt = n => Math.round(n).toLocaleString('en-IN');

export function drawCard(d) {
  // d: {name, steps, goal, km, kcal, streak, badges: [icon], run: {steps, dist} | null}
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#0b1a24'); bg.addColorStop(0.55, '#0f2b33'); bg.addColorStop(1, '#123d3a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // soft road stripes in the background
  g.save(); g.globalAlpha = 0.06; g.fillStyle = '#ffffff';
  for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(W * 0.5 - 8 - i * 4, 760 + i * 70); g.lineTo(W * 0.5 + 8 + i * 4, 760 + i * 70); g.lineTo(W * 0.5 + 10 + i * 5, 800 + i * 70); g.lineTo(W * 0.5 - 10 - i * 5, 800 + i * 70); g.fill() }
  g.restore();
  const font = (w, s) => `${w} ${s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#7cf0a8'; g.font = font(800, 34); g.fillText('LEG DAY EXPRESS', W / 2, 110);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = font(500, 38);
  const day = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  g.fillText(`${d.name ? d.name + ' · ' : ''}${day}`, W / 2, 168);
  // ring
  const cx = W / 2, cy = 520, r = 270, p = Math.max(0, Math.min(1, d.steps / d.goal)), done = d.steps >= d.goal;
  g.lineCap = 'round'; g.lineWidth = 46;
  g.strokeStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  if (p > 0) {
    const rg = g.createLinearGradient(cx - r, cy, cx + r, cy); rg.addColorStop(0, '#3cc9a0'); rg.addColorStop(1, done ? '#ffd23f' : '#9ff7c2');
    g.strokeStyle = rg; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, p)); g.stroke();
  }
  let fs = 150; g.font = font(900, fs); while (g.measureText(fmt(d.steps)).width > (r - 60) * 2 && fs > 60) { fs -= 6; g.font = font(900, fs) }
  g.fillStyle = '#ffffff'; g.fillText(fmt(d.steps), cx, cy + 30);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = font(600, 40); g.fillText(`of ${fmt(d.goal)} steps`, cx, cy + 100);
  // headline
  g.font = font(800, 56); g.fillStyle = done ? '#ffd23f' : '#ffffff';
  g.fillText(done ? 'Daily goal smashed! 🏆' : `${Math.round(p * 100)}% of my daily goal`, W / 2, 900);
  // stats
  const stats = [[d.km.toFixed(1), 'km'], [fmt(d.kcal), 'kcal'], [String(d.streak), 'day streak']];
  stats.forEach(([v, l], i) => {
    const x = W / 2 + (i - 1) * 300, y = 1010;
    g.fillStyle = 'rgba(255,255,255,.07)'; rr(g, x - 130, y - 70, 260, 150, 28); g.fill();
    g.fillStyle = '#ffffff'; g.font = font(800, 60); g.fillText(v, x, y + 10);
    g.fillStyle = 'rgba(255,255,255,.65)'; g.font = font(600, 30); g.fillText(l, x, y + 55);
  });
  if (d.badges && d.badges.length) { g.font = font(400, 54); g.fillText(d.badges.slice(-8).join(' '), W / 2, 1180) }
  g.fillStyle = 'rgba(255,255,255,.6)'; g.font = font(600, 30); g.fillText('Run on the spot to play', W / 2, 1262);
  g.fillStyle = 'rgba(255,255,255,.45)'; g.font = font(500, 27); g.fillText(URL_.replace('https://', ''), W / 2, 1302);
  return c;
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }

export function shareText(d) {
  return d.steps >= d.goal
    ? `I hit my ${fmt(d.goal)}-step goal today: ${fmt(d.steps)} steps on Leg Day Express 🏃‍♂️🏆 Can you beat it? ${URL_}`
    : `${fmt(d.steps)} steps today on Leg Day Express 🏃 (${Math.round(d.steps / d.goal * 100)}% of my ${fmt(d.goal)} goal). Run with me: ${URL_}`;
}

// Opens the phone's share sheet with the picture (WhatsApp, Instagram, …). Where that is not possible,
// it saves the picture and opens WhatsApp with the text. Returns 'shared' | 'cancelled' | 'fallback'.
export async function shareCard(d) {
  const canvas = drawCard(d), text = shareText(d);
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const file = blob && typeof File === 'function' ? new File([blob], 'leg-day-express-steps.png', { type: 'image/png' }) : null;
  try {
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text, title: 'Leg Day Express' }); return 'shared' }
  } catch (e) { if (e && e.name === 'AbortError') return 'cancelled' }
  if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'leg-day-express-steps.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  return 'fallback';
}
