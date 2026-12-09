import { PALETTE as C } from './palette';
/* Bolsa voladora en dos capas (SDD §6.7) */
export const bagBackSvg = () => `<svg viewBox="0 0 150 170"><path d="M44 40C44 2 106 2 106 40" fill="none" stroke="${C.bagHandleBack}" stroke-width="3"/><path d="M24 36H126L134 53H16Z" fill="${C.bagMouth}"/></svg>`;
export const bagFrontSvg = (logo: string) => `<svg viewBox="0 0 150 170"><path d="M16 52H134L142 166H8Z" fill="url(#bagg)"/><path d="M16 52H134L133.6 58H16.4Z" fill="${C.bagRim}"/><path d="M54 55C54 18 96 18 96 55" fill="none" stroke="${C.bagHandleFront}" stroke-width="3" stroke-linecap="round"/><text x="75" y="124" text-anchor="middle" font-family="Archivo, sans-serif" font-stretch="62%" font-weight="700" font-size="23" letter-spacing="1" fill="${C.bagText}">${logo}</text></svg>`;
