// Camera play: stand in front of a webcam. On foot your whole body plays; in the jeep your two fists hold the wheel.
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

// On foot: walk on the spot to walk, lean to turn, right hand up = use, left hand up = throw, bend your knees = crouch.
// In the jeep: two fists in front of you turn the wheel, both hands up = flare.
function makeBody() {
  const fl = oneEuro(1, 1.4), fb = oneEuro(2.2, 1), fw = oneEuro(1.6, 2.2), s = { seen: 0, lean: 0, walk: 0, run: 0, R: false, L: false, both: false, crouch: false, steer: 0, fists: false, sw: 0 }; let mid = null, base = null, stand = null, last = 0, sign = 0, stepT = -9999, gap = 600, h = {};
  const steady = (k, v, t, ms = 130) => { if (v !== s[k]) { h[k] = h[k] || t; if (t - h[k] > ms) { s[k] = v; h[k] = 0 } } else h[k] = 0 };
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12) || !vis(0)) return; s.seen = t; const sw = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (sw - s.sw) * .06 : sw; const W = s.sw, sy = (p[11].y + p[12].y) / 2, sx = (p[11].x + p[12].x) / 2 * ar, L = vis(15), R = vis(16);
    const l = L && (sy - p[15].y) / W > .45, r = R && (sy - p[16].y) / W > .45; steady('both', l && r, t); steady('R', r && !l, t); steady('L', l && !r, t); if (mid == null) mid = sx; mid += (sx - mid) * .003; const v = fl.f(-(sx - mid) / W * 1.6 + (p[12].y - p[11].y) / W * 1.2, t); s.lean = Math.abs(v) < .16 ? 0 : clamp((Math.abs(v) - .16) * 1.6, 0, 1) * Math.sign(v);
    // the wheel: the line between the fists
    let a = 0; s.fists = false; if (L && R && !l && !r) { const dx = (p[15].x - p[16].x) * ar / W, dy = (p[16].y - p[15].y) / W; if (dx > .25) { a = Math.atan2(dy, dx); s.fists = true } } a = fw.f(s.fists ? a : v * .5, t); s.steer = Math.abs(a) < .08 ? 0 : clamp((Math.abs(a) - .08) * 1.7, 0, 1) * Math.sign(a);
    // bent knees lower the shoulders and keep them low; a walk makes them rise and fall
    const q = sy / W; if (stand == null) stand = q; stand += (q - stand) * (q < stand ? .15 : .0015); steady('crouch', q - stand > (s.crouch ? .24 : .4), t, 200); const b = fb.f(q, t); if (base == null) base = b; base += (b - base) * .05; const e = b - base, sg = e > .012 ? 1 : e < -.012 ? -1 : 0; if (sg && sg !== sign) { sign = sg; if (t - last < 900) { stepT = t; gap += (t - last - gap) * .4 } last = t } s.walk = t - stepT < 750 ? 1 : 0; s.run = s.walk && gap < 230 ? 1 : 0;
  };
  s.reset = () => { mid = base = stand = null }; return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeBody();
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
      if (k === 0) for (const q of [15, 16]) if ((lm[q].visibility ?? 1) > .45) { pg.fillStyle = hand.fists || hand.R || hand.L || hand.both ? '#ff8a2b' : '#fff'; pg.beginPath(); pg.arc(lm[q].x * w, lm[q].y * h, hand.fists ? 13 : 9, 0, 7); pg.fill() }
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('ht-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('ht-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('ht-camdel', 'GPU') } catch (e) { } return l }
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
