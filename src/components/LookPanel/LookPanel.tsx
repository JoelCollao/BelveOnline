import { useEffect, useRef, useState, type CSSProperties } from 'react';
import s from './LookPanel.module.css';
import { Clip, Print } from '../Print/Print';
import { DemoTag, PriceTag, Sizes, SoldOutTag, SwatchLabel, Swatches } from '../Options/Options';
import { formatMoney } from '../../core/domain/money';
import { siblings } from '../../core/domain/types';
import { qtyInBag } from '../../core/bag/selectors';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { getFlyToBag } from '../../behaviors/flyToBag';
import { reducedMotion } from '../../behaviors/media';

type BtnState = { busy: boolean; done: boolean; label?: string; total?: string };

export function LookPanel() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const cur = useAppState(st => st.runway.current), photoMap = useAppState(st => st.runway.photo), lines = useAppState(st => st.bag.lines);
  const [shown, setShown] = useState(cur);
  const [phase, setPhase] = useState<'' | 'swap' | 'enter'>('');
  const [size, setSize] = useState('M');                                      // se conserva entre looks
  const [btn, setBtn] = useState<BtnState>({ busy: false, done: false });
  const [pcState, setPcState] = useState<{ k: number; cls: 'taken' | 'rehang' } | null>(null);
  const lrRef = useRef<HTMLDivElement>(null), piecesRef = useRef<HTMLDivElement>(null);

  /* cambio de look: swap 320ms → re-render → enter 1100ms */
  useEffect(() => {
    if (cur === shown) return;
    setPhase('swap'); let t2 = 0;
    const t1 = window.setTimeout(() => { setShown(cur); setPhase('enter'); t2 = window.setTimeout(() => setPhase(''), 1100); }, reducedMotion() ? 0 : 320);
    return () => { clearTimeout(t1); clearTimeout(t2); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);

  const v = catalog.variants[shown], p = catalog.products[v.productId], k = photoMap[shown] ?? 0;
  const sz = p.sizes.includes(size) ? size : p.defaultSize;
  const inBagN = qtyInBag(lines, v.id);

  const add = () => {
    const vv = catalog.variants[cur];
    if (btn.busy || vv.soldOut) return;
    const s0 = sz, kk = photoMap[cur] ?? 0, rm = reducedMotion(), fx = getFlyToBag();
    const pc = piecesRef.current?.querySelector<HTMLElement>(`[data-k="${kk}"]`) ?? piecesRef.current?.querySelector<HTMLElement>('[data-k]');
    const lr = lrRef.current!.getBoundingClientRect(), x = lr.left + lr.width / 2, bottom = Math.min(innerHeight - 12, lr.top + lr.height * .82);
    setBtn({ busy: true, done: false, label: 'Añadiendo…' });
    fx?.showBag(x, bottom);
    const pr = fx ? fx.fly(pc?.querySelector('[data-print]') ?? null, x, bottom) : Promise.resolve();
    setPcState({ k: kk, cls: 'taken' });
    pr.then(() => {
      dispatch({ type: 'bag/add', variantId: vv.id, size: s0 }); fx?.hopBag(); fx?.hideBagSoon();
      setBtn({ busy: true, done: true, label: 'Añadido ✓', total: `${vv.colorName} · ${s0}` });
      setTimeout(() => { setPcState({ k: kk, cls: 'rehang' }); setTimeout(() => setPcState(null), 750); }, rm ? 0 : 500);
      setTimeout(() => setBtn({ busy: false, done: false }), rm ? 0 : 1500);
    });
  };

  const sib = siblings(catalog, v), idxOf = (id: string) => catalog.variants.findIndex(x => x.id === id);
  return (
    <aside className={s.panel} aria-label="Prenda del look">
      <div className={s.pinner + (phase ? ' ' + s[phase] : '')}>
        <div className={s.ph2}>
          <p className="lab">En este look<br />{p.pieces} · {v.colorName}</p>
          <div className="navbtns">
            <button aria-label="Look anterior" onClick={() => dispatch({ type: 'runway/setLook', index: (cur - 1 + catalog.variants.length) % catalog.variants.length })}>←</button>
            <button aria-label="Look siguiente" onClick={() => dispatch({ type: 'runway/setLook', index: (cur + 1) % catalog.variants.length })}>→</button>
          </div>
        </div>
        <p className={s.lname}><span className="cond">{p.name}</span><span className="lab mute">Look {shown + 1} de {catalog.variants.length}</span></p>
        <div className={s.lr} ref={lrRef}><div className="rod"></div>
          <div className={s.pieces} ref={piecesRef}>
            {v.looks.map((ph, j) => (
              <button key={v.id + j} data-k={j} style={{ '--i': j } as CSSProperties}
                className={s.pc + (j === k ? ' ' + s.act : '') + (pcState?.k === j ? ' ' + s[pcState.cls] : '')}
                aria-label={`Ver foto ${j + 1} de ${v.looks.length}`}
                onClick={() => dispatch({ type: 'runway/setPhoto', index: shown, k: j, count: v.looks.length })}>
                <Clip /><Print src={ph.small} cutout={ph.cutout} />
              </button>
            ))}
          </div>
        </div>
        <div className={s.pmeta}>
          <div className={s.prow2}>
            <p className={s.pprice}><PriceTag p={p} />{v.soldOut && <SoldOutTag />} <DemoTag /></p>
            <button className={`lab ${s.dlink}`} onClick={() => dispatch({ type: 'ui/openDetail', id: v.id, origin: 'stage' })}>Ver detalle →</button>
          </div>
          <Swatches variants={sib} current={v.id} onPick={x => dispatch({ type: 'runway/setLook', index: idxOf(x.id) })} extra={<SwatchLabel>{v.colorName}</SwatchLabel>} />
          <Sizes sizes={p.sizes} value={sz} onPick={setSize} />
          <p className={`lab ${s.inbag}`} aria-live="polite">{inBagN ? `Ya tienes ${inBagN} en tu bolsa` : ''}</p>
        </div>
      </div>
      <button className={s.complete + (btn.done ? ' ' + s.done : '') + (btn.busy ? ' ' + s.busy : '') + (v.soldOut ? ' ' + s.soldout : '')} onClick={add} disabled={!!v.soldOut}>
        <span className="lab">{v.soldOut ? 'Agotado' : btn.label ?? 'Añadir a la bolsa'}</span>
        <span>{btn.total ?? `${formatMoney(p.price)} · Talla ${sz}`}</span>
      </button>
    </aside>
  );
}
