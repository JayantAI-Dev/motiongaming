// How a mission ends: a title while the valley goes on, a slow fade, then the page with what was done, one thing after the other.
import { ENDING as N } from './config/ending.js?v=5';
// x: { $, G, au, rumble, big }
export function ending(x) {
  const { $, G, au } = x, D = document.body.classList; let run = 0;
  const veil = (on, s = N.fade) => { const v = $('veil'); v.style.transitionDuration = s + 's'; void v.offsetWidth; v.classList.toggle('on', on) };
  return {
    veil,
    // a new mission: out of the dark
    start() { run++; D.remove('ending'); G.titled = G.dark = 0; veil(true, 0); setTimeout(() => veil(false, N.open), 90) },
    clear() { run++; D.remove('ending'); G.titled = G.dark = 0; veil(false, .25) },
    // every picture while it is over. hold: the bullet camera still runs. Gives true when the page may come
    tick(h, dt, hold, title, sub) {
      if (hold) return false; const win = h.over.win;
      if (!G.titled) { G.titled = 1; D.add('ending'); G.endT = win ? N.won : N.lost; x.big(title, sub, !win); $('big').classList.add('end'); if (win) au.sfx('m-win', { v: 1, dry: 1, exact: 1 }); else { au.sfx('fall', { v: .8, dry: 1, r: .8 }); au.sfx('breath', { v: 1, dry: 1, r: .7, t: .9 }) } }
      G.endT -= dt; if (G.endT < N.fade + .05 && !G.dark) { G.dark = 1; veil(true); if (au.A.master) { G.lp = 0; au.A.master.frequency.setTargetAtTime(240, au.A.ctx.currentTime, .25) } } return G.endT <= 0
    },
    // the page. L: [[number, unit, what]], stars: [[text, got]], news: html or ''
    page(title, why, L, stars, news) {
      const my = ++run; D.remove('ending'); $('big').className = ''; $('ovT').textContent = title; $('ovS').textContent = why; $('ovL').innerHTML = L.map(([v, u, t]) => `<div><b data-v="${v}" data-u="${u}">0${u === ':' ? ':00' : u}</b><span>${t}</span></div>`).join(''); $('ovL').style.display = L.length ? '' : 'none';
      $('ovG').innerHTML = stars.map(([t, y], i) => `<li class="${y ? 'y' : ''}" style="--d:${(N.stars + i * N.each).toFixed(2)}s"><i class="pt"></i>${t}</li>`).join(''); $('ovG').style.display = stars.length ? '' : 'none'; $('ovN').innerHTML = news || ''; $('ovN').style.display = news ? '' : 'none';
      const put = k => $('ovL').querySelectorAll('b').forEach(b => { const v = Math.round(+b.dataset.v * k), u = b.dataset.u; b.textContent = u === ':' ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : v + u }), t0 = performance.now(); const go = () => { if (my !== run) return; const k = Math.min(1, Math.max(0, (performance.now() - t0) / 1000 - N.count) / N.counts); put(1 - (1 - k) ** 3); if (k < 1) requestAnimationFrame(go) }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) put(1); else go(); setTimeout(() => { if (my === run) put(1) }, (N.count + N.counts) * 1000 + 300);
      stars.forEach(([, y], i) => y && setTimeout(() => { if (my === run && G.state === 'over') au.sfx('chime', { v: .5, dry: 1, r: 1 + i * .12 }) }, (N.stars + i * N.each) * 1000)); setTimeout(() => veil(false, N.open), 160);
      const o = $('over'); o.classList.add('wait'); setTimeout(() => o.classList.remove('wait'), 700)
    },
  };
}
