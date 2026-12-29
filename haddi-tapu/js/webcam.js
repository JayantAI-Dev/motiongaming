// Camera play: stand in front of a webcam and hold an invisible camera.
// MediaPipe Pose runs on this device (engine and body model shared with Leg Day Express); no video leaves it.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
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

// Hands up at your face, as if holding a camera, raises the camera. Move them (or lean) to aim. Hold still and the ring closes:
// push both hands forward a little or simply wait, and it takes the picture. Hands down and a walk on the spot walks you forward; lean to turn.
function makeShooter() {
  const fx = oneEuro(1.1, 1.6), fy = oneEuro(1.1, 1.6), fl = oneEuro(1, 1.4), fb = oneEuro(2.2, 1), s = { seen: 0, up: false, x: 0, y: 0, lean: 0, walk: 0, sw: 0 }; let c = null, mid = null, base = null, last = 0, sign = 0, amp = 0, stepT = 0, hi = 0, lo = 0;
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12) || !vis(0)) return; s.seen = t; const sw = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (sw - s.sw) * .06 : sw; const W = s.sw, sy = (p[11].y + p[12].y) / 2, sx = (p[11].x + p[12].x) / 2 * ar, L = vis(15), R = vis(16), face = i => Math.hypot((p[i].x - p[0].x) * ar, p[i].y - p[0].y) / W < (s.up ? 1.15 : .85) && (sy - p[i].y) / W > (s.up ? -.05 : .12);
    const up = (L && face(15)) || (R && face(16)); if (up !== s.up) { hi = hi || t; if (t - hi > 160) { s.up = up; hi = 0; c = null } } else hi = 0; if (mid == null) mid = sx; mid += (sx - mid) * .003; const l = fl.f(-(sx - mid) / W * 1.6 + (p[12].y - p[11].y) / W * 1.2, t); s.lean = Math.abs(l) < .16 ? 0 : clamp((Math.abs(l) - .16) * 1.6, 0, 1) * Math.sign(l);
    const hx = ((L ? p[15].x : p[16].x) + (R ? p[16].x : p[15].x)) / 2 * ar, hy = ((L ? p[15].y : p[16].y) + (R ? p[16].y : p[15].y)) / 2; if (s.up) { const nx = -(hx + sx) / 2 / W, ny = hy / W; if (!c) c = [nx, ny]; const ax = fx.f(nx - c[0], t), ay = fy.f(c[1] - ny, t); s.x = Math.abs(ax) < .07 ? 0 : clamp((Math.abs(ax) - .07) * 2.2, 0, 1) * Math.sign(ax); s.y = Math.abs(ay) < .07 ? 0 : clamp((Math.abs(ay) - .07) * 2.2, 0, 1) * Math.sign(ay) } else { s.x = s.y = 0 }
    // a walk on the spot: the shoulders rise and fall
    const b = fb.f(sy / W, t); if (base == null) base = b; base += (b - base) * .04; const e = b - base, sg = e > .012 ? 1 : e < -.012 ? -1 : 0; if (sg && sg !== sign) { sign = sg; if (t - last < 900) stepT = t; last = t } s.walk = !s.up && t - stepT < 750 ? 1 : 0;
  };
  return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeShooter();
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#ffae2b' : '#b9a7ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) for (const q of [15, 16]) if ((lm[q].visibility ?? 1) > .45) { pg.fillStyle = hand.up ? '#ffae2b' : '#fff'; pg.beginPath(); pg.arc(lm[q].x * w, lm[q].y * h, hand.up ? 13 : 9, 0, 7); pg.fill() }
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
      if (list[0]) hand.feed(list[0].p, t, ar);
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview, hand,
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('pm-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('pm-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('pm-camdel', 'GPU') } catch (e) { } return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true; return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; poses = [] },
    // is this player in view right now?
    live() { return st.on && now() - hand.seen < 600 },
    // testing: feed landmarks
    feed(p, t = now(), ar = 4 / 3) { st.on = true; hand.feed(p, t, ar) },
  };
}
