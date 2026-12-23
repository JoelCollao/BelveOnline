import { useCallback, useEffect, useRef, useState } from 'react';
import s from './Admin.module.css';
import {
  ESTADOS_PAGO, ESTADOS_PEDIDO, RESUMEN, todayLima,
  type AdminApi, type AdminFiltro, type AdminGuardado, type AdminPagina, type AdminPedido, type EstadoPago, type EstadoPedido,
} from '../../core/admin/pedidos';
import { fmt2 } from '../../core/checkout/order';
import { Acceso } from './Acceso';
import { Pedido } from './Pedido';
import { Usuarios } from './Usuarios';

const ALL: AdminFiltro = { estado: '', pago: '', orden: 'recientes', q: '' };

/** Panel de administración (/admin): pedidos, pagos, seguimiento, resumen y cuentas. */
export function AdminPage({ api }: { api: AdminApi }) {
  const [data, setData] = useState<AdminPagina | null>(null), [view, setView] = useState<'loading' | 'login' | 'panel'>('loading');
  const [filter, setFilter] = useState<AdminFiltro>(ALL), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [exporting, setExporting] = useState(false), [users, setUsers] = useState(false);
  const last = useRef(0), form = useRef<HTMLFormElement>(null);

  const expired = useCallback(() => { last.current++; setBusy(false); setErr(''); setData(null); setUsers(false); setFilter(ALL); setView('login'); }, []);
  const load = useCallback(async (f: AdminFiltro) => {
    const n = ++last.current;
    setBusy(true); setErr('');
    const r = await api.pedidos(f);
    if (n !== last.current) return;   // llegó tarde: ya hay otra búsqueda en curso
    setBusy(false);
    if (r === 'sesion') { expired(); return; }
    setView('panel');
    if (r === 'error') { setErr('No se pudieron cargar los pedidos. Pulsa Buscar para reintentar.'); return; }
    setData(d => f.desde && d ? { ...r, pedidos: [...d.pedidos, ...r.pedidos] } : r);
  }, [api, expired]);
  useEffect(() => { document.title = 'Administración — Belvé'; void load(ALL); }, [load]);

  /* cada cambio de filtro lleva también lo escrito en el buscador */
  const apply = (patch: Partial<AdminFiltro> = {}) => {
    const f = { ...filter, q: String(new FormData(form.current!).get('q')), ...patch };
    setFilter(f); void load(f);
  };
  const saved = useCallback((g: AdminGuardado) => setData(d => d && { ...d, resumen: g.resumen, pedidos: d.pedidos.map(p => p.id === g.pedido.id ? g.pedido : p) }), []);
  async function logout() {
    if (await api.salir()) expired(); else setErr('No se pudo cerrar la sesión. Inténtalo de nuevo.');
  }
  /** Todos los pedidos, no solo los que se ven. */
  async function exportExcel() {
    setExporting(true); setErr('');
    try {
      const all: AdminPedido[] = [];
      let page: AdminPagina | 'sesion' | 'error';
      do {
        page = await api.pedidos({ ...ALL, tam: 200, desde: all.at(-1)?.id });
        if (page === 'sesion') { expired(); return; }
        if (page === 'error') throw new Error('pedidos');
        all.push(...page.pedidos);
      } while (page.hayMas);
      const { buildExcel } = await import('../../core/admin/excel');
      const url = URL.createObjectURL(new Blob([buildExcel(all, page.resumen) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a'); a.href = url; a.download = `Pedidos-BELVE-${todayLima()}.xlsx`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch { setErr('No se pudo crear el Excel. Inténtalo de nuevo.'); } finally { setExporting(false); }
  }

  if (view === 'loading') return <main className={s.login}><p role="status">Cargando…</p></main>;
  if (view === 'login') return <Acceso api={api} onDone={() => void load(ALL)} />;
  const pick = <T extends string>(label: string, value: T, options: [string, string][], on: (v: T) => void) => (
    <label className={s.fld}><span className="sm">{label}</span>
      <select value={value} onChange={e => on(e.target.value as T)}>{options.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
    </label>
  );
  return (
    <main className={s.page}>
      <header className={s.head}>
        <h1 className="cond">Pedidos</h1>
        <p className="sm mute">{data?.usuario}</p>
        <button className="btn o" disabled={exporting} onClick={exportExcel}>{exporting ? 'Preparando…' : 'Exportar a Excel'}</button>
        <button className="btn o" aria-expanded={users} onClick={() => setUsers(u => !u)}>Usuarios</button>
        <button className="btn o" onClick={logout}>Cerrar sesión</button>
      </header>
      {users && data && <Usuarios api={api} yo={data.usuario} onExpired={expired} />}
      {data && (
        <section aria-label="Resumen de ventas">
          <dl className={s.stats}>{RESUMEN.map(([k, label, isMoney]) => <div key={k}><dt>{label}</dt><dd>{isMoney ? fmt2(data.resumen[k] / 100) : data.resumen[k]}</dd></div>)}</dl>
        </section>
      )}
      <form className={s.filters} role="search" ref={form} onSubmit={e => { e.preventDefault(); apply(); }}>
        <label className={s.fld}><span className="sm">Buscar</span><input name="q" type="search" maxLength={60} placeholder="Número, nombre, DNI o celular" /></label>
        {pick<EstadoPedido | ''>('Estado', filter.estado, [['', 'Todos'], ...Object.entries(ESTADOS_PEDIDO)], estado => apply({ estado }))}
        {pick<EstadoPago | ''>('Pago', filter.pago, [['', 'Todos'], ...Object.entries(ESTADOS_PAGO)], pago => apply({ pago }))}
        {pick<AdminFiltro['orden']>('Fecha de compra', filter.orden, [['recientes', 'Más recientes'], ['antiguos', 'Más antiguos']], orden => apply({ orden }))}
        <button className="btn k" disabled={busy}>{busy ? 'Cargando…' : 'Buscar'}</button>
      </form>
      {err && <p className={s.err} role="alert">{err}</p>}
      {data && !data.pedidos.length && !err && <p className={s.empty}>{filter.estado || filter.pago || filter.q ? 'Ningún pedido coincide con la búsqueda.' : 'Aún no hay pedidos.'}</p>}
      <ul className={s.list} aria-busy={busy}>{data?.pedidos.map(p => <li key={p.id}><Pedido p={p} api={api} onSaved={saved} onExpired={expired} /></li>)}</ul>
      {data?.hayMas && <button className="btn o wide" disabled={busy} onClick={() => load({ ...filter, desde: data.pedidos[data.pedidos.length - 1].id })}>Ver más pedidos</button>}
    </main>
  );
}
