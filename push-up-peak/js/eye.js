// The camera that watches your push-ups. Nothing it sees leaves the device.
//   floor: the phone lies on the floor under your face; the front camera sees your face come closer (MediaPipe face finder)
//   side:  a phone or laptop looks at you from the side or the front (MediaPipe body tracker)
import { PushUps, bodyNumber, ArmLength } from './pushup.js?v=1';
const base = new URL('../../leg-day-express/vendor/mediapipe/', import.meta.url).href, faceModel = new URL('../vendor/blaze_face_short_range.tflite', import.meta.url).href;
const now = () => performance.now(), wait = (p, ms, why) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(why)), ms))]); const T = {};
async function bytes(url, size, say) { const r = await fetch(url); if (!r.ok) throw new Error('download ' + r.status); if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer()); const rd = r.body.getReader(), a = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; a.push(value); n += value.length; say(Math.min(.99, n / size)) } const o = new Uint8Array(n); let i = 0; for (const p of a) { o.set(p, i); i += p.length } return o }
// one background worker per kind, kept for the whole visit
function tracker(kind, say) {
  if (T[kind]) return T[kind]; const face = kind === 'floor';
  const go = async () => {
    const got = [0, 0], S = [14.94e6, face ? .23e6 : 5.78e6], show = () => say(`Getting the camera coach ready… ${Math.round((got[0] * S[0] + got[1] * S[1]) / (S[0] + S[1]) * 100)}%`);
    const [wasm, model] = await wait(Promise.all([T.wasm = T.wasm || bytes(base + 'wasm/vision_wasm_internal.wasm', S[0], p => { got[0] = p; show() }), bytes(face ? faceModel : base + 'pose_landmarker_lite.task', S[1], p => { got[1] = p; show() })]), 240000, 'slow download'); say('Starting the camera coach…');
    const cpu = localStorage.getItem('pu-cpu') === '1'; for (const d of cpu ? ['CPU'] : ['GPU', 'CPU']) try { const w = await startWorker(kind, wasm, model, d, d === 'GPU' ? 12000 : 45000); if (d === 'CPU') localStorage.setItem('pu-cpu', '1'); return w } catch (e) { console.info('[eye]', d, String(e && e.message || e)) }
    throw new Error('tracker');
  };
  T[kind] = go(); T[kind].catch(() => { delete T[kind]; delete T.wasm }); return T[kind];
}
export const warm = kind => tracker(kind, () => { }).catch(() => { });
function startWorker(kind, wasm, model, delegate, ms) {
  return new Promise((res, rej) => {
    const w = new Worker(new URL('./eye-worker.js?v=1', import.meta.url)), fail = m => { clearTimeout(k); w.terminate(); rej(new Error(m)) }, k = setTimeout(() => fail('timed out'), ms); w.onerror = e => fail(e.message || 'worker');
    w.onmessage = e => { if (e.data.type === 'error') return fail(e.data.msg); if (e.data.type !== 'ready') return; clearTimeout(k); let cb = null, id = 0; w.onmessage = m => { if (m.data.id === id && cb) { const f = cb; cb = null; f(m.data) } }; w.onerror = () => cb && cb({ err: 'worker' });
      res({ delegate, async see(v, t) { const vw = v.videoWidth, vh = v.videoHeight, q = Math.min(1, (kind === 'floor' ? 320 : 480) / Math.max(vw, vh)), bmp = await createImageBitmap(v, { resizeWidth: Math.round(vw * q), resizeHeight: Math.round(vh * q), resizeQuality: 'low' }); const me = ++id; return await new Promise(r => { cb = r; setTimeout(() => { if (cb === r) { cb = null; r({ err: 'late' }) } }, 6000); w.postMessage({ type: 'frame', bmp, t, id: me }, [bmp]) }) } }) };
    w.postMessage({ type: 'init', kind, base, wasm, model, delegate });
  });
}
// how big the face is, as one number. The eyes are measured too, because the box jumps when the chin leaves the picture
export function faceNumber(f, ar) { const e = Math.hypot((f.k[0].x - f.k[1].x) * ar, f.k[0].y - f.k[1].y), n = Math.hypot((f.k[2].x - (f.k[0].x + f.k[1].x) / 2) * ar, f.k[2].y - (f.k[0].y + f.k[1].y) / 2), w = Math.hypot(f.w * ar, f.h) / 1.414; return Math.log(Math.max(.01, .5 * w + .5 * 2.3 * Math.hypot(e, n * .9))) }

export function makeEye(on = {}) {
  const st = { on: false, kind: 'floor', seen: 0, why: 'wait', fps: 0, d: 0, err: '' }, pu = new PushUps('face', { rep: r => on.rep && on.rep(r) }); let video, stream, tr, run = false, busy = false, last = -1, arm = new ArmLength(), pic = null; const cv = document.createElement('canvas'); cv.width = cv.height = 320; cv.className = 'eyeC'; const g = cv.getContext('2d');
  function take(m, t, ar) {
    if (st.kind === 'floor') { const f = m.faces && m.faces[0]; pic = f; if (f) { st.seen = t; const s = f.w * ar; st.far = Math.exp(faceNumber(f, ar)); st.why = pu.phase === 'up' && s < .10 ? 'far' : 'ok'; pu.feed(faceNumber(f, ar), t) } else { pu.lost(t); if (t - st.seen > 1200) st.why = pu.phase === 'down' ? 'close' : 'face' } }
    else { pic = m.lm; let b = null; if (m.lm) b = bodyNumber(m.lm, ar); if (b && b.plank) { st.seen = t; st.why = 'ok'; pu.feed(arm.feed(b, Math.min(.2, (t - (st.lt || t)) / 1000)), t); st.lt = t } else { pu.lost(t); if (t - st.seen > 900) st.why = m.lm ? b.why : 'body' } }
    st.d = pu.d; on.frame && on.frame(st.d, st);
  }
  function draw() {
    const w = cv.width, h = cv.height, vw = video.videoWidth || 4, vh = video.videoHeight || 3, k = Math.max(w / vw, h / vh), dw = vw * k, dh = vh * k, ox = (w - dw) / 2, oy = (h - dh) / 2; g.save(); g.translate(w, 0); g.scale(-1, 1); if (video.readyState >= 2) g.drawImage(video, ox, oy, dw, dh); const c = st.why === 'ok' ? '#ffc23d' : '#fff8'; g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'round';
    if (st.kind === 'floor') { if (pic && now() - st.seen < 500) { g.beginPath(); g.ellipse(ox + (pic.x + pic.w / 2) * dw, oy + (pic.y + pic.h / 2) * dh, pic.w * dw * .56, pic.h * dh * .68, 0, 0, 7); g.stroke() } }
    else if (pic) for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 25], [24, 26], [25, 27], [26, 28]]) { if ((pic[a].visibility ?? 1) < .45 || (pic[b].visibility ?? 1) < .45) continue; g.beginPath(); g.moveTo(ox + pic[a].x * dw, oy + pic[a].y * dh); g.lineTo(ox + pic[b].x * dw, oy + pic[b].y * dh); g.stroke() } g.restore();
  }
  function loop() { if (!run) return; requestAnimationFrame(loop); if (!video || video.readyState < 2) return; if (cv.isConnected) draw(); if (!tr || busy || video.currentTime === last) return; last = video.currentTime; busy = true; const t = now(), ar = video.videoWidth / video.videoHeight; tr.see(video, t).then(m => { if (!run || m.err) { st.err = m.err || ''; return } st.fps += (1000 / Math.max(1, t - (st.pt || t)) - st.fps) * .1; st.pt = t; take(m, t, ar) }).catch(e => { st.err = String(e) }).finally(() => { busy = false }) }
  let lock = null; const wake = async () => { try { if (run && navigator.wakeLock) lock = await navigator.wakeLock.request('screen') } catch (e) { } }; document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() });
  return {
    st, pu, cv, take,
    async start(kind, say = () => { }) {
      this.stop(); st.kind = kind; st.why = 'wait'; st.seen = 0; pu.setKind(kind === 'floor' ? 'face' : 'side'); arm = new ArmLength(); if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('no camera'); say('Allow the camera…'); const v = kind === 'floor' ? { width: { ideal: 640 }, height: { ideal: 480 } } : { width: { ideal: 960 }, height: { ideal: 720 } };
      stream = await navigator.mediaDevices.getUserMedia({ video: { ...v, facingMode: 'user' }, audio: false }); try { const tk = stream.getVideoTracks()[0], c = tk.getCapabilities ? tk.getCapabilities() : {}; if (c.zoom && c.zoom.min != null) await tk.applyConstraints({ advanced: [{ zoom: c.zoom.min }] }) } catch (e) { }
      video = document.createElement('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play(); run = true; loop(); wake(); try { tr = await tracker(kind, say) } catch (e) { this.stop(); throw e } st.on = run; return run;
    },
    stop() { run = false; st.on = false; tr = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (lock) { lock.release().catch(() => { }); lock = null } },
    live: () => st.on && now() - st.seen < (pu.phase === 'down' ? 4500 : 1500),
  };
}
