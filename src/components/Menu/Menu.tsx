import { useEffect, useRef } from 'react';
import s from './Menu.module.css';
import { CATEGORIES } from '../../core/domain/categories';
import { BRAND } from '../../app/brand';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { lockBody } from '../../behaviors/bodyLock';

export function Menu() {
  const open = useAppState(st => st.ui.menuOpen), dispatch = useDispatch();
  const ref = useRef<HTMLDivElement>(null), xRef = useRef<HTMLButtonElement>(null);
  const close = () => dispatch({ type: 'ui/closeMenu' });
  useEffect(() => {
    if (!open) return;
    const unlock = lockBody(); // V-17
    const trap = createFocusTrap({
      regions: [ref.current!], initial: () => xRef.current, initialDelay: 60, returnTo: document.getElementById('menubtn'),
      inert: [document.getElementById('top'), document.querySelector('main'), document.querySelector('footer'), document.getElementById('detail')],
    });
    return () => { unlock(); trap.destroy(!document.getElementById('drawer')?.getAttribute('aria-hidden')?.includes('false')); };
  }, [open]);
  return (
    <div className={s.menu + (open ? ' ' + s.open : '')} ref={ref} id="menu" role="dialog" aria-modal="true" aria-label="Menú" aria-hidden={!open}>
      <button className="x" ref={xRef} aria-label="Cerrar menú" onClick={close}>×</button>
      <nav className={s.nav} aria-label="Secciones">
        <div className={s.mlinks}>
          <a href="#desfile" onClick={close}>Desfile</a>
          <a href="#catalogo" onClick={close}>Catálogo</a>
          <a href="#perchero" onClick={close}>Reel Closet</a>
          <button onClick={() => { close(); dispatch({ type: 'ui/openDrawer' }); }}>Bolsa</button>
        </div>
        <div className={s.mcats}>{CATEGORIES.map(c => <a key={c.id} href={'#' + c.id} onClick={close}>{c.name}</a>)}</div>
      </nav>
      <div className={`${s.minfo} lab`}><span>{BRAND.season}</span><span>{BRAND.place}</span><span>{BRAND.email}</span></div>
    </div>
  );
}
