import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import s from './Reel.module.css';
import { variantById } from '../../core/domain/types';
import { useCatalog } from '../../adapters/react/StoreProvider';
import { useAppState } from '../../adapters/react/useAppState';
import { useDispatch } from '../../adapters/react/useDispatch';
import { getElement } from '../../behaviors/elementRegistry';
import { flipOpen, flipClose } from '../../behaviors/flip';
import { createFocusTrap } from '../../behaviors/focusTrap';
import { lockBody } from '../../behaviors/bodyLock';
import { reducedMotion } from '../../behaviors/media';

/**
 * Modal del perchero: primero la foto de la prenda (FLIP desde el perchero), luego se reproduce su reel.
 * Al costado solo características: sin talla, color, fotos relacionadas ni precio (SDD §19.6).
 */
export function ReelDialog() {
  const catalog = useCatalog(), dispatch = useDispatch();
  const detail = useAppState(st => st.ui.detail?.origin === 'rail' ? st.ui.detail : null);
  const v = detail ? variantById(catalog, detail.id) : null, p = v ? catalog.products[v.productId] : null;
  const ref = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null), bg = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null), hb = useRef<HTMLButtonElement>(null), bar = useRef<HTMLElement>(null);
  const [playing, setPlaying] = useState(false), [paused, setPaused] = useState(false), [muted, setMuted] = useState(true);

  /* apertura: foto con FLIP y, al terminar, arranca el reel */
  useLayoutEffect(() => {
    if (!detail || !v?.video) return;
    setPlaying(false); setPaused(false); setMuted(true);
    const unlock = lockBody(); ref.current!.scrollTop = 0;
    const src = getElement(detail.srcId)?.querySelector('[data-print]') ?? null;
    flipOpen({ dcw: frame.current!, bg: bg.current!, panel: panel.current! }, src);
    const trap = createFocusTrap({ regions: [document.getElementById('top')!, ref.current!], inert: [document.querySelector('main'), document.querySelector('footer')], initial: () => hb.current, initialDelay: 60 });
    const el = vid.current!, rm = reducedMotion();
    el.muted = true; el.src = v.video.mp4; el.load();
    const start = window.setTimeout(() => {
      if (rm) { el.controls = true; setPlaying(true); setPaused(true); return; }   // sin reproducción automática
      el.play().then(() => setPlaying(true), () => { el.controls = true; setPlaying(true); setPaused(true); });
    }, rm ? 0 : 780);
    const tick = () => { if (bar.current && el.duration) bar.current.style.width = `${(el.currentTime / el.duration) * 100}%`; };
    el.addEventListener('timeupdate', tick);
    return () => { clearTimeout(start); el.removeEventListener('timeupdate', tick); el.pause(); el.controls = false; trap.destroy(false); unlock(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.srcId]);

  /* cierre: se detiene el video, vuelve la foto y regresa al perchero con FLIP */
  useEffect(() => {
    if (detail?.phase !== 'closing') return;
    const d = detail, el = vid.current!; let alive = true;
    el.pause(); setPlaying(false);
    const to = getElement(d.srcId)?.querySelector('[data-print]') ?? null;
    flipClose({ dcw: frame.current!, bg: bg.current!, panel: panel.current! }, to).then(cleanup => {
      if (!alive) return;
      ref.current!.hidden = true; cleanup();
      el.removeAttribute('src'); el.load();
      dispatch({ type: 'ui/detailClosed' });
      requestAnimationFrame(() => getElement(d.srcId)?.focus({ preventScroll: true }));   // tras quitar el inert del fondo
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.phase]);

  const close = () => dispatch({ type: 'ui/requestCloseDetail' });
  const toggle = () => { const el = vid.current!; if (el.paused) { el.play().catch(() => {}); setPaused(false); } else { el.pause(); setPaused(true); } };
  const outside = (e: React.MouseEvent) => { if (e.target === e.currentTarget) close(); };

  return (
    <div className={s.reel} id="reel" ref={ref} hidden={!detail} role="dialog" aria-labelledby="reel-name" onClick={outside}>
      <div className={s.bg} ref={bg} onClick={close}></div>
      <div className={s.stage} onClick={outside}>
        <div className={s.frame + (playing ? ' ' + s.playing : '')} ref={frame}>
          {v && <img src={v.photos[0].full} alt={v.photos[0].alt} draggable={false} />}
          <video ref={vid} muted={muted} loop playsInline preload="auto" poster={v?.video?.poster} aria-label={p ? `Video de ${p.name}` : undefined} />
          {playing && <button className={s.tap} aria-label={paused ? 'Reproducir video' : 'Pausar video'} onClick={toggle} />}
          <span className={s.bar} aria-hidden="true"><i ref={bar}></i></span>
          {playing && <div className={s.ctrls}>
            <button className="lab" onClick={toggle}>{paused ? '▶ Reproducir' : 'Pausa'}</button>
            <button className="lab" aria-pressed={!muted} onClick={() => { const el = vid.current!; el.muted = !el.muted; setMuted(el.muted); }}>{muted ? 'Activar sonido' : 'Silenciar'}</button>
          </div>}
        </div>
      </div>
      <div className={s.panel} ref={panel}>
        <button className={`${s.hangback} lab`} ref={hb} onClick={close}>Colgar de nuevo <i></i></button>
        <p className="lab mute">{p?.category}</p>
        <h2 className={`cond ${s.name}`} id="reel-name">{p?.name}</h2>
        <p className="lab mute">{p?.pieces}</p>
        <p className={s.desc}>{p?.description}</p>
        <hr />
        <p className="lab">Características</p>
        <ul className={s.feats}>{p?.features.map(f => <li key={f}>{f}</li>)}</ul>
        <p className={`lab ${s.hint}`}>Toca el video para pausarlo · Esc</p>
      </div>
    </div>
  );
}
