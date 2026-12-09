import { memo, useEffect, useRef } from 'react';
import s from './Runway.module.css';
import type { Product, Variant } from '../../core/domain/types';
import { registerElement } from '../../behaviors/elementRegistry';

interface Props { v: Variant; p: Product; r: number; n: number; k: number; onAct(): void }
/* Cada look se monta una sola vez y solo cambia de clase (I-9) */
export const Figure = memo(function Figure({ v, p, r, n, k, onAct }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => registerElement('stage:' + v.id, ref.current!), [v.id]);
  const side = r === 1 || r === n - 1, active = r === 0 || side, many = v.looks.length > 1;
  const pos = r === 0 ? s.posC : r === 1 ? s.posR : r === n - 1 ? s.posL : s.posH;
  const label = r === 0 ? (many ? `Ver otra foto de ${p.name}, ${v.colorName}` : `Ver detalle de ${p.name}, ${v.colorName}`) : `Ver el look ${p.name}, ${v.colorName}`;
  return (
    <div ref={ref} className={`${s.fig} ${pos}${v.looks[k]?.cutout ? ' ' + s.cut : ''}`} data-cursor={active ? (r === 0 && many ? 'foto' : 'ver') : undefined}
      tabIndex={active ? 0 : -1} role={active ? 'button' : undefined} aria-label={active ? label : undefined}
      onClick={() => active && onAct()}
      onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && active) { e.preventDefault(); onAct(); } }}>
      <div className={s.ph}>
        {v.looks.map((ph, j) => <img key={ph.full} src={ph.full} alt="" draggable={false} loading={j ? 'lazy' : undefined} className={j === k ? s.on : undefined} />)}
      </div>
      <span className={`${s.n2} lab`}>{many ? `${k + 1}/${v.looks.length}` : ''}</span>
      <span className={`${s.hint} ${s.hintPhotos}`}>Fotos</span><span className={`${s.hint} ${s.hintSee}`}>Ver</span>
    </div>
  );
});
