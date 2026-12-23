/* /api/admin/* sobre el esquema real (migrations/) con el SQLite de Node haciendo de D1. */
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adminApi } from '../../worker/admin';
import { parseSoles, todayLima, validDay } from '../core/admin/pedidos';
import { hashPassword } from '../../worker/clave';
import type { Env } from '../../worker/pedidos';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const dir = new URL('../../migrations/', import.meta.url);
const sql = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');
const PASS = 'clave-de-prueba-1', ORIGIN = 'https://belve.pe';

let hash: string, db: InstanceType<typeof DatabaseSync>, env: Env, allowed: boolean;
const call = (method: string, path: string, o: { body?: unknown; cookie?: string; origin?: string } = {}) => adminApi(new Request(`${ORIGIN}/api/admin/${path}`, {
  method, headers: { Origin: o.origin ?? ORIGIN, ...(o.cookie ? { Cookie: o.cookie } : {}) }, body: o.body === undefined ? undefined : JSON.stringify(o.body),
}), env);
const login = (usuario = 'belve', clave = PASS) => call('POST', 'entrar', { body: { usuario, clave } });
const session = async () => (await login()).headers.get('Set-Cookie')!.split(';')[0];
const orders = async (cookie: string, q = '') => (await call('GET', 'pedidos' + q, { cookie })).json() as Promise<any>;

beforeAll(async () => { hash = await hashPassword(PASS); });
beforeEach(() => {
  db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys = ON'); db.exec(sql); allowed = true;
  db.prepare('INSERT INTO administradores (usuario, clave) VALUES (?, ?)').run('belve', hash);
  db.exec("INSERT INTO clientes (id, dni, nombre, celular) VALUES (1, '01234567', 'Ana Paz', '987654321')");
  const add = db.prepare(`INSERT INTO pedidos (id, numero, codigo_control, cliente_id, nombre, celular, entrega, departamento, provincia, distrito, direccion, subtotal, costo_envio, total, metodo_pago, estado_pedido)
    VALUES (?, ?, 'X', 1, 'Ana Paz', '987654321', 'domicilio', 'Lima', 'Lima', 'Miraflores', 'Av. Larco 100', 100, 10, 110, 'yape', ?)`);
  for (let i = 1; i <= 60; i++) add.run(i, `BLV-${i}`, i === 7 ? 'enviado' : 'por_preparar');
  db.exec("INSERT INTO pedido_items (pedido_id, sku, prenda, color, talla, cantidad, precio_unitario) VALUES (60, 'halter-oliva', 'Halter', 'oliva', 'M', 1, 100)");
  const prepare = (q: string, a: any[] = []) => ({
    bind: (...b: any[]) => prepare(q, b), run: async () => db.prepare(q).run(...a),
    first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }),
  });
  env = { DB: { prepare, batch: async (l: { run(): unknown }[]) => { for (const x of l) await x.run(); } }, LIMITE_LOGIN: { limit: async () => ({ success: allowed }) } } as unknown as Env;
});

describe('/api/admin', () => {
  it('entra con usuario y contraseña; la base no guarda ni la contraseña ni el token', async () => {
    const r = await login(' BELVE ');
    expect(r.status).toBe(200);
    const c = r.headers.get('Set-Cookie')!;
    for (const x of ['HttpOnly', 'Secure', 'SameSite=Strict']) expect(c).toContain(x);
    const token = /=([0-9a-f]{64})/.exec(c)![1];
    const dump = JSON.stringify([db.prepare('SELECT * FROM administradores').all(), db.prepare('SELECT * FROM sesiones').all()]);
    expect(dump).not.toContain(PASS); expect(dump).not.toContain(token);
  });
  it('misma respuesta si falla el usuario o la contraseña', async () => {
    for (const r of [await login('belve', 'otra'), await login('nadie')]) {
      expect(r.status).toBe(401); expect(r.headers.get('Set-Cookie')).toBeNull();
      expect(await r.json()).toEqual({ ok: false, error: 'credenciales' });
    }
  });
  it('sin sesión, con sesión inventada o vencida no se ven pedidos', async () => {
    expect((await call('GET', 'pedidos')).status).toBe(401);
    expect((await call('GET', 'pedidos', { cookie: `__Host-belve_admin=${'a'.repeat(64)}` })).status).toBe(401);
    const cookie = await session();
    expect((await call('GET', 'pedidos', { cookie })).status).toBe(200);
    db.exec("UPDATE sesiones SET vence_en = '2020-01-01T00:00:00Z'");
    expect((await call('GET', 'pedidos', { cookie })).status).toBe(401);
  });
  it('cerrar sesión la invalida en el servidor', async () => {
    const cookie = await session();
    expect((await call('POST', 'salir', { cookie })).status).toBe(200);
    expect((await call('GET', 'pedidos', { cookie })).status).toBe(401);
  });
  it('lista los más recientes con sus prendas, pagina, filtra y busca', async () => {
    const cookie = await session(), a = await orders(cookie);
    expect([a.usuario, a.pedidos.length, a.hayMas, a.resumen.pedidos_registrados]).toEqual(['belve', 50, true, 60]);
    expect(a.pedidos[0]).toMatchObject({ numero: 'BLV-60', dni: '01234567', items: [{ prenda: 'Halter' }] });
    const b = await orders(cookie, '?desde=' + a.pedidos[49].id);
    expect([b.pedidos.length, b.hayMas]).toEqual([10, false]);
    expect((await orders(cookie, '?estado=enviado')).pedidos.map((p: any) => p.id)).toEqual([7]);
    expect((await orders(cookie, '?q=blv-33')).pedidos.map((p: any) => p.id)).toEqual([33]);
    expect((await orders(cookie, '?q=987+654+321')).pedidos).toHaveLength(50);
    expect((await orders(cookie, "?q=%25'")).pedidos).toHaveLength(0);
  });
  it('rechaza otro origen, exceso de intentos, datos y filtros no válidos', async () => {
    expect((await call('POST', 'entrar', { body: {}, origin: 'https://otro.com' })).status).toBe(403);
    expect((await call('POST', 'entrar', { body: { usuario: 1 } })).status).toBe(400);
    expect((await call('POST', 'entrar', { body: 'x'.repeat(3000) })).status).toBe(400);
    const cookie = await session();
    expect((await call('GET', 'pedidos?estado=constructor', { cookie })).status).toBe(400);
    expect((await call('GET', 'pedidos?desde=x', { cookie })).status).toBe(400);
    for (const q of ['pago=constructor', 'orden=x', 'tam=0', 'tam=201']) expect((await call('GET', 'pedidos?' + q, { cookie })).status, q).toBe(400);
    allowed = false;
    expect((await login()).status).toBe(429);
    expect((await call('POST', 'registrar', { body: { usuario: 'nueva', clave: PASS } })).status).toBe(429);
  });

  const act = async (path: string, body: object, cookie: string) => { const r = await call('POST', path, { body, cookie }); return { status: r.status, ...await r.json() as any }; };
  const cambios = { estado_pedido: 'por_preparar', categoria: '', fecha_preparacion: '', fecha_envio: '', fecha_entrega: '', empresa_transporte: '', numero_seguimiento: '', observaciones: '' };

  it('pagos parciales: actualizan estado, saldo y resumen; nunca superan el saldo', async () => {
    const cookie = await session(), pago = { pedido: 60, monto: 40, metodo: 'plin', dia: todayLima() };
    const a = await act('pagos/agregar', pago, cookie);
    expect(a.pedido).toMatchObject({ estado_pago: 'pago_parcial', monto_pagado: 40, saldo_pendiente: 70, items: [{ prenda: 'Halter' }], pagos: [{ monto: 40, metodo: 'plin' }] });
    expect(a.resumen).toMatchObject({ pedidos_pago_parcial: 1, total_recibido: 40 });
    expect((await act('pagos/agregar', { ...pago, monto: 71 }, cookie)).status).toBe(409);
    expect((await act('pagos/agregar', { ...pago, monto: 70, dia: '2026-01-05' }, cookie)).pedido.estado_pago).toBe('pagado');
    expect((await act('pagos/agregar', { ...pago, monto: 1 }, cookie)).status).toBe(409);
    expect((await orders(cookie, '?pago=pagado')).pedidos.map((p: any) => p.id)).toEqual([60]);
    expect((await act('pagos/quitar', { id: a.pedido.pagos[0].id }, cookie)).pedido).toMatchObject({ estado_pago: 'pago_parcial', monto_pagado: 70 });
    expect((await act('pagos/quitar', { id: 999 }, cookie)).status).toBe(409);
    for (const x of [{ monto: 1.5 }, { monto: -1 }, { metodo: 'constructor' }, { dia: '2026-02-30' }, { dia: '2999-01-01' }, { pedido: '60' }])
      expect((await act('pagos/agregar', { ...pago, ...x }, cookie)).status, JSON.stringify(x)).toBe(400);
  });
  it('seguimiento: guarda, pone la fecha de hoy al cambiar de estado y detecta cambios cruzados', async () => {
    const cookie = await session(), p = (await orders(cookie)).pedidos[0], base = { ...cambios, id: p.id, actualizado_en: p.actualizado_en };
    const a = await act('pedidos/guardar', { ...base, estado_pedido: 'enviado', empresa_transporte: ' Shalom ', numero_seguimiento: 'S-1', observaciones: 'Frágil' }, cookie);
    expect(a.pedido).toMatchObject({ estado_pedido: 'enviado', fecha_envio: todayLima(), fecha_preparacion: null, empresa_transporte: 'Shalom', numero_seguimiento: 'S-1', observaciones: 'Frágil', categoria: null });
    expect(a.resumen.pedidos_enviados).toBe(2);
    expect((await act('pedidos/guardar', base, cookie)).status).toBe(409);   // versión antigua
    const b = await act('pedidos/guardar', { ...base, actualizado_en: a.pedido.actualizado_en, estado_pedido: 'entregado', fecha_entrega: '2026-12-01' }, cookie);
    expect(b.pedido).toMatchObject({ estado_pedido: 'entregado', fecha_entrega: '2026-12-01', fecha_envio: null });
    for (const x of [{ estado_pedido: 'x' }, { fecha_envio: 'ayer' }, { observaciones: 'x'.repeat(1001) }, { categoria: null }])
      expect((await act('pedidos/guardar', { ...base, actualizado_en: b.pedido.actualizado_en, ...x }, cookie)).status, JSON.stringify(x).slice(0, 40)).toBe(400);
  });
  it('un pedido cancelado no admite pagos', async () => {
    db.exec("UPDATE pedidos SET estado_pedido = 'cancelado' WHERE id = 5");
    expect((await act('pagos/agregar', { pedido: 5, monto: 10, metodo: 'yape', dia: todayLima() }, await session())).status).toBe(409);
  });
  it('ordena por antigüedad y pagina en ese orden', async () => {
    const cookie = await session(), a = await orders(cookie, '?orden=antiguos&tam=2');
    expect(a.pedidos.map((p: any) => p.id)).toEqual([1, 2]);
    expect((await orders(cookie, '?orden=antiguos&tam=2&desde=2')).pedidos.map((p: any) => p.id)).toEqual([3, 4]);
  });

  it('registro: guarda solo la huella y no entra hasta que la aprueban; eliminarla cierra su sesión', async () => {
    const nueva = { usuario: ' Nueva ', clave: 'otra-clave-larga' };
    expect((await call('POST', 'registrar', { body: nueva })).status).toBe(201);
    const row = db.prepare("SELECT * FROM administradores WHERE usuario = 'nueva'").get() as any;
    expect(row.estado).toBe('pendiente'); expect(row.clave).toMatch(/^pbkdf2\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    const blocked = await login('nueva', nueva.clave);
    expect([blocked.status, blocked.headers.get('Set-Cookie')]).toEqual([403, null]);
    expect((await login('nueva', 'mala')).status).toBe(401);
    expect((await call('POST', 'registrar', { body: { ...nueva, clave: 'intento-de-robo' } })).status).toBe(409);
    expect((db.prepare("SELECT clave FROM administradores WHERE usuario = 'nueva'").get() as any).clave).toBe(row.clave);

    const cookie = await session();
    expect(JSON.stringify(await (await call('GET', 'usuarios', { cookie })).json())).not.toContain('pbkdf2');
    expect((await act('usuarios/aprobar', { id: row.id }, cookie)).status).toBe(200);
    const ok = await login('nueva', nueva.clave), hers = ok.headers.get('Set-Cookie')!.split(';')[0];
    expect((await call('GET', 'pedidos', { cookie: hers })).status).toBe(200);
    expect((await act('usuarios/eliminar', { id: row.id }, cookie)).status).toBe(200);
    expect((await call('GET', 'pedidos', { cookie: hers })).status).toBe(401);
    expect((await act('usuarios/eliminar', { id: 1 }, cookie)).status).toBe(400);   // la propia
  });
  it('registro: rechaza usuario o contraseña no válidos y limita las cuentas por aprobar', async () => {
    for (const body of [{ usuario: 'ab', clave: PASS }, { usuario: "x' OR 1", clave: PASS }, { usuario: 'corta', clave: 'admin123' }, { usuario: 'sinclave' }, []])
      expect((await call('POST', 'registrar', { body })).status, JSON.stringify(body)).toBe(400);
    for (let i = 0; i < 20; i++) db.exec(`INSERT INTO administradores (usuario, clave, estado) VALUES ('p${i}x', 'x', 'pendiente')`);
    expect((await call('POST', 'registrar', { body: { usuario: 'otra', clave: PASS } })).status).toBe(429);
  });
  it('sin sesión no se puede leer ni cambiar nada', async () => {
    for (const path of ['pedidos/guardar', 'pagos/agregar', 'pagos/quitar', 'usuarios/aprobar', 'usuarios/eliminar']) expect((await call('POST', path, { body: { id: 1 } })).status, path).toBe(401);
    expect((await call('GET', 'usuarios')).status).toBe(401);
  });
  it('importes y fechas', () => {
    expect(['49.90', '49,9', 'S/ 1,250.00', '1,250', '0', 'abc', '1.234', '-5', ''].map(parseSoles)).toEqual([4990, 4990, 125000, 125000, null, null, null, null, null]);
    expect([validDay('2028-02-29'), validDay('2026-02-29'), validDay('2026-13-01')]).toEqual([true, false, false]);
    expect(todayLima(Date.parse('2026-12-24T04:59:00Z'))).toBe('2026-12-23');
  });
});
