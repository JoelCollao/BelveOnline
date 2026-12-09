/* npm run content [-- --watch] : valida content/, genera public/media y src/generated/catalog.json */
import fs from 'node:fs';
import { CONTENT, readContent, writeCatalog } from './lib';

async function once(): Promise<boolean> {
  const r = await readContent({ write: true });
  for (const w of r.warnings) console.warn(`⚠ ${w.code} [${w.where}] ${w.msg}`);
  for (const e of r.errors) console.error(`✖ ${e.code} [${e.where}] ${e.msg}`);
  if (r.errors.length) { console.error(`\ncontent: ${r.errors.length} error(es). No se generó el catálogo.`); return false; }
  writeCatalog(r.catalog);
  const n = r.catalog.variants.reduce((a, v) => a + v.photos.length, 0);
  console.log(`content: ${Object.keys(r.catalog.products).length} productos · ${r.catalog.variants.length} colores · ${n} fotos ✓`);
  return true;
}

if (process.argv.includes('--watch')) {
  await once(); let t: NodeJS.Timeout | undefined, busy = false;
  fs.watch(CONTENT, { recursive: true }, () => { clearTimeout(t); t = setTimeout(async () => { if (busy) return; busy = true; await once(); busy = false; }, 300); });
  console.log('content: observando cambios en content/ …');
} else if (!(await once())) process.exit(1);
