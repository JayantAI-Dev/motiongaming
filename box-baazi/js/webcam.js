// Camera play: no phone needed. Stand in front of the camera (laptop webcam, or a phone propped up) and play
// with empty hands. MediaPipe Pose runs on this device (engine and body model shared with Leg Day Express); no video leaves it.
//  - batting: a fast swing of your hands hits; swing across to aim, finish high for a big hit
//  - bowling: hold a hand up and move it to place the ring, then swing your arm over to bowl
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

// one player's arms: swing detection (bat or bowl) and pointing (where the bowling ring goes)
function makeArms(onSwing) {
  const px = oneEuro(1.2, 2), py = oneEuro(1.2, 2);
  const s = { seen: 0, prev: null, inSw: false, peak: 0, t0: 0, cool: 0, vx: 0, vy: 0, over: 0, point: null, hands: false };
  s.feed = (p, w, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > 0.45;
    if (!vis(11) || !vis(12)) return;
    s.seen = t;
    const shW = Math.max(0.03, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y));
    const shY = (p[11].y + p[12].y) / 2, mid = (p[11].x + p[12].x) / 2 * ar;
    // x is mirrored so moving your hand to your right moves things right on the screen
    const W = k => vis(k) ? { x: -(p[k].x * ar - mid) / shW, y: (shY - p[k].y) / shW } : null;
    const cur = { R: W(16), L: W(15), t };
    s.hands = !!(cur.R && cur.L && Math.hypot(cur.R.x - cur.L.x, cur.R.y - cur.L.y) < 0.75); if (s.hands) s.handsT = t;
    // a hand raised high and held still points: it moves the bowling ring
    const up = [cur.R, cur.L].filter(Boolean).sort((a, b) => b.y - a.y)[0];
    if (up && up.y > 0.25 && !s.inSw) s.point = { x: px.f(clamp(up.x / 1.6, -1, 1), t), y: py.f(clamp((up.y - 0.25) / 1.4, 0, 1), t), t };
    if (up && up.y > 0.9) s.over = t; // arm went over the head
    let sp = 0, vx = 0, vy = 0;
    if (s.prev) {
      const dt = Math.max(0.016, (t - s.prev.t) / 1000);
      for (const k of ['R', 'L']) if (cur[k] && s.prev[k]) {
        const dx = (cur[k].x - s.prev[k].x) / dt, dy = (cur[k].y - s.prev[k].y) / dt, v = Math.hypot(dx, dy);
        if (v > sp) { sp = v; vx = dx; vy = dy }
      }
    }
    s.prev = cur;
    if (t >= s.cool) {
      if (!s.inSw) { if (sp > 7) { s.inSw = true; s.peak = sp; s.t0 = t; s.vx = vx; s.vy = vy; s.handsSw = s.hands || s.handsT > t - 300 } }
      else {
        if (sp > s.peak) { s.peak = sp; s.vx = vx; s.vy = vy }
        if (sp < s.peak * 0.6 || t - s.t0 > 170) {
          s.inSw = false; s.cool = t + 420;
          const pw = clamp((s.peak - 7) / 11, 0, 1);
          // sideways part of the swing = where the shot goes; upward finish = lofted
          onSwing({ hands: s.handsSw, power: pw, aim: clamp(s.vx / (s.peak + 1e-6) * 1.4, -1, 1), loft: clamp(0.4 + s.vy / (s.peak + 1e-6), 0, 1), over: t - s.over < 700, at: t });
        }
      }
    }
  };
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
    get hands() { return arms.hands },
    // testing: feed landmarks
    feed(p, w, t = now(), ar = 4 / 3) { arms.feed(p, w, t, ar) },
  };
}
