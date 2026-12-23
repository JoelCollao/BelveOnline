/* POST /api/pedidos sobre el esquema real (migrations/) con el SQLite de Node haciendo de D1. */
import fs from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_FORM, PRIVACY_VERSION, makeOrder, type CheckoutForm } from '../core/checkout/order';
import { orderRequest } from '../core/checkout/orderRequest';
import type { BagLine, Catalog } from '../core/domain/types';
import { postPedido, type Env } from '../../worker/pedidos';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const dir = new URL('../../migrations/', import.meta.url);
const sql = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');

const cat = {
  products: { halter: { id: 'halter', name: 'Halter', price: { amount: 12990, currency: 'PEN' }, sizes: ['S', 'M'] } },
  variants: ['burdeos', 'oliva'].map((c, i) => ({ id: 'halter-' + c, productId: 'halter', colorName: c, hex: '#700', order: i, photos: [{ small: '/a.webp' }], looks: [] })),
} as unknown as Catalog;
const form: CheckoutForm = { ...EMPTY_FORM, name: 'Ana Paz', dni: '01234567', phone: '987654321', dep: 'Lima', prov: 'Lima', dist: 'Miraflores', address: 'Av. Larco 100', notes: 'Llamar antes', privacy: PRIVACY_VERSION };
const lines: BagLine[] = [{ variantId: 'halter-burdeos', size: 'M', qty: 2 }, { variantId: 'halter-oliva', size: 'S', qty: 1 }];
const request = (code = 'ABCDEF', f = form) => orderRequest(makeOrder(lines, cat, { ...f, code, date: new Date(2026, 11, 23) }), f, lines);

let db: InstanceType<typeof DatabaseSync>, env: Env, allowed: boolean;
const row = (q: string) => ({ ...(db.prepare(q).get() as Record<string, any>) });
const count = (t: string) => row(`SELECT COUNT(*) n FROM ${t}`).n;
const post = (body: unknown, init: RequestInit = {}) => postPedido(new Request('https://belve.pe/api/pedidos', {
  method: 'POST', headers: { Origin: 'https://belve.pe' }, body: typeof body === 'string' ? body : JSON.stringify(body), ...init,
}), env, cat).then(r => r.status);

beforeEach(() => {
  db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); allowed = true;
  const prepare = (q: string, args: any[] = []) => ({ bind: (...a: any[]) => prepare(q, a), run: () => db.prepare(q).run(...args), first: async () => db.prepare(q).get(...args) ?? null });
  const batch = async (list: { run(): unknown }[]) => { db.exec('BEGIN'); try { const r = list.map(x => x.run()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  env = { DB: { prepare, batch }, LIMITE_PEDIDOS: { limit: async () => ({ success: allowed }) } } as unknown as Env;
});

describe('POST /api/pedidos', () => {
  it('guarda clienta, pedido y prendas en céntimos', async () => {
    expect(await post(request())).toBe(201);
    expect(row('SELECT * FROM vista_pedidos')).toMatchObject({
      numero: 'BLV-261223-ABCDEF', codigo_control: makeOrder(lines, cat, { ...form, code: 'ABCDEF', date: new Date(2026, 11, 23) }).check,
      dni: '01234567', nombre: 'Ana Paz', direccion: 'Av. Larco 100', agencia_shalom: null, indicaciones: 'Llamar antes', observaciones: '',
      subtotal: 38970, costo_envio: 1000, total: 39970, cantidad_prendas: 3, estado_pago: 'pendiente', estado_pedido: 'por_preparar', privacidad: PRIVACY_VERSION,
    });
    expect(row("SELECT prenda, color, talla, cantidad, precio_unitario FROM pedido_items WHERE sku = 'halter-burdeos'"))
      .toEqual({ prenda: 'Halter', color: 'burdeos', talla: 'M', cantidad: 2, precio_unitario: 12990 });
  });
  it('agencia Shalom', async () => {
    expect(await post(request('ABCDEF', { ...form, delivery: 'shalom', address: '', agency: 'Shalom Wanchaq' }))).toBe(201);
    expect(row('SELECT entrega, direccion, agencia_shalom FROM pedidos')).toEqual({ entrega: 'shalom', direccion: null, agencia_shalom: 'Shalom Wanchaq' });
  });
  it('reintentar no duplica; el mismo número con otros datos se rechaza', async () => {
    await post(request());
    expect(await post(request())).toBe(200);
    expect(await post(request('ABCDEF', { ...form, dni: '99999999' }))).toBe(409);
    expect([count('pedidos'), count('pedido_items'), count('clientes')]).toEqual([1, 2, 1]);
  });
  it('segunda compra: misma clienta con datos nuevos, y el pedido anterior conserva los suyos', async () => {
    await post(request());
    expect(await post(request('GHJKLM', { ...form, phone: '911111111' }))).toBe(201);
    expect([count('clientes'), count('pedidos')]).toEqual([1, 2]);
    expect(row('SELECT celular FROM clientes').celular).toBe('911111111');
    expect(row("SELECT celular FROM pedidos WHERE numero = 'BLV-261223-ABCDEF'").celular).toBe('987654321');
  });
  it('el total manipulado o antiguo no cuenta: guarda el del catálogo y deja aviso', async () => {
    expect(await post({ ...request(), total: 1 })).toBe(201);
    const p = row('SELECT total, observaciones FROM pedidos');
    expect(p.total).toBe(39970);
    expect(p.observaciones).toContain('S/ 1.00');
  });
  it('rechaza datos no válidos sin guardar nada', async () => {
    const r = request();
    const bad: unknown[] = ['{', 'null', {}, { ...r, no: 'BLV-269999-ABCDEF' }, { ...r, no: 'x' }, { ...r, lines: [] }, { ...r, lines: [null] },
      { ...r, lines: [...r.lines, { id: 'falsa', s: 'M', q: 1 }] }, { ...r, lines: [{ id: 'halter-oliva', s: 'S', q: -1 }] }, { ...r, lines: [{ id: 'halter-oliva', s: 'S', q: 1000 }] },
      { ...r, form: { ...form, dni: '123' } }, { ...r, form: { ...form, privacy: '' } }, { ...r, form: { ...form, privacy: undefined } }, { ...r, form: { ...form, dni: 1234567 } }, { ...r, form: { ...form, pay: 'constructor' } }, { ...r, form: { ...form, dep: 'constructor', prov: 'name', dist: 'Object' } }];
    for (const b of bad) expect(await post(b), JSON.stringify(b)).toBe(400);
    expect(count('clientes')).toBe(0);
  });
  it('método, origen, tamaño y límite por IP', async () => {
    expect(await post('', { method: 'GET', body: undefined })).toBe(405);
    expect(await post(request(), { headers: { Origin: 'https://otro.com' } })).toBe(403);
    expect(await post('x'.repeat(20_000))).toBe(413);
    allowed = false;
    expect(await post(request())).toBe(429);
    expect(count('pedidos')).toBe(0);
  });
  it('si la base falla responde 500 y no registra datos personales en el log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    db.exec('DROP TABLE pagos; DROP VIEW resumen_ventas; DROP VIEW vista_pedidos; DROP TABLE pedido_items');
    expect(await post(request())).toBe(500);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/01234567|987654321|Ana Paz|Larco/);
    expect(count('clientes')).toBe(0);
    log.mockRestore();
  });
});
