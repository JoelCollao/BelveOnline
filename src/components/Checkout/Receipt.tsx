import { useEffect, useRef, useState } from 'react';
import s from './Receipt.module.css';
import { deliveryRows, fmt2, fmtDate, fmtPhone, fmtWA, pdfName, waLink, waText, type Order } from '../../core/checkout/order';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { buildPdf } from './receiptPdf';

/** Nota de pedido + envío del PDF por WhatsApp (compartir nativo o, si no se puede, 2 pasos). */
export function Receipt({ order: o, saved, onClose, onSending, onSent }: {
  order: Order | null; saved: boolean; onClose(): void;
  /** Se pulsó enviar / se abrió WhatsApp (la web no puede saber si el mensaje llegó a enviarse). */
  onSending(): void; onSent(): void;
}) {
  const ref = useRef<HTMLDivElement>(null), titleRef = useRef<HTMLParagraphElement>(null), pdfBtn = useRef<HTMLButtonElement>(null);
  const [pdf, setPdf] = useState<Blob | null>(null), [pdfFail, setPdfFail] = useState(false);
  const [fallback, setFallback] = useState(false), [msg, setMsg] = useState('');

  useEffect(() => {
    setPdf(null); setPdfFail(false); setFallback(false); setMsg('');
    if (!o) return;
    let live = true;
    buildPdf(o).then(b => { if (live) setPdf(b); }).catch(() => { if (live) { setPdfFail(true); setMsg('No se pudo generar el PDF; puedes enviar solo el mensaje.'); } });
    document.body.classList.add('lock');
    ref.current!.scrollTop = 0;
    const trap = createFocusTrap({
      regions: [ref.current!], initial: () => titleRef.current, initialDelay: 80,
      inert: [document.getElementById('top'), document.querySelector('main'), document.querySelector('footer')],
    });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    addEventListener('keydown', esc, true);
    return () => {
      live = false; removeEventListener('keydown', esc, true); trap.destroy(false);
      document.body.classList.remove('lock'); document.getElementById('bagbtn')?.focus({ preventScroll: true });
    };
  }, [o, onClose]);

  useEffect(() => { if (fallback) pdfBtn.current?.focus(); }, [fallback]);

  const send = async () => {
    if (!o) return;
    onSending();
    if (!pdf) { window.open(waLink(o), '_blank', 'noopener'); onSent(); return; }
    const f = new File([pdf], pdfName(o), { type: 'application/pdf' });
    try {
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text: waText(o) }); onSent(); return; }
    } catch (e) { if ((e as Error)?.name === 'AbortError') return; }
    setFallback(true); setMsg('');
  };
  const save = () => {
    if (!o || !pdf) return;
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(pdf); a.download = pdfName(o);
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      setMsg('Nota de pedido descargada. Ahora abre el chat (paso 2) y adjúntala.');
    } catch { setMsg('No se pudo guardar el PDF.'); }
  };

  return (
    <div className={s.rcpt + (o ? ' ' + s.open : '')} ref={ref} role="dialog" aria-modal="true" aria-labelledby="rtitle" aria-hidden={!o}>
      {o && (
        <div className={s.rbox}>
          <article className={s.paper} aria-label="Nota de pedido">
            <header className={s.rhead}>
              <div><p className={`cond ${s.rlogo}`}>BELVÉ</p><p className="lab">Vestidos y conjuntos · Lima</p></div>
              <div className={s.rdoc}><p className="lab">Nota de pedido</p><p className={s.rno}>{o.no}</p></div>
            </header>
            <div className={s.rbody}>
              <dl className={s.rmeta}>
                {([['Fecha', fmtDate(o.date)], ['Cliente', o.name], ['DNI', o.dni], ['Celular', fmtPhone(o.phone)], ['WhatsApp BELVÉ', fmtWA(o.wa)], ['Pago', o.pay], ['Entrega', o.ship.label], ['Código de control', o.check]] as const)
                  .map(([k, v]) => <div key={k}><dt className="lab mute">{k}</dt><dd>{v}</dd></div>)}
              </dl>
              <table className={s.ritems}>
                <thead><tr><th>Prenda</th><th className={s.num}>Cant.</th><th className={`${s.num} ${s.pu}`}>P. unit.</th><th className={s.num}>Importe</th></tr></thead>
                <tbody>{o.items.map((i, k) => (
                  <tr key={k}>
                    <td><div className={s.rit}><img src={i.photo} alt="" /><div><p className="pn">{i.name}</p><p className="mute xs">{i.color} · Talla {i.size}</p></div></div></td>
                    <td className={s.num}>{i.qty}</td><td className={`${s.num} ${s.pu}`}>{fmt2(i.unit)}</td><td className={s.num}>{fmt2(i.amount)}</td>
                  </tr>))}</tbody>
              </table>
              <div className={s.rtot}>
                <div className={s.sumrow}><span>Subtotal</span><span>{fmt2(o.sub)}</span></div>
                <div className={s.sumrow}><span>Envío · {o.ship.label}</span><span>{o.ship.price ? fmt2(o.ship.price) : 'Gratis'}</span></div>
                <div className={`${s.sumrow} ${s.big}`}><span>Total</span><span>{fmt2(o.total)}</span></div>
                <div className={`${s.sumrow} ${s.tax}`}><span>Op. gravada {fmt2(o.grav)} · IGV 18% {fmt2(o.igv)}</span><span>IGV incluido</span></div>
              </div>
              <section className={s.rsec}><p className="lab">Datos de envío</p>
                <dl>{deliveryRows(o).map(([k, v]) => <div key={k}><dt className="lab mute">{k}</dt><dd>{v}</dd></div>)}</dl>
              </section>
              {o.notes && <section className={s.rsec}><p className="lab">Indicaciones u observaciones adicionales</p><p className={s.rtext}>{o.notes}</p></section>}
              <p className={s.rnote}>Este documento resume tu pedido y no es un comprobante de pago. BELVÉ te confirmará el pago por WhatsApp y te enviará tu boleta electrónica.</p>
            </div>
          </article>
          <div className={s.ract}>
            <p className={`cond ${s.rt}`} id="rtitle" tabIndex={-1} ref={titleRef}>¡Gracias por comprar en BELVE! ♡</p>
            {saved
              ? <p className="sm">Hemos recibido tus datos correctamente. Estamos preparando tu pedido con mucho cariño. ¡Gracias por confiar en nosotros!</p>
              : <p className="sm" role="alert"><b>Tu pedido aún no nos ha llegado:</b> hubo un problema de conexión. Envíanos la nota por WhatsApp y lo registraremos nosotros.</p>}
            <p className="sm"><b>Último paso:</b> envía la nota del pedido {o.no} a BELVÉ por WhatsApp ({fmtWA(o.wa)}) para coordinar el pago y la entrega.</p>
            <button className="btn red wide" disabled={!pdf && !pdfFail} onClick={send}>{pdf ? 'Enviar por WhatsApp' : pdfFail ? 'Abrir WhatsApp sin PDF' : 'Preparando PDF…'}</button>
            {fallback && (
              <div className={s.rfb}>
                <p className="xs">Este navegador no deja adjuntar archivos a WhatsApp. Hazlo en dos pasos:</p>
                <button className="btn o wide" ref={pdfBtn} onClick={save}>1 · Guardar la nota en PDF</button>
                <a className="btn o wide" href={waLink(o)} target="_blank" rel="noopener noreferrer" onClick={() => { onSending(); setTimeout(onSent); }}>2 · Abrir el chat con el mensaje</a>
                <p className="xs">En el chat, toca el clip y adjunta el PDF que guardaste.</p>
              </div>
            )}
            <p className={`xs ${s.rmsg}`} role="status">{msg}</p>
            <button className={`lab ${s.dlink}`} onClick={onClose}>Volver a la tienda</button>
          </div>
        </div>
      )}
    </div>
  );
}
