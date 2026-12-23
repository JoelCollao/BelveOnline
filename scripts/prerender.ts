/* Prerender de /prenda/:colorId (D-1): copia index.html con title, description, canonical y OG (foto) por color,
   más sitemap.xml. El cuerpo lo pinta la SPA; la URL es compartible e indexable. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './content/lib';
import { formatMoney } from '../src/core/domain/money';
import type { Catalog } from '../src/core/domain/types';

const SITE = (process.env.SITE_URL || '').replace(/\/$/, '');
const dist = path.join(ROOT, process.env.OUT_DIR || 'dist'), base = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/generated/catalog.json'), 'utf8')) as Catalog;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const urls = ['/'];
for (const v of cat.variants) {
  const g = cat.products[v.productId], url = `/prenda/${v.id}`;
  const title = `${g.name} · ${v.colorName} — Belvé`, desc = `${g.tagline}. ${g.description} ${formatMoney(g.price)}.`;
  const html = base
    .replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:image" content=")[^"]*/, `$1${SITE}${v.photos[0].full}`)
    .replace('</head>', `<link rel="canonical" href="${SITE}${url}">\n</head>`);
  fs.mkdirSync(path.join(dist, url), { recursive: true });
  fs.writeFileSync(path.join(dist, url, 'index.html'), html);
  urls.push(url);
}
fs.writeFileSync(path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`prerender: ${urls.length - 1} rutas de prenda + sitemap.xml${SITE ? '' : ' (define SITE_URL para URLs absolutas)'}`);
