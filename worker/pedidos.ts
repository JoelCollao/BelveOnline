/* POST /api/pedidos: guarda en D1 el pedido confirmado en la tienda. */
import { fmt2 } from '../src/core/checkout/order';
import { readOrderRequest } from '../src/core/checkout/orderRequest';
import type { Catalog } from '../src/core/domain/types';

/* Lo que se usa de D1 (los tipos oficiales piden TypeScript 5.7+) */
interface Statement { bind(...v: (string | number | null)[]): Statement; first<T = unknown>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<unknown> }
interface D1Database { prepare(sql: string): Statement; batch(s: Statement[]): Promise<unknown> }

interface Limiter { limit(o: { key: string }): Promise<{ success: boolean }> }
export interface Env {
  DB: D1Database;
  LIMITE_PEDIDOS: Limiter;
  LIMITE_LOGIN: Limiter;
}

const MAX_BODY = 16_384;
const reply = (status: number, error?: string) =>
  Response.json(error ? { ok: false, error } : { ok: true }, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const cents = (n: number) => Math.round(n * 100);

export async function postPedido(req: Request, env: Env, catalog: Catalog): Promise<Response> {
  if (req.method !== 'POST') return reply(405, 'metodo');
  if (req.headers.get('Origin') !== new URL(req.url).origin) return reply(403, 'origen');
  if (!(await env.LIMITE_PEDIDOS.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success) return reply(429, 'limite');
  if (Number(req.headers.get('Content-Length')) > MAX_BODY) return reply(413, 'tamano');

  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return reply(413, 'tamano');
    raw = JSON.parse(text);
  } catch { return reply(400, 'json'); }
  const read = readOrderRequest(raw, catalog);
  if (!read) return reply(400, 'datos');

  const { order: o, form, shownTotal } = read, d = o.delivery;
  /* pestaña abierta desde antes de un cambio de precios: se guarda el precio real y se avisa a BELVÉ */
  const aviso = cents(shownTotal) === cents(o.total) ? '' : `La nota de la clienta muestra ${fmt2(shownTotal)}, pero el total según el catálogo es ${fmt2(o.total)}.`;

  try {
    /* batch = transacción: o se guarda todo o nada */
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO clientes (dni, nombre, celular) VALUES (?1, ?2, ?3)
        ON CONFLICT (dni) DO UPDATE SET nombre = excluded.nombre, celular = excluded.celular, actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`)
        .bind(o.dni, o.name, o.phone),
      env.DB.prepare(`INSERT INTO pedidos (numero, codigo_control, cliente_id, nombre, celular, entrega, departamento, provincia, distrito,
          direccion, agencia_shalom, indicaciones, subtotal, costo_envio, total, metodo_pago, observaciones, privacidad)
        VALUES (?1, ?2, (SELECT id FROM clientes WHERE dni = ?3), ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)`)
        .bind(o.no, o.check, o.dni, o.name, o.phone, d.type, d.dep, d.prov, d.dist,
          d.type === 'domicilio' ? d.place : null, d.type === 'shalom' ? d.place : null, o.notes,
          cents(o.sub), cents(o.ship.price), cents(o.total), form.pay, aviso, form.privacy),
      ...o.items.map(i => env.DB.prepare(`INSERT INTO pedido_items (pedido_id, sku, prenda, color, talla, cantidad, precio_unitario)
        VALUES ((SELECT id FROM pedidos WHERE numero = ?1), ?2, ?3, ?4, ?5, ?6, ?7)`)
        .bind(o.no, i.sku, i.name, i.color, i.size, i.qty, cents(i.unit))),
    ]);
    return reply(201);
  } catch (e) {
    /* reintento de un pedido que sí se guardó (se perdió la respuesta): no es un error */
    if (String(e).includes('UNIQUE constraint failed: pedidos.numero')) {
      const same = await env.DB.prepare('SELECT 1 FROM vista_pedidos WHERE numero = ?1 AND dni = ?2 AND codigo_control = ?3').bind(o.no, o.dni, o.check).first();
      return same ? reply(200) : reply(409, 'numero');
    }
    console.error('No se pudo guardar el pedido', o.no, String(e));   // sin datos personales
    return reply(500, 'servidor');
  }
}
