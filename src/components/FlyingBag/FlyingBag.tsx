import { useEffect, useRef } from 'react';
import s from './FlyingBag.module.css';
import { bagBackSvg, bagFrontSvg } from '../../core/svg/bagSvg';
import { createFlyToBag } from '../../behaviors/flyToBag';
import { BRAND } from '../../app/brand';

/* La prenda vuela entre #bagB (z78) y #bagF (z82) — I-7 */
export function FlyingBag() {
  const b = useRef<HTMLDivElement>(null), f = useRef<HTMLDivElement>(null), p = useRef<HTMLDivElement>(null);
  useEffect(() => createFlyToBag(b.current!, f.current!, p.current!).destroy, []);
  return (
    <>
      <div className={`${s.fbag} ${s.back}`} id="bagB" ref={b} aria-hidden="true" dangerouslySetInnerHTML={{ __html: bagBackSvg() }} />
      <div className={`${s.fbag} ${s.front}`} id="bagF" ref={f} aria-hidden="true" dangerouslySetInnerHTML={{ __html: bagFrontSvg(BRAND.logo) }} />
      <div className={s.plus} ref={p} aria-hidden="true">+1</div>
    </>
  );
}
