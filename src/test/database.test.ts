/* Esquema D1 (migrations/) sobre el SQLite de Node: relaciones, restricciones y vistas. */
import fs from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

// getBuiltinModule: Vite 5 todavía no reconoce node:sqlite en un import
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const dir = new URL('../../migrations/', import.meta.url);
const sql = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort().map(f => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n');

let db: InstanceType<typeof DatabaseSync>;
const get = (q: string) => ({ ...(db.prepare(q).get() as Record<string, any>) });
const pedido = (id: number, extra: Record<string, string | number | null> = {}) => {
  const r = {
    id, numero: `BLV-261223-AAAAA${id}`, codigo_control: 'ABC1234', cliente_id: 1, nombre: 'Ana Ruiz', celular: '987654321',
    entrega: 'domicilio', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', direccion: 'Av. Larco 100', agencia_shalom: null,
    subtotal: 20000, costo_envio: 1000, total: 21000, metodo_pago: 'yape', ...extra,
  };
  db.prepare(`INSERT INTO pedidos (${Object.keys(r)}) VALUES (${Object.keys(r).map(() => '?')})`).run(...Object.values(r));
};
const pago = (id: number, monto: number) => db.prepare("INSERT INTO pagos (pedido_id, monto, metodo) VALUES (?, ?, 'yape')").run(id, monto);

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON'); // D1 las aplica siempre
  db.exec(sql);
  db.exec("INSERT INTO clientes (id, dni, nombre, celular) VALUES (1, '12345678', 'Ana Ruiz', '987654321')");
});

describe('base de datos de pedidos', () => {
  it('el estado de pago y el saldo salen de los pagos', () => {
    pedido(1);
    const estado = () => get('SELECT estado_pago, monto_pagado, saldo_pendiente FROM vista_pedidos');
    expect(estado()).toEqual({ estado_pago: 'pendiente', monto_pagado: 0, saldo_pendiente: 21000 });
    pago(1, 5000);
    expect(estado()).toEqual({ estado_pago: 'pago_parcial', monto_pagado: 5000, saldo_pendiente: 16000 });
    pago(1, 16000);
    expect(estado()).toEqual({ estado_pago: 'pagado', monto_pagado: 21000, saldo_pendiente: 0 });
  });

  it('varias prendas y pagos no duplican importes ni filas', () => {
    pedido(1);
    db.exec(`INSERT INTO pedido_items (pedido_id, sku, prenda, color, talla, cantidad, precio_unitario) VALUES
      (1, 'halter-oliva', 'Halter', 'Oliva', 'S', 1, 10000), (1, 'halter-oliva', 'Halter', 'Oliva', 'M', 1, 10000)`);
    pago(1, 100); pago(1, 200);
    expect(get('SELECT COUNT(*) n, SUM(cantidad_prendas) q, SUM(monto_pagado) m, SUM(total) t FROM vista_pedidos')).toEqual({ n: 1, q: 2, m: 300, t: 21000 });
  });

  it('resumen de ventas, con una clienta que compra varias veces', () => {
    pedido(1); pago(1, 21000);
    pedido(2, { estado_pedido: 'enviado' }); pago(2, 1000);
    pedido(3, { estado_pedido: 'entregado' });
    pedido(4, { estado_pedido: 'cancelado' });
    expect(get('SELECT * FROM resumen_ventas')).toEqual({
      pedidos_registrados: 4, pedidos_pagados: 1, pedidos_pendientes_pago: 1, pedidos_pago_parcial: 1,
      pedidos_por_enviar: 1, pedidos_enviados: 1, pedidos_entregados: 1, pedidos_cancelados: 1,
      total_ventas: 63000, total_recibido: 22000, total_saldo_pendiente: 41000,
    });
  });

  it('el resumen sin pedidos da ceros', () => {
    expect(Object.values(get('SELECT * FROM resumen_ventas')).every(v => v === 0)).toBe(true);
  });

  it('rechaza datos que no cuadran', () => {
    expect(() => pedido(1, { cliente_id: 99 })).toThrow(/FOREIGN KEY/);
    expect(() => pedido(1, { total: 1 })).toThrow(/CHECK/);
    expect(() => pedido(1, { estado_pedido: 'perdido' })).toThrow(/CHECK/);
    expect(() => pedido(1, { entrega: 'shalom' })).toThrow(/CHECK/);
    expect(() => db.exec("INSERT INTO clientes (dni, nombre, celular) VALUES ('1234567a', 'X', '987654321')")).toThrow(/CHECK/);
    pedido(1);
    expect(() => pedido(2, { numero: 'BLV-261223-AAAAA1' })).toThrow(/UNIQUE/);
  });

  it('un pedido con pagos no se puede borrar; sin pagos se lleva sus prendas', () => {
    pedido(1); pago(1, 100);
    expect(() => db.exec('DELETE FROM pedidos WHERE id = 1')).toThrow(/FOREIGN KEY/);
    pedido(2);
    db.exec("INSERT INTO pedido_items (pedido_id, sku, prenda, color, talla, cantidad, precio_unitario) VALUES (2, 'a', 'A', 'B', 'S', 1, 1)");
    db.exec('DELETE FROM pedidos WHERE id = 2');
    expect(get('SELECT COUNT(*) n FROM pedido_items')).toEqual({ n: 0 });
  });
});
