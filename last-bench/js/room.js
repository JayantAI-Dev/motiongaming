// Friends on their own devices: one hosts a room with a 4 letter code, up to three join. Messages go through the host over PeerJS;
// live pictures and voices go straight from device to device.
const PFX = 'lastbench-v1-'; let load = null;
// ?peer=host:port points at a local PeerJS server (for testing); otherwise the free cloud server is used
const opts = (() => { const v = new URLSearchParams(location.search).get('peer'); if (!v) return { debug: 0 }; const [host, port] = v.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 0, config: { iceServers: [] } } })();
const lib = () => window.Peer ? Promise.resolve() : load = load || new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href; s.onload = res; s.onerror = () => { load = null; rej(new Error('peer')) }; document.head.appendChild(s) });
export const newCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[Math.floor(Math.random() * 23)]).join('');
export const MAX = 4; const QUIET = 20000;        // ms without a word before a device counts as gone

export class Room {
  constructor(me, stream) { this.me = null; this.info = me; this.stream = stream; this.people = []; this.conns = new Map(); this.calls = new Map(); this.streams = new Map(); this.h = {}; this.off = 0; this.open = true }
  on(t, f) { (this.h[t] = this.h[t] || []).push(f) }
  fire(t, d, from) { (this.h[t] || []).slice().forEach(f => { try { f(d, from) } catch (e) { console.error(e) } }) }
  get host() { return this.isHost }
  now() { return performance.now() + this.off }                            // the host's clock
  async create(code) { await lib(); this.isHost = true; this.code = code; return new Promise((res, rej) => { const p = this.p = new Peer(PFX + code.toLowerCase(), opts); p.on('open', id => { this.me = id; this.people = [{ id, ...this.info }]; this.wire(); res(this) }); p.on('error', e => e.type === 'unavailable-id' ? rej(Object.assign(new Error('taken'), { type: 'taken' })) : this.me ? 0 : rej(e)); p.on('connection', c => this.guest(c)); p.on('disconnected', () => { try { p.reconnect() } catch (e) { } }) }) }
  guest(c) {
    c.on('open', () => { if (!this.open || this.people.length >= MAX) { c.send({ t: 'full', d: this.open ? 'full' : 'started' }); setTimeout(() => c.close(), 400); return } this.conns.set(c.peer, c); this.people.push({ id: c.peer, name: 'Friend', ...(c.metadata || {}) }); this.roster() });
    const bye = () => { if (!this.conns.delete(c.peer)) return; this.people = this.people.filter(p => p.id !== c.peer); this.drop(c.peer); this.roster(); this.fire('left', c.peer) };
    c.on('data', m => { if (!m || !this.conns.has(c.peer)) return; c.seen = performance.now(); if (m.t === 'bye') return bye(); if (m.t === 'ping') { c.send({ t: 'pong', d: { a: m.d, b: performance.now() } }); return } this.fire(m.t, m.d, c.peer); if (m.all) this.conns.forEach((o, id) => { if (id !== c.peer) o.send({ t: m.t, d: m.d, f: c.peer }) }) }); c.on('close', bye); c.on('error', bye); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') bye() });
    c.seen = performance.now(); const iv = setInterval(() => { if (this.gone || !this.conns.has(c.peer)) clearInterval(iv); else if (performance.now() - c.seen > QUIET) bye() }, 2000);
  }
  roster() { this.conns.forEach(c => c.send({ t: 'people', d: this.people })); this.fire('people', this.people); this.callAll() }
  async join(code) {
    await lib(); this.isHost = false; this.code = code; return new Promise((res, rej) => {
      const p = this.p = new Peer(opts), to = setTimeout(() => { rej(Object.assign(new Error('slow'), { type: 'slow' })); this.leave() }, 15000); p.on('error', e => { if (!this.ok) { clearTimeout(to); rej(e) } });
      p.on('open', id => { this.me = id; this.wire(); const c = this.c = p.connect(PFX + code.toLowerCase(), { reliable: true, metadata: this.info }); c.on('open', () => { let heard = performance.now(); c.on('data', () => heard = performance.now()); const ping = () => { if (performance.now() - heard > QUIET && !this.gone) { this.fire('lost'); return } c.open && c.send({ t: 'ping', d: performance.now() }) }; ping(); setTimeout(ping, 300); setTimeout(ping, 900); this.pi = setInterval(ping, 4000) }); let best = 1e9;
        c.on('data', m => { if (m.t === 'pong') { const n = performance.now(), r = n - m.d.a; if (r < best + 8) { best = Math.min(best, r); this.off = m.d.b + r / 2 - n } return } if (m.t === 'full') { clearTimeout(to); rej(Object.assign(new Error(m.d), { type: m.d })); return } if (m.t === 'people') { this.people = m.d; this.callAll(); if (!this.ok) { this.ok = true; clearTimeout(to); res(this) } } this.fire(m.t, m.d, m.f || PFX + code.toLowerCase()) }); c.on('close', () => { if (this.ok && !this.gone) this.fire('lost') }); c.on('iceStateChanged', s => { if (s === 'failed' && !this.gone) this.fire('lost') }) });
    });
  }
  // to everyone else. the sender does not hear its own message
  send(t, d) { if (this.isHost) this.conns.forEach(c => c.open && c.send({ t, d, f: this.me })); else if (this.c && this.c.open) this.c.send({ t, d, all: 1 }) }
  // live pictures: of every pair, the one with the smaller id calls
  wire() { this.p.on('call', c => { c.answer(this.stream || undefined); this.take(c) }) }
  callAll() { for (const o of this.people) if (o.id !== this.me && this.me < o.id && !this.calls.has(o.id) && this.stream) this.take(this.p.call(o.id, this.stream)) }
  take(c) { if (!c) return; const old = this.calls.get(c.peer); if (old && old !== c) try { old.close() } catch (e) { } this.calls.set(c.peer, c); c.on('stream', s => { const l = this.streams.get(c.peer); if (l && l.srcObject === s) return; const v = l || document.createElement('video'); v.playsInline = true; v.autoplay = true; v.srcObject = s; v.muted = false; v.play().catch(() => { v.muted = true; v.play().catch(() => { }); this.fire('muted') }); this.streams.set(c.peer, v); this.fire('video', c.peer) }); c.on('close', () => { if (this.calls.get(c.peer) === c) this.calls.delete(c.peer) }) }
  // phones stop a picture that is not on the page, so between lobby and match they live in a corner too small to see
  hold() { let b = document.getElementById('hold'); if (!b) { b = document.createElement('div'); b.id = 'hold'; b.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none'; document.body.appendChild(b) } this.streams.forEach(v => { if (v.parentNode !== b) { b.appendChild(v); v.play().catch(() => { }) } }) }
  unmute() { this.streams.forEach(v => { v.muted = false; v.play().catch(() => { }) }) }
  drop(id) { const c = this.calls.get(id); if (c) try { c.close() } catch (e) { } this.calls.delete(id); const v = this.streams.get(id); if (v) { v.srcObject = null; v.remove(); this.streams.delete(id) } }
  leave() { if (!this.gone && !this.isHost && this.c && this.c.open) try { this.c.send({ t: 'bye' }) } catch (e) { } this.gone = true; clearInterval(this.pi); this.streams.forEach(v => { v.srcObject = null; v.remove() }); this.streams.clear(); const p = this.p; setTimeout(() => { try { p && p.destroy() } catch (e) { } }, 200); this.h = {} }
}
export async function seal(x) { const b = new TextEncoder().encode(x); if (!crypto.subtle) return x.length + ''; return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(v => v.toString(16).padStart(2, '0')).join('') }
