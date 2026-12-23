import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import s from './Admin.module.css';
import { ESTADOS_PAGO, ESTADOS_PEDIDO, type AdminApi, type AdminFiltro, type AdminPagina, type AdminPedido, type EstadoPedido } from '../../core/admin/pedidos';
import { DELIVERY, PAY, fmt2, fmtPhone } from '../../core/checkout/order';

const money = (cents: number) => fmt2(cents / 100);
const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const LOGIN_ERR = {
  credenciales: 'Usuario o contraseña incorrectos.',
  limite: 'Demasiados intentos. Espera un minuto y vuelve a probar.',
  error: 'No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.',
};

/** Panel de administración (/admin): inicio de sesión y pedidos. */
export function AdminPage({ api }: { api: AdminApi }) {
  const [data, setData] = useState<AdminPagina | null>(null), [view, setView] = useState<'loading' | 'login' | 'panel'>('loading');
  const [filter, setFilter] = useState<AdminFiltro>({ estado: '', q: '' }), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const last = useRef(0);

  const load = useCallback(async (f: AdminFiltro) => {
    const n = ++last.current;
    setBusy(true); setErr('');
    const r = await api.pedidos(f);
    if (n !== last.current) return;   // llegó tarde: ya hay otra búsqueda en curso
    setBusy(false);
    if (r === 'sesion') { setData(null); setView('login'); return; }
    setView('panel');
    if (r === 'error') { setErr('No se pudieron cargar los pedidos. Pulsa Buscar para reintentar.'); return; }
    setData(d => f.antes && d ? { ...r, pedidos: [...d.pedidos, ...r.pedidos] } : r);
  }, [api]);
  useEffect(() => { document.title = 'Administración — Belvé'; void load({ estado: '', q: '' }); }, [load]);

  const apply = (f: AdminFiltro) => { setFilter(f); void load(f); };
  async function logout() {
    if (!await api.salir()) { setErr('No se pudo cerrar la sesión. Inténtalo de nuevo.'); return; }
    last.current++; setBusy(false); setErr(''); setData(null); setFilter({ estado: '', q: '' }); setView('login');
  }

  if (view === 'loading') return <main className={s.login}><p role="status">Cargando…</p></main>;
  if (view === 'login') return <Login api={api} onDone={() => apply({ estado: '', q: '' })} />;
  const r = data?.resumen;
  return (
    <main className={s.page}>
      <header className={s.head}>
        <h1 className="cond">Pedidos</h1>
        <p className="sm mute">{data?.usuario}</p>
        <button className="btn o" onClick={logout}>Cerrar sesión</button>
      </header>
      {r && (
        <dl className={s.stats}>
          <div><dt>Pedidos</dt><dd>{r.pedidos_registrados}</dd></div>
          <div><dt>Por enviar</dt><dd>{r.pedidos_por_enviar}</dd></div>
          <div><dt>Pago pendiente</dt><dd>{r.pedidos_pendientes_pago}</dd></div>
          <div><dt>Ventas</dt><dd>{money(r.total_ventas)}</dd></div>
          <div><dt>Recibido</dt><dd>{money(r.total_recibido)}</dd></div>
        </dl>
      )}
      <form className={s.filters} role="search" onSubmit={e => { e.preventDefault(); apply({ ...filter, q: String(new FormData(e.currentTarget).get('q')) }); }}>
        <label className={s.fld}><span className="sm">Buscar</span><input name="q" type="search" maxLength={60} placeholder="Número, nombre, DNI o celular" /></label>
        <label className={s.fld}><span className="sm">Estado</span>
          <select value={filter.estado} onChange={e => apply({ q: String(new FormData(e.currentTarget.form!).get('q')), estado: e.target.value as EstadoPedido | '' })}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS_PEDIDO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <button className="btn k" disabled={busy}>{busy ? 'Cargando…' : 'Buscar'}</button>
      </form>
      {err && <p className={s.err} role="alert">{err}</p>}
      {data && !data.pedidos.length && !err && <p className={s.empty}>{filter.estado || filter.q ? 'Ningún pedido coincide con la búsqueda.' : 'Aún no hay pedidos.'}</p>}
      <ul className={s.list} aria-busy={busy}>{data?.pedidos.map(p => <li key={p.id}><Pedido p={p} /></li>)}</ul>
      {data?.hayMas && <button className="btn o wide" disabled={busy} onClick={() => load({ ...filter, antes: data.pedidos[data.pedidos.length - 1].id })}>Ver más pedidos</button>}
    </main>
  );
}

function Login({ api, onDone }: { api: AdminApi; onDone(): void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    setBusy(true); setErr('');
    const r = await api.entrar(String(f.get('usuario')), String(f.get('clave')));
    if (r === 'ok') { onDone(); return; }
    setBusy(false); setErr(LOGIN_ERR[r]);
  }
  return (
    <main className={s.login}>
      <form className={s.card} method="post" onSubmit={submit}>
        <p className="cond logo">BELVÉ</p>
        <h1 className="lab">Administración</h1>
        <label className={s.fld}><span className="sm">Usuario</span><input name="usuario" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={30} autoFocus /></label>
        <label className={s.fld}><span className="sm">Contraseña</span><input name="clave" type="password" autoComplete="current-password" required maxLength={128} /></label>
        <p className={s.err} role="alert">{err}</p>
        <button className="btn k wide" disabled={busy}>{busy ? 'Entrando…' : 'Iniciar sesión'}</button>
      </form>
    </main>
  );
}

function Pedido({ p }: { p: AdminPedido }) {
  const rows: [string, string | null][] = [
    ['DNI', p.dni], ['Entrega', DELIVERY[p.entrega]], ['Lugar', `${p.distrito}, ${p.provincia}, ${p.departamento}`],
    [p.entrega === 'shalom' ? 'Agencia Shalom' : 'Dirección', p.agencia_shalom ?? p.direccion], ['Indicaciones', p.indicaciones],
    ['Transporte', p.empresa_transporte], ['Seguimiento', p.numero_seguimiento], ['Código de control', p.codigo_control], ['Observaciones', p.observaciones],
  ];
  return (
    <details className={s.order}>
      <summary>
        <span className={s.no}>{p.numero}</span>
        <span className={s.who}>{p.nombre}<small className="mute">{fecha(p.fecha_compra)}</small></span>
        <span className={s.tags}><span>{ESTADOS_PEDIDO[p.estado_pedido]}</span><span className={p.estado_pago === 'pagado' ? undefined : s.due}>{ESTADOS_PAGO[p.estado_pago]}</span></span>
        <b className={s.total}>{money(p.total)}</b>
      </summary>
      <div className={s.body}>
        <dl className={s.rows}>
          <div><dt>Celular</dt><dd><a href={`https://wa.me/51${p.celular}`} target="_blank" rel="noreferrer">{fmtPhone(p.celular)} (WhatsApp)</a></dd></div>
          {rows.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <div>
          <ul className={s.items}>
            {p.items.map(i => <li key={`${i.sku}|${i.talla}`}><span>{i.cantidad} × {i.prenda} · {i.color} · Talla {i.talla}</span><span>{money(i.precio_unitario * i.cantidad)}</span></li>)}
          </ul>
          <dl className={s.sums}>
            <div><dt>Envío</dt><dd>{money(p.costo_envio)}</dd></div>
            <div><dt>Total</dt><dd>{money(p.total)}</dd></div>
            <div><dt>Pagado ({PAY[p.metodo_pago]})</dt><dd>{money(p.monto_pagado)}</dd></div>
            <div><dt>Saldo</dt><dd>{money(p.saldo_pendiente)}</dd></div>
          </dl>
        </div>
      </div>
    </details>
  );
}
