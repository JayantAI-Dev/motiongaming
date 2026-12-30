// Endless mela: boards made up on the spot from a number, so the same number always gives the same board.
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
export function makeBoard(seed, k) {
  const q = rng(seed * 7919 + k * 104729 + 17), nc = Math.min(7, 5 + Math.floor(k / 4)), nr = Math.min(9, 5 + Math.floor(k / 2)), id = (r, c) => r * nc + c, D = [[-1, 0], [0, 1], [1, 0], [0, -1]], open = new Set(), ek = (a, b) => Math.min(a, b) + ',' + Math.max(a, b), inb = (r, c) => r >= 0 && c >= 0 && r < nr && c < nc;
  // carve a maze from the start at the bottom left, then knock out a few walls so there is more than one way
  const seen = new Set([id(nr - 1, 0)]), st = [[nr - 1, 0]]; while (st.length) { const [r, c] = st[st.length - 1], o = D.map(([a, b]) => [r + a, c + b]).filter(([a, b]) => inb(a, b) && !seen.has(id(a, b))); if (!o.length) { st.pop(); continue } const n = o[Math.floor(q() * o.length)]; seen.add(id(...n)); open.add(ek(id(r, c), id(...n))); st.push(n) }
  for (let i = 0; i < nc * nr * .22; i++) { const r = Math.floor(q() * nr), c = Math.floor(q() * nc), [a, b] = D[Math.floor(q() * 4)]; if (inb(r + a, c + b)) open.add(ek(id(r, c), id(r + a, c + b))) }
  const nb = (r, c) => D.map(([a, b]) => inb(r + a, c + b) && open.has(ek(id(r, c), id(r + a, c + b)))), dist = new Array(nc * nr).fill(-1), Q = [[nr - 1, 0]]; dist[id(nr - 1, 0)] = 0; while (Q.length) { const [r, c] = Q.shift(); nb(r, c).forEach((o, i) => { const a = r + D[i][0], b = c + D[i][1]; if (o && dist[id(a, b)] < 0) { dist[id(a, b)] = dist[id(r, c)] + 1; Q.push([a, b]) } }) }
  let fin = 0; dist.forEach((d, i) => { const r = Math.floor(i / nc); if (d + (nr - r) * .8 > dist[fin] + (nr - Math.floor(fin / nc)) * .8) fin = i }); const T = Array.from({ length: nr }, () => Array(nc).fill('  ')); T[nr - 1][0] = 'S '; T[Math.floor(fin / nc)][fin % nc] = 'F ';
  const free = []; for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) if (T[r][c] === '  ') free.push([r, c]); for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(q() * (i + 1)); [free[i], free[j]] = [free[j], free[i]] }
  let holes = Math.min(10, 1 + Math.floor(k * .9)), beads = 4 + Math.min(3, k >> 2), pw = 1, sur = Math.min(4, k >> 1), papad = k > 2 ? Math.min(3, k >> 2) + 1 : 0;
  for (const [r, c] of free) {
    const o = nb(r, c), n = o.filter(Boolean).length; if (n === 1 && beads > 0) { T[r][c] = '* '; beads--; continue }
    // a hole only sits against a wall that a straight corridor runs along, so there is always room to pass
    if (n === 2 && holes > 0 && dist[id(r, c)] > 1) { if (o[0] && o[2]) { T[r][c] = q() < .5 ? 'O4' : 'O6'; holes--; continue } if (o[1] && o[3]) { T[r][c] = q() < .5 ? 'O2' : 'O8'; holes--; continue } }
    if (pw > 0 && n >= 2) { T[r][c] = ['Pl', 'Pt', 'Pl'][Math.floor(q() * 3)]; pw--; continue } if (sur > 0) { T[r][c] = q() < .5 ? 'G ' : 'I '; sur--; continue } if (papad > 0 && n === 2) { T[r][c] = 'T '; papad--; continue } if (beads > 0) { T[r][c] = '* '; beads-- }
  }
  const L = []; for (let r = 0; r <= nr; r++) { let a = '+'; for (let c = 0; c < nc; c++) a += (r > 0 && r < nr && open.has(ek(id(r - 1, c), id(r, c))) ? '  ' : '--') + '+'; L.push(a); if (r < nr) { let b = '|'; for (let c = 0; c < nc; c++) b += T[r][c] + (c < nc - 1 && open.has(ek(id(r, c), id(r, c + 1))) ? ' ' : '|'); L.push(b) } }
  return { n: 'Board ' + (k + 1), place: ['morning', 'lane', 'wheel', 'night'][Math.floor(k / 3) % 4], endless: 1, map: '\n' + L.join('\n'), len: dist[fin] };
}
