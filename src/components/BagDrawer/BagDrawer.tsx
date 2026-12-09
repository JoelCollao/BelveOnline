import { useCallback, useEffect, useRef, useState } from 'react';
import s from './BagDrawer.module.css';
import { formatMoney, times } from '../../core/domain/money';
import { bagCount, bagSubtotal } from '../../core/bag/selectors';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { reducedMotion } from '../../behaviors/media';
import { PAY, SHIP, STORE_WA, fmtWA, makeOrder, randomCode, validName, type Order, type PayKey, type ShipKey } from '../../core/checkout/order';
import { soles } from '../../core/domain/money';
import { Receipt } from '../Checkout/Receipt';

const newCode = () => randomCode(crypto.getRandomValues(new Uint8Array(6)));
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

const lineKey = (id: string, size: string) => `${id}|${size}`;

export function BagDrawer() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const open = useAppState(st => st.ui.drawerOpen), lines = useAppState(st => st.bag.lines);
  const [step, setStep] = useState<'bag' | 'checkout'>('bag');
  const [ck, setCk] = useState<{ name: string; ship: ShipKey; pay: PayKey }>({ name: '', ship: 'lima', pay: 'yape' });
  const [nameErr, setNameErr] = useState(''), [busy, setBusy] = useState(false), [order, setOrder] = useState<Order | null>(null);
  const nameRef = useRef<HTMLInputElement>(null), payRef = useRef<HTMLButtonElement>(null);
  const closeReceipt = useCallback(() => setOrder(null), []);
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

  const sub = bagSubtotal(lines, catalog), shipCost = SHIP[ck.ship].price;
  const total = { ...sub, amount: sub.amount + shipCost * 100 };

  async function pay(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    if (!validName(ck.name)) { setNameErr('Escribe tu nombre y apellido (solo letras).'); nameRef.current?.focus(); return; }
    setBusy(true); await wait(reducedMotion() ? 0 : 400);
    const o = makeOrder(lines, catalog, { ...ck, code: newCode(), date: new Date() });
    dispatch({ type: 'bag/clear' }); setCk(c => ({ ...c, name: '' })); setBusy(false); setStep('bag');
    close(); setOrder(o);
  }

  return (
    <>
      <div className={s.scrim + (open ? ' ' + s.open : '')} onClick={close}></div>
      <aside className={s.drawer + (open ? ' ' + s.open : '')} ref={ref} id="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-t" aria-hidden={!open}>
        <div className={s.dh}>
          <h2 className={`cond ${s.dt}`} id="bag-t" ref={titleRef} tabIndex={-1}>Tu bolsa <span>({bagCount(lines)})</span></h2>
          <button className="x" ref={xRef} aria-label="Cerrar bolsa" onClick={close}>×</button>
        </div>
        <div className={s.dl}>
          {step === 'checkout' && lines.length ? (
            <form className={s.ck} id="ck" noValidate onSubmit={pay}>
              <button type="button" className={`lab ${s.back}`} onClick={() => { setStep('bag'); setTimeout(() => payRef.current?.focus()); }}>← Volver a la bolsa</button>
              <p className={`cond ${s.ckt}`}>Datos del pedido</p>
              <div className={s.fld}>
                <label className="lab" htmlFor="ckname">Nombre y apellido</label>
                <input id="ckname" ref={nameRef} autoComplete="name" maxLength={60} value={ck.name} aria-describedby="e-name" aria-invalid={!!nameErr}
                  onChange={e => { setCk({ ...ck, name: e.target.value }); setNameErr(''); }} />
                <span className={s.err} id="e-name" aria-live="polite">{nameErr}</span>
              </div>
              <p className="xs mute">Tu pedido se envía por WhatsApp a BELVÉ ({fmtWA(STORE_WA)}) y allí coordinamos el pago.</p>
              <fieldset className={s.fs}><legend className="lab">Entrega</legend>
                <div className={s.opts}>{(Object.keys(SHIP) as ShipKey[]).map(k => (
                  <label key={k}><input type="radio" name="ship" value={k} checked={ck.ship === k} onChange={() => setCk({ ...ck, ship: k })} />
                    <span>{SHIP[k].label} · {SHIP[k].price ? formatMoney(soles(SHIP[k].price)) : 'Gratis'}</span></label>))}</div>
              </fieldset>
              <fieldset className={s.fs}><legend className="lab">Método de pago</legend>
                <div className={s.opts}>{(Object.keys(PAY) as PayKey[]).map(k => (
                  <label key={k}><input type="radio" name="pay" value={k} checked={ck.pay === k} onChange={() => setCk({ ...ck, pay: k })} /><span>{PAY[k]}</span></label>))}</div>
              </fieldset>
            </form>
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
            <p className="mute sm">El envío se elige en el siguiente paso.</p>
            <button className="btn k wide" ref={payRef} onClick={() => { setStep('checkout'); setTimeout(() => nameRef.current?.focus()); }}>Ir a pagar</button>
          </div>
        )}
        {lines.length > 0 && step === 'checkout' && (
          <div className={s.dfoot}>
            <div className={s.sumrow}><span>Subtotal</span><span>{formatMoney(sub)}</span></div>
            <div className={s.sumrow}><span>Envío</span><span>{shipCost ? formatMoney(soles(shipCost)) : 'Gratis'}</span></div>
            <div className={s.tot}><span className="lab">Total</span><span>{formatMoney(total)}</span></div>
            <button className="btn k wide" type="submit" form="ck" disabled={busy}>{busy ? 'Registrando pedido…' : `Confirmar pedido · ${formatMoney(total)}`}</button>
            <p className="mute xs">Recibirás tu nota de pedido y la enviarás a BELVÉ por WhatsApp para pagar.</p>
          </div>
        )}
      </aside>
      <Receipt order={order} onClose={closeReceipt} />
    </>
  );
}
