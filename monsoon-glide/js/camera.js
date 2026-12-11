// Webcam steering for computers: be the glider.
// MediaPipe Pose runs on this computer (the same vendored copy Leg Day Express uses); no video leaves it.
//  - bank: lean left or right (shoulder tilt + moving sideways). Arms out like wings? Then tip your wings.
//  - pitch: sit or stand taller to climb, lean in or duck down to dive.
// Head and shoulders are enough, so sitting close to a laptop works.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;

export function makeCamera() {
  const st = { on: false, lastSeen: 0, cal: null, bank: 0, pitch: 0, wings: false, err: '', invert: false, lean: 0, rise: 0 };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  function analyse(p, t) {
    const L = i => p[i];
    const vis = i => (p[i].visibility ?? 1) > 0.5 && p[i].y > 0.01 && p[i].y < 1.0 && p[i].x > 0.01 && p[i].x < 0.99;
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    if (!vis(11) || !vis(12)) return;
    const sh = { x: (L(11).x + L(12).x) / 2, y: (L(11).y + L(12).y) / 2 };
    const shW = Math.max(0.03, Math.hypot((L(11).x - L(12).x) * ar, L(11).y - L(12).y));
    st.lastSeen = t;
    if (!st.cal) st.cal = { x: 1 - sh.x, y: sh.y, w: shW };
    const W = st.cal.w; // measure against the size you were when you started, so leaning in doesn't change the scale

    // ---- bank. Arms out like wings (both wrists well out past the shoulders): the wing line steers.
    const wings = vis(15) && vis(16) && Math.abs(L(15).x - L(16).x) * ar > shW * 2.2;
    let lean;
    if (wings) {
      // + when your right hand (image left) is lower
      lean = Math.atan2(L(16).y - L(15).y, Math.abs(L(15).x - L(16).x) * ar) / 0.45;
    } else {
      const tilt = (L(12).y - L(11).y) / shW;           // + when your right shoulder dips
      const off = ((1 - sh.x) - st.cal.x) * ar / W;      // + when you move to your right (mirror view)
      lean = off * 0.9 + tilt * 1.6;
      lean /= 0.8;
    }
    st.wings = wings;
    st.lean += (lean - st.lean) * 0.5;

    // ---- pitch: shoulders higher than where you started = climb, lower = dive
    // leaning in toward the screen also makes you look bigger, which counts as diving too
    const rise = (st.cal.y - sh.y) / W - Math.max(0, shW / W - 1) * 0.8;
    st.rise += (rise - st.rise) * 0.5;

    st.bank = clamp(dz(st.lean, 0.12), -1, 1);
    st.pitch = clamp(dz(st.rise / 0.32, 0.12), -1, 1);
  }

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      pg.strokeStyle = '#6fe3d4'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16]]) {
        if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
      // where "level" is: a faint line at the starting shoulder height
      if (st.cal) { pg.strokeStyle = 'rgba(255,255,255,.35)'; pg.lineWidth = 1; pg.setLineDash([4, 4]); pg.beginPath(); pg.moveTo(0, st.cal.y * h); pg.lineTo(w, st.cal.y * h); pg.stroke(); pg.setLineDash([]) }
    }
    pg.restore();
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker || !video || video.readyState < 2 || video.currentTime === lastT) return;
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
      onStatus('Loading body tracking…');
      const { FilesetResolver, PoseLandmarker } = await import(base + 'vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
      const opts = d => ({ baseOptions: { modelAssetPath: base + 'pose_landmarker_lite.task', delegate: d }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
      try { landmarker = await PoseLandmarker.createFromOptions(fs, opts('GPU')) } catch (e) { landmarker = await PoseLandmarker.createFromOptions(fs, opts('CPU')) }
      st.on = true; running = true; loop();
      return true;
    },
    stop() { running = false; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; lm = null },
    live() { return st.on && now() - st.lastSeen < 800 },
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
