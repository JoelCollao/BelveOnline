/* Lo que la tienda envía a POST /api/pedidos y cómo lo comprueba el servidor. TS puro. */
import { sanitizeBag, toStored, type StoredLine } from '../bag/sanitize';
import type { BagLine, Catalog } from '../domain/types';
import { DEPARTMENTS } from '../domain/ubigeo';
import { DELIVERY, EMPTY_FORM, PAY, makeOrder, validateForm, type CheckoutForm, type Order } from './order';

export interface OrderRequest { no: string; form: CheckoutForm; lines: StoredLine[]; total: number }
/** Puerto: registra el pedido. 'repetido' = otra compra ya tiene ese número y hay que generar uno nuevo. Nunca lanza. */
export type RegisterOrder = (r: OrderRequest) => Promise<'ok' | 'repetido' | 'error'>;

export const orderRequest = (o: Order, form: CheckoutForm, lines: BagLine[]): OrderRequest => ({ no: o.no, form, lines: toStored(lines), total: o.total });

const MAX_LINES = 50;
/** Rehace el pedido con el catálogo del servidor: nombres, precios y total nunca salen de lo recibido. null = no válido. */
export function readOrderRequest(raw: unknown, c: Catalog): { order: Order; form: CheckoutForm; shownTotal: number } | null {
  const r = raw as Partial<OrderRequest> | null;
  if (!r || typeof r !== 'object' || typeof r.no !== 'string' || typeof r.total !== 'number' || !Number.isFinite(r.total)) return null;
  const f = r.form as unknown as Record<string, unknown> | undefined;
  if (!f || typeof f !== 'object') return null;
  const keys = Object.keys(EMPTY_FORM);
  if (!keys.every(k => typeof f[k] === 'string')) return null;
  const form = Object.fromEntries(keys.map(k => [k, f[k]])) as unknown as CheckoutForm;
  if (!Object.hasOwn(DELIVERY, form.delivery) || !Object.hasOwn(PAY, form.pay) || !DEPARTMENTS.includes(form.dep)) return null;
  if (Object.keys(validateForm(form)).length) return null;

  if (!Array.isArray(r.lines) || !r.lines.length || r.lines.length > MAX_LINES) return null;
  const lines = sanitizeBag(r.lines, c);
  /* sanitizeBag descarta lo que no reconoce: si falta alguna unidad, el pedido no es fiable */
  if (lines.reduce((a, l) => a + l.qty, 0) !== r.lines.reduce((a, l) => a + Number(l?.q), 0)) return null;

  const m = /^BLV-(\d\d)(\d\d)(\d\d)-([A-HJ-NP-Z2-9]{6})$/.exec(r.no);
  if (!m) return null;
  const order = makeOrder(lines, c, { ...form, code: m[4], date: new Date(2000 + +m[1], +m[2] - 1, +m[3]) });
  return order.no === r.no ? { order, form, shownTotal: r.total } : null;   // distinto = fecha imposible
}
