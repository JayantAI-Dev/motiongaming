import fs from 'fs'; import { fileURLToPath } from 'url'; import { luxFrom } from '../js/lux.js';
export function loadLux(n) { const f = fileURLToPath(new URL(`../places/${n}.lux`, import.meta.url)); if (!fs.existsSync(f)) return null; const b = fs.readFileSync(f); return luxFrom(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
