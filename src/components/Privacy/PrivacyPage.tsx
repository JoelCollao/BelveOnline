import { useEffect } from 'react';
import s from './Privacy.module.css';
import { BRAND } from '../../app/brand';
import { PRIVACY_VERSION } from '../../core/checkout/order';
import { PrivacyText } from './PrivacyText';

/** Aviso de privacidad en su propia dirección (/privacidad), para enlazarlo o compartirlo. */
export function PrivacyPage() {
  useEffect(() => { document.title = 'Aviso de privacidad — Belvé'; }, []);
  return (
    <main className={`${s.page} ${s.text}`}>
      <a className="logo cond" href="/">{BRAND.logo}</a>
      <h1 className="cond">Aviso de privacidad</h1>
      <p className="mute">Versión {PRIVACY_VERSION}</p>
      <PrivacyText />
      <p><a href="/">← Volver a la tienda</a></p>
    </main>
  );
}
