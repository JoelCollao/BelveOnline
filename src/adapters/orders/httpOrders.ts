import type { RegisterOrder } from '../../core/checkout/orderRequest';

const TIMEOUT = 6000;   // keepalive: el envío termina aunque se pase a WhatsApp o se cierre la pestaña
/** Envía el pedido a la API; reintenta una vez si falla la red o el servidor (repetir el mismo número no lo duplica). */
export const httpOrders: RegisterOrder = async r => {
  const body = JSON.stringify(r);
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch('/api/pedidos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, signal: AbortSignal.timeout(TIMEOUT) });
      if (res.ok) return (await res.json()).ok === true ? 'ok' : 'error';
      if (res.status < 500) return res.status === 409 ? 'repetido' : 'error';
    } catch { /* sin red, tiempo agotado o respuesta ajena a la API */ }
  }
  return 'error';
};
