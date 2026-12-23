/* /api/admin/*: cuentas, pedidos, pagos y seguimiento. Todo lo que no sea entrar o registrarse exige la sesión de una cuenta aprobada. */
import {
  CLAVE_MAX, CLAVE_MIN, ESTADOS_PAGO, ESTADOS_PEDIDO, MAX_OBSERVACIONES, MAX_TEXTO, USUARIO_OK, todayLima, validDay,
  type AdminItem, type AdminPago, type AdminPedido, type AdminResumen, type AdminUsuario,
} from '../src/core/admin/pedidos';
import { PAY } from '../src/core/checkout/order';
import { checkPassword, hashPassword, randomToken, sha256 } from './clave';
import type { Env } from './pedidos';

const COOKIE = '__Host-belve_admin', HOURS = 12, PAGE = 50, PAGE_MAX = 200, MAX_PENDING = 20;
const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ', 'now')";
const reply = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const fail = (status: number, error: string) => reply(status, { ok: false, error });
const cookie = (value: string, maxAge: number) => ({ 'Set-Cookie': `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict` });
const readToken = (req: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') ?? '')?.[1] ?? null;

/** Cuerpo JSON (objeto) o null si no es válido o es demasiado grande. */
async function readBody(req: Request, max: number): Promise<Record<string, unknown> | null> {
  if (Number(req.headers.get('Content-Length')) > max) return null;
  const text = await req.text();
  if (text.length > max) return null;
  try { const b = JSON.parse(text); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}
const isId = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) > 0;

export async function adminApi(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url), route = `${req.method} ${url.pathname.slice('/api/admin/'.length)}`;
  if (req.method !== 'GET' && req.headers.get('Origin') !== url.origin) return fail(403, 'origen');
  try {
    if (route === 'POST entrar') return await login(req, env);
    if (route === 'POST registrar') return await register(req, env);
    const token = readToken(req), hash = token && await sha256(token);
    const admin = hash && await env.DB.prepare(`SELECT a.id, a.usuario FROM sesiones s JOIN administradores a ON a.id = s.admin_id WHERE s.token_hash = ?1 AND a.estado = 'activo' AND s.vence_en > ${NOW}`)
      .bind(hash).first<{ id: number; usuario: string }>();
    if (!admin) return fail(401, 'sesion');
    if (route === 'POST salir') {
      await env.DB.prepare('DELETE FROM sesiones WHERE token_hash = ?1').bind(hash).run();
      return reply(200, { ok: true }, cookie('', 0));
    }
    if (route === 'GET pedidos') return await list(url.searchParams, env, admin.usuario);
    if (route === 'GET usuarios') return reply(200, { usuarios: (await env.DB.prepare('SELECT id, usuario, estado, creado_en FROM administradores ORDER BY estado DESC, usuario').all<AdminUsuario>()).results });
    if (req.method !== 'POST') return fail(404, 'ruta');
    const body = await readBody(req, 8192);
    if (!body) return fail(400, 'json');
    switch (route) {
      case 'POST pedidos/guardar': return await saveOrder(body, env);
      case 'POST pagos/agregar': return await addPayment(body, env);
      case 'POST pagos/quitar': {
        if (!isId(body.id)) return fail(400, 'datos');
        const gone = await env.DB.prepare('DELETE FROM pagos WHERE id = ?1 RETURNING pedido_id').bind(body.id).first<{ pedido_id: number }>();
        return gone ? await saved(gone.pedido_id, env) : fail(409, 'conflicto');
      }
      case 'POST usuarios/aprobar': case 'POST usuarios/eliminar': {
        if (!isId(body.id) || body.id === admin.id) return fail(400, 'datos');   // nadie se elimina a sí mismo: siempre queda una cuenta
        const sql = route.endsWith('aprobar') ? "UPDATE administradores SET estado = 'activo', actualizado_en = " + NOW + ' WHERE id = ?1 RETURNING id' : 'DELETE FROM administradores WHERE id = ?1 RETURNING id';
        return await env.DB.prepare(sql).bind(body.id).first() ? reply(200, { ok: true }) : fail(404, 'usuario');
      }
    }
    return fail(404, 'ruta');
  } catch (e) {
    console.error('Error en el panel', route, String(e));
    return fail(500, 'servidor');
  }
}

async function login(req: Request, env: Env) {
  if (!(await env.LIMITE_LOGIN.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success) return fail(429, 'limite');
  const body = await readBody(req, 2048);
  if (typeof body?.usuario !== 'string' || typeof body.clave !== 'string') return fail(400, 'datos');

  const admin = await env.DB.prepare('SELECT id, clave, estado FROM administradores WHERE usuario = ?1').bind(body.usuario.trim().toLowerCase()).first<{ id: number; clave: string; estado: string }>();
  if (!(await checkPassword(body.clave, admin?.clave ?? null)) || !admin) return fail(401, 'credenciales');
  if (admin.estado !== 'activo') return fail(403, 'pendiente');   // solo lo sabe quien acierta la contraseña

  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM sesiones WHERE vence_en <= ${NOW}`),
    env.DB.prepare(`INSERT INTO sesiones (token_hash, admin_id, vence_en) VALUES (?1, ?2, strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '+${HOURS} hours'))`).bind(await sha256(token), admin.id),
  ]);
  return reply(200, { ok: true }, cookie(token, HOURS * 3600));
}

async function register(req: Request, env: Env) {
  if (!(await env.LIMITE_LOGIN.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'local' })).success) return fail(429, 'limite');
  const body = await readBody(req, 2048), usuario = typeof body?.usuario === 'string' ? body.usuario.trim().toLowerCase() : '', clave = body?.clave;
  if (!USUARIO_OK.test(usuario) || typeof clave !== 'string' || clave.length < CLAVE_MIN || clave.length > CLAVE_MAX) return fail(400, 'datos');
  const free = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM administradores WHERE usuario = ?1) usado, (SELECT COUNT(*) FROM administradores WHERE estado = 'pendiente') pendientes")
    .bind(usuario).first<{ usado: number; pendientes: number }>();
  if (free!.usado) return fail(409, 'ocupado');
  if (free!.pendientes >= MAX_PENDING) return fail(429, 'limite');
  const done = await env.DB.prepare("INSERT INTO administradores (usuario, clave, estado) VALUES (?1, ?2, 'pendiente') ON CONFLICT (usuario) DO NOTHING RETURNING id")
    .bind(usuario, await hashPassword(clave)).first();
  return done ? reply(201, { ok: true }) : fail(409, 'ocupado');
}

async function saveOrder(b: Record<string, unknown>, env: Env) {
  const text = (k: string, max: number) => typeof b[k] === 'string' && (b[k] as string).length <= max ? (b[k] as string).trim() : null;
  const estado = text('estado_pedido', 30), notas = text('observaciones', MAX_OBSERVACIONES);
  const short = ['categoria', 'empresa_transporte', 'numero_seguimiento'].map(k => text(k, MAX_TEXTO));
  const days = ['fecha_preparacion', 'fecha_envio', 'fecha_entrega'].map(k => text(k, 10));
  if (!isId(b.id) || typeof b.actualizado_en !== 'string' || !estado || !Object.hasOwn(ESTADOS_PEDIDO, estado) || notas === null
    || short.includes(null) || days.some(d => d === null || (d && !validDay(d)))) return fail(400, 'datos');
  /* al pasar a un estado sin haber puesto su fecha, se anota la de hoy */
  const day = (n: number, e: string) => `COALESCE(?${n}, CASE WHEN ?2 = '${e}' AND estado_pedido <> ?2 THEN ?11 END)`;
  const done = await env.DB.prepare(`UPDATE pedidos SET estado_pedido = ?2, categoria = ?3, empresa_transporte = ?4, numero_seguimiento = ?5,
      fecha_preparacion = ${day(6, 'en_preparacion')}, fecha_envio = ${day(7, 'enviado')}, fecha_entrega = ${day(8, 'entregado')},
      observaciones = ?9, actualizado_en = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?1 AND actualizado_en = ?10 RETURNING id`)
    .bind(b.id, estado, ...short.map(x => x || null), ...days.map(x => x || null), notas, b.actualizado_en, todayLima()).first();
  return done ? saved(b.id, env) : fail(409, 'conflicto');   // alguien lo cambió desde que se abrió
}

async function addPayment(b: Record<string, unknown>, env: Env) {
  if (!isId(b.pedido) || !isId(b.monto) || typeof b.metodo !== 'string' || !Object.hasOwn(PAY, b.metodo)
    || typeof b.dia !== 'string' || !validDay(b.dia) || b.dia > todayLima()) return fail(400, 'datos');
  /* se comprueba e inserta a la vez: dos clics no cobran dos veces el mismo saldo */
  const done = await env.DB.prepare(`INSERT INTO pagos (pedido_id, monto, metodo, confirmado_en)
    SELECT id, ?2, ?3, ?4 FROM vista_pedidos WHERE id = ?1 AND estado_pedido <> 'cancelado' AND saldo_pendiente >= ?2 RETURNING id`)
    .bind(b.pedido, b.monto, b.metodo, b.dia === todayLima() ? new Date().toISOString().slice(0, 19) + 'Z' : b.dia + 'T17:00:00Z').first();   // otro día: mediodía en Perú
  return done ? saved(b.pedido, env) : fail(409, 'conflicto');
}

const COLUMNS = `id, numero, codigo_control, categoria, fecha_compra, nombre, dni, celular, entrega, departamento, provincia, distrito, direccion, agencia_shalom,
  indicaciones, observaciones, subtotal, costo_envio, total, monto_pagado, saldo_pendiente, metodo_pago, estado_pago, fecha_confirmacion_pago, estado_pedido, cantidad_prendas,
  fecha_preparacion, fecha_envio, fecha_entrega, empresa_transporte, numero_seguimiento, actualizado_en`;
type Row = Omit<AdminPedido, 'items' | 'pagos'>;
const summary = (env: Env) => env.DB.prepare('SELECT * FROM resumen_ventas').first<AdminResumen>();
async function withDetail(rows: Row[], env: Env): Promise<AdminPedido[]> {
  const ids = JSON.stringify(rows.map(r => r.id));
  const [items, pagos] = await Promise.all([
    env.DB.prepare('SELECT pedido_id, sku, prenda, color, talla, cantidad, precio_unitario FROM pedido_items WHERE pedido_id IN (SELECT value FROM json_each(?1)) ORDER BY id').bind(ids).all<AdminItem & { pedido_id: number }>(),
    env.DB.prepare('SELECT pedido_id, id, monto, metodo, confirmado_en FROM pagos WHERE pedido_id IN (SELECT value FROM json_each(?1)) ORDER BY confirmado_en, id').bind(ids).all<AdminPago & { pedido_id: number }>(),
  ]);
  return rows.map(r => ({ ...r, items: items.results.filter(i => i.pedido_id === r.id), pagos: pagos.results.filter(g => g.pedido_id === r.id) }));
}
async function saved(id: number, env: Env) {
  const row = await env.DB.prepare(`SELECT ${COLUMNS} FROM vista_pedidos WHERE id = ?1`).bind(id).first<Row>();
  return reply(200, { pedido: (await withDetail([row!], env))[0], resumen: await summary(env) });
}

async function list(p: URLSearchParams, env: Env, usuario: string) {
  const estado = p.get('estado') ?? '', pago = p.get('pago') ?? '', orden = p.get('orden') ?? 'recientes', desde = Number(p.get('desde') ?? 0), tam = Number(p.get('tam') ?? PAGE);
  if ((estado && !Object.hasOwn(ESTADOS_PEDIDO, estado)) || (pago && !Object.hasOwn(ESTADOS_PAGO, pago)) || !['recientes', 'antiguos'].includes(orden)
    || !Number.isSafeInteger(desde) || desde < 0 || !Number.isSafeInteger(tam) || tam < 1 || tam > PAGE_MAX) return fail(400, 'filtro');
  let q = (p.get('q') ?? '').trim().slice(0, 60);
  if (/^[\d ]+$/.test(q)) q = q.replace(/ /g, '');   // «987 654 321»
  const old = orden === 'antiguos';

  const [resumen, found] = await Promise.all([
    summary(env),
    /* el id crece con la fecha de compra: ordena y marca desde dónde sigue la página */
    env.DB.prepare(`SELECT ${COLUMNS} FROM vista_pedidos
      WHERE (?1 = '' OR estado_pedido = ?1) AND (?2 = 0 OR id ${old ? '>' : '<'} ?2) AND (?4 = '' OR estado_pago = ?4)
        AND (?3 = '' OR instr(lower(numero || ' ' || nombre || ' ' || dni || ' ' || celular), lower(?3)) > 0)
      ORDER BY id ${old ? 'ASC' : 'DESC'} LIMIT ?5`).bind(estado, desde, q, pago, tam + 1).all<Row>(),
  ]);
  return reply(200, { usuario, resumen, hayMas: found.results.length > tam, pedidos: await withDetail(found.results.slice(0, tam), env) });
}
