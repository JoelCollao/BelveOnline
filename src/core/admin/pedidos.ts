/* Lo que el panel /admin recibe de la API. Importes en céntimos, fechas en UTC. TS puro. */
export const ESTADOS_PEDIDO = {
  por_preparar: 'Por preparar', en_preparacion: 'En preparación', listo_para_enviar: 'Listo para enviar',
  enviado: 'Enviado', entregado: 'Entregado', cancelado: 'Cancelado',
} as const;
export const MAX_TEXTO = 120, MAX_OBSERVACIONES = 1000;
export const ESTADOS_PAGO = { pendiente: 'Pago pendiente', pago_parcial: 'Pago parcial', pagado: 'Pagado' } as const;
export type EstadoPedido = keyof typeof ESTADOS_PEDIDO;
export type EstadoPago = keyof typeof ESTADOS_PAGO;

/* Cuentas del panel: mismas reglas en el registro, el servidor y `npm run admin`. */
export const USUARIO_OK = /^[a-z0-9._-]{3,30}$/;
export const CLAVE_MIN = 12, CLAVE_MAX = 128;
/** Fecha AAAA-MM-DD que existe en el calendario. */
export const validDay = (x: string) => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(x).toISOString().slice(0, 10) === x;
/** El día de hoy en Perú (UTC−5 todo el año). */
export const todayLima = (now = Date.now()) => new Date(now - 5 * 3600_000).toISOString().slice(0, 10);

export interface AdminItem { sku: string; prenda: string; color: string; talla: string; cantidad: number; precio_unitario: number }
export interface AdminPago { id: number; monto: number; metodo: 'yape' | 'plin'; confirmado_en: string }
/** Lo que se edita a mano en cada pedido. Fechas AAAA-MM-DD; vacío = sin dato. */
export interface AdminCambios {
  estado_pedido: EstadoPedido; categoria: string; fecha_preparacion: string; fecha_envio: string; fecha_entrega: string;
  empresa_transporte: string; numero_seguimiento: string; observaciones: string;
}
export interface AdminPedido {
  id: number; numero: string; codigo_control: string; fecha_compra: string; nombre: string; dni: string; celular: string;
  entrega: 'domicilio' | 'shalom'; departamento: string; provincia: string; distrito: string; direccion: string | null; agencia_shalom: string | null;
  indicaciones: string; observaciones: string; subtotal: number; costo_envio: number; total: number; monto_pagado: number; saldo_pendiente: number;
  metodo_pago: 'yape' | 'plin'; estado_pago: EstadoPago; estado_pedido: EstadoPedido; cantidad_prendas: number;
  empresa_transporte: string | null; numero_seguimiento: string | null; categoria: string | null; fecha_confirmacion_pago: string | null;
  fecha_preparacion: string | null; fecha_envio: string | null; fecha_entrega: string | null; actualizado_en: string; items: AdminItem[]; pagos: AdminPago[];
}
/** RESUMEN DE VENTAS: las mismas filas en el panel y en el Excel. true = importe en céntimos. */
export const RESUMEN = [
  ['pedidos_registrados', 'Pedidos registrados', false], ['pedidos_pagados', 'Pedidos pagados', false],
  ['pedidos_pendientes_pago', 'Pendientes de pago', false], ['pedidos_pago_parcial', 'Con pago parcial', false],
  ['pedidos_por_enviar', 'Por enviar', false], ['pedidos_enviados', 'Enviados', false], ['pedidos_entregados', 'Entregados', false],
  ['pedidos_cancelados', 'Cancelados', false], ['total_ventas', 'Total de ventas', true], ['total_recibido', 'Dinero recibido', true],
  ['total_saldo_pendiente', 'Saldos pendientes', true],
] as const;
export type AdminResumen = Record<typeof RESUMEN[number][0], number>;
export interface AdminUsuario { id: number; usuario: string; estado: 'activo' | 'pendiente'; creado_en: string }
export interface AdminPagina { usuario: string; resumen: AdminResumen; pedidos: AdminPedido[]; hayMas: boolean }
export interface AdminFiltro { estado: EstadoPedido | ''; pago: EstadoPago | ''; orden: 'recientes' | 'antiguos'; q: string; desde?: number; tam?: number }
export interface AdminGuardado { pedido: AdminPedido; resumen: AdminResumen }

/** Puerto del panel. Nunca lanza. */
export interface AdminApi {
  entrar(usuario: string, clave: string): Promise<'ok' | 'credenciales' | 'pendiente' | 'limite' | 'error'>;
  registrar(usuario: string, clave: string): Promise<'ok' | 'ocupado' | 'limite' | 'error'>;
  salir(): Promise<boolean>;
  pedidos(f: AdminFiltro): Promise<AdminPagina | 'sesion' | 'error'>;
  /** 'conflicto': otra persona cambió el pedido, o el pago supera el saldo. */
  guardar(p: AdminPedido, c: AdminCambios): Promise<AdminGuardado | 'conflicto' | 'sesion' | 'error'>;
  agregarPago(pedido: number, monto: number, metodo: 'yape' | 'plin', dia: string): Promise<AdminGuardado | 'conflicto' | 'sesion' | 'error'>;
  quitarPago(pago: number): Promise<AdminGuardado | 'conflicto' | 'sesion' | 'error'>;
  usuarios(): Promise<AdminUsuario[] | 'sesion' | 'error'>;
  aprobarUsuario(id: number): Promise<boolean>;
  eliminarUsuario(id: number): Promise<boolean>;
}

/** «49.90», «49,90» o «1,250.00» → céntimos; null si no es un importe positivo. */
export function parseSoles(x: string): number | null {
  const t = x.trim().replace(/^S\/\s*/i, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const n = /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : 0;
  return n > 0 ? n : null;
}
