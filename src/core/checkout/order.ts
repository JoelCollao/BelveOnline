/* Checkout y nota de pedido: el pago se coordina por WhatsApp. TS puro. */
import type { BagLine, Catalog } from '../domain/types';

export const SHIP = {
  lima: { label: 'Lima Metropolitana', price: 10 },
  prov: { label: 'Provincias', price: 18 },
  recojo: { label: 'Recojo en tienda', price: 0 },
} as const;
export const PAY = { yape: 'Yape', plin: 'Plin', tarjeta: 'Tarjeta', contra: 'Contraentrega' } as const;
export type ShipKey = keyof typeof SHIP;
export type PayKey = keyof typeof PAY;

/** WhatsApp de BELVÉ: todas las boletas se envían aquí. */
export const STORE_WA = '51980701556';
export const fmtWA = (d: string) => `+51 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
export const fmt2 = (n: number) => 'S/ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface OrderItem { sku: string; name: string; color: string; size: string; qty: number; unit: number; amount: number; photo: string }
export interface Order {
  no: string; check: string; date: Date; name: string; wa: string; items: OrderItem[];
  sub: number; ship: { label: string; price: number }; total: number; grav: number; igv: number; pay: string;
}

/* Nombre: solo letras, espacios, apóstrofo, punto y guion (sin enlaces, números ni símbolos que se cuelen en el mensaje). */
const NAME_OK = /^[\p{L}][\p{L}\p{M} '.\-]{1,59}$/u;
export const cleanName = (x: string) => x.normalize('NFC').replace(/[\p{C}]/gu, '').trim().replace(/\s+/g, ' ').slice(0, 60);
export const validName = (x: string) => NAME_OK.test(cleanName(x)) && cleanName(x).replace(/[^\p{L}]/gu, '').length >= 3;

/* Código del pedido: fecha + 6 caracteres aleatorios (sin 0/O/1/I), único entre clientes y no adivinable. */
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const randomCode = (bytes: Uint8Array) => [...bytes].map(b => ALPHA[b % ALPHA.length]).join('');

/* Código de control: huella FNV-1a de lo pedido (SKU, talla, cantidad, envío y total).
   Si alguien edita el mensaje de WhatsApp, no coincide al verificarlo con `npm run verificar`. */
export function checkCode(no: string, items: { sku: string; size: string; qty: number }[], ship: string, total: number) {
  const s = [no, ...items.map(i => `${i.sku}:${i.size}:${i.qty}`), ship, total.toFixed(2)].join('|');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36).toUpperCase().padStart(7, '0').slice(-7);
}

export function makeOrder(lines: BagLine[], c: Catalog, o: { name: string; ship: ShipKey; pay: PayKey; code: string; date: Date }): Order {
  const d = o.date, ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const items = lines.map(l => {
    const v = c.variants.find(x => x.id === l.variantId)!, p = c.products[v.productId], unit = p.price.amount / 100;
    return { sku: v.id, name: p.name, color: v.colorName, size: l.size, qty: l.qty, unit, amount: unit * l.qty, photo: v.photos[0].small };
  });
  const sub = items.reduce((a, i) => a + i.amount, 0), ship = SHIP[o.ship], total = sub + ship.price;
  const grav = Math.round(total / 1.18 * 100) / 100;
  const no = `BLV-${ymd}-${o.code}`;
  return {
    no, check: checkCode(no, items, o.ship, total), date: d, name: cleanName(o.name), wa: STORE_WA, items, sub,
    ship: { label: ship.label, price: ship.price }, total, grav, igv: Math.round((total - grav) * 100) / 100, pay: PAY[o.pay],
  };
}

export const pdfName = (o: Order) => `Pedido-${o.no}.pdf`;
export const fmtDate = (d: Date) => d.toLocaleString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const waText = (o: Order) => [
  `Hola, soy ${o.name}. Hice un pedido en BELVÉ.`, `Pedido: ${o.no}`,
  ...o.items.map(i => `• [${i.sku}/${i.size}] ${i.name} · ${i.color} · Talla ${i.size} × ${i.qty} — ${fmt2(i.amount)}`),
  `Envío: ${o.ship.label} — ${o.ship.price ? fmt2(o.ship.price) : 'Gratis'}`,
  `Total: ${fmt2(o.total)} · Pago: ${o.pay}`, `Código de control: ${o.check}`, 'Te adjunto la nota de pedido en PDF. Quedo atenta a los datos para el pago.',
].join('\n');
export const waLink = (o: Order) => `https://wa.me/${o.wa}?text=${encodeURIComponent(waText(o))}`;
