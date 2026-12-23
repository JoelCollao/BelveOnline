import s from './Footer.module.css';
import { BRAND } from '../../app/brand';
import { useCatalog } from '../../adapters/react/StoreProvider';

export function Footer() {
  const c = useCatalog(), n = Object.keys(c.products).length;
  return (
    <footer className={s.footer}>
      <div><p className="logo cond">{BRAND.logo}</p>{BRAND.demo && <p className={`mute xs ${s.fnote}`}>Prototipo de la opción B con fotos reales. Los precios, la composición y los datos de contacto son de ejemplo.</p>}</div>
      <div><p className="lab">Tienda</p><p>{BRAND.city}</p><p className="mute">{BRAND.channel}</p></div>
      <div><p className="lab">Atención</p><p><a href={`mailto:${BRAND.email}`}>{BRAND.email}</a></p><p><a href={`tel:${BRAND.phone.replace(/\s/g, '')}`}>{BRAND.phone}</a></p><p className="mute">Envíos a todo el Perú</p><p><a href="/privacidad">Aviso de privacidad</a></p></div>
      <div><p className="lab">Colección</p><p>{BRAND.collection}</p><p className="mute">{n} prendas · {c.variants.length} colores</p></div>
    </footer>
  );
}
