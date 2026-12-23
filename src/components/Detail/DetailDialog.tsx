import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import s from './Detail.module.css';
import { DemoTag, PriceTag, Sizes, SoldOutTag, Swatches, optionStyles } from '../Options/Options';
import { siblings, variantById } from '../../core/domain/types';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch, useGetState } from '../../adapters/react/useDispatch';
import { getElement } from '../../behaviors/elementRegistry';
import { flipOpen, flipClose } from '../../behaviors/flip';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { lockBody } from '../../behaviors/bodyLock';
import { getFlyToBag } from '../../behaviors/flyToBag';
import { reducedMotion } from '../../behaviors/media';

const BTN0 = { t: 'Añadir a la bolsa', c: 'btn k' };

/** Nodo del que sale y al que vuelve el FLIP: la foto del perchero o la foto visible del desfile */
function sourceOf(d: { srcId: string; origin: string }) {
  if (d.origin === 'rail') return getElement(d.srcId)?.querySelector('[data-print]') ?? null;
  if (d.origin === 'grid') return getElement('grid:' + d.srcId)?.querySelector('[data-print]') ?? null;
  if (d.origin === 'stage') { const f = getElement('stage:' + d.srcId); return f?.querySelector('img[class]') ?? f; }
  return null;
}

export function DetailDialog() {
  const catalog = useCatalog(), dispatch = useDispatch(), getState = useGetState();
  const detail = useAppState(st => st.ui.detail?.origin === 'rail' ? null : st.ui.detail);   // el perchero usa ReelDialog
  const v = detail ? variantById(catalog, detail.id) : null, p = v ? catalog.products[v.productId] : null;
  const refs = { det: useRef<HTMLDivElement>(null), dcw: useRef<HTMLDivElement>(null), bg: useRef<HTMLDivElement>(null), panel: useRef<HTMLDivElement>(null), hb: useRef<HTMLButtonElement>(null), sizes: useRef<HTMLDivElement>(null), vid: useRef<HTMLVideoElement>(null), dph: useRef<HTMLDivElement>(null) };
  const [k, setK] = useState(0);
  const [video, setVideo] = useState(false);
  const [picked, setSize] = useState<string | null>(null);
  const size = picked ?? (p?.sizes.length === 1 ? p.sizes[0] : null);   // talla única: ya elegida
  const [szmsg, setSzmsg] = useState('');
  const [btn, setBtn] = useState(BTN0);
  const [cardCls, setCardCls] = useState('');

  /* al cambiar de color dentro del detalle: primera foto, sin video; la talla se conserva si existe */
  useEffect(() => { setK(0); setVideo(false); setSzmsg(''); }, [detail?.id]);
  useEffect(() => { if (p && picked && !p.sizes.includes(picked)) setSize(null); }, [p, picked]);

  /* video: reproducir/pausar (con reduced motion: controles, sin autoplay) */
  useEffect(() => {
    const el = refs.vid.current; if (!el) return;
    if (video && v?.video) {
      el.poster = v.video.poster; if (!el.src.endsWith(v.video.mp4)) el.src = v.video.mp4;
      if (reducedMotion()) el.controls = true; else el.play().catch(() => { el.controls = true; });
    } else el.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video, v?.id]);

  /* apertura */
  useLayoutEffect(() => {
    if (!detail) return;
    setSize(null); setBtn(BTN0); setCardCls(''); setVideo(false); setK(0);
    const unlock = lockBody(); refs.det.current!.scrollTop = 0;
    flipOpen({ dcw: refs.dcw.current!, bg: refs.bg.current!, panel: refs.panel.current! }, sourceOf(detail));
    const trap = createFocusTrap({ regions: [document.getElementById('top')!, refs.det.current!], inert: [document.querySelector('main'), document.querySelector('footer')], initial: () => refs.hb.current, initialDelay: 60 });
    return () => { trap.destroy(false); unlock(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.srcId, detail?.origin]);

  /* cierre */
  useEffect(() => {
    if (detail?.phase !== 'closing') return;
    const d = detail, to = sourceOf(d); let alive = true;
    setVideo(false); refs.vid.current?.pause();
    flipClose({ dcw: refs.dcw.current!, bg: refs.bg.current!, panel: refs.panel.current! }, to).then(cleanup => {
      if (!alive) return;
      refs.det.current!.hidden = true; cleanup();
      const el = refs.vid.current; if (el) { el.removeAttribute('src'); el.load(); }
      dispatch({ type: 'ui/detailClosed' });
      const back = d.origin === 'rail' ? getElement(d.srcId) : d.origin === 'grid' ? getElement('grid:' + d.srcId) : d.origin === 'stage' ? getElement('stage:' + d.srcId) : document.getElementById('perchero');
      requestAnimationFrame(() => back?.focus({ preventScroll: true }));   // tras quitar el inert del fondo
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.phase]);

  const close = () => dispatch({ type: 'ui/requestCloseDetail' });
  const n = v?.photos.length ?? 0;
  const nextPhoto = (to = k + 1) => { if (!n) return; setVideo(false); setK(((to % n) + n) % n); };

  const addToBag = () => {
    if (!detail || !v || v.soldOut || getState().ui.detailBusy) return;
    if (!size) { setSzmsg('· elige una talla'); const el = refs.sizes.current!; el.classList.remove(optionStyles.shake); void el.offsetWidth; el.classList.add(optionStyles.shake); return; }
    dispatch({ type: 'ui/setDetailBusy', busy: true });
    const id = v.id, sz = size, rm = reducedMotion(), wasVideo = video; setBtn({ t: 'Añadiendo…', c: 'btn k busy' });
    if (wasVideo) setVideo(false);
    const go = () => {
      const fx = getFlyToBag(), img = refs.dph.current!.querySelector('img[class]'), cr = refs.dcw.current!.getBoundingClientRect();
      const x = cr.left + cr.width / 2, bottom = Math.min(innerHeight - 10, cr.bottom + 18);
      fx?.showBag(x, bottom, Math.max(130, Math.min(240, cr.width * .62)));
      const pr = fx ? fx.fly(img, x, bottom) : Promise.resolve();
      setCardCls(s.taken);
      pr.then(() => {
        dispatch({ type: 'bag/add', variantId: id, size: sz }); fx?.hopBag(); fx?.hideBagSoon(); setBtn({ t: 'Añadido ✓', c: 'btn red' });
        setTimeout(() => { setCardCls(s.rehang); setTimeout(() => setCardCls(''), 750); }, rm ? 0 : 800);
        setTimeout(() => { setBtn({ t: 'Añadir otra', c: 'btn k' }); dispatch({ type: 'ui/setDetailBusy', busy: false }); }, rm ? 0 : 1500);
      });
    };
    const det = refs.det.current!;
    if (det.scrollTop > 0 && refs.dcw.current!.getBoundingClientRect().top < 64) { det.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' }); setTimeout(go, rm ? 0 : 450); }
    else setTimeout(go, wasVideo && !rm ? 260 : 0);
  };

  const outside = (e: React.MouseEvent) => { if (e.target === e.currentTarget) close(); };
  const busy = () => getState().ui.detailBusy;
  return (
    <div className={s.detail} id="detail" ref={refs.det} hidden={!detail} role="dialog" aria-labelledby="dname" onClick={outside}>
      <div className={s.dbg} ref={refs.bg} onClick={close}></div>
      <div className={s.dstage} onClick={outside}>
        <div className={s.dcw} ref={refs.dcw}>
          <div className={s.dcard + (cardCls ? ' ' + cardCls : '')} data-cursor={video ? undefined : 'foto'}
            onClick={() => { if (!busy() && !video && n > 1) nextPhoto(); }}>
            <div className={s.dph + (video ? ' ' + s.off : '')} ref={refs.dph}>
              {v?.photos.map((ph, j) => <img key={ph.full} src={ph.full} alt={ph.alt} draggable={false} className={j === k ? s.on : undefined} />)}
            </div>
            <video ref={refs.vid} muted loop playsInline preload="none" hidden={!video} />
          </div>
          <span className={`${s.dctr} lab`}>{!video && n > 1 ? `${k + 1}/${n}` : ''}</span>
        </div>
      </div>
      <div className={s.dpanel} ref={refs.panel}>
        <button className={`${s.hangback} lab`} ref={refs.hb} onClick={close}>Colgar de nuevo <i></i></button>
        <p className="lab mute">{p?.category}</p>
        <h2 className={`cond ${s.dname}`} id="dname">{p?.name}</h2>
        <p className="lab mute">{p?.tagline}</p>
        <p className={s.dprice}>{p && <PriceTag p={p} />}{v?.soldOut && <SoldOutTag />}<DemoTag /></p>
        <p className={s.ddesc}>{p?.description}</p>
        <div className={s.thumbs}>
          {v?.photos.map((ph, j) => <button key={ph.small} className={s.th + (!video && j === k ? ' ' + s.on : '')} aria-label={`Foto ${j + 1}`} aria-pressed={!video && j === k}
            onClick={() => !busy() && nextPhoto(j)}><img src={ph.small} alt="" /></button>)}
          {v?.video && <button className={s.th + (video ? ' ' + s.on : '')} aria-label="Ver en movimiento" aria-pressed={video} onClick={() => !busy() && setVideo(true)}>
            <img src={v.video.poster} alt="" /><i aria-hidden="true">▶</i></button>}
        </div>
        <hr />
        <p className="lab">Color · {v?.colorName}</p>
        {v && <Swatches variants={siblings(catalog, v)} current={v.id} onPick={x => !busy() && dispatch({ type: 'ui/switchDetail', id: x.id })} />}
        <p className="lab" id="szlab">Talla <span className={s.szmsg} aria-live="polite">{szmsg}</span></p>
        <Sizes ref={refs.sizes} sizes={p?.sizes ?? []} value={size} labelledBy="szlab" onPick={z => { setSize(z); setSzmsg(''); }} />
        <div className={s.dbtns}>
          <button className={v?.soldOut ? 'btn o' : btn.c} onClick={addToBag} disabled={!!v?.soldOut}>{v?.soldOut ? 'Agotado' : btn.t}</button>
          <button className="btn o" hidden={!v || (!v.video && n < 2)}
            onClick={() => { if (busy() || !v) return; if (v.video) setVideo(x => !x); else nextPhoto(); }}>
            {v?.video ? (video ? 'Ver fotos' : 'Ver en movimiento') : 'Otra foto'}
          </button>
        </div>
        <p className={`lab ${s.hintl}`}>Toca la foto para ver la siguiente · Esc</p>
      </div>
    </div>
  );
}
