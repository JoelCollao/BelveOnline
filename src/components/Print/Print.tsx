import s from './Print.module.css';
/** Pinza de madera + foto: pieza visual compartida por el panel y el perchero */
export const Clip = () => <span className={s.clip} data-clip aria-hidden="true"></span>;
export const Print = ({ src, className, lazy, cutout }: { src: string; className?: string; lazy?: boolean; cutout?: boolean }) => (
  <span className={s.print + (cutout ? ' ' + s.cut : '') + (className ? ' ' + className : '')} data-print>
    <img src={src} alt="" draggable={false} loading={lazy ? 'lazy' : undefined} decoding="async" />
  </span>
);
