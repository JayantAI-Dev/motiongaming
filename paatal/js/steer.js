// The stick (I.sx right, I.sy forward) becomes a direction in the temple (I.x, I.z). With help on, straight ahead means along Dada's arrows.
import { DIR } from './build.js?v=1';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function steer(L, G, I, yaw, help) {
  const P = G.P, a = L.route[G.n], b = L.route[Math.min(G.n + 1, L.route.length - 1)], [fx, fz] = DIR[a.turn ? b.h : a.h], th = Math.atan2(fx, fz), wall = P.st === 'climb' || P.st === 'hang', m = [G.n, G.n - 1, G.n + 1].map(i => L.route[i]).find(q => q && q.act === 'side'), side = !!m && (wall ? (L.solids[P.hold] || {}).base === 'wall' : a.act === 'side'); let h = yaw; if (Math.abs(wrap(th - h)) < .5) h = th; if (wall && !side) h = Math.atan2(P.nx, P.nz); else if (wall) h = Math.atan2(...DIR[m.h]); let sx = I.sx, sy = I.sy;
  if (help && sy > .5 && Math.abs(sx) < .2 && (side && wall || Math.abs(wrap(th - h)) < .1)) {
    if (side) { if (wall) { if (P.y < m.y + .3) sx = m.side * .9 } else if (P.s > a.s - 2.2 && P.s < a.s + a.gap) sx = a.side * .8 }
    else if (!wall && P.st !== 'rope' && P.st !== 'zip') { const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2, k = l2 ? cl(((P.x - a.x) * (b.x - a.x) + (P.z - a.z) * (b.z - a.z)) / l2 + .12) : 0, ex = a.x + (b.x - a.x) * k - P.x, ez = a.z + (b.z - a.z) * k - P.z, off = -ex * fz + ez * fx; if (Math.abs(off) < 2.2) sx = cl(off * .7, -.45, .45) }
  }
  const s = Math.sin(h), c = Math.cos(h); I.x = s * sy - c * sx; I.z = c * sy + s * sx; const l = Math.hypot(I.x, I.z); if (l > 1) { I.x /= l; I.z /= l } return I;
}
