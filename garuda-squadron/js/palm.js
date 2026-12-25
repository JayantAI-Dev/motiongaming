// Fly with an empty hand in front of the camera. Your right palm is the jet; your other hand works the weapons.
// Grown from Monsoon Glide's camera steering, which found the wrist angles that feel right.
// MediaPipe Hand Landmarker runs on this computer (engine shared with Leg Day Express, hand model with Monsoon Glide); no video leaves it.
//  - hold your palm flat: the jet flies level
//  - roll your wrist right or left: the jet banks and turns that way
//  - bend your wrist so the fingers point up or down: the jet climbs or dives
// Moving the whole hand around does nothing; only how the wrist turns it.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dz = (v, d) => Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d);
const now = () => performance.now();
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href;
const handModel = new URL('../../monsoon-glide/vendor/mediapipe/hand_landmarker.task', import.meta.url).href;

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
  let video = null, stream = null, wake = null, wakeHooked = false, landmarker = null, running = false, lastT = -1, lm = null, lm2 = null;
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
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    // TURN: the tilt of your knuckle line (index knuckle to little-finger knuckle) on the picture, like the wings of
    // a plane. The tracker sees this line very sharply. Tipping the fingers up or down, or lifting the whole hand,
    // leaves it level, so they don't turn the jet. (The tracker's 3D guess of the hand's roll swung by 10 to 25
    // degrees when the fingers tipped, which is what made lifting the hand turn the jet right.)
    const roll = lineAng(p[5], p[17], ar);
    let pit;
    if (w && w.length >= 18) {
      const f = nrm(sub(V(w[9]), V(w[0])));      // wrist to fingers
      const sd = nrm(sub(V(w[17]), V(w[5])));    // across the knuckles
      // palm facing the camera (like a wave) or held flat (like a plane)? decided when you start
      if (!st.cal) { const n = cross(f, sd); st.cal = { face: Math.abs(n.z) > 0.7 } }
      pit = st.cal.face ? asin(f.z) : asin(-f.y); // fingers tipping toward you / fingers pointing up = climb
    } else {
      pit = asin((p[0].y - p[9].y) / (Math.hypot((p[9].x - p[0].x) * ar, p[9].y - p[0].y) || 1));
      if (!st.cal) st.cal = {};
    }
    if (st.cal.roll == null) { st.cal.roll = roll; st.cal.pit = pit }
    const d = wrap(roll - st.cal.roll); // a line has no front or back, so compare within half a turn
    st.lean = fRoll.f(d / 0.45, t);                 // about 25 degrees of wrist roll = full turn
    st.rise = fPit.f((pit - st.cal.pit) / 0.4, t);  // about 23 degrees of wrist bend = full climb or dive
    // while you hold roughly level, "level" slowly follows your hand, so a tired wrist doesn't leave the jet turning
    if (Math.abs(st.lean) < 0.12) st.cal.roll = wrap(st.cal.roll + d * 0.01);
    if (Math.abs(st.rise) < 0.12) st.cal.pit += (pit - st.cal.pit) * 0.01;
    // a clear climb or dive soaks up a little stray roll, so a tired or angled hand doesn't drift sideways
    const gl = Math.max(0, Math.abs(st.lean) - 0.3 * Math.abs(st.rise)) * Math.sign(st.lean);
    st.bank = clamp(curve(clamp(dz(gl, 0.12), -1, 1)), -1, 1);
    st.pitch = clamp(curve(clamp(dz(st.rise, 0.1), -1, 1)), -1, 1);
    st.held = { bank: st.bank, pitch: st.pitch, t };
  }

  const lmA = () => lm;
  function draw() {
    // a phone held upright gives a tall picture (and turning it flips that): shape the preview to match instead of squashing it
    if (video && video.videoWidth) {
      const vw = video.videoWidth, vh = video.videoHeight, pw = vw >= vh ? 240 : Math.round(240 * vw / vh), ph = vw >= vh ? Math.round(240 * vh / vw) : 240;
      if (preview.width !== pw || preview.height !== ph) { preview.width = pw; preview.height = ph }
    }
    const w = preview.width, h = preview.height;
    pg.save(); pg.translate(w, 0); pg.scale(-1, 1);
    if (video && video.readyState >= 2) pg.drawImage(video, 0, 0, w, h); else { pg.fillStyle = '#111'; pg.fillRect(0, 0, w, h) }
    for (const [lm, c] of [[lmA(), '#58e0cf'], [lm2, st.gun ? '#ff4d5e' : '#f2c14e']]) if (lm) {
      pg.strokeStyle = c; pg.lineWidth = 3; pg.lineCap = 'round';
      for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]]) {
        pg.beginPath(); pg.moveTo(lm[a].x * w, lm[a].y * h); pg.lineTo(lm[b].x * w, lm[b].y * h); pg.stroke();
      }
    }
    pg.restore();
  }

  // the hand further to your right flies; the other one is the weapons hand: a fist fires the guns, an open palm asks for a missile
  function hands(L, W, t) {
    const o = L.map((p, i) => ({ p, w: W[i], x: 1 - p[9].x })).sort((a, b) => b.x - a.x); let fly = o[0];
    if (o.length === 1 && t - (st.two || 0) < 1500 && Math.abs(o[0].x - st.wx) < Math.abs(o[0].x - st.fx)) fly = null;
    const wp = o.length > 1 ? o[1] : fly ? null : o[0]; if (o.length > 1) { st.two = t; st.wx = o[1].x; st.fx = o[0].x }
    lm = fly ? fly.p : null; lm2 = wp ? wp.p : null; if (fly) analyse(fly.p, t, fly.w); else st.hands = o.length ? 1 : 0;
    if (wp) { const p = wp.p, d = (a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y); let f = 0; for (const [tip, k] of [[8, 5], [12, 9], [16, 13], [20, 17]]) if (d(tip, 0) < d(k, 0) * 1.25) f++; const was = st.fist; st.fist = f >= 3; st.gun = st.fist; if (st.fist !== was) st.since = t; st.mis = !st.fist && t - st.since > 120 } else { st.gun = st.mis = false }
    st.flick = Math.abs(st.lean) > 2.1 ? Math.sign(st.lean) : 0;
  }

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    if (!landmarker) { draw(); return } // show the live picture while the tracker loads
    if (!video || video.readyState < 2 || video.currentTime === lastT) return;
    lastT = video.currentTime;
    const t = now();
    try {
      const r = landmarker.detectForVideo(video, t); hands(r.landmarks || [], r.worldLandmarks || [], t);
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
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.setAttribute('playsinline', ''); video.srcObject = stream;
      // phones (iPhone especially) only keep a camera picture running while the video is on the page, so keep it there, out of sight
      video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.appendChild(video);
      await video.play();
      // keep the screen awake: steering with a hand means nobody touches it
      const lock = async () => { try { if (navigator.wakeLock && running && document.visibilityState === 'visible') wake = await navigator.wakeLock.request('screen') } catch (e) {} };
      if (!wakeHooked) { wakeHooked = true; document.addEventListener('visibilitychange', lock) } // the phone drops the lock when you switch away
      running = true; loop();
      lock();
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
          const opts = d => ({ baseOptions: { modelAssetBuffer: model, delegate: d }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
          stage = 'Starting hand tracking (3/3)';
          // the graphics-card tracker is fastest, but on some computers it never starts: give it 8 s, then use the processor
          // and remember which one worked on this computer, so next time it goes straight there
          const cpu = async () => { stage = 'Starting hand tracking (3/3, slower mode, can take ~30 s the first time)'; st.delegate = 'CPU'; const l = await HandLandmarker.createFromOptions(fs, opts('CPU')); try { localStorage.setItem('gs-camdel', 'CPU') } catch (e) {} return l };
          if (localStorage.getItem('gs-camdel') === 'CPU') return await cpu();
          try { const l = await wait(HandLandmarker.createFromOptions(fs, opts('GPU')), 8000, 'gpu'); st.delegate = 'GPU'; try { localStorage.setItem('gs-camdel', 'GPU') } catch (e) {} return l }
          catch (e) { console.warn('camera: GPU tracker failed, using CPU', e); return await cpu() }
        })();
        landmarker = await wait(load, 150000, 'slow');
      } finally { clearInterval(tick) }
      if (!running) return false;
      st.on = true;
      return true;
    },
    stop() { running = false; landmarker = null; st.on = false; if (stream) stream.getTracks().forEach(t => t.stop()); if (video) video.remove(); if (wake) wake.release().catch(() => {}); wake = null; stream = null; video = null; lm = null },
    live() { return st.on && now() - st.lastSeen < 800 && st.hands > 0 },
    // where you sit right now becomes level flight
    recenter() { st.cal = null; st.lean = 0; st.rise = 0; fRoll.reset(); fPit.reset() },
    read() {
      // a dropped frame or two shouldn't jerk the jet: hold the last steering, then ease it out
      const h = st.held, age = h ? now() - h.t : 1e9;
      if (!st.on || age > 900) return { bank: 0, pitch: 0 };
      const k = age < 250 ? 1 : Math.max(0, 1 - (age - 250) / 650);
      return { bank: h.bank * k, pitch: (st.invert ? -h.pitch : h.pitch) * k };
    },
    // testing: feed landmarks with a timestamp
    feed(p, t = now(), w) { lm = p; analyse(p, t, w) },
  };
}
