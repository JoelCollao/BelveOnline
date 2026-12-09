import { useEffect, useRef, useState } from 'react';
import s from './BagDrawer.module.css';
import { formatMoney, times } from '../../core/domain/money';
import { bagCount, bagSubtotal } from '../../core/bag/selectors';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { reducedMotion } from '../../behaviors/media';
import { BRAND } from '../../app/brand';

const lineKey = (id: string, size: string) => `${id}|${size}`;

export function BagDrawer() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const open = useAppState(st => st.ui.drawerOpen), lines = useAppState(st => st.bag.lines);
  const [paymsg, setPaymsg] = useState('');
  const ref = useRef<HTMLElement>(null), xRef = useRef<HTMLButtonElement>(null), titleRef = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<{ key: string; sel: string } | null>(null);
  const close = () => dispatch({ type: 'ui/closeDrawer' });

  /* modal estricto: trampa de foco, inert en el fondo, devolución del foco (V-05) */
  useEffect(() => {
    if (!open) { setPaymsg(''); return; }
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

  return (
    <>
      <div className={s.scrim + (open ? ' ' + s.open : '')} onClick={close}></div>
      <aside className={s.drawer + (open ? ' ' + s.open : '')} ref={ref} id="drawer" role="dialog" aria-modal="true" aria-labelledby="bag-t" aria-hidden={!open}>
        <div className={s.dh}>
          <h2 className={`cond ${s.dt}`} id="bag-t" ref={titleRef} tabIndex={-1}>Tu bolsa <span>({bagCount(lines)})</span></h2>
          <button className="x" ref={xRef} aria-label="Cerrar bolsa" onClick={close}>×</button>
        </div>
        <div className={s.dl}>
          {!lines.length ? (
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
        {lines.length > 0 && (
          <div className={s.dfoot}>
            <div className={s.tot}><span className="lab">Subtotal</span><span>{formatMoney(bagSubtotal(lines, catalog))}</span></div>
            <p className="mute sm">Precios de ejemplo · envío y cambios por definir.</p>
            <button className="btn k wide" onClick={() => setPaymsg(BRAND.demo ? 'Este es un prototipo: el pago no está conectado.' : '')}>Ir a pagar</button>
            <p className="sm" role="status">{paymsg}</p>
            {BRAND.demo && <p className="mute xs">Prototipo: el pago no está conectado.</p>}
          </div>
        )}
      </aside>
    </>
  );
}
