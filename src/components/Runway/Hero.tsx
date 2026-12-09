import s from './Runway.module.css';
import { Figure } from './Figure';
import { LookPanel } from '../LookPanel/LookPanel';
import { BRAND } from '../../app/brand';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';

function Stage() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const cur = useAppState(st => st.runway.current), photo = useAppState(st => st.runway.photo);
  const n = catalog.variants.length;
  return (
    <div className={s.stage}>
      {catalog.variants.map((v, i) => {
        const r = (i - cur + n) % n, k = photo[i] ?? 0;
        const act = () => {
          if (r !== 0) dispatch({ type: 'runway/setLook', index: i });
          else if (v.looks.length > 1) dispatch({ type: 'runway/setPhoto', index: i, k: k + 1, count: v.looks.length });
          else dispatch({ type: 'ui/openDetail', id: v.id, origin: 'stage' });
        };
        return <Figure key={v.id} v={v} p={catalog.products[v.productId]} r={r} n={n} k={k} onAct={act} />;
      })}
    </div>
  );
}

export function Hero() {
  return (
    <section className={s.hero} id="desfile" aria-label="Desfile">
      <h1 className="vh">{BRAND.h1}</h1>
      <Stage />
      <LookPanel />
      <a href="#perchero" className={`${s.cue} lab`}>Baja al Reel Closet ↓</a>
    </section>
  );
}
