import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildExcel } from '../core/admin/excel';
import { RESUMEN, type AdminPedido, type AdminResumen } from '../core/admin/pedidos';

const pedido = {
  id: 1, numero: 'BLV-1', codigo_control: 'X', categoria: null, fecha_compra: '2026-12-23T03:00:00Z', nombre: '=HYPERLINK("x") <Ana> & Cía\u0001', dni: '01234567', celular: '987654321',
  entrega: 'shalom', departamento: 'Cusco', provincia: 'Cusco', distrito: 'Wanchaq', direccion: null, agencia_shalom: 'Shalom Wanchaq', indicaciones: '', observaciones: '',
  subtotal: 12990, costo_envio: 1800, total: 14790, monto_pagado: 5000, saldo_pendiente: 9790, metodo_pago: 'yape', estado_pago: 'pago_parcial', fecha_confirmacion_pago: '2026-12-23T17:00:00Z',
  estado_pedido: 'enviado', cantidad_prendas: 1, fecha_preparacion: null, fecha_envio: '2026-12-23', fecha_entrega: null, empresa_transporte: 'Shalom', numero_seguimiento: '000123', actualizado_en: '',
  items: [{ sku: 'a', prenda: 'Halter', color: 'Oliva', talla: 'M', cantidad: 1, precio_unitario: 12990 }], pagos: [{ id: 1, monto: 5000, metodo: 'plin', confirmado_en: '2026-12-23T17:00:00Z' }],
} as AdminPedido;
const resumen = Object.fromEntries(RESUMEN.map(([k], i) => [k, i * 100])) as AdminResumen;
const read = (l: AdminPedido[]) => { const z = unzipSync(buildExcel(l, resumen)); return (f: string) => strFromU8(z['xl/' + f]); };

describe('exportar a Excel', () => {
  it('una fila por pedido, con filtros, colores, importes y fechas de verdad', () => {
    const x = read([pedido, { ...pedido, id: 2 }])('worksheets/sheet1.xml');
    expect(x.match(/<row /g)).toHaveLength(3);
    expect(x).toContain('<autoFilter ref="A1:AB3"/>'); expect(x).toContain('<conditionalFormatting');
    expect(x).toContain('>147.9</v>');
    expect(x).toContain('>01234567</t>'); expect(x).toContain('>000123</t>');          // conserva los ceros
    expect(x).toContain('>46379</v>');                                                  // 23/12/2026
    expect(Number(/<c r="C2" s="5"><v>([\d.]+)</.exec(x)![1])).toBeCloseTo(46378 + 22 / 24, 6);   // 22/12 22:00 en Perú
  });
  it('el texto de la clienta no puede ser una fórmula ni romper el archivo', () => {
    const x = read([pedido])('worksheets/sheet1.xml');
    expect(x).toContain('>=HYPERLINK(&quot;x&quot;) &lt;Ana&gt; &amp; Cía</t>');
    expect(x).not.toMatch(/<f>/);
  });
  it('hoja RESUMEN DE VENTAS con todos los indicadores, y sin pedidos también se crea', () => {
    const f = read([]);
    expect(f('workbook.xml')).toContain('name="RESUMEN DE VENTAS"');
    for (const [, label] of RESUMEN) expect(f('worksheets/sheet2.xml')).toContain('>' + label + '</t>');
    expect(f('worksheets/sheet1.xml')).not.toContain('conditionalFormatting');
  });
});
