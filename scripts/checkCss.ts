/* Test de build (SDD §3.6): toda animación del CSS final apunta a un @keyframes global, sin hash ni global() */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './content/lib';
const dir = path.join(ROOT, process.env.OUT_DIR || 'dist', 'assets');
const css = fs.readdirSync(dir).filter(f => f.endsWith('.css')).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const kf = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
const bad: string[] = [];
for (const m of css.matchAll(/animation(?:-name)?:\s*([^;}]+)/g)) {
  const name = m[1].trim().split(/[\s!,]+/)[0];
  if (name === 'none') continue;
  if (!kf.has(name)) bad.push(m[0]);
}
if (bad.length) { console.error('checkCss: animaciones sin @keyframes global:\n' + bad.join('\n')); process.exit(1); }
console.log(`checkCss: ${kf.size} keyframes globales, todas las animaciones resuelven ✓`);
