/* Checkout y nota de pedido: el pago se coordina por WhatsApp. TS puro. */
import type { BagLine, Catalog } from '../domain/types';
import { districtsOf } from '../domain/ubigeo';

export const SHIP = {
  lima: { label: 'Lima Metropolitana', price: 10 },
  prov: { label: 'Provincias', price: 18 },
} as const;
export const PAY = { yape: 'Yape', plin: 'Plin' } as const;
export const DELIVERY = { domicilio: 'Domicilio', shalom: 'Agencia Shalom' } as const;
export type DeliveryKey = keyof typeof DELIVERY;
export type ShipKey = keyof typeof SHIP;
export type PayKey = keyof typeof PAY;
/** La tarifa sale de la provincia: Lima y Callao pagan Lima Metropolitana. Sin provincia aún no hay tarifa. */
export const shipOf = ({ dep, prov }: { dep: string; prov: string }): ShipKey | null => !prov ? null : dep === 'Callao' || (dep === 'Lima' && prov === 'Lima') ? 'lima' : 'prov';

/** WhatsApp de BELVÉ: todas las boletas se envían aquí. */
export const STORE_WA = '51980701556';
export const fmtWA = (d: string) => `+51 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
export const fmt2 = (n: number) => 'S/ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Aviso de privacidad vigente (/privacidad). El formulario guarda la versión aceptada; vacío = sin aceptar. */
export const PRIVACY_VERSION = '2026-12';

export interface OrderItem { sku: string; name: string; color: string; size: string; qty: number; unit: number; amount: number; photo: string }
/** Lo que la clienta escribe en el formulario, tal cual. */
export interface CheckoutForm {
  name: string; dni: string; phone: string; delivery: DeliveryKey;
  dep: string; prov: string; dist: string; address: string; agency: string; notes: string; pay: PayKey; privacy: string;
}
export const EMPTY_FORM: CheckoutForm = { name: '', dni: '', phone: '', delivery: 'domicilio', dep: '', prov: '', dist: '', address: '', agency: '', notes: '', pay: 'yape', privacy: '' };

/** Datos ya limpios que viajan con el pedido. */
export interface OrderDetails {
  name: string; dni: string; phone: string; notes: string;
  delivery: { type: DeliveryKey; dep: string; prov: string; dist: string; place: string };
}
export interface Order extends OrderDetails {
  no: string; check: string; date: Date; wa: string; items: OrderItem[];
  sub: number; ship: { label: string; price: number }; total: number; grav: number; igv: number; pay: string;
}

/* Nombre: solo letras, espacios, apóstrofo, punto y guion (sin enlaces, números ni símbolos que se cuelen en el mensaje). */
const NAME_OK = /^[\p{L}][\p{L}\p{M} '.\-]{1,59}$/u;
export const cleanName = (x: string) => x.normalize('NFC').replace(/[\p{C}]/gu, '').trim().replace(/\s+/g, ' ').slice(0, 60);
export const validName = (x: string) => NAME_OK.test(cleanName(x)) && cleanName(x).replace(/[^\p{L}]/gu, '').length >= 3;

/* Texto libre: sin caracteres de control ni corchetes (en WhatsApp, [sku/talla] identifica prendas al verificar). */
export const LINE_MAX = 120, NOTES_MAX = 500;
const cleanText = (x: string) => x.normalize('NFC').replace(/\s+/g, ' ').replace(/\p{C}/gu, '').replace(/\[/g, '(').replace(/\]/g, ')').trim();
const cleanLine = (x: string) => cleanText(x).slice(0, LINE_MAX);
const cleanNotes = (x: string) => x.slice(0, NOTES_MAX).split(/\r?\n/).map(cleanText).filter(Boolean).join('\n');

/** Solo dígitos mientras se escribe; en el celular se descarta el prefijo +51 si lo pegan. */
export const typeDni = (x: string) => x.replace(/\D/g, '').slice(0, 8);
export const typePhone = (x: string) => { const d = x.replace(/\D/g, ''); return (d.length === 11 && d.startsWith('51') ? d.slice(2) : d).slice(0, 9); };

/* En el orden en que aparecen en pantalla: el foco va al primero con error. */
export const FORM_FIELDS = ['name', 'dni', 'phone', 'dep', 'prov', 'dist', 'address', 'agency', 'privacy'] as const;
export type FormField = typeof FORM_FIELDS[number];
export function validateForm(f: CheckoutForm): Partial<Record<FormField, string>> {
  const e: Partial<Record<FormField, string>> = {};
  if (!validName(f.name)) e.name = 'Escribe tu nombre y apellidos (solo letras).';
  if (!/^\d{8}$/.test(f.dni)) e.dni = 'El DNI debe tener 8 dígitos.';
  if (!/^\d{9}$/.test(f.phone)) e.phone = 'El celular debe tener 9 dígitos.';
  if (!f.dep) e.dep = 'Selecciona el departamento.';
  if (!f.prov) e.prov = 'Selecciona la provincia.';
  if (!districtsOf(f.dep, f.prov).includes(f.dist)) e.dist = 'Selecciona el distrito.';
  if (f.delivery === 'domicilio' && cleanLine(f.address).length < 5) e.address = 'Escribe la dirección completa.';
  if (f.delivery === 'shalom' && cleanLine(f.agency).length < 3) e.agency = 'Indica la agencia Shalom donde recogerás tu pedido.';
  if (f.privacy !== PRIVACY_VERSION) e.privacy = 'Para registrar tu pedido debes aceptar el aviso de privacidad.';
  return e;
}

export const orderDetails = (f: CheckoutForm): OrderDetails => ({
  name: cleanName(f.name), dni: f.dni, phone: f.phone, notes: cleanNotes(f.notes),
  delivery: { type: f.delivery, dep: f.dep, prov: f.prov, dist: f.dist, place: cleanLine(f.delivery === 'shalom' ? f.agency : f.address) },
});
export const fmtPhone = (d: string) => d.replace(/(\d{3})(?=\d)/g, '$1 ');
/** Filas de «Datos de envío»: las mismas en la revisión, la nota, el PDF y WhatsApp. */
export const deliveryRows = ({ delivery: d }: OrderDetails): [string, string][] => [
  ['Tipo de entrega', DELIVERY[d.type]], ['Departamento', d.dep], ['Provincia', d.prov], ['Distrito', d.dist],
  [d.type === 'shalom' ? 'Agencia Shalom' : 'Dirección de envío', d.place],
];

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

export function makeOrder(lines: BagLine[], c: Catalog, o: CheckoutForm & { code: string; date: Date }): Order {
  const d = o.date, ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const items = lines.map(l => {
    const v = c.variants.find(x => x.id === l.variantId)!, p = c.products[v.productId], unit = p.price.amount / 100;
    return { sku: v.id, name: p.name, color: v.colorName, size: l.size, qty: l.qty, unit, amount: unit * l.qty, photo: v.photos[0].small };
  });
  const sub = items.reduce((a, i) => a + i.amount, 0), shipKey = shipOf(o) ?? 'prov', ship = SHIP[shipKey], total = sub + ship.price;
  const grav = Math.round(total / 1.18 * 100) / 100;
  const no = `BLV-${ymd}-${o.code}`;
  return {
    ...orderDetails(o), no, check: checkCode(no, items, shipKey, total), date: d, wa: STORE_WA, items, sub,
    ship: { label: ship.label, price: ship.price }, total, grav, igv: Math.round((total - grav) * 100) / 100, pay: PAY[o.pay],
  };
}

export const pdfName = (o: Order) => `Pedido-${o.no}.pdf`;
export const fmtDate = (d: Date) => d.toLocaleString('es-PE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const waText = (o: Order) => [
  `Hola, soy ${o.name}. Hice un pedido en BELVÉ.`, `Pedido: ${o.no}`,
  ...o.items.map(i => `• [${i.sku}/${i.size}] ${i.name} · ${i.color} · Talla ${i.size} × ${i.qty} — ${fmt2(i.amount)}`),
  `Envío: ${o.ship.label} — ${o.ship.price ? fmt2(o.ship.price) : 'Gratis'}`,
  `Total: ${fmt2(o.total)} · Pago: ${o.pay}`, `Código de control: ${o.check}`,
  `DNI: ${o.dni} · Celular: ${fmtPhone(o.phone)}`,
  ...deliveryRows(o).map(([k, v]) => `${k}: ${v}`),
  ...(o.notes ? [`Indicaciones: ${o.notes.replace(/\n/g, ' / ')}`] : []),
  'Te adjunto la nota de pedido en PDF. Quedo atenta a los datos para el pago.',
].join('\n');
export const waLink = (o: Order) => `https://wa.me/${o.wa}?text=${encodeURIComponent(waText(o))}`;
