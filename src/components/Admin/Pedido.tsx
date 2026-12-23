import { useState, type FormEvent } from 'react';
import s from './Admin.module.css';
import {
  ESTADOS_PAGO, ESTADOS_PEDIDO, MAX_OBSERVACIONES, MAX_TEXTO, parseSoles, todayLima,
  type AdminApi, type AdminCambios, type AdminGuardado, type AdminPedido,
} from '../../core/admin/pedidos';
import { DELIVERY, PAY, fmt2, fmtPhone, type PayKey } from '../../core/checkout/order';

const money = (cents: number) => fmt2(cents / 100);
const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dia = (iso: string) => new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: 'short', year: 'numeric' });

interface Props { p: AdminPedido; api: AdminApi; onSaved(g: AdminGuardado): void; onExpired(): void }

/** Un pedido: datos de la clienta, pagos y seguimiento. */
export function Pedido({ p, api, onSaved, onExpired }: Props) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), [removing, setRemoving] = useState(0);
  async function run(job: Promise<AdminGuardado | 'conflicto' | 'sesion' | 'error'>, ok: string, conflict: string) {
    setBusy(true); setMsg(null);
    const r = await job;
    setBusy(false); setRemoving(0);
    if (r === 'sesion') onExpired();
    else if (typeof r === 'string') setMsg({ ok: false, text: r === 'conflicto' ? conflict : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.' });
    else { setMsg({ ok: true, text: ok }); onSaved(r); }
  }
  function saveTracking(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const c = Object.fromEntries(new FormData(e.currentTarget)) as unknown as AdminCambios;
    void run(api.guardar(p, c), 'Cambios guardados.', 'Otra persona cambió este pedido. Pulsa Buscar para ver la versión actual.');
  }
  function addPayment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), monto = parseSoles(String(f.get('monto')));
    if (!monto) { setMsg({ ok: false, text: 'Escribe un monto válido, por ejemplo 49.90.' }); return; }
    if (monto > p.saldo_pendiente) { setMsg({ ok: false, text: `El monto supera el saldo pendiente (${money(p.saldo_pendiente)}).` }); return; }
    void run(api.agregarPago(p.id, monto, f.get('metodo') as PayKey, String(f.get('dia'))), 'Pago registrado.', 'El pago supera el saldo actual o el pedido está cancelado. Pulsa Buscar para ver la versión actual.');
  }

  const rows: [string, string | null][] = [
    ['DNI', p.dni], ['Entrega', DELIVERY[p.entrega]], ['Lugar', `${p.distrito}, ${p.provincia}, ${p.departamento}`],
    [p.entrega === 'shalom' ? 'Agencia Shalom' : 'Dirección', p.agencia_shalom ?? p.direccion], ['Indicaciones', p.indicaciones], ['Código de control', p.codigo_control],
  ];
  const input = (name: keyof AdminCambios, label: string, value: string | null, type = 'text') => (
    <label className={s.fld}><span className="sm">{label}</span><input name={name} type={type} maxLength={type === 'text' ? MAX_TEXTO : undefined} defaultValue={value ?? ''} /></label>
  );
  return (
    <details className={s.order}>
      <summary>
        <span className={s.no}>{p.numero}</span>
        <span className={s.who}>{p.nombre}<small className="mute">{fecha(p.fecha_compra)}</small></span>
        <span className={s.tags}><span data-estado={p.estado_pedido}>{ESTADOS_PEDIDO[p.estado_pedido]}</span><span data-estado={p.estado_pago}>{ESTADOS_PAGO[p.estado_pago]}</span></span>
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
            <div><dt>Pagado</dt><dd>{money(p.monto_pagado)}</dd></div>
            <div><dt>Saldo</dt><dd>{money(p.saldo_pendiente)}</dd></div>
          </dl>
        </div>

        <section className={s.part} aria-label="Pagos">
          <h2 className="lab">Pagos</h2>
          {!p.pagos.length && <p className="mute">Sin pagos registrados. La clienta eligió {PAY[p.metodo_pago]}.</p>}
          <ul className={s.pays}>
            {p.pagos.map(g => (
              <li key={g.id}><span>{dia(g.confirmado_en)} · {PAY[g.metodo]}</span><b>{money(g.monto)}</b>
                {removing === g.id
                  ? <button className={s.link} disabled={busy} onClick={() => run(api.quitarPago(g.id), 'Pago quitado.', 'Ese pago ya no existe. Pulsa Buscar para actualizar.')}>¿Seguro? Sí, quitar</button>
                  : <button className={s.link} disabled={busy} aria-label={`Quitar pago de ${money(g.monto)}`} onClick={() => setRemoving(g.id)}>Quitar</button>}
              </li>))}
          </ul>
          {p.saldo_pendiente > 0 && p.estado_pedido !== 'cancelado' && (
            <form className={s.grid} key={p.monto_pagado} onSubmit={addPayment}>
              <label className={s.fld}><span className="sm">Monto (S/)</span><input name="monto" inputMode="decimal" required defaultValue={(p.saldo_pendiente / 100).toFixed(2)} /></label>
              <label className={s.fld}><span className="sm">Método</span><select name="metodo" defaultValue={p.metodo_pago}>{Object.entries(PAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className={s.fld}><span className="sm">Fecha del pago</span><input name="dia" type="date" required defaultValue={todayLima()} max={todayLima()} /></label>
              <button className="btn k" disabled={busy}>Registrar pago</button>
            </form>
          )}
        </section>

        {/* key: tras guardar, el formulario muestra lo que quedó en la base (p. ej. fechas puestas solas) */}
        <form className={s.part} aria-label="Seguimiento" key={p.actualizado_en} onSubmit={saveTracking}>
          <h2 className="lab">Seguimiento</h2>
          <div className={s.grid}>
            <label className={s.fld}><span className="sm">Estado del pedido</span>
              <select name="estado_pedido" defaultValue={p.estado_pedido}>{Object.entries(ESTADOS_PEDIDO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            {input('categoria', 'Categoría de pedido', p.categoria)}
            {input('empresa_transporte', 'Empresa de transporte', p.empresa_transporte)}
            {input('numero_seguimiento', 'N.º de seguimiento', p.numero_seguimiento)}
            {input('fecha_preparacion', 'Fecha de preparación', p.fecha_preparacion, 'date')}
            {input('fecha_envio', 'Fecha de envío', p.fecha_envio, 'date')}
            {input('fecha_entrega', 'Fecha de entrega', p.fecha_entrega, 'date')}
          </div>
          <label className={s.fld}><span className="sm">Observaciones internas</span><textarea name="observaciones" rows={3} maxLength={MAX_OBSERVACIONES} defaultValue={p.observaciones} /></label>
          <button className="btn k" disabled={busy}>{busy ? 'Guardando…' : 'Guardar cambios'}</button>
        </form>
        <p className={msg?.ok ? s.done : s.err} role="status">{msg?.text}</p>
      </div>
    </details>
  );
}
