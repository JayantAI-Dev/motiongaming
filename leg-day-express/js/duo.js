// Run with a friend, from anywhere: two players, each on their own phone or computer, in one online room.
// One creates the room (a 4-letter code and an invite link), the other joins. Each sees the other's runner
// on their road and both fill one team step goal. Same link as the big screen mode: PeerJS (direct) with
// the MQTT relay as a fallback, so it works across different networks.
import { host, join, newCode } from './net.js?v=44';

export function createDuo(cb = {}) {
  const fire = (k, ...a) => { try { cb[k] && cb[k](...a) } catch (e) { console.error(e) } };
  let link = null, hb = null, retry = null, me = {};
  const d = {
    code: null, role: null, goal: 2000, friend: null, fs: null, fsT: 0, paired: false, connecting: false,
    get open() { return !!link },
    // the friend's latest state, if heard from in the last few seconds
    live() { return d.paired && d.fs && performance.now() - d.fsT < 6000 ? d.fs : null },
  };
  function wire() {
    link.on('st', m => { d.fs = m; d.fsT = performance.now(); if (!d.paired && m.name) { d.friend = { name: m.name, hero: m.hero, outfit: m.outfit }; d.paired = true; fire('paired', d.friend) } });
    link.on('go', m => { if (m && m.goal) d.goal = m.goal; fire('go') });
    link.on('team', m => { if (m && m.steps != null && d.fs) d.fs.steps = m.steps; fire('team', m || {}) });
    link.on('bye', () => { d.paired = false; d.fs = null; fire('left') });
    link.on('goal', m => { d.goal = m.goal; fire('goal', d.goal) });
  }
  // presence and progress, a few times a second (also on the menus, so each side knows the other is there)
  function beat(getState) { clearInterval(hb); hb = setInterval(() => { if (link) try { link.emit('st', Object.assign({}, me, getState())) } catch (e) {} }, 300) }

  d.create = async (who, goal, getState) => {
    me = who; d.goal = goal; d.role = 'host'; d.connecting = true;
    for (let i = 0; i < 3 && !link; i++) {
      const code = newCode();
      try { link = await host(code); d.code = code } catch (e) { if (!(e && e.code === 'code in use')) { d.connecting = false; throw e } }
    }
    d.connecting = false;
    if (!link) throw new Error('could not open a room');
    link.on('hello', m => { d.friend = { name: m.name, hero: m.hero, outfit: m.outfit }; const was = d.paired; d.paired = true; link.emit('room', { goal: d.goal, name: me.name, hero: me.hero, outfit: me.outfit }); if (!was) fire('paired', d.friend) });
    link.onPeers(peers => { if (!peers.length && d.paired) { d.paired = false; d.fs = null; fire('left') } });
    wire(); beat(getState);
    return d.code;
  };
  d.join = async (code, who, getState) => {
    me = who; d.role = 'guest'; d.code = code; d.connecting = true;
    try { link = await join(code) } finally { d.connecting = false }
    link.on('room', m => { d.goal = m.goal; d.friend = { name: m.name, hero: m.hero, outfit: m.outfit }; clearInterval(retry); retry = null; if (!d.paired) { d.paired = true; fire('paired', d.friend) } fire('goal', d.goal) });
    wire();
    const hello = () => link && link.emit('hello', me);
    hello(); clearInterval(retry); retry = setInterval(hello, 1500);
    // dropped (phone slept, network changed): join again quietly
    link.onLost = () => {
      d.paired = false; d.fs = null; fire('lost');
      const again = async () => { if (!d.code || d.role !== 'guest') return; try { try { link.leave() } catch (e) {} link = null; await d.join(d.code, me, getState) } catch (e) { setTimeout(again, 4000) } };
      setTimeout(again, 1500);
    };
    beat(getState);
  };
  d.setGoal = g => { d.goal = g; if (link) link.emit('goal', { goal: g }) };
  d.go = () => { if (link) link.emit('go', { goal: d.goal }) };
  d.team = steps => { if (link) link.emit('team', { steps }) };
  d.leave = () => {
    clearInterval(hb); clearInterval(retry);
    if (link) { try { link.emit('bye', {}) } catch (e) {} const l = link; link = null; setTimeout(() => { try { l.leave() } catch (e) {} }, 300) }
    Object.assign(d, { code: null, role: null, friend: null, fs: null, paired: false });
  };
  d.inviteLink = () => location.origin + location.pathname + '#run-' + d.code;
  return d;
}
