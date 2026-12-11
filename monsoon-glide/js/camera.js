// Webcam steering for computers with one palm, flown like a little plane.
// MediaPipe Hand Landmarker runs on this computer (engine shared with Leg Day Express, hand model in ../vendor); no video leaves it.
//  - hold your palm flat: the glider flies level
//  - roll your wrist right or left: the glider banks and turns that way
//  - bend your wrist so the fingers point up or down: the glider climbs or dives
// Moving the whole hand around does nothing; only how the wrist turns it.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;
const handModel = new URL('../vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

// fetch the tracker files early (while you're on the menu) so the camera starts fast
let preloaded = false, modelP = null, modelPct = 0;
// the hand model is downloaded once, by us, so we can show progress and hand it over from memory
function getModel() {
  if (modelP) return modelP;
  modelP = (async () => {
    const r = await fetch(handModel); if (!r.ok) throw new Error('hand model ' + r.status);
    const total = +r.headers.get('content-length') || 0, enc = r.headers.get('content-encoding');
    if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; modelPct = total && !enc ? got / total : Math.min(0.99, got / 7.8e6) }
    const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length }
    modelPct = 1; return out;
  })();
  modelP.catch(() => { modelP = null });
  return modelP;
}
export function preloadTracker() {
  if (preloaded) return; preloaded = true;
  for (const f of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm']) fetch(base + f).catch(() => {});
  getModel().catch(() => {});
}

// One-euro filter: smooths hard when the hand is still (no jitter), barely at all when it moves fast (no lag)
function oneEuro(minCut = 1.2, beta = 2.5, dCut = 1.0) {
  let x = null, dx = 0, lt = 0;
  const a = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
  return {
    f(v, t) {
      if (x == null) { x = v; lt = t; return v }
      const dt = Math.max(1e-3, (t - lt) / 1000); lt = t;
      const ad = a(dCut, dt); dx += ((v - x) / dt - dx) * ad;
      x += (v - x) * a(minCut + beta * Math.abs(dx), dt);
      return x;
    },
    reset() { x = null; dx = 0 },
  };
}
// gentle near the middle for fine control, full strength at the ends
const curve = v => Math.sign(v) * (0.45 * Math.abs(v) + 0.55 * v * v);

export function makeCamera() {
  const fRoll = oneEuro(), fPit = oneEuro();
  const st = { on: false, lastSeen: 0, cal: null, bank: 0, pitch: 0, hands: 0, err: '', invert: false, lean: 0, rise: 0 };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  // angle of a line on screen as you see it (mirror view), folded so a line and its reverse read the same
  const lineAng = (a, b, ar) => { let g = Math.atan2(b.y - a.y, -(b.x - a.x) * ar); if (g > Math.PI / 2) g -= Math.PI; if (g < -Math.PI / 2) g += Math.PI; return g };
  const wrap = g => { while (g > Math.PI / 2) g -= Math.PI; while (g < -Math.PI / 2) g += Math.PI; return g };

  // 3D helpers (hand "world" points are in metres, y down; x is flipped so +x is the player's right)
  const V = q => ({ x: -q.x, y: q.y, z: q.z });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const nrm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l } };
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
  const asin = v => Math.asin(clamp(v, -1, 1));

  // p: 21 hand points on the picture, w: the same points in 3D (0 wrist, 5 index knuckle, 9 middle knuckle, 17 little-finger knuckle)
  // Only the wrist steers: how the hand is turned, not where it is.
  //  - roll the wrist (one side of the hand down): bank that way
  //  - bend the wrist (fingers up or down): climb or dive
  function analyse(p, t, w) {
    st.hands = 1; st.lastSeen = t;
    let roll, pit;
    if (w && w.length >= 18) {
      const f = nrm(sub(V(w[9]), V(w[0])));      // wrist to fingers
      const sd = nrm(sub(V(w[17]), V(w[5])));    // across the knuckles
      let n = nrm(cross(f, sd));                 // out of the palm
      // palm facing the camera (like a wave) or held flat (like a plane)? decided when you start
      if (!st.cal) st.cal = { sgn: Math.abs(n.y) > 0.3 ? Math.sign(n.y) : Math.sign(n.z) || 1, face: Math.abs(n.z) > 0.7 };
      n = { x: n.x * st.cal.sgn, y: n.y * st.cal.sgn, z: n.z * st.cal.sgn };
      if (st.cal.face) {
        roll = Math.atan2(f.x, -f.y);             // turn the hand like a clock hand: clockwise = right
        pit = asin(f.z);                          // fingers tipping toward you = climb, toward the screen = dive
      } else {
        roll = asin(-n.x);                        // palm normal swings left when the right side dips
        pit = asin(-f.y);                         // fingers pointing up = climb
      }
    } else {
      // no 3D: the tilt of the hand on the picture, and the wrist bend from how the fingers sit above the wrist
      const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
      roll = Math.atan2(p[17].y - p[5].y, Math.abs(p[17].x - p[5].x) * ar + 1e-3) * Math.sign(p[5].x - p[17].x || 1);
      pit = asin((p[0].y - p[9].y) / (Math.hypot((p[9].x - p[0].x) * ar, p[9].y - p[0].y) || 1));
      if (!st.cal) st.cal = { sgn: 1 };
    }
    if (st.cal.roll == null) { st.cal.roll = roll; st.cal.pit = pit }
    const d = Math.atan2(Math.sin(roll - st.cal.roll), Math.cos(roll - st.cal.roll)); // the shortest turn, so pointing the fingers down doesn't jump
    st.lean = fRoll.f(d / 0.45, t);                 // about 25 degrees of wrist roll = full turn
    st.rise = fPit.f((pit - st.cal.pit) / 0.4, t);  // about 23 degrees of wrist bend = full climb or dive
    // while you hold roughly level, "level" slowly follows your hand, so a tired wrist doesn't leave the glider turning
    if (Math.abs(st.lean) < 0.12) st.cal.roll += Math.atan2(Math.sin(roll - st.cal.roll), Math.cos(roll - st.cal.roll)) * 0.01;
    if (Math.abs(st.rise) < 0.12) st.cal.pit += (pit - st.cal.pit) * 0.01;
    st.bank = clamp(curve(clamp(dz(st.lean, 0.08), -1, 1)), -1, 1);
    st.pitch = clamp(curve(clamp(dz(st.rise, 0.1), -1, 1)), -1, 1);
    st.held = { bank: st.bank, pitch: st.pitch, t };
  }

  function draw() {
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    if (lm) {
      pg.strokeStyle = '#6fe3d4'; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]]) {
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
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
      if (lm) analyse(lm, t, r.worldLandmarks && r.worldLandmarks[0]); else st.hands = 0;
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
      let stage = 'Loading hand tracking (1/3)';
      const t0 = now(), tick = setInterval(() => onStatus(stage.startsWith('Downloading') ? `${stage}… ${Math.round(modelPct * 100)}%` : `${stage}… ${Math.round((now() - t0) / 1000)} s`), 500);
      onStatus(stage + '…');
      const wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(why), { name: 'Timeout' })), ms))]);
      try {
        const load = (async () => {
          const { FilesetResolver, HandLandmarker } = await import(base + 'vision_bundle.mjs');
          stage = 'Loading hand tracking (1/3)';
          const fs = await FilesetResolver.forVisionTasks(base + 'wasm');
          stage = 'Downloading the hand model (2/3)';
          const model = await getModel();
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting hand tracking (3/3)';
          // the graphics-card tracker is fastest, but on some computers it never starts: give it 8 s, then use the processor
          // and remember which one worked on this computer, so next time it goes straight there
          const cpu = async () => { stage = 'Starting hand tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await HandLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('mg-camdel', 'CPU') } catch (e) {} return l };
          if (localStorage.getItem('mg-camdel') === 'CPU') return await cpu();
          try { const l = await wait(HandLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('mg-camdel', 'GPU') } catch (e) {} return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true;
      return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video = null; lm = null },
    live() { return st.on && now() - st.lastSeen < 800 && st.hands > 0 },
    // where you sit right now becomes level flight
    recenter() { st.cal = null; st.lean = 0; st.rise = 0; fRoll.reset(); fPit.reset() },
    read() {
      // a dropped frame or two shouldn't jerk the glider: hold the last steering, then ease it out
      const h = st.held, age = h ? now() - h.t : 1e9;
      if (!st.on || age > 900) return { bank: 0, pitch: 0 };
      const k = age < 250 ? 1 : Math.max(0, 1 - (age - 250) / 650);
      return { bank: h.bank * k, pitch: (st.invert ? -h.pitch : h.pitch) * k };
    },
    // testing: feed landmarks with a timestamp
    feed(p, t = now(), w) { lm = p; analyse(p, t, w) },
  };
}
