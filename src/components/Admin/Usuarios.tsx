import { useCallback, useEffect, useState } from 'react';
import s from './Admin.module.css';
import type { AdminApi, AdminUsuario } from '../../core/admin/pedidos';

/** Cuentas del panel: aprobar las nuevas y eliminar las que ya no deban entrar. */
export function Usuarios({ api, yo, onExpired }: { api: AdminApi; yo: string; onExpired(): void }) {
  const [list, setList] = useState<AdminUsuario[]>([]), [busy, setBusy] = useState(true), [err, setErr] = useState(''), [removing, setRemoving] = useState(0);
  const load = useCallback(async () => {
    const r = await api.usuarios();
    setBusy(false);
    if (r === 'sesion') onExpired(); else if (r === 'error') setErr('No se pudieron cargar las cuentas.'); else setList(r);
  }, [api, onExpired]);
  useEffect(() => { void load(); }, [load]);
  async function run(job: Promise<boolean>) {
    setBusy(true); setErr('');
    const ok = await job;
    setRemoving(0); await load();
    if (!ok) setErr('No se pudo guardar el cambio. Inténtalo de nuevo.');
  }
  return (
    <section className={s.users} aria-label="Usuarios" aria-busy={busy}>
      <h2 className="lab">Usuarios del panel</h2>
      <ul className={s.pays}>
        {list.map(u => (
          <li key={u.id}>
            <span>{u.usuario}{u.usuario === yo && ' (tú)'}{u.estado === 'pendiente' && <em className={s.wait}>Por aprobar</em>}</span>
            {u.estado === 'pendiente' && <button className={s.link} disabled={busy} aria-label={`Aprobar a ${u.usuario}`} onClick={() => run(api.aprobarUsuario(u.id))}>Aprobar</button>}
            {u.usuario !== yo && (removing === u.id
              ? <button className={s.link} disabled={busy} onClick={() => run(api.eliminarUsuario(u.id))}>¿Seguro? Sí, eliminar</button>
              : <button className={s.link} disabled={busy} aria-label={`Eliminar a ${u.usuario}`} onClick={() => setRemoving(u.id)}>Eliminar</button>)}
          </li>))}
      </ul>
      <p className={s.err} role="alert">{err}</p>
    </section>
  );
}
