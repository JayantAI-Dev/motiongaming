// The pictures on the mission cards, posed in the game itself: NODE_PATH=$(npm root -g) node tools/pictures.cjs out 1,2,3 [width height]   (needs a web server on :8123 in motiongaming/)
const { chromium } = require('playwright');
// place, light, camera [x, z, yaw, pitch, height], people [look, metres ahead, metres to the right, turn (0 looks at us), state, lean]
const F = {}, H = { folk: 1 }, S = {
  1: { p: 'air', c: [34.3, 6.0, -.66, -.10, 1.25], m: [['asha', 2.0, -.75, .2, 'tied', H], ['dev', 2.3, .15, -.1, 'tied', H], ['g1', 3.3, .85, .5, 'ready', F]] },
  2: { p: 'air', l: { sun: .16, lamp: .12, acc: 1.5 }, c: [36.2, 18.6, -1.57, -.05, 1.35], m: [['g2', 2.5, .5, .1, 'aim', F], ['g3', 4.6, -1.1, -.3, 'aim', F]] },
  3: { p: 'air', l: { sun: 1, lamp: .8 }, c: [54, 23.6, -.4, -.03, 1.5], m: [['khanjar', 2.05, .16, 0, 'shield', F, .5], ['pilot', 1.75, -.02, 0, 'held', H]] },
  4: { p: 'mahal', c: [21.0, 27.6, .10, -.02, 1.5], m: [['tara', 2.2, -.55, .3, 'safe', { folk: 1 }], ['uncle', 2.7, .35, -.1, 'safe', { folk: 1 }], ['g3', 4.6, 1.5, .4, 'aim', F]] },
  5: { p: 'mahal', l: { sun: .5, lamp: .75, acc: 1 }, c: [37.0, 1.9, -2.2, -.10, 1.3], m: [['meera', 2.2, -.5, .2, 'tied', H], ['g4', 3.4, .7, 2.4, 'ready', F]] },
  6: { p: 'mahal', l: { sun: .25, lamp: 1, acc: 1 }, c: [21.2, 19.2, 0, -.16, 1.15], b: [21.2, .44, 17.7], m: [['dhamaka', 4.2, .05, -.1, 'aim', F]] },
  7: { p: 'metro', t: 0, l: { sun: 1 }, c: [24.6, 8.0, -.95, -.02, 1.45], m: [['nisha', 2.1, -.8, .2, 'safe', { folk: 1, happy: 1 }], ['asha', 2.5, 0, 0, 'safe', { folk: 1 }], ['bhaloo', 2.2, .95, -.2, 'go', {}]] },
  8: { p: 'metro', l: { lamp: 1.6, acc: 6 }, c: [92.2, 6.4, -1.45, -.04, 1.4], m: [['sannata', 1.8, .1, .25, 'ready', F]] },
  9: { p: 'metro', t: 0, r: 1, l: { lamp: .2, sun: 1 }, c: [22.4, 2.6, -1.57, -.02, 1.45], m: [['tara', 1.9, -.35, .1, 'held', H], ['g2', 2.9, .35, 0, 'aim', F]] },
  10: { p: 'fort', c: [4.2, 14.4, -1.15, .04, 1.4], m: [['bhaloo', 2.3, -.75, .7, 'go', { aim: 1 }], ['g1', 5.2, .9, 0, 'aim', F]] },
  11: { p: 'fort', l: { lamp: .1, acc: 1.4, sun: .3 }, c: [47.6, 13.6, -1.45, -.03, 1.4], m: [['g4', 2.4, -.5, .1, 'aim', F], ['g1', 3.6, .7, -.2, 'ready', F]] },
  12: { p: 'fort', l: { sun: .7, lamp: .5, acc: 1 }, c: [49.4, 22.8, -2.45, -.03, 1.5], m: [['ustad', 1.95, .42, 0, 'shield', F, .7], ['pixel', 1.75, -.02, 0, 'held', H]] } };
(async () => {
  const [, , out, ids, W = 640, HH = 400] = process.argv, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +W, height: +HH } });
  p.on('pageerror', e => console.log('ERR', e.message)); await p.goto('http://127.0.0.1:8123/jaanbaaz/?stop&fixres&q=2&place=' + S[ids.split(',')[0]].p); await p.waitForFunction('window.G&&G.ready', null, { timeout: 90000 });
  await p.addStyleTag({ content: 'body>*:not(canvas),#ov{visibility:hidden!important}*{transition:none!important}' });
  for (const i of ids.split(',')) {
    await p.evaluate(async d => {
      const s = G.show, [x, z, a, pitch, y] = d.c; await G.bg?.(d.p); if (s.place !== d.p) await s.load(d.p); await s.people(d.m.map(m => m[0])); s.clearPeople(); s.menu = { x, z, yaw: a, pitch, y, party: 1 }; const L = { ...s.LT, acc: 0, ...d.l }; s.LT = { ...L }; s.L = { ...L }; s.still = 1; s.bright = 1.25; s.ex = 0; s.dark = false;
      s.group = d.m.map(([k, f, r, t, st, o, lean], i) => ({ k, o, m: { x: x - Math.sin(a) * f + Math.cos(a) * r, z: z - Math.cos(a) * f - Math.sin(a) * r, yaw: a + Math.PI + t, st, v: 0, id: i, lean: lean || 0 } }));
      if (s.h.train) { s.ride(!!d.r); s.lv = d.t != null ? { ride: 1 } : null; s.trainAt(d.t ?? null) } s.bombG.visible = !!d.b; if (d.b) s.bombG.position.set(...d.b); G.step(45, 1 / 30, 2)
    }, S[i]); await p.screenshot({ path: `${out}/m-${i}.png` })
  } await b.close() })();
