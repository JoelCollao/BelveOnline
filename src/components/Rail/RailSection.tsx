import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import s from './Rail.module.css';
import type { Product, Variant } from '../../core/domain/types';
import { Clip, Print } from '../Print/Print';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { useBehavior } from '../../adapters/react/useBehavior';
import { createDragScroll } from '../../behaviors/dragScroll';
import { registerElement } from '../../behaviors/elementRegistry';
import { reducedMotion } from '../../behaviors/media';

const RailItem = memo(function RailItem({ v, p, i, gone, onOpen }: { v: Variant; p: Product; i: number; gone: boolean; onOpen(id: string): void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => registerElement(v.id, ref.current!), [v.id]);
  return (
    <button ref={ref} className={s.ri + (gone ? ' ' + s.gone : '')} style={{ '--i': i } as CSSProperties} data-id={v.id} data-cursor="ver"
      aria-label={`Ver el video de ${p.name}, ${v.colorName}`} onClick={() => onOpen(v.id)}>
      <Clip /><Print src={v.photos[0].small} lazy />
      <span className={s.rl}>{p.name}<br /><span className="mute">{v.colorName}</span></span>
    </button>
  );
});

export function RailSection() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const goneId = useAppState(st => st.ui.detail?.origin === 'rail' ? st.ui.detail.srcId : null);
  const secRef = useRef<HTMLElement>(null), rsRef = useRef<HTMLDivElement>(null);
  const drag = useRef<ReturnType<typeof createDragScroll> | null>(null);
  const [inView, setIn] = useState(false);
  useBehavior(rsRef, el => createDragScroll(el, { grabClass: s.grab }), [], drag);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) { setIn(true); return; }
    const io = new IntersectionObserver(en => { if (en.some(x => x.isIntersecting)) { setIn(true); io.disconnect(); } }, { threshold: .2 });
    io.observe(secRef.current!); return () => io.disconnect();
  }, []);

  const stepW = () => (rsRef.current!.querySelector<HTMLElement>('[data-id]')?.offsetWidth || 160) * 2.2;
  const scroll = (d: number) => rsRef.current!.scrollBy({ left: d * stepW(), behavior: reducedMotion() ? 'auto' : 'smooth' });
  const open = (id: string) => { if (drag.current?.suppressed()) return; dispatch({ type: 'ui/openDetail', id, origin: 'rail' }); };

  return (
    <section className={s.railsec + (inView ? ' ' + s.in : '')} id="perchero" aria-labelledby="perchero-t" ref={secRef}>
      <div className={s.rscroll} ref={rsRef} role="region" tabIndex={0} aria-label="Reel Closet: arrastra o usa las flechas para recorrerlo"
        onKeyDown={e => { if (e.target !== e.currentTarget) return; if (e.key === 'ArrowRight') { e.preventDefault(); scroll(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); scroll(-1); } }}>
        <div className={s.track}>
          {catalog.variants.filter((v, idx, all) => v.video && all.findIndex(o => o.video && o.productId === v.productId) === idx).map((v, i) => <RailItem key={v.id} v={v} p={catalog.products[v.productId]} i={i} gone={goneId === v.id} onOpen={open} />)}
        </div>
      </div>
      <div className={s.rtitle}>
        <h2 className="cond" id="perchero-t">Reel Closet</h2>
        <div className={`${s.rins} lab`}>
          <p>Haz clic en una prenda para ver su video</p><p>Solo cuelgan las prendas con reel</p><p>Arrastra el Reel Closet para recorrerlo</p>
          <div className={`${s.rnav} navbtns`}><button aria-label="Prendas anteriores" onClick={() => scroll(-1)}>←</button><button aria-label="Más prendas" onClick={() => scroll(1)}>→</button></div>
        </div>
      </div>
    </section>
  );
}
