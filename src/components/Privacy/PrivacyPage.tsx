import { useEffect } from 'react';
import s from './Privacy.module.css';
import { BRAND } from '../../app/brand';
import { PRIVACY_VERSION } from '../../core/checkout/order';

/** Aviso de privacidad (/privacidad). Si cambia lo que se hace con los datos, sube también PRIVACY_VERSION. */
export function PrivacyPage() {
  useEffect(() => { document.title = 'Aviso de privacidad — Belvé'; }, []);
  const mail = <a href={`mailto:${BRAND.email}`}>{BRAND.email}</a>;
  return (
    <main className={s.page}>
      <a className="logo cond" href="/">{BRAND.logo}</a>
      <h1 className="cond">Aviso de privacidad</h1>
      <p className="mute">Versión {PRIVACY_VERSION}</p>

      <h2>Quién es responsable de tus datos</h2>
      <p>{BRAND.owner}, RUC {BRAND.ruc}, titular de la tienda {BRAND.logo} ({BRAND.city}). Para cualquier consulta sobre tus datos escribe a {mail}.</p>

      <h2>Qué datos pedimos y para qué</h2>
      <p>Al hacer un pedido te pedimos nombre y apellidos, DNI, número de celular, lugar de entrega (dirección o agencia Shalom) y, si quieres, indicaciones para la entrega. También guardamos las prendas que compras, tus pagos y el estado de tu envío.</p>
      <p>Los usamos solo para registrar tu pedido, coordinar el pago, entregártelo, atender cambios o reclamos y cumplir nuestras obligaciones legales y tributarias. No los usamos para enviarte publicidad ni los vendemos.</p>
      <p>Salvo las indicaciones, todos los datos son necesarios: sin ellos no podemos preparar ni entregar tu pedido.</p>

      <h2>Con quién los compartimos</h2>
      <ul>
        <li>Con la empresa que transporta tu pedido, como Shalom, solo lo necesario para entregártelo.</li>
        <li>Con Cloudflare, que aloja esta web y la base de datos de pedidos en servidores de Estados Unidos.</li>
        <li>Con WhatsApp, cuando tú nos envías tu nota de pedido por ese medio.</li>
        <li>Con las autoridades, cuando la ley nos obligue.</li>
      </ul>

      <h2>Cuánto tiempo los guardamos</h2>
      <p>El necesario para atender tu pedido y los reclamos que puedan surgir, y el que exijan las normas tributarias. Después los eliminamos.</p>

      <h2>Cómo los protegemos</h2>
      <p>La web usa conexión cifrada y solo las personas autorizadas de {BRAND.logo} pueden ver los pedidos, con usuario y contraseña.</p>

      <h2>Tus derechos</h2>
      <p>Puedes pedir acceso a tus datos, corregirlos, eliminarlos, oponerte a su uso o retirar tu consentimiento, sin costo. Escribe a {mail} desde el correo donde quieras la respuesta e indica tu nombre y tu número de pedido.</p>
      <p>Si no quedas conforme, puedes reclamar ante la Autoridad Nacional de Protección de Datos Personales del Ministerio de Justicia y Derechos Humanos (Ley N.º 29733 y su reglamento).</p>

      <h2>En tu navegador</h2>
      <p>Guardamos tu bolsa de compras en tu propio navegador para que no la pierdas. No usamos cookies de publicidad ni de seguimiento.</p>
      <p><a href="/">← Volver a la tienda</a></p>
    </main>
  );
}
