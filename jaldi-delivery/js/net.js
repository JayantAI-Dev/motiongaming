// Room link between the big screen and a phone, over PeerJS (same approach as Lantern Run and Monsoon Glide).
// The screen hosts peer id PFX+code; phones connect to it. Messages: {t:'p',p:{...}} presence, {t:'e',topic,data} events.
import { relayConnect } from './relay.js?v=3';
const PFX = 'jaldidelivery-v1-';
const TOPIC = code => 'jaldidelivery/v1/' + code.toLowerCase() + '/';
let peerLoad = null;
// ?peer=host:port points at a local PeerJS server (for testing); otherwise the free cloud server is used
const peerOpts = (() => {
  const v = new URLSearchParams(location.search).get('peer'); if (!v) return { debug: 1 };
  const [host, port] = v.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 1 };
})();
function loadPeer() {
  if (window.Peer) return Promise.resolve();
  if (!peerLoad) peerLoad = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    s.onload = res; s.onerror = () => rej(new Error('peer script'));
    document.head.appendChild(s);
  });
  return peerLoad;
}

export function newCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  return Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join('');
}

// Host: returns {emit(topic,data), on(topic,f), onPeers(f), leave()}
export async function host(code) {
  const conns = new Map(), handlers = {}, peerH = [];
  const firePeers = () => {
    const peers = [...conns.values()].map(v => ({ id: v.id, p: v.p }));
    peerH.forEach(f => { try { f(peers) } catch (e) { console.error(e) } });
  };
  const onData = (key, id, m) => {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'p') { const v = conns.get(key); if (v) Object.assign(v.p, m.p); firePeers() }
    else if (m.t === 'e') (handlers[m.topic] || []).forEach(f => { try { f(m.data || {}, id) } catch (e) { console.error(e) } });
  };
  const api = {
    emit(topic, data, to) { conns.forEach(v => { if (to && v.id !== to) return; try { v.send({ t: 'e', topic, data }) } catch (e) {} }) },
    on(topic, f) { (handlers[topic] = handlers[topic] || []).push(f) },
    onPeers(f) { peerH.push(f) },
    peers() { return [...conns.values()].map(v => ({ id: v.id, p: v.p })) },
    leave() { try { peer && peer.destroy() } catch (e) {} try { relay && relay.close() } catch (e) {} clearInterval(sweep) },
    via: [],
  };
  // 1) direct WebRTC through PeerJS
  let peer = null;
  const direct = loadPeer().then(() => new Promise((res, rej) => {
    peer = new window.Peer(PFX + code.toLowerCase(), peerOpts);
    peer.on('connection', c => {
      const add = () => { if (!conns.has(c)) conns.set(c, { id: c.peer, p: {}, send: m => c.send(m) }) };
      c.on('open', () => { add(); firePeers() });
      c.on('data', m => { add(); onData(c, c.peer, m) });
      c.on('close', () => { conns.delete(c); firePeers() });
    });
    peer.on('open', () => { api.via.push('direct'); res() });
    peer.on('error', e => rej({ code: e.type === 'unavailable-id' ? 'code in use' : e.type || 'error' }));
    peer.on('disconnected', () => { try { peer.reconnect() } catch (e) {} });
  }));
  // 2) relay through a public MQTT broker, for phones that can't reach the screen directly
  let relay = null; const T = TOPIC(code);
  const seen = new Map(); // relay guest id -> last heard
  const relayed = relayConnect((topic, m) => {
    if (topic !== T + 'up' || !m || !m.from) return;
    const id = 'r-' + m.from; seen.set(id, performance.now());
    if (!conns.has(id)) { conns.set(id, { id, p: {}, send: x => relay.pub(T + 'down', Object.assign({ to: m.from }, x)) }); firePeers() }
    if (m.t === 'hi') relay && relay.pub(T + 'down', { to: m.from, t: 'ack' }); else onData(id, id, m);
  }).then(r => { relay = r; r.sub(T + 'up'); api.via.push('relay') });
  const sweep = setInterval(() => { const now = performance.now(); for (const [id, t] of seen) if (now - t > 9000) { seen.delete(id); conns.delete(id); firePeers() } }, 2000);
  // the room is open as soon as either way works
  try { await Promise.any([direct, relayed]) } catch (e) { throw (e.errors && e.errors[0]) || e }
  return api;
}

// Guest (phone): returns {presence(p), emit(topic,data), on(topic,f), leave(), via}
// Tries a direct WebRTC link first; if that hasn't opened after a few seconds, also tries the relay.
export async function join(code) {
  const me = {}, handlers = {};
  let sendFn = null, via = '';
  const api = {
    presence(p) { Object.assign(me, p); sendFn && sendFn({ t: 'p', p }) },
    emit(topic, data) { sendFn && sendFn({ t: 'e', topic, data }) },
    on(topic, f) { (handlers[topic] = handlers[topic] || []).push(f) },
    leave() { try { peer && peer.destroy() } catch (e) {} try { relay && relay.close() } catch (e) {} clearInterval(hb) },
    get via() { return via },
  };
  const deliver = m => { if (m && m.t === 'e') (handlers[m.topic] || []).forEach(f => { try { f(m.data || {}) } catch (e) { console.error(e) } }) };
  let peer = null, relay = null, hb = null, done = false, noScreen = false;
  return new Promise((res, rej) => {
    const win = (how, send) => { if (done) return; done = true; via = how; sendFn = send; send({ t: 'p', p: me }); res(api) };
    // direct
    loadPeer().then(() => {
      peer = new window.Peer(peerOpts);
      const connect = () => {
        const c = peer.connect(PFX + code.toLowerCase(), { reliable: true });
        c.on('open', () => { if (!done) { win('direct', m => { if (c.open) try { c.send(m) } catch (e) {} }); if (relay) { relay.close(); relay = null; clearInterval(hb) } } });
        c.on('data', m => { if (via === 'direct') deliver(m) });
        c.on('close', () => { if (via === 'direct' && api.onLost) api.onLost() });
      };
      peer.on('open', connect);
      peer.on('error', e => { if (e.type === 'peer-unavailable') { noScreen = true; tryRelay() } });
    }).catch(() => tryRelay());
    // relay
    const id = Math.random().toString(36).slice(2, 10), T = TOPIC(code);
    let relayStarted = false;
    const send = m => relay && relay.pub(T + 'up', Object.assign({ from: id }, m));
    const tryRelay = () => {
      if (relayStarted || done) return; relayStarted = true;
      relayConnect((topic, m) => {
        if (topic !== T + 'down' || !m || (m.to && m.to !== id)) return;
        if (m.t === 'ack') { if (!done) { win('relay', send); try { peer && peer.destroy() } catch (e) {} } return }
        if (via === 'relay') deliver(m);
      })
        .then(r => {
          if (done) { r.close(); return }
          relay = r; r.sub(T + 'down');
          send({ t: 'hi' }); hb = setInterval(() => send({ t: 'hi' }), 3000);
          r.onclose = () => { clearInterval(hb); if (via === 'relay' && api.onLost) api.onLost() };
        }).catch(() => { relayStarted = false });
    };
    setTimeout(tryRelay, 4500);
    setTimeout(() => { if (!done) { done = true; api.leave(); rej({ code: noScreen ? 'no screen with that code' : 'timed out' }) } }, 15000);
  });
}
