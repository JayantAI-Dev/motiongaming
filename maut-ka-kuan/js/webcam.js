// Camera play: sit or stand in front of a webcam and ride with empty hands.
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

// riding with empty hands: hold two fists out as if on a handlebar and turn it, or just lean your body.
// One hand up high = grab (and hold on). Both hands up = the stunt goes on for as long as they stay up.
function makeRider() {
  const px = oneEuro(1.4, 1.8), pb = oneEuro(1.6, 2.2), s = { seen: 0, steer: 0, turbo: false, brake: false, up: 0, sw: 0, mid: null, bar: 0, lean: 0, both: false, onGrab: null }; let one = 0, two = 0, held = false;
  s.feed = (p, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .45; if (!vis(11) || !vis(12)) return; const L = vis(15), R = vis(16); s.seen = t; const sw = Math.max(.05, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (sw - s.sw) * .06 : sw; const W = s.sw, sy = (p[11].y + p[12].y) / 2, hi = i => (sy - p[i].y) / W > .55, uL = L && hi(15), uR = R && hi(16);
    // both up within a moment = trick, one alone = turbo
    if (uL && uR) { two = two || t; one = 0; s.turbo = false; if (t - two > 50) s.both = held = true } else { two = 0; s.both = false; if (!uL && !uR) { held = false; one = 0; s.turbo = false } else if (!held) { one = one || t; if (t - one > 90 && !s.turbo) { s.turbo = true; s.onGrab && s.onGrab() } } } s.up = (uL ? 1 : 0) + (uR ? 1 : 0);
    // lean: shoulders against hips if they are in view, otherwise against where you usually sit
    const sx = (p[11].x + p[12].x) / 2 * ar, hv = vis(23) && vis(24), hx = hv ? (p[23].x + p[24].x) / 2 * ar : null; if (s.mid == null) s.mid = sx; s.mid += (sx - s.mid) * .004; const roll = (p[12].y - p[11].y) / W, l = -(sx - (hv ? hx : s.mid)) / W * 1.5 + roll * 1.1; let v = px.f(l, t); s.lean = v;
    let br = 0; if (L && R && !s.up) { const dx = (p[15].x - p[16].x) * ar / W, dy = (p[16].y - p[15].y) / W; if (dx > .25) br = Math.atan2(dy, dx) } s.bar = pb.f(br, t); v = v + s.bar * 1.5; const a = Math.abs(v); s.steer = a < .12 ? 0 : clamp((a - .12) * 1.5, 0, 1) * Math.sign(v);
  };
  return s;
}

export function makeWebcam() {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeRider();
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#5fd6c8' : '#b9a7ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) { const p = [15, 16].filter(q => (lm[q].visibility ?? 1) > .45).map(q => [lm[q].x * w, lm[q].y * h]); if (p.length === 2 && !hand.up) { pg.strokeStyle = '#ff5a1c'; pg.lineWidth = 7; pg.beginPath(); pg.moveTo(...p[0]); pg.lineTo(...p[1]); pg.stroke() } for (const c of p) { pg.fillStyle = hand.turbo || hand.up > 1 ? '#ffe14a' : '#fff'; pg.beginPath(); pg.arc(c[0], c[1], hand.up ? 13 : 9, 0, 7); pg.fill() } }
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('mk-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('mk-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('mk-camdel', 'GPU') } catch (e) { } return l }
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
