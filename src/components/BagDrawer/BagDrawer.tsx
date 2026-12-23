import { useCallback, useEffect, useRef, useState } from 'react';
import s from './BagDrawer.module.css';
import { formatMoney, times } from '../../core/domain/money';
import { bagCount, bagSubtotal } from '../../core/bag/selectors';
import { useStoreCtx } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { reducedMotion } from '../../behaviors/media';
import {
  DELIVERY, EMPTY_FORM, FORM_FIELDS, LINE_MAX, NOTES_MAX, PAY, PRIVACY_VERSION, SHIP, STORE_WA, deliveryRows, fmtPhone, fmtWA, makeOrder, orderDetails, randomCode, shipOf, typeDni, typePhone, validateForm,
  type CheckoutForm, type DeliveryKey, type FormField, type Order, type PayKey,
} from '../../core/checkout/order';
import { orderRequest, type OrderRequest } from '../../core/checkout/orderRequest';
import { soles } from '../../core/domain/money';
import { DEPARTMENTS, districtsOf, provincesOf } from '../../core/domain/ubigeo';
import { Receipt } from '../Checkout/Receipt';
import { PrivacyDialog } from '../Privacy/PrivacyDialog';

const newCode = () => randomCode(crypto.getRandomValues(new Uint8Array(6)));
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

const lineKey = (id: string, size: string) => `${id}|${size}`;

export function BagDrawer() {
  const { catalog, registerOrder } = useStoreCtx(), dispatch = useDispatch();
  const open = useAppState(st => st.ui.drawerOpen), lines = useAppState(st => st.bag.lines);
  const [step, setStep] = useState<'bag' | 'checkout' | 'review'>('bag');
  const [ck, setCk] = useState<CheckoutForm>(EMPTY_FORM);
  const [errs, setErrs] = useState<Partial<Record<FormField, string>>>({}), [busy, setBusy] = useState(false), [order, setOrder] = useState<Order | null>(null), [saved, setSaved] = useState(true);
  const stepRef = useRef<HTMLParagraphElement>(null), listRef = useRef<HTMLDivElement>(null), payRef = useRef<HTMLButtonElement>(null);
  const [privacy, setPrivacy] = useState(false), pending = useRef<OrderRequest | null>(null);   // pending: pedido confirmado que aún no está en la base
  const closeReceipt = useCallback(() => setOrder(null), []);
  /* al enviar por WhatsApp se registra a la vez lo que no se hubiera podido registrar al confirmar */
  const sending = async () => {
    const r = pending.current; if (!r) return;
    if (await registerOrder(r) === 'ok' && pending.current === r) { pending.current = null; setSaved(true); }
  };
  /* enviado: se cierra la nota y se vuelve al inicio */
  const sent = () => { setOrder(null); dispatch({ type: 'ui/requestCloseDetail' }); window.scrollTo({ top: 0, behavior: 'instant' }); };
  const ref = useRef<HTMLElement>(null), xRef = useRef<HTMLButtonElement>(null), titleRef = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<{ key: string; sel: string } | null>(null);
  const close = () => dispatch({ type: 'ui/closeDrawer' });

  /* modal estricto: trampa de foco, inert en el fondo, devolución del foco (V-05) */
  useEffect(() => {
    if (!open) { setStep('bag'); return; }
    const from = document.activeElement as HTMLElement | null;
    const trap = createFocusTrap({
      regions: [ref.current!], initial: () => xRef.current, initialDelay: 80,
      inert: [document.getElementById('top'), document.querySelector('main'), document.querySelector('footer'), document.getElementById('detail'), document.getElementById('menu')],
    });
    return () => {
      trap.destroy(false);
      const back = from && from.isConnected && from.getClientRects().length && !from.closest('[inert],#menu') ? from : document.getElementById('bagbtn');
      back?.focus({ preventScroll: true });
    };
  }, [open]);

  /* el foco se mantiene en −/+ o pasa a la línea siguiente (V-04) */
  useEffect(() => {
    const p = pendingFocus.current; if (!p) return; pendingFocus.current = null;
    const row = ref.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(p.key)}"]`);
    const target = row?.querySelector<HTMLElement>(p.sel) ?? ref.current?.querySelector<HTMLElement>('[data-key] button') ?? titleRef.current;
    target?.focus();
  }, [lines]);

  const change = (i: number, d: number, sel: string) => {
    const l = lines[i], removed = l.qty + d <= 0;
    pendingFocus.current = removed ? { key: lines[i + 1] ? lineKey(lines[i + 1].variantId, lines[i + 1].size) : '', sel: 'button' } : { key: lineKey(l.variantId, l.size), sel };
    dispatch({ type: 'bag/changeQty', index: i, delta: d });
  };
  const remove = (i: number) => {
    pendingFocus.current = { key: lines[i + 1] ? lineKey(lines[i + 1].variantId, lines[i + 1].size) : '', sel: 'button' };
    dispatch({ type: 'bag/removeLine', index: i });
  };

  const sub = bagSubtotal(lines, catalog), shipKey = shipOf(ck), shipCost = shipKey ? SHIP[shipKey].price : 0;
  const total = { ...sub, amount: sub.amount + shipCost * 100 };

  const set = (patch: Partial<CheckoutForm>) => { setCk(c => ({ ...c, ...patch })); setErrs(e => ({ ...e, ...Object.fromEntries(Object.keys(patch).map(k => [k, undefined])) })); };
  /* cada paso empieza arriba y con el foco en su título */
  const goTo = (st: 'checkout' | 'review') => { setStep(st); setTimeout(() => { listRef.current?.scrollTo(0, 0); stepRef.current?.focus({ preventScroll: true }); }); };

  function review(e: React.FormEvent) {
    e.preventDefault();
    const bad = validateForm(ck), first = FORM_FIELDS.find(k => bad[k]);
    setErrs(bad);
    if (first) document.getElementById('ck' + first)?.focus(); else goTo('review');
  }
  async function confirm() {
    if (busy) return;
    setBusy(true);
    const pause = wait(reducedMotion() ? 0 : 400);
    /* la base no admite dos compras con el mismo número: si ya existe, se genera otro antes de mostrar la nota */
    let o: Order, req: OrderRequest, result: Awaited<ReturnType<typeof registerOrder>>, tries = 0;
    do {
      o = makeOrder(lines, catalog, { ...ck, code: newCode(), date: new Date() });
      req = orderRequest(o, ck, lines); result = await registerOrder(req);
    } while (result === 'repetido' && ++tries < 5);
    await pause;
    /* si no se pudo registrar, el pedido sigue por WhatsApp y la nota lo avisa */
    pending.current = result === 'ok' ? null : req; setSaved(result === 'ok');
    dispatch({ type: 'bag/clear' }); setCk(EMPTY_FORM); setBusy(false); setStep('bag');
    close(); setOrder(o);
  }

  const field = (k: FormField, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, clean = (x: string) => x) => (
    <div className={s.fld}>
      <label className="lab" htmlFor={'ck' + k}>{label}</label>
      <input id={'ck' + k} required maxLength={LINE_MAX} value={ck[k]} aria-describedby={'e-' + k} aria-invalid={!!errs[k]} onChange={e => set({ [k]: clean(e.target.value) })} {...props} />
      <span className={s.err} id={'e-' + k} aria-live="polite">{errs[k]}</span>
    </div>
  );
  const pick = (k: 'dep' | 'prov' | 'dist', label: string, list: string[], onPick: (v: string) => void) => (
    <div className={s.fld}>
      <label className="lab" htmlFor={'ck' + k}>{label}</label>
      <select id={'ck' + k} required value={ck[k]} disabled={!list.length} aria-describedby={'e-' + k} aria-invalid={!!errs[k]} onChange={e => onPick(e.target.value)}>
        <option value="" disabled>Seleccionar {label.toLowerCase()}</option>
        {list.map(x => <option key={x}>{x}</option>)}
      </select>
      <span className={s.err} id={'e-' + k} aria-live="polite">{errs[k]}</span>
    </div>
  );
  /* al cambiar un nivel se vacían los de abajo; si solo hay una opción (Callao), se elige sola */
  const only = (list: string[]) => list.length === 1 ? list[0] : '';
  const pickProv = (dep: string, prov: string) => set({ dep, prov, dist: only(districtsOf(dep, prov)) });
  const det = orderDetails(ck);
  const rows = (list: [string, string][]) => <dl className={s.rv}>{list.map(([k, v]) => <div key={k}><dt className="mute">{k}</dt><dd>{v}</dd></div>)}</dl>;

  return (
    <>
      <div className={s.scrim + (open ? ' ' + s.open : '')} onClick={close}></div>
      <aside className={s.drawer + (open ? ' ' + s.open : '')} ref={ref} id="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-t" aria-hidden={!open}>
        <div className={s.dh}>
          <h2 className={`cond ${s.dt}`} id="bag-t" ref={titleRef} tabIndex={-1}>Tu bolsa <span>({bagCount(lines)})</span></h2>
          <button className="x" ref={xRef} aria-label="Cerrar bolsa" onClick={close}>×</button>
        </div>
        <div className={s.dl} ref={listRef}>
          {step === 'checkout' && lines.length ? (
            <form className={s.ck} id="ck" noValidate onSubmit={review}>
              <button type="button" className={`lab ${s.back}`} onClick={() => { setStep('bag'); setTimeout(() => payRef.current?.focus()); }}>← Volver a la bolsa</button>
              <p className={`cond ${s.ckt}`} ref={stepRef} tabIndex={-1}>Datos del pedido</p>
              <h3 className={s.sec}>Datos personales</h3>
              {field('name', 'Nombre y apellidos', { autoComplete: 'name', maxLength: 60 })}
              <div className={s.two}>
                {field('dni', 'DNI', { inputMode: 'numeric', autoComplete: 'off', maxLength: undefined, placeholder: '8 dígitos' }, typeDni)}
                {field('phone', 'Número de celular', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', maxLength: undefined, placeholder: '9 dígitos' }, typePhone)}
              </div>
              <h3 className={s.sec}>Datos de envío</h3>
              <fieldset className={s.fs}><legend className="lab">Tipo de entrega</legend>
                <div className={s.opts}>{(Object.keys(DELIVERY) as DeliveryKey[]).map(k => (
                  <label key={k}><input type="radio" name="delivery" value={k} checked={ck.delivery === k} onChange={() => set({ delivery: k })} /><span>{DELIVERY[k]}</span></label>))}</div>
              </fieldset>
              {pick('dep', 'Departamento', DEPARTMENTS, v => pickProv(v, only(provincesOf(v))))}
              {pick('prov', 'Provincia', provincesOf(ck.dep), v => pickProv(ck.dep, v))}
              {pick('dist', 'Distrito', districtsOf(ck.dep, ck.prov), v => set({ dist: v }))}
              {ck.delivery === 'domicilio'
                ? field('address', 'Dirección de envío', { autoComplete: 'street-address', placeholder: 'Calle, número, urbanización' })
                : field('agency', 'Agencia Shalom más cercana', { autoComplete: 'off', placeholder: 'Nombre o ubicación de la agencia' })}
              <h3 className={s.sec}><label htmlFor="cknotes">Indicaciones u observaciones adicionales</label></h3>
              <div className={s.fld}>
                <textarea id="cknotes" rows={5} maxLength={NOTES_MAX} value={ck.notes} aria-describedby="h-notes" onChange={e => set({ notes: e.target.value })}
                  placeholder="Ej.: llamar antes de la entrega, dejar el pedido con un familiar, entregar en mi centro de trabajo…" />
                <span className="xs mute" id="h-notes">Opcional. Cuéntanos cualquier detalle o referencia para ubicar tu domicilio.</span>
              </div>
              <fieldset className={s.fs}><legend className="lab">Método de pago</legend>
                <div className={s.opts}>{(Object.keys(PAY) as PayKey[]).map(k => (
                  <label key={k}><input type="radio" name="pay" value={k} checked={ck.pay === k} onChange={() => set({ pay: k })} /><span>{PAY[k]}</span></label>))}</div>
              </fieldset>
              <div className={s.fld}>
                <label className={s.agree}>
                  <input id="ckprivacy" type="checkbox" required checked={!!ck.privacy} aria-describedby="e-privacy" aria-invalid={!!errs.privacy} onChange={e => set({ privacy: e.target.checked ? PRIVACY_VERSION : '' })} />
                  <span className="sm">Acepto que BELVÉ use mis datos para gestionar este pedido, según el aviso de privacidad.</span>
                </label>
                <button type="button" className={`sm ${s.read}`} onClick={() => setPrivacy(true)}>Leer el aviso de privacidad</button>
                <span className={s.err} id="e-privacy" aria-live="polite">{errs.privacy}</span>
              </div>
              <p className="xs mute">Tu pedido se envía por WhatsApp a BELVÉ ({fmtWA(STORE_WA)}) y allí coordinamos el pago.</p>
            </form>
          ) : step === 'review' && lines.length ? (
            <div className={s.ck}>
              <button type="button" className={`lab ${s.back}`} disabled={busy} onClick={() => goTo('checkout')}>← Editar mis datos</button>
              <p className={`cond ${s.ckt}`} ref={stepRef} tabIndex={-1}>Revisa tus datos</p>
              <h3 className={s.sec}>Datos personales</h3>
              {rows([['Nombre y apellidos', det.name], ['DNI', det.dni], ['Celular', fmtPhone(det.phone)]])}
              <h3 className={s.sec}>Datos de envío</h3>
              {rows(deliveryRows(det))}
              <h3 className={s.sec}>Indicaciones u observaciones adicionales</h3>
              <p className={s.nt}>{det.notes || 'Sin indicaciones.'}</p>
              <h3 className={s.sec}>Tu pedido</h3>
              {rows([...lines.map((l): [string, string] => {
                const v = catalog.variants.find(x => x.id === l.variantId)!;
                return [`${catalog.products[v.productId].name} × ${l.qty}`, `${v.colorName} · Talla ${l.size}`];
              }), ['Método de pago', PAY[ck.pay]]])}
            </div>
          ) : !lines.length ? (
            <div className={s.empty}>
              <p className="cond">Tu bolsa está vacía.</p>
              <p className="mute">Elige un look en el desfile o descuelga una foto del Reel Closet.</p>
              <button className="btn k" onClick={() => { close(); document.getElementById('perchero')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' }); }}>Ir al Reel Closet</button>
            </div>
          ) : lines.map((l, i) => {
            const v = catalog.variants.find(x => x.id === l.variantId)!, g = catalog.products[v.productId], k = lineKey(l.variantId, l.size);
            return (
              <div className={s.bi} key={k} data-key={k}>
                <div className={s.bt}><img src={v.photos[0].small} alt="" /></div>
                <div>
                  <p className="pn">{g.name}</p><p className="mute sm">{v.colorName} · Talla {l.size}</p>
                  <div className={s.qty}>
                    <button data-q="-" aria-label={`Quitar una unidad de ${g.name}, ${v.colorName}, talla ${l.size}`} onClick={() => change(i, -1, '[data-q="-"]')}>−</button>
                    <span>{l.qty}</span>
                    <button data-q="+" aria-label={`Añadir una unidad de ${g.name}, ${v.colorName}, talla ${l.size}`} onClick={() => change(i, 1, '[data-q="+"]')}>+</button>
                  </div>
                </div>
                <div className={s.br}><p>{formatMoney(times(g.price, l.qty))}</p>
                  <button className={s.rm} aria-label={`Quitar ${g.name}, ${v.colorName}, talla ${l.size}`} onClick={() => remove(i)}>Quitar</button></div>
              </div>
            );
          })}
        </div>
        {lines.length > 0 && step === 'bag' && (
          <div className={s.dfoot}>
            <div className={s.tot}><span className="lab">Subtotal</span><span>{formatMoney(sub)}</span></div>
            <p className="mute sm">El envío se calcula en el siguiente paso.</p>
            <button className="btn k wide" ref={payRef} onClick={() => goTo('checkout')}>Ir a pagar</button>
          </div>
        )}
        {lines.length > 0 && step !== 'bag' && (
          <div className={s.dfoot}>
            <div className={s.sumrow}><span>Subtotal</span><span>{formatMoney(sub)}</span></div>
            <div className={s.sumrow}><span>Envío</span><span>{shipKey ? formatMoney(soles(shipCost)) : 'Según tu provincia'}</span></div>
            <div className={s.tot}><span className="lab">Total</span><span>{shipKey ? formatMoney(total) : '—'}</span></div>
            {step === 'checkout'
              ? <button key="review" className="btn k wide" type="submit" form="ck">Revisar mis datos</button>
              : <button key="confirm" className="btn k wide" type="button" disabled={busy} onClick={confirm}>{busy ? 'Registrando pedido…' : 'CONFIRMAR DATOS DE MI PEDIDO'}</button>}
            <p className="mute xs">Recibirás tu nota de pedido y la enviarás a BELVÉ por WhatsApp para pagar.</p>
          </div>
        )}
        <PrivacyDialog open={privacy} onClose={() => setPrivacy(false)} />
      </aside>
      <Receipt order={order} saved={saved} onClose={closeReceipt} onSending={sending} onSent={sent} />
    </>
  );
}
