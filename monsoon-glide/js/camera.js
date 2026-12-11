// Webcam steering for computers, with your hands only (your body can stay still).
// MediaPipe Pose runs on this computer (the same vendored copy Leg Day Express uses); no video leaves it.
//  - two hands: hold an invisible steering wheel. Tip it to turn, raise both hands to climb, lower them to dive.
//  - one hand: it works like a joystick from where it started.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;

// fetch the tracker files early (while you're on the menu) so the camera starts fast
let preloaded = false;
export function preloadTracker() {
  if (preloaded) return; preloaded = true;
  for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'pose_landmarker_lite.task']) fetch(base + f).catch(() => {});
}

export function makeCamera() {
  const st = { on: false, lastSeen: 0, cal: null, bank: 0, pitch: 0, hands: 0, err: '', invert: false, lean: 0, rise: 0 };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function analyse(p, t) {
    const L = i => p[i];
    const vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].y > 0.01 && p[i].y < 0.99 && p[i].x > 0.01 && p[i].x < 0.99;
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    // hands only: the wrists (15 = your left, 16 = your right; mirror view)
    const hL = vis(15), hR = vis(16);
    st.hands = (hL ? 1 : 0) + (hR ? 1 : 0);
    if (!st.hands) return;
    st.lastSeen = t;
    // a size to measure against: shoulder width when the shoulders are in view, else a guess from the picture
    const shW = vis(11) && vis(12) ? Math.max(0.05, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y)) : 0.3;
    if (st.hands === 2) {
      const mid = { x: (L(15).x + L(16).x) / 2, y: (L(15).y + L(16).y) / 2 };
      if (!st.cal || st.cal.n !== 2) st.cal = { n: 2, y: mid.y, x: mid.x, w: shW };
      // steering wheel: the line between your hands. Right hand lower = turn right.
      const ang = Math.atan2(L(16).y - L(15).y, Math.max(0.02, Math.abs(L(15).x - L(16).x) * ar));
      st.lean += (ang / 0.5 - st.lean) * 0.5;
      // both hands higher than where you started = climb, lower = dive
      st.rise += ((st.cal.y - mid.y) / st.cal.w - st.rise) * 0.5;
    } else {
      // one hand: it works like a joystick from where it started
      const h = hL ? L(15) : L(16);
      if (!st.cal || st.cal.n !== 1) st.cal = { n: 1, y: h.y, x: h.x, w: shW };
      st.lean += (((1 - h.x) - (1 - st.cal.x)) * ar / st.cal.w / 0.6 - st.lean) * 0.5;
      st.rise += ((st.cal.y - h.y) / st.cal.w - st.rise) * 0.5;
    }
    st.bank = clamp(dz(st.lean, 0.1), -1, 1);
    st.pitch = clamp(dz(st.rise / 0.45, 0.12), -1, 1);
  }

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      pg.strokeStyle = '#6fe3d4'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [15, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      // where "level" is: a faint line at the starting hand height
      if (st.cal) { pg.strokeStyle = 'rgba(255,255,255,.35)'; pg.lineWidth = 1; pg.setLineDash([4, 4]); pg.beginPath(); pg.moveTo(0, st.cal.y * h); pg.lineTo(w, st.cal.y * h); pg.stroke(); pg.setLineDash([]) }
    }
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker) { draw(); return } // show the live picture while the tracker loads
    if (!video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now();
    try {
      const r = landmarker.detectForVideo(video, t);
      lm = r.landmarks && r.landmarks[0] || null;
      if (lm) analyse(lm, t);
    } catch (e) { st.err = String(e) }
    draw();
  }

  return {
    st, preview,
    async start(onStatus = () => {}) {
      if (running) return true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera');
      onStatus('Asking for the camera…');
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play();
      running = true; loop();
      const t0 = now(), tick = setInterval(() => onStatus(`Loading hand tracking… ${Math.round((now() - t0) / 1000)} s (only slow the first time)`), 1000);
      onStatus('Loading hand tracking…');
      try {
        const load = (async () => {
          const { FilesetResolver, PoseLandmarker } = await import(base + 'vision_bundle.mjs');
          const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
          const opts = d => ({ baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
          try { return await PoseLandmarker.createFromOptions(fs, opts('GPU')) } catch (e) { return await PoseLandmarker.createFromOptions(fs, opts('CPU')) }
        })();
        landmarker = await Promise.race([load, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('slow'), { name: 'Timeout' })), 60000))]);
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true;
      return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; lm = null },
    live() { return st.on && now() - st.lastSeen < 800 && st.hands > 0 },
    // where you sit right now becomes level flight
    recenter() { st.cal = null; st.lean = 0; st.rise = 0 },
    read() {
      if (!this.live()) return { bank: 0, pitch: 0 };
      return { bank: st.bank, pitch: st.invert ? -st.pitch : st.pitch };
    },
    // testing: feed landmarks with a timestamp
    feed(p, t = now()) { lm = p; analyse(p, t) },
  };
}
