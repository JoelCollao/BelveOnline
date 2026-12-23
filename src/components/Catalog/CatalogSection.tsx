import { memo, useEffect, useRef } from 'react';
import s from './Catalog.module.css';
import type { Product, Variant } from '../../core/domain/types';
import { CATEGORIES } from '../../core/domain/categories';
import { PriceTag, SoldOutTag } from '../Options/Options';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { registerElement } from '../../behaviors/elementRegistry';

/** Una tarjeta por color: foto uniforme 3:4, AGOTADO sobre la foto, nombre, color y precios */
const Card = memo(function Card({ v, p, gone, onOpen }: { v: Variant; p: Product; gone: boolean; onOpen(id: string): void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => registerElement('grid:' + v.id, ref.current!), [v.id]);
  return (
    <li className={s.item}>
      <button ref={ref} className={s.card + (v.soldOut ? ' ' + s.out : '') + (gone ? ' ' + s.gone : '')} data-cursor="ver"
        aria-label={`Ver ${p.name}, ${v.colorName}${v.soldOut ? ', agotado' : ''}`} onClick={() => onOpen(v.id)}>
        <span className={s.ph} data-print>
          <img src={v.photos[0].full} srcSet={`${v.photos[0].small} 270w, ${v.photos[0].full} 720w`} sizes="(max-width:600px) 50vw, (max-width:1100px) 33vw, 25vw"
            alt="" loading="lazy" decoding="async" draggable={false} />
          {v.soldOut && <SoldOutTag className={s.tag} />}
        </span>
        <span className={s.meta}>
          <span className={s.name}>{p.name}</span>
          <span className={`lab mute ${s.color}`}><i style={{ background: v.hex }} aria-hidden="true" />{v.colorName}</span>
          <PriceTag p={p} className={s.price} />
        </span>
      </button>
    </li>
  );
});

export function CatalogSection() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const goneId = useAppState(st => st.ui.detail?.origin === 'grid' ? st.ui.detail.srcId : null);
  const open = (id: string) => dispatch({ type: 'ui/openDetail', id, origin: 'grid' });
  /* disponibles primero; dentro de cada grupo, el orden del desfile */
  const groups = CATEGORIES.map(c => ({ ...c, items: catalog.variants.filter(v => catalog.products[v.productId].category === c.name).sort((a, b) => Number(!!a.soldOut) - Number(!!b.soldOut)) }));
  return (
    <section className={s.catalog} id="catalogo" aria-labelledby="catalogo-t">
      <header className={s.head}>
        <h2 className="cond" id="catalogo-t">Catálogo</h2>
        <nav className={s.chips} aria-label="Categorías">
          {groups.map(g => <a key={g.id} href={'#' + g.id} className={g.items.length ? undefined : s.empty}>{g.name}<sup>{g.items.length}</sup></a>)}
        </nav>
      </header>
      {groups.map(g => (
        <section key={g.id} className={s.cat} id={g.id} aria-labelledby={g.id + '-t'}>
          <h3 className={s.ct} id={g.id + '-t'}><span className="cond">{g.name}</span><span className="lab mute">{g.items.length ? `${g.items.length} ${g.items.length === 1 ? 'prenda' : 'prendas'}` : 'Muy pronto'}</span></h3>
          {g.items.length
            ? <ul className={s.grid}>{g.items.map(v => <Card key={v.id} v={v} p={catalog.products[v.productId]} gone={goneId === v.id} onOpen={open} />)}</ul>
            : <p className={`${s.soon} mute`}>Estamos preparando nuevas prendas para esta categoría.</p>}
        </section>
      ))}
    </section>
  );
}
