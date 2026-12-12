// Webcam play: stand in front of the computer's camera and swing your arm like a racket. Up to two people.
// MediaPipe Pose runs on this computer (engine and body model shared with Leg Day Express); no video leaves it.
//  - your forearm sets the racket in the game, so your player holds it the way you hold your arm
//  - a fast swing of either hand hits the ball; a faster swing hits harder, a slow push lobs
//  - two people: whoever stands on the right of the picture (as you see yourselves) is Player 1
import * as THREE from 'three';
import { racketQuat } from './player.js?v=4';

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

// one person's arm: racket direction and swing detection
function makeArm(slot, onSwing) {
  const fx = oneEuro(), fz = oneEuro(0.5, 0.6);
  const s = { slot, seen: 0, body: { x: 0, z: 0 }, cal: null, fx, fz, frozen: 0, q: new THREE.Quaternion(), top: new THREE.Vector3(0.3, 0.5, -0.8).normalize(), hand: 'R', prev: null, inSw: false, peak: 0, t0: 0, cool: 0, cx: 0.5 };
  const top = new THREE.Vector3(), nrm = new THREE.Vector3();
  // p: 33 picture points (x,y 0..1, not mirrored), w: same points in metres around the hips (y down)
  s.feed = (p, w, t, ar) => {
    const vis = i => (p[i].visibility ?? 1) > 0.45;
    if (!vis(11) || !vis(12)) return;
    s.seen = t; s.cx = 1 - (p[11].x + p[12].x) / 2;
    const shW = Math.max(0.03, Math.hypot((p[11].x - p[12].x) * ar, p[11].y - p[12].y));
    // where you stand. Sideways: the middle of your hips (or shoulders), which a swing hardly moves.
    // Closer/further: how long your body looks (shoulders to hips), which doesn't change when you turn to swing.
    const hips = vis(23) && vis(24);
    const mx = hips ? 1 - (p[23].x + p[24].x) / 2 : s.cx;
    const size = hips ? Math.hypot(((p[11].x + p[12].x) - (p[23].x + p[24].x)) / 2 * ar, ((p[11].y + p[12].y) - (p[23].y + p[24].y)) / 2) : shW * 1.4;
    // hips and shoulders each get their own starting point, so the hips dropping in and out of view doesn't jump you
    if (!s.cal) s.cal = { w: shW };
    const key = hips ? 'h' : 's';
    if (!s.cal[key]) s.cal[key] = { x: mx, size };
    const c0 = s.cal[key];
    // while you swing, your body twists and leans: hold the position still until the swing is over
    if (!s.inSw && t > s.frozen) {
      const bx = dzn(clamp((mx - c0.x) * ar / s.cal.w / 1.5, -1.3, 1.3), 0.1);
      const bz = dzn(clamp((size / c0.size - 1) / 0.28, -1, 1.2), hips ? 0.18 : 0.35);
      s.body.x = fx.f(bx, t); s.body.z = fz.f(bz, t);
    }
    // speed of each wrist on the picture, in shoulder widths per second
    const cur = { R: vis(16) ? { x: p[16].x * ar, y: p[16].y } : null, L: vis(15) ? { x: p[15].x * ar, y: p[15].y } : null, t };
    let sp = 0, which = s.hand;
    if (s.prev) {
      const dt = Math.max(0.016, (t - s.prev.t) / 1000);
      for (const k of ['R', 'L']) if (cur[k] && s.prev[k]) { const v = Math.hypot(cur[k].x - s.prev[k].x, cur[k].y - s.prev[k].y) / shW / dt; if (v > sp) { sp = v; which = k } }
    }
    s.prev = cur;
    if (t >= s.cool) {
      if (!s.inSw) { if (sp > 5.5) { s.inSw = true; s.peak = sp; s.t0 = t; s.hand = which } }
      else {
        if (sp > s.peak) s.peak = sp;
        if (sp < s.peak * 0.6 || t - s.t0 > 160) { s.inSw = false; s.cool = t + 380; s.frozen = t + 250; onSwing(slot, clamp((s.peak - 5.5) / 12, 0, 1)) }
      }
    }
    // racket: along the forearm of the racket hand, a little raised; your right is +x, up is +y, towards the screen is -z
    const e = s.hand === 'R' ? 14 : 13, wr = s.hand === 'R' ? 16 : 15;
    if (w && w[e] && w[wr] && vis(wr)) {
      top.set(-(w[wr].x - w[e].x), -(w[wr].y - w[e].y), (w[wr].z - w[e].z)).normalize();
      top.y += 0.35; top.normalize();
      s.top.lerp(top, 0.5).normalize();
      nrm.set(s.hand === 'R' ? -0.3 : 0.3, 0, -1);
      racketQuat(s.top, nrm, s.q);
    }
  };
  return s;
}

export function makeWebcam({ onSwing = () => { } } = {}) {
  const st = { on: false, err: '', people: 0, delegate: '' };
  const arms = [makeArm(0, (a, b) => onSwing(a, b)), makeArm(1, (a, b) => onSwing(a, b))];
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
      list.slice(0, 2).forEach((o, i) => arms[i].feed(o.p, o.w, t, ar));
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
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numPoses: 2, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting body tracking (3/3)';
          // the graphics-card tracker is fastest but doesn't start on every computer: 8 s, then the processor; remember what worked
          const cpu = async () => { stage = 'Starting body tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await PoseLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('rc-camdel', 'CPU') } catch (e) { } return l };
          if (localStorage.getItem('rc-camdel') === 'CPU') return await cpu();
          try { const l = await wait(PoseLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('rc-camdel', 'GPU') } catch (e) { } return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true; return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; poses = [] },
    // is this player in view right now?
    live(slot) { return st.on && now() - arms[slot].seen < 600 },
    // where everyone stands now becomes the middle of their side of the court
    recenter() { for (const a of arms) { a.cal = null; a.body.x = a.body.z = 0; a.fx.reset(); a.fz.reset() } },
    // testing: feed one person's landmarks
    feed(slot, p, w, t = now(), ar = 4 / 3) { arms[slot].feed(p, w, t, ar) },
  };
}
