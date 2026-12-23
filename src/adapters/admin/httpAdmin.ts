import type { AdminApi, AdminPagina } from '../../core/admin/pedidos';

const call = (path: string, init: RequestInit = {}) => fetch('/api/admin/' + path, { ...init, signal: AbortSignal.timeout(10_000) });
export const httpAdmin: AdminApi = {
  async entrar(usuario, clave) {
    try {
      const r = await call('entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario, clave }) });
      return r.ok && (await r.json()).ok === true ? 'ok' : r.status === 401 ? 'credenciales' : r.status === 429 ? 'limite' : 'error';
    } catch { return 'error'; }
  },
  async salir() {
    try { const r = await call('salir', { method: 'POST' }); return r.ok || r.status === 401; } catch { return false; }
  },
  async pedidos({ estado, q, antes }) {
    try {
      const r = await call('pedidos?' + new URLSearchParams({ estado, q, antes: String(antes ?? 0) }));
      return r.ok ? await r.json() as AdminPagina : r.status === 401 ? 'sesion' : 'error';
    } catch { return 'error'; }
  },
};
