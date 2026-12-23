import { useEffect, useId, useRef } from 'react';
import s from './Privacy.module.css';
import { lockBody } from '../../behaviors/bodyLock';
import { PrivacyText } from './PrivacyText';

/** El aviso en una ventana sobre la página: al cerrarla se sigue donde se estaba. <dialog> nativo: foco y fondo inerte. */
export function PrivacyDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null), title = useId();
  useEffect(() => {
    if (!open) return;
    const d = ref.current!, unlock = lockBody();
    d.showModal(); d.querySelector('[data-scroll]')?.scrollTo(0, 0);
    return () => { unlock(); d.close(); };
  }, [open]);
  return (
    <dialog className={s.dialog} ref={ref} aria-labelledby={title} onCancel={e => { e.preventDefault(); onClose(); }}
      onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } }}   /* Escape cierra el aviso, no la bolsa */
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      {/* sin <footer>/<main>: las trampas de foco buscan los de la página */}
      <div className={s.box}>
        <header className={s.bar}><h2 className="cond" id={title}>Aviso de privacidad</h2><button type="button" className="x" aria-label="Cerrar aviso" onClick={onClose}>×</button></header>
        <div className={`${s.text} ${s.scroll}`} data-scroll tabIndex={0} role="region" aria-labelledby={title}><PrivacyText /></div>
        <div className={s.foot}><button type="button" className="btn k wide" onClick={onClose}>Cerrar</button></div>
      </div>
    </dialog>
  );
}
