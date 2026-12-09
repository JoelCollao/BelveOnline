import { DEFS } from '../../core/svg/defs';
/* defs compartidos: debe renderizarse primero (SDD §6.1) */
export const SvgDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: DEFS }} />
);
