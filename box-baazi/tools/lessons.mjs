// Films the camera school: node tools/lessons.mjs <address of box-baazi, e.g. http://localhost:8099/box-baazi/> <out folder> [film ...]
// Needs playwright and ffmpeg.
import { createRequire } from 'module'; import { spawn } from 'child_process'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'), [, , url, out, ...only] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 660, height: 740 } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500))); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 300)));
await p.goto(url + 'tools/lessons.html'); await p.waitForFunction('window.ready', null, { timeout: 90000 }); const every = +process.env.EVERY || 0;
for (const n of only.length ? only : await p.evaluate('names')) {
  await p.evaluate(n => film(n), n); let i = 0; const ff = every ? null : spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '25', '-c:v', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '27', '-preset', 'slow', '-movflags', '+faststart', `${out}/${n}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (; ;) { const d = await p.evaluate(b => next(b), !!every && i % every !== 0); if (!d) break; if (d === 1) { i++; continue } const f = Buffer.from(d.split(',')[1], 'base64'); if (ff) { if (!ff.stdin.write(f)) await new Promise(r => ff.stdin.once('drain', r)) } else if (i % every === 0) fs.writeFileSync(`${out}/${n}_${String(i).padStart(3, '0')}.jpg`, f); i++ }
  if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)) } console.log(n, i, 'pictures');
}
await b.close();
