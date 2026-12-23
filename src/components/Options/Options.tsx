import { BRAND } from '../../app/brand';
import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import s from './Options.module.css';
import type { Product, Variant } from '../../core/domain/types';
import { formatMoney } from '../../core/domain/money';
import { discountPct, previousPrice } from '../../core/domain/pricing';
export { s as optionStyles };

export const DemoTag = () => !BRAND.demo ? null : <span className={`lab mute ${s.demo}`}>precio de ejemplo</span>;

export function Swatches({ variants, current, onPick, label, extra }: { variants: Variant[]; current: string; onPick(v: Variant): void; label?: string; extra?: ReactNode }) {
  return (
    <div className={s.swatches} role="group" aria-label={label ?? 'Color'}>
      {variants.map(x => <button key={x.id} className={s.sw + (x.id === current ? ' ' + s.on : '')} style={{ '--c': x.hex } as CSSProperties}
        aria-label={`Color ${x.colorName}`} aria-pressed={x.id === current} onClick={() => onPick(x)} />)}
      {extra}
    </div>
  );
}
export const SwatchLabel = ({ children }: { children: ReactNode }) => <span className={`lab mute ${s.swl}`}>{children}</span>;

export const Sizes = forwardRef<HTMLDivElement, { sizes: string[]; value: string | null; onPick(z: string): void; label?: string; labelledBy?: string }>(
  function Sizes({ sizes, value, onPick, label, labelledBy }, ref) {
    return (
      <div className={s.sizes} ref={ref} role="group" aria-label={labelledBy ? undefined : label ?? 'Talla'} aria-labelledby={labelledBy}>
        {sizes.map(z => <button key={z} type="button" className={z === value ? s.on : undefined} aria-pressed={z === value} onClick={() => onPick(z)}>{z}</button>)}
      </div>
    );
  });

/** Con descuento: aviso, precio antiguo tachado y precio actual, uno por línea. Sin descuento: solo el precio */
export function PriceTag({ p, className }: { p: Product; className?: string }) {
  const prev = previousPrice(p), cls = className ? ' ' + className : '';
  if (!prev) return <span className={s.price + cls}><span className={s.now}>{formatMoney(p.price)}</span></span>;
  return (
    <span className={`${s.price} ${s.sale}${cls}`}>
      <span className={s.off}>¡Descuento del {discountPct(p)}%!</span>
      <span className={s.row}><span className={s.k}>Precio antiguo:</span> <s className={s.was}>{formatMoney(prev)}</s></span>
      <span className={s.row}><span className={s.k}>Precio actual:</span> <span className={s.now}>{formatMoney(p.price)}</span></span>
    </span>
  );
}
/** Etiqueta roja AGOTADO (sobre la foto o junto al precio) */
export const SoldOutTag = ({ className }: { className?: string }) => <span className={s.soldout + (className ? ' ' + className : '')}>Agotado</span>;
