/* npm run verificar : pega el mensaje de WhatsApp del cliente y comprueba que precios, total y
   código de control coinciden con el catálogo real. Uso interno de BELVÉ (no se publica). */
import fs from 'node:fs';
import readline from 'node:readline';
import { SHIP, checkCode, fmt2, type ShipKey } from '../src/core/checkout/order';
import type { Catalog } from '../src/core/domain/types';

const catalog: Catalog = JSON.parse(fs.readFileSync(new URL('../src/generated/catalog.json', import.meta.url), 'utf8'));
const lines: string[] = [];
const rl = readline.createInterface({ input: process.stdin });
console.log('Pega el mensaje completo del cliente y pulsa Enter dos veces (o Ctrl+Z / Ctrl+D):\n');
let blank = 0;
rl.on('line', l => { if (!l.trim()) { if (++blank >= 2) rl.close(); return; } blank = 0; lines.push(l); });
rl.on('close', () => {
  const txt = lines.join('\n'), bad: string[] = [];
  const no = /Pedido:\s*(BLV-\d{6}-[A-Z0-9]{6})/.exec(txt)?.[1];
  const check = /Código de control:\s*([A-Z0-9]{7})/.exec(txt)?.[1];
  const shipLabel = /Envío:\s*([^—\n]+?)\s*—/.exec(txt)?.[1];
  const totalTxt = /Total:\s*S\/\s*([\d,]+\.\d{2})/.exec(txt)?.[1];
  if (!no) bad.push('No se encontró el número de pedido.');
  const items: { sku: string; size: string; qty: number }[] = [];
  let sub = 0;
  for (const m of txt.matchAll(/\[([a-z0-9-]+)\/([^\]]+)\][^×\n]*×\s*(\d+)/g)) {
    const [, sku, size, q] = m, qty = Number(q), v = catalog.variants.find(x => x.id === sku);
    if (!v) { bad.push(`Prenda desconocida: ${sku}`); continue; }
    const p = catalog.products[v.productId];
    if (!p.sizes.includes(size)) bad.push(`Talla ${size} no existe para ${p.name}`);
    sub += p.price.amount / 100 * qty; items.push({ sku, size, qty });
    console.log(`  ✓ ${p.name} · ${v.colorName} · Talla ${size} × ${qty} = ${fmt2(p.price.amount / 100 * qty)}`);
  }
  if (!items.length) bad.push('No se encontraron prendas con código [sku/talla].');
  const shipKey = (Object.keys(SHIP) as ShipKey[]).find(k => SHIP[k].label === shipLabel?.trim());
  if (!shipKey) bad.push(`Envío no reconocido: ${shipLabel ?? '(falta)'}`);
  const real = sub + (shipKey ? SHIP[shipKey].price : 0);
  console.log(`\n  Total real según catálogo: ${fmt2(real)}`);
  if (totalTxt && Math.abs(Number(totalTxt.replace(/,/g, '')) - real) > 0.001) bad.push(`El total del mensaje (S/ ${totalTxt}) NO coincide con el real (${fmt2(real)}).`);
  if (no && shipKey && check !== checkCode(no, items, shipKey, real)) bad.push('El código de control NO coincide: el mensaje fue modificado o los precios cambiaron.');
  console.log(bad.length ? '\n✖ NO CONFIAR EN ESTE PEDIDO:\n  - ' + bad.join('\n  - ') + `\n  Cobra el total real: ${fmt2(real)}` : '\n✔ Pedido válido. Cobra ' + fmt2(real));
});
