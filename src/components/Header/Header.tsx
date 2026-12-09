import { useEffect } from 'react';
import s from './Header.module.css';
import { BRAND } from '../../app/brand';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { bagCount } from '../../core/bag/selectors';
import { createScrolledFlag } from '../../behaviors/scrolledFlag';

export function Header() {
  const count = useAppState(st => bagCount(st.bag.lines));
  const bump = useAppState(st => st.bag.bumpSeq);
  const dispatch = useDispatch();
  useEffect(() => createScrolledFlag().destroy, []);
  return (
    <header className={s.top} id="top">
      <a href="#desfile" className={s.brand}><span className="logo cond">{BRAND.logo}</span><span className={`${s.sub} lab`}>{BRAND.season}</span></a>
      <div className={s.hr}>
        <div className={s.hrr}>
          <button id="bagbtn" className={`${s.bagbtn} lab`} aria-label={`Abrir bolsa, ${count} ${count === 1 ? 'prenda' : 'prendas'}`} onClick={() => dispatch({ type: 'ui/openDrawer' })}>
            Bolsa <span key={bump} className={s.cnt + (bump ? ' bump' : '')}>{count}</span>
          </button>
          <span className={`${s.addr} lab`}>{BRAND.place}</span>
        </div>
        <button id="menubtn" className={s.menubtn} aria-label="Abrir menú" onClick={() => dispatch({ type: 'ui/openMenu' })}><i></i><i></i></button>
      </div>
    </header>
  );
}
