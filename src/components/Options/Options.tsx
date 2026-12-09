import { BRAND } from '../../app/brand';
import { forwardRef, type CSSProperties, type ReactNode } from 'react';
import s from './Options.module.css';
import type { Variant } from '../../core/domain/types';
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
