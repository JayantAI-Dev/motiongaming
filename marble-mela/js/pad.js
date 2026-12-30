// A phone in the hand, a marble on the big screen: tip the phone and the board tips.
import { join } from './net.js?v=1';
import { askMotion, Tilt, buzz, dragPad } from './motion.js?v=1';
const $ = id => document.getElementById(id);
export async function startPad(code, onFail) {
  const scr = $('pad'), S = t => { $('pdS').textContent = t }, N = t => { $('pdN').textContent = t }; scr.classList.add('wait'); N('Finding the board'); S('Room ' + code); let net; try { net = await join(code) } catch (e) { return onFail(e.code || 'could not connect') }
  scr.classList.remove('wait'); net.presence({ role: 'tray' }); const tilt = new Tilt(); let use = localStorage.getItem('mm-pad-tilt') !== '0', ok = false, ready = false, dx = 0, dz = 0, lx = 9, lz = 9, hops = 0;
  const label = () => { $('pdTilt').textContent = 'Tilt: ' + (use && ok ? 'on' : 'off'); $('pdC').style.display = use && ok ? '' : 'none'; S(use && ok ? 'Hold the phone flat like a tray and tip it. The marble rolls downhill.' : 'Drag anywhere on this screen to tip the board.') };
  net.on('you', d => { scr.style.setProperty('--me', d.c); N(d.n); if (ready) label() }); net.on('bz', d => buzz(d.ms)); net.on('hop', d => { hops = d.n; $('pdHop').style.display = d.n ? '' : 'none'; $('pdHop').textContent = 'Hop × ' + d.n }); net.on('say', d => S(d.t)); net.on('center', () => tilt.center()); net.onLost = () => { scr.classList.add('wait'); N('Lost the board'); S('Reload this page to join again.') };
  const hop = () => { if (hops) { net.emit('hop', {}); buzz(25) } }; tilt.onShake = hop; $('pdHop').onclick = hop; $('pdHop').style.display = $('pdTilt').style.display = $('pdC').style.display = 'none'; $('pdOn').style.display = ''; N('You’re in'); S('One tap, so the phone can feel you tip it.');
  $('pdOn').onclick = async () => { ok = await askMotion(); if (ok) tilt.start(); ready = true; $('pdOn').style.display = 'none'; $('pdTilt').style.display = ''; label(); net.emit('ready', {}); buzz(30); try { navigator.wakeLock && navigator.wakeLock.request('screen').catch(() => { }) } catch (e) { } };
  $('pdTilt').onclick = async () => { if (!use && !ok) { ok = await askMotion(); if (ok) tilt.start() } use = !use; localStorage.setItem('mm-pad-tilt', use ? '1' : '0'); tilt.center(); label() }; $('pdC').onclick = () => { tilt.center(); buzz(15) };
  dragPad(scr, (x, z) => { dx = x; dz = z }, () => ready); const ball = $('pdBall');
  setInterval(() => { if (!ready) return; const d = dx || dz, x = d ? dx : use && ok ? tilt.x : 0, z = d ? dz : use && ok ? tilt.z : 0; ball.style.transform = `translate(${x * 58}%,${z * 58}%)`; if (Math.abs(x - lx) > .012 || Math.abs(z - lz) > .012) { lx = x; lz = z; net.emit('t', { x: +x.toFixed(3), z: +z.toFixed(3) }) } }, 28);
  return { net, tilt };
}
