// Camera play: no phone needed. Stand in front of the camera (laptop webcam, or a phone propped up) and play
// with empty hands. MediaPipe Pose runs on this device (engine and body model shared with Leg Day Express); no video leaves it.
//  - batting: hands together, swing left, straight or right and the ball goes there; swing upwards to loft it; step sideways to move
//  - bowling: one raised hand places the ring, the other arm swings over; a faster arm is a faster ball
import { shotOf } from './motion.js?v=4';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dzn = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
// one-euro filter: steady when you stand still, quick when you actually step
function oneEuro(minCut = 0.8, beta = 1.2, dCut = 1.0) {
  let x = null, dx = 0, lt = 0;
  const a = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    f(v, t) { if (x == null) { x = v; lt = t; return v } const dt = Math.max(1e-3, (t - lt) / 1000); lt = t; dx += ((v - x) / dt - dx) * a(dCut, dt); x += (v - x) * a(minCut + beta * Math.abs(dx), dt); return x },
    reset() { x = null; dx = 0 },
  };
}
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;

let modelP = null, modelPct = 0;
function getModel() {
  if (modelP) return modelP;
  modelP = (async () => {
    const r = await fetch(base + 'pose_landmarker_lite.task'); if (!r.ok) throw new Error('body model ' + r.status);
    const total = +r.headers.get('content-length') || 0, enc = r.headers.get('content-encoding');
    if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; modelPct = total && !enc ? got / total : Math.min(0.99, got / 5.8e6) }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
    modelPct = 1; return out;
  })();
  modelP.catch(() => { modelP = null });
  return modelP;
}
let preloaded = false;
export function preloadCamera() {
  if (preloaded) return; preloaded = true;
  for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) fetch(base + f).catch(() => { });
  getModel().catch(() => { });
}

// One player's arms and body. All distances are in shoulder widths, x to the player's own right, y up from the shoulders.
//  batting: hands together, swing. The way the hands travel is the way the ball goes; travelling upwards lofts it.
//  bowling: one raised hand holds the ring still on a spot, the other arm swings over; its speed is the ball's speed.
const HOLD = .3, OVER = .55;
function makeArms(onSwing) {
  const px = oneEuro(1.0, 1.6), py = oneEuro(1.0, 1.6), bx = oneEuro(.8, .8);
  const s = { mode: 'bat', seen: 0, prev: null, sw: null, cool: 0, over: 0, point: null, hand: null, trail: [], hands: false, handsT: 0, live: 0, body: null, home: null };
  s.setMode = m => { if (m === s.mode) return; s.mode = m; s.sw = null; s.prev = null; s.point = null; s.hand = null; s.over = 0; s.trail.length = 0 };
  s.feed = (p, w, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12)) return; s.seen = t;
    const shW = Math.max(.03, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)), shY = (p[11].y + p[12].y) / 2, mid = (p[11].x + p[12].x) / 2 * ar;
    s.size = s.size ? s.size + (shW - s.size) * .1 : shW; const u = Math.max(shW, s.size * .8);   // turning sideways makes the shoulders look narrow
    s.body = bx.f(-mid / s.size, t); if (s.home == null) s.home = s.body; else s.home += (s.body - s.home) * .0025;   // the middle follows slowly, about ten seconds
    const W = k => vis(k) ? { x: -(p[k].x * ar - mid) / u, y: (shY - p[k].y) / u } : null, cur = { R: W(16), L: W(15), t }, a = s.prev, dt = a ? Math.max(.016, (t - a.t) / 1000) : 0;
    const vel = k => a && a[k] && cur[k] ? { x: (cur[k].x - a[k].x) / dt, y: (cur[k].y - a[k].y) / dt } : null, sp = v => v ? Math.hypot(v.x, v.y) : 0;
    s.hands = !!(cur.R && cur.L && Math.hypot(cur.R.x - cur.L.x, cur.R.y - cur.L.y) < .85); if (s.hands) s.handsT = t; s.prev = cur; const vR = vel('R'), vL = vel('L');
    if (s.mode === 'bat') { // both hands move as one; if one is hidden behind the other, use the one that shows
      const v = vR && vL ? { x: (vR.x + vL.x) / 2, y: (vR.y + vL.y) / 2 } : vR || vL; s.live = sp(v); track(v, t, 6.5, 170, () => { const q = s.sw, n = Math.hypot(q.dx, q.dy) || 1, e = shotOf(q.dx / n, q.up / (q.pk || 1)); onSwing({ hands: q.hands || s.handsT > t - 350, power: clamp((q.pk - 6.5) / 10, 0, 1), aim: e.aim, loft: e.loft, at: q.tp }) }); return
    }
    // bowling. The first hand held up and still becomes the pointing hand and stays it until it drops.
    if (s.hand && (!cur[s.hand] || cur[s.hand].y < HOLD - .35)) s.hand = null; if (!s.hand) for (const k of ['R', 'L']) if (cur[k] && cur[k].y > HOLD && sp(vel(k)) < 3.5) { s.still = s.still && s.still.k === k ? s.still : { k, t }; if (t - s.still.t > 220) s.hand = k; break }
    const bowl = s.hand === 'R' ? 'L' : s.hand === 'L' ? 'R' : sp(vR) > sp(vL) ? 'R' : 'L', v = vel(bowl), h = cur[bowl]; s.live = sp(v); if (h && h.y > OVER) s.over = t;
    if (s.hand && !s.sw && s.live < 5) { const h = cur[s.hand]; s.trail.push({ t, x: px.f(clamp(h.x / 1.7, -1, 1), t), y: py.f(clamp((h.y - HOLD) / 1.3, 0, 1), t) }); while (s.trail.length > 40) s.trail.shift(); s.point = s.trail.at(-1) }
    if (!s.sw && (t - s.over > 300 || !v || v.y > Math.hypot(v.x, v.y) * .5)) return;   // taking the arm back and up is not the ball yet
    track(v, t, 6, 200, () => { const q = s.sw; if (t - s.over > 600) return; // the ring stays where it was just before the arm came over
      const o = [...s.trail].reverse().find(e => e.t < q.t0 - 200); onSwing({ over: true, power: clamp((q.pk - 6) / 13, 0, 1), spot: o || s.point, at: q.tp }) });
  };
  // follow one fast movement from start to finish
  function track(v, t, min, ms, done) {
    const m = v ? Math.hypot(v.x, v.y) : 0; if (t < s.cool) return; if (!s.sw) { if (m > min) s.sw = { t0: t, tp: t, pk: m, dx: v.x, dy: v.y, up: v.y, hands: s.hands || s.handsT > t - 300 }; return }
    const q = s.sw; if (v) { q.dx += v.x; q.dy += v.y; if (m > q.pk) { q.pk = m; q.tp = t } if (m > q.pk * .5) q.up = v.y } if (m < q.pk * .6 || t - q.t0 > ms) { done(); s.sw = null; s.cool = t + 200 }
  }
  return s;
}

export function makeWebcam({ onSwing = () => { } } = {}) {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const arms = makeArms(o => onSwing(o));
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#d6ff3d' : '#b9a7ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
    });
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker) { draw(); return }
    if (!video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now(), ar = video.videoWidth / video.videoHeight || 4 / 3;
    try {
      const r = landmarker.detectForVideo(video, t);
      const list = (r.landmarks || []).map((p, i) => ({ p, w: r.worldLandmarks && r.worldLandmarks[i], cx: 1 - (p[11].x + p[12].x) / 2 }));
      // right of the picture (as you see yourselves) = Player 1
      list.sort((a, b) => b.cx - a.cx);
      poses = list.map(o => o.p); st.people = list.length;
      if (list[0]) arms.feed(list[0].p, list[0].w, t, ar);
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview, arms,
    async start(onStatus = () => { }) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      let stage = 'Loading body tracking (1/3)';
      const t0 = now(), tick = setInterval(() => onStatus(stage.startsWith('Downloading') ? `${stage}… ${Math.round(modelPct * 100)}%` : `${stage}… ${Math.round((now() - t0) / 1000)} s`), 500);
      onStatus(stage + '…');
      const wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(why), { name: 'Timeout' })), ms))]);
      try {
        const load = (async () => {
          const { FilesetResolver, PoseLandmarker } = await import(base + 'vision_bundle.mjs');
          const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
          stage = 'Downloading the body model (2/3)';
          const model = await getModel();
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting body tracking (3/3)';
          // the graphics-card tracker is fastest but doesn't start on every computer: 8 s, then the processor; remember what worked
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('bb-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('bb-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('bb-camdel', 'GPU') } catch (e) { } return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true; return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; poses = [] },
    // is this player in view right now?
    live() { return st.on && now() - arms.seen < 600 },
    get point() { return arms.point && now() - arms.point.t < 400 ? arms.point : null },
    // how far the player has stepped from where they stood, in shoulder widths
    get step() { return now() - arms.seen < 500 && arms.home != null ? arms.body - arms.home : 0 },
    get hands() { return arms.hands },
    // testing: feed landmarks
    feed(p, w, t = now(), ar = 4 / 3) { arms.feed(p, w, t, ar) },
  };
}
