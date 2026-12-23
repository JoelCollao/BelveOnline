/* Lo que el panel /admin recibe de la API. Importes en céntimos, fechas en UTC. TS puro. */
export const ESTADOS_PEDIDO = {
  por_preparar: 'Por preparar', en_preparacion: 'En preparación', listo_para_enviar: 'Listo para enviar',
  enviado: 'Enviado', entregado: 'Entregado', cancelado: 'Cancelado',
} as const;
export const ESTADOS_PAGO = { pendiente: 'Pago pendiente', pago_parcial: 'Pago parcial', pagado: 'Pagado' } as const;
export type EstadoPedido = keyof typeof ESTADOS_PEDIDO;

export interface AdminItem { sku: string; prenda: string; color: string; talla: string; cantidad: number; precio_unitario: number }
export interface AdminPedido {
  id: number; numero: string; codigo_control: string; fecha_compra: string; nombre: string; dni: string; celular: string;
  entrega: 'domicilio' | 'shalom'; departamento: string; provincia: string; distrito: string; direccion: string | null; agencia_shalom: string | null;
  indicaciones: string; observaciones: string; subtotal: number; costo_envio: number; total: number; monto_pagado: number; saldo_pendiente: number;
  metodo_pago: 'yape' | 'plin'; estado_pago: keyof typeof ESTADOS_PAGO; estado_pedido: EstadoPedido; cantidad_prendas: number;
  empresa_transporte: string | null; numero_seguimiento: string | null; items: AdminItem[];
}
export interface AdminResumen { pedidos_registrados: number; pedidos_por_enviar: number; pedidos_pendientes_pago: number; total_ventas: number; total_recibido: number }
export interface AdminPagina { usuario: string; resumen: AdminResumen; pedidos: AdminPedido[]; hayMas: boolean }
export interface AdminFiltro { estado: EstadoPedido | ''; q: string; antes?: number }

/** Puerto del panel. Nunca lanza. */
export interface AdminApi {
  entrar(usuario: string, clave: string): Promise<'ok' | 'credenciales' | 'limite' | 'error'>;
  salir(): Promise<boolean>;
  pedidos(f: AdminFiltro): Promise<AdminPagina | 'sesion' | 'error'>;
}
