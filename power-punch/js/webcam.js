// Camera play: stand in front of a webcam (or a phone propped up) and your own fists are the gloves.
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

// Punches from a body model. A webcam is poor at telling how far a fist has come towards it, so this looks at the
// path instead: a hook swings out to the side first, an uppercut drops first, and a straight does neither. The elbow
// rising to the height of the fist gives a straight away too. Distances are in shoulder widths, so near or far does not matter.
export function makeBoxer(out) {
  const s = { seen: 0, x: 0, base: null }, H = { 1: { h: [], ref: 0 }, [-1]: { h: [], ref: 0 } }; let slip = 0, duck = 0, blk = 0, bt = 0; const fx = oneEuro(1.6, 2), fy = oneEuro(1.6, 2);
  s.feed = (p, w, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > .4; if (!vis(11) || !vis(12)) return; s.seen = t; const wd = Math.max(.04, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y)); s.sw = s.sw ? s.sw + (wd - s.sw) * (wd > s.sw ? .12 : .006) : wd; const U = s.sw, px = i => p[i].x * ar / U, py = i => p[i].y / U, mx = (px(11) + px(12)) / 2, my = (py(11) + py(12)) / 2; let quick = false, hit = null;
    for (const q of [1, -1]) {   // your left wrist is 15, your right 16
      const E = q > 0 ? 13 : 14, W = q > 0 ? 15 : 16, h = H[q]; if (!vis(W)) { h.h.length = 0; continue }
      // in: from your own side towards the middle (0 = middle), up: above the shoulders, el: how far the elbow hangs under the fist
      h.h.push({ t, in: -(px(W) - mx) * q, up: my - py(W), el: py(E) - py(W) }); while (h.h.length > 2 && t - h.h[0].t > 460) h.h.shift(); const c = h.h[h.h.length - 1], o = h.h.find(k => t - k.t <= 140) || h.h[0], dt = (t - o.t) / 1000; if (dt < .055) continue; const vi = (c.in - o.in) / dt, vu = (c.up - o.up) / dt, ve = (o.el - c.el) / dt; if (Math.hypot(vi, vu) > 2.6) quick = true; if (t < h.ref) continue; const low = Math.min(...h.h.map(k => k.up)), out0 = Math.min(...h.h.map(k => k.in));
      let ty = ''; if (out0 < -1.02 && vi > 3.6 && c.in > -.75 && c.up > -.9) ty = 'hook'; else if (low < -.85 && vu > 3.2 && c.up > -.45) ty = 'upper'; else if (low > -.72 && out0 > -.98 && c.in > -.42 && (vi > 3.1 || (ve > 3.4 && vi > .4))) ty = q > 0 ? 'jab' : 'cross';
      if (ty) { const v = Math.hypot(vi, vu); if (!hit || v > hit.v) hit = { ty, q, v } }
    }
    if (hit) { const { ty, q, v } = hit, h = H[q]; h.ref = t + 430; h.h.length = 0; H[-q].ref = Math.max(H[-q].ref, t + 330); if (blk) { blk = 0; out.block(false) } bt = t; out.punch(ty, q, clamp(v / 9, .35, 1)) }
    const nx = vis(0) ? px(0) * .5 + mx * .5 : mx, ny = vis(0) ? py(0) : my; if (!s.base) s.base = [nx, ny]; const X = fx.f(-(nx - s.base[0]), t), Y = fy.f(ny - s.base[1], t); s.x = X; s.y = Y; if (Math.abs(X) < .22 && Math.abs(Y) < .2) { s.base[0] += (nx - s.base[0]) * .012; s.base[1] += (ny - s.base[1]) * .012 } else { s.base[0] += (nx - s.base[0]) * .0025; s.base[1] += (ny - s.base[1]) * .0025 }
    const busy = quick || t - bt < 420, d = busy ? duck : Y > .42 ? 1 : Y < .26 ? 0 : duck; if (d !== duck) { duck = d; d ? out.duck(true) : out.release('duck') } const l = duck ? 0 : busy ? slip : Math.abs(X) > .36 ? Math.sign(X) : Math.abs(X) < .22 ? 0 : slip; if (l !== slip) { slip = l; l ? out.slip(l, true) : out.release('slip') }
    const up = [15, 16].every(i => vis(i) && Math.abs(px(i) - px(0)) < .85 && py(i) - py(0) < .75 && py(i) - py(0) > -.5); if (up && !quick && !slip && !duck) { if (!blk && t - bt > 260) { blk = 1; out.block(true) } } else { if (blk && !(up && quick)) { blk = 0; out.block(false) } if (!up) bt = Math.max(bt, t - 160) }
  };
  s.recentre = () => { s.base = null }; return s;
}

export function makeWebcam(out) {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const hand = makeBoxer(out);
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, poses = [];
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    poses.forEach((lm, k) => {
      pg.strokeStyle = k === 0 ? '#f0a12b' : '#b9a7ff'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.45 || (lm[b].visibility ?? 1) < 0.45) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      if (k === 0) for (const q of [15, 16]) if ((lm[q].visibility ?? 1) > .35) { pg.fillStyle = '#f0a12b'; pg.beginPath(); pg.arc(lm[q].x * w, lm[q].y * h, 13, 0, 7); pg.fill() }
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
      if (list[0]) hand.feed(list[0].p, list[0].w, t, ar);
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
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('pp-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('pp-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('pp-camdel', 'GPU') } catch (e) { } return l }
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
    feed(p, w, t = now(), ar = 4 / 3) { st.on = true; hand.feed(p, w, t, ar) },
  };
}
