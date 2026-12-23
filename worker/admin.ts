/* /api/admin/*: inicio de sesión y consulta de pedidos. Todo lo que no sea entrar exige sesión. */
import { ESTADOS_PEDIDO, type AdminItem, type AdminPedido, type AdminResumen } from '../src/core/admin/pedidos';
import { checkPassword, randomToken, sha256 } from './clave';
import type { Env } from './pedidos';

const COOKIE = '__Host-belve_admin', HOURS = 12, PAGE = 50, MAX_BODY = 2048;
const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ', 'now')";
const reply = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const fail = (status: number, error: string) => reply(status, { ok: false, error });
const cookie = (value: string, maxAge: number) => ({ 'Set-Cookie': `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict` });
const readToken = (req: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') ?? '')?.[1] ?? null;

export async function adminApi(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url), route = `${req.method} ${url.pathname.slice('/api/admin/'.length)}`;
  if (req.method !== 'GET' && req.headers.get('Origin') !== url.origin) return fail(403, 'origen');
  try {
    if (route === 'POST entrar') return await login(req, env);
    const token = readToken(req), hash = token && await sha256(token);
    const admin = hash && await env.DB.prepare(`SELECT a.usuario FROM sesiones s JOIN administradores a ON a.id = s.admin_id WHERE s.token_hash = ?1 AND s.vence_en > ${NOW}`)
      .bind(hash).first<{ usuario: string }>();
    if (!admin) return fail(401, 'sesion');
    if (route === 'POST salir') {
      await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?1').bind(hash).run();
      return reply(200, { ok: true }, cookie('', 0));
    }
    if (route === 'GET pedidos') return await list(url.searchParams, env, admin.usuario);
    return fail(404, 'ruta');
  } catch (e) {
    console.error('Error en el panel', route, String(e));
    return fail(500, 'servidor');
  }
}

async function login(req: Request, env: Env) {
  if (!(await env.LIMITE_LOGIN.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success) return fail(429, 'limite');
  if (Number(req.headers.get('Content-Length')) > MAX_BODY) return fail(413, 'tamano');
  const text = await req.text();
  if (text.length > MAX_BODY) return fail(413, 'tamano');
  let body: { usuario?: unknown; clave?: unknown } | null;
  try { body = JSON.parse(text); } catch { return fail(400, 'json'); }
  if (typeof body?.usuario !== 'string' || typeof body.clave !== 'string') return fail(400, 'datos');

  const admin = await env.DB.prepare('SELECT id, clave FROM administradores WHERE usuario = ?1').bind(body.usuario.trim().toLowerCase()).first<{ id: number; clave: string }>();
  if (!(await checkPassword(body.clave, admin?.clave ?? null)) || !admin) return fail(401, 'credenciales');

  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM sesiones WHERE vence_en <= ${NOW}`),
    env.DB.prepare(`INSERT INTO sesiones (token_hash, admin_id, vence_en) VALUES (?1, ?2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+${HOURS} hours'))`).bind(await sha256(token), admin.id),
  ]);
  return reply(200, { ok: true }, cookie(token, HOURS * 3600));
}

async function list(p: URLSearchParams, env: Env, usuario: string) {
  const estado = p.get('estado') ?? '', antes = Number(p.get('antes') ?? 0);
  if ((estado && !Object.hasOwn(ESTADOS_PEDIDO, estado)) || !Number.isSafeInteger(antes) || antes < 0) return fail(400, 'filtro');
  let q = (p.get('q') ?? '').trim().slice(0, 60);
  if (/^[\d ]+$/.test(q)) q = q.replace(/ /g, '');   // «987 654 321»

  const [resumen, found] = await Promise.all([
    env.DB.prepare('SELECT pedidos_registrados, pedidos_por_enviar, pedidos_pendientes_pago, total_ventas, total_recibido FROM resumen_ventas').first<AdminResumen>(),
    env.DB.prepare(`SELECT id, numero, codigo_control, fecha_compra, nombre, dni, celular, entrega, departamento, provincia, distrito, direccion, agencia_shalom,
        indicaciones, observaciones, subtotal, costo_envio, total, monto_pagado, saldo_pendiente, metodo_pago, estado_pago, estado_pedido, cantidad_prendas,
        empresa_transporte, numero_seguimiento
      FROM vista_pedidos
      WHERE (?1 = '' OR estado_pedido = ?1) AND (?2 = 0 OR id < ?2)
        AND (?3 = '' OR instr(lower(numero || ' ' || nombre || ' ' || dni || ' ' || celular), lower(?3)) > 0)
      ORDER BY id DESC LIMIT ${PAGE + 1}`).bind(estado, antes, q).all<Omit<AdminPedido, 'items'>>(),
  ]);
  const rows = found.results.slice(0, PAGE);
  const items = await env.DB.prepare(`SELECT pedido_id, sku, prenda, color, talla, cantidad, precio_unitario FROM pedido_items
    WHERE pedido_id IN (SELECT value FROM json_each(?1)) ORDER BY id`).bind(JSON.stringify(rows.map(r => r.id))).all<AdminItem & { pedido_id: number }>();
  return reply(200, { usuario, resumen, hayMas: found.results.length > PAGE, pedidos: rows.map(r => ({ ...r, items: items.results.filter(i => i.pedido_id === r.id) })) });
}
