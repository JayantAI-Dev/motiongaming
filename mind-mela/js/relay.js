// A tiny MQTT 3.1.1 client over WebSocket (QoS 0 only), used as a fallback link between the big
// screen and a phone when a direct WebRTC connection can't be made (phone on mobile data, Wi-Fi
// that keeps devices apart, ...). Messages go through a free public broker, so they carry nothing
// private: room code, where the phone points.
// ?relay=ws://host:port points at a local broker (for testing)
const BROKERS = new URLSearchParams(location.search).get('relay') ? [new URLSearchParams(location.search).get('relay')] : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const te = new TextEncoder(), td = new TextDecoder();
const str = s => { const b = te.encode(s); return [b.length >> 8, b.length & 255, ...b] };
const remLen = n => { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d) } while (n > 0); return o };
const packet = (h, body) => new Uint8Array([h, ...remLen(body.length), ...body]);

function connectOne(url, onMsg, timeout = 6000) {
  return new Promise((res, rej) => {
    let ws; try { ws = new WebSocket(url, 'mqtt') } catch (e) { return rej(e) }
    ws.binaryType = 'arraybuffer';
    let buf = new Uint8Array(0), ok = false, pid = 1, ping = null;
    const to = setTimeout(() => { if (!ok) { try { ws.close() } catch (e) {} rej(new Error('timeout')) } }, timeout);
    const send = p => { if (ws.readyState === 1) ws.send(p) };
    const api = {
      sub(topic) { send(packet(0x82, [pid >> 8, pid++ & 255, ...str(topic), 0])) },
      pub(topic, obj) { send(packet(0x30, [...str(topic), ...te.encode(JSON.stringify(obj))])) },
      close() { clearInterval(ping); try { send(new Uint8Array([0xe0, 0])); ws.close() } catch (e) {} },
      onclose: null,
    };
    ws.onopen = () => send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str('rc' + Math.random().toString(36).slice(2, 12))]));
    ws.onerror = () => { if (!ok) { clearTimeout(to); rej(new Error('ws')) } };
    ws.onclose = () => { clearInterval(ping); if (ok && api.onclose) api.onclose() };
    ws.onmessage = e => {
      const a = new Uint8Array(e.data), nb = new Uint8Array(buf.length + a.length); nb.set(buf); nb.set(a, buf.length); buf = nb;
      for (;;) {
        if (buf.length < 2) break;
        let len = 0, mul = 1, i = 1, d;
        do { if (i >= buf.length) return; d = buf[i++]; len += (d & 127) * mul; mul *= 128 } while (d & 128);
        if (buf.length < i + len) break;
        const type = buf[0] >> 4, qos = (buf[0] >> 1) & 3, body = buf.subarray(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { // CONNACK
          if (body[1] !== 0) { clearTimeout(to); rej(new Error('refused')); return }
          ok = true; clearTimeout(to); ping = setInterval(() => send(new Uint8Array([0xc0, 0])), 20000); res(api);
        } else if (type === 3) { // PUBLISH
          const tl = (body[0] << 8) | body[1]; const topic = td.decode(body.subarray(2, 2 + tl));
          const off = 2 + tl + (qos ? 2 : 0);
          try { onMsg(topic, JSON.parse(td.decode(body.subarray(off)))) } catch (err) {}
        }
      }
    };
  });
}

// connect to the first broker that answers
export async function relayConnect(onMsg) {
  let last;
  for (const u of BROKERS) { try { return await connectOne(u, onMsg) } catch (e) { last = e } }
  throw last || new Error('no broker');
}
