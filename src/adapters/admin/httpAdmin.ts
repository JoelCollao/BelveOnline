import type { AdminApi, AdminGuardado, AdminPagina, AdminUsuario } from '../../core/admin/pedidos';

const call = (path: string, body?: object) => fetch('/api/admin/' + path, {
  signal: AbortSignal.timeout(10_000), ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
});
const save = async (path: string, body: object): Promise<AdminGuardado | 'conflicto' | 'sesion' | 'error'> => {
  try {
    const r = await call(path, body);
    return r.ok ? await r.json() as AdminGuardado : r.status === 409 ? 'conflicto' : r.status === 401 ? 'sesion' : 'error';
  } catch { return 'error'; }
};
const done = async (path: string, body: object) => { try { return (await call(path, body)).ok; } catch { return false; } };

export const httpAdmin: AdminApi = {
  async entrar(usuario, clave) {
    try {
      const r = await call('entrar', { usuario, clave });
      return r.ok && (await r.json()).ok === true ? 'ok' : r.status === 401 ? 'credenciales' : r.status === 403 ? 'pendiente' : r.status === 429 ? 'limite' : 'error';
    } catch { return 'error'; }
  },
  async registrar(usuario, clave) {
    try {
      const r = await call('registrar', { usuario, clave });
      return r.ok && (await r.json()).ok === true ? 'ok' : r.status === 409 ? 'ocupado' : r.status === 429 ? 'limite' : 'error';
    } catch { return 'error'; }
  },
  async salir() {
    try { const r = await call('salir', {}); return r.ok || r.status === 401; } catch { return false; }
  },
  async pedidos({ estado, pago, orden, q, desde = 0, tam = 50 }) {
    try {
      const r = await call('pedidos?' + new URLSearchParams({ estado, pago, orden, q, desde: String(desde), tam: String(tam) }));
      return r.ok ? await r.json() as AdminPagina : r.status === 401 ? 'sesion' : 'error';
    } catch { return 'error'; }
  },
  guardar: ({ id, actualizado_en }, c) => save('pedidos/guardar', { ...c, id, actualizado_en }),
  agregarPago: (pedido, monto, metodo, dia) => save('pagos/agregar', { pedido, monto, metodo, dia }),
  quitarPago: id => save('pagos/quitar', { id }),
  async usuarios() {
    try {
      const r = await call('usuarios');
      return r.ok ? (await r.json()).usuarios as AdminUsuario[] : r.status === 401 ? 'sesion' : 'error';
    } catch { return 'error'; }
  },
  aprobarUsuario: id => done('usuarios/aprobar', { id }),
  eliminarUsuario: id => done('usuarios/eliminar', { id }),
};
