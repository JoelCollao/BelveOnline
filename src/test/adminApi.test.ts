/* /api/admin/* sobre el esquema real (migrations/) con el SQLite de Node haciendo de D1. */
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adminApi } from '../../worker/admin';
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
    const b = await orders(cookie, '?antes=' + a.pedidos[49].id);
    expect([b.pedidos.length, b.hayMas]).toEqual([10, false]);
    expect((await orders(cookie, '?estado=enviado')).pedidos.map((p: any) => p.id)).toEqual([7]);
    expect((await orders(cookie, '?q=blv-33')).pedidos.map((p: any) => p.id)).toEqual([33]);
    expect((await orders(cookie, '?q=987+654+321')).pedidos).toHaveLength(50);
    expect((await orders(cookie, "?q=%25'")).pedidos).toHaveLength(0);
  });
  it('rechaza otro origen, exceso de intentos, datos y filtros no válidos', async () => {
    expect((await call('POST', 'entrar', { body: {}, origin: 'https://otro.com' })).status).toBe(403);
    expect((await call('POST', 'entrar', { body: { usuario: 1 } })).status).toBe(400);
    expect((await call('POST', 'entrar', { body: 'x'.repeat(3000) })).status).toBe(413);
    const cookie = await session();
    expect((await call('GET', 'pedidos?estado=constructor', { cookie })).status).toBe(400);
    expect((await call('GET', 'pedidos?antes=x', { cookie })).status).toBe(400);
    allowed = false;
    expect((await login()).status).toBe(429);
  });
});
