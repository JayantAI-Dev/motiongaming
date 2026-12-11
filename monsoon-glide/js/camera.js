// Webcam steering for computers with one palm, flown like a little plane.
// MediaPipe Hand Landmarker runs on this computer (engine shared with Leg Day Express, hand model in ../vendor); no video leaves it.
//  - hold your palm flat: the glider flies level
//  - tilt the palm right or left: the glider banks and turns that way
//  - move the palm up or down: the glider climbs or dives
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

export function makeCamera() {
  const st = { on: false, lastSeen: 0, cal: null, bank: 0, pitch: 0, hands: 0, err: '', invert: false, lean: 0, rise: 0 };
  let video = null, stream = null, landmarker = null, running = false, lastT = -1, lm = null;
  const preview = document.createElement('canvas'); preview.width = 240; preview.height = 180; preview.className = 'camPrev';
  const pg = preview.getContext('2d');

  // angle of a line on screen as you see it (mirror view), folded so a line and its reverse read the same
  const lineAng = (a, b, ar) => { let g = Math.atan2(b.y - a.y, -(b.x - a.x) * ar); if (g > Math.PI / 2) g -= Math.PI; if (g < -Math.PI / 2) g += Math.PI; return g };
  const wrap = g => { while (g > Math.PI / 2) g -= Math.PI; while (g < -Math.PI / 2) g += Math.PI; return g };

  // p: 21 hand points (0 wrist, 5 index knuckle, 9 middle knuckle, 17 little-finger knuckle, 12 middle tip)
  function analyse(p, t) {
    const ar = (video && video.videoWidth / video.videoHeight) || 4 / 3;
    st.hands = 1; st.lastSeen = t;
    const P = i => p[i];
    const cx = (P(0).x + P(5).x + P(9).x + P(17).x) / 4, cy = (P(0).y + P(5).y + P(9).y + P(17).y) / 4;
    const len = (a, b) => Math.hypot((P(b).x - P(a).x) * ar, P(b).y - P(a).y);
    // the palm's long line on screen: wrist to fingers, or across the knuckles if that looks longer (palm pointing at the camera)
    // (with some stickiness, so it doesn't flip back and forth)
    const r = len(0, 9) / Math.max(0.01, len(5, 17));
    const along = !st.cal ? r >= 1 : st.cal.along ? r > 0.7 : r > 1.4;
    const ang = along ? lineAng(P(0), P(9), ar) : lineAng(P(5), P(17), ar);
    const size = Math.max(0.04, len(0, 9));
    if (!st.cal) st.cal = { y: cy, ang, along, w: size };
    else if (st.cal.along !== along) { st.cal.ang = wrap(ang - st.lean * 0.45); st.cal.along = along } // keep the current tilt when the measuring line changes
    // tilt: turning the palm clockwise (right side down) banks right
    st.lean += (wrap(ang - st.cal.ang) / 0.45 - st.lean) * 0.35;
    // height: palm higher than where it started = climb
    st.rise += ((st.cal.y - cy) / st.cal.w - st.rise) * 0.35;
    st.bank = clamp(dz(st.lean, 0.1), -1, 1);
    st.pitch = clamp(dz(st.rise / 0.9, 0.1), -1, 1);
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
      // where "level" is: a faint line at the starting palm height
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
      if (lm) analyse(lm, t); else st.hands = 0;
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
    recenter() { st.cal = null; st.lean = 0; st.rise = 0 },
    read() {
      if (!this.live()) return { bank: 0, pitch: 0 };
      return { bank: st.bank, pitch: st.invert ? -st.pitch : st.pitch };
    },
    // testing: feed landmarks with a timestamp
    feed(p, t = now()) { lm = p; analyse(p, t) },
  };
}
