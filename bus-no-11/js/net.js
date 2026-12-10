// Room link between the big screen and a phone, over PeerJS (same approach as Lantern Run and Monsoon Glide).
// The screen hosts peer id PFX+code; phones connect to it. Messages: {t:'p',p:{...}} presence, {t:'e',topic,data} events.
const PFX = 'busno11-v1-';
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
  await loadPeer();
  return new Promise((res, rej) => {
    const peer = new window.Peer(PFX + code.toLowerCase(), peerOpts);
    const conns = new Map(), handlers = {}, peerH = [];
    const firePeers = () => {
      const peers = [...conns.values()].map(v => ({ id: v.c.peer, p: v.p }));
      peerH.forEach(f => { try { f(peers) } catch (e) { console.error(e) } });
    };
    peer.on('connection', c => {
      c.on('open', () => { if (!conns.has(c)) conns.set(c, { c, p: {} }); firePeers() });
      c.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'p') { let v = conns.get(c); if (!v) { v = { c, p: {} }; conns.set(c, v) } Object.assign(v.p, m.p); firePeers() }
        else if (m.t === 'e') (handlers[m.topic] || []).forEach(f => { try { f(m.data || {}, c.peer) } catch (e) { console.error(e) } });
      });
      c.on('close', () => { conns.delete(c); firePeers() });
    });
    peer.on('open', () => res({
      emit(topic, data, to) { conns.forEach(v => { if (to && v.c.peer !== to) return; try { v.c.send({ t: 'e', topic, data }) } catch (e) {} }) },
      on(topic, f) { (handlers[topic] = handlers[topic] || []).push(f) },
      onPeers(f) { peerH.push(f) },
      peers() { return [...conns.values()].map(v => ({ id: v.c.peer, p: v.p })) },
      leave() { try { peer.destroy() } catch (e) {} },
    }));
    peer.on('error', e => rej({ code: e.type === 'unavailable-id' ? 'code in use' : e.type || 'error' }));
    peer.on('disconnected', () => { try { peer.reconnect() } catch (e) {} });
  });
}

// Guest (phone): returns {presence(p), emit(topic,data), on(topic,f), leave()}
export async function join(code) {
  await loadPeer();
  return new Promise((res, rej) => {
    const peer = new window.Peer(peerOpts);
    let c = null, done = false; const me = {}, handlers = {};
    const send = m => { if (c && c.open) try { c.send(m) } catch (e) {} };
    const api = {
      presence(p) { Object.assign(me, p); send({ t: 'p', p }) },
      emit(topic, data) { send({ t: 'e', topic, data }) },
      on(topic, f) { (handlers[topic] = handlers[topic] || []).push(f) },
      leave() { try { peer.destroy() } catch (e) {} },
    };
    const connect = () => {
      c = peer.connect(PFX + code.toLowerCase(), { reliable: true });
      c.on('open', () => { send({ t: 'p', p: me }); if (!done) { done = true; res(api) } });
      c.on('data', m => { if (m && m.t === 'e') (handlers[m.topic] || []).forEach(f => { try { f(m.data || {}) } catch (e) { console.error(e) } }) });
      c.on('close', () => setTimeout(() => { if (!peer.destroyed) connect() }, 1500));
    };
    peer.on('open', connect);
    peer.on('error', e => { if (!done) { done = true; peer.destroy(); rej({ code: e.type === 'peer-unavailable' ? 'no screen with that code' : e.type || 'error' }) } });
    setTimeout(() => { if (!done) { done = true; peer.destroy(); rej({ code: 'timed out' }) } }, 12000);
  });
}
