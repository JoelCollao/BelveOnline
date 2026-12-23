import { expect, test } from '@playwright/test';

const pedido = {
  id: 1, numero: 'BLV-261223-ABCDEF', codigo_control: 'ABC1234', fecha_compra: '2026-12-23T15:00:00Z', nombre: 'Ana Paz', dni: '01234567', celular: '987654321',
  entrega: 'domicilio', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', direccion: 'Av. Larco 100', agencia_shalom: null, indicaciones: 'Llamar antes', observaciones: '',
  subtotal: 12990, costo_envio: 1000, total: 13990, monto_pagado: 0, saldo_pendiente: 13990, metodo_pago: 'yape', estado_pago: 'pendiente', estado_pedido: 'por_preparar', cantidad_prendas: 1,
  empresa_transporte: null, numero_seguimiento: null, items: [{ sku: 'halter-oliva', prenda: 'Halter', color: 'Oliva', talla: 'M', cantidad: 1, precio_unitario: 12990 }],
};
const resumen = { pedidos_registrados: 1, pedidos_por_enviar: 1, pedidos_pendientes_pago: 1, total_ventas: 13990, total_recibido: 0 };

test('13 · panel: pide usuario y contraseña, muestra los pedidos y cierra la sesión', async ({ page }, info) => {
  let inside = false;
  await page.route('**/api/admin/**', r => {
    const u = r.request().url();
    if (u.includes('/entrar')) { inside = r.request().postDataJSON().clave === 'correcta'; return r.fulfill({ status: inside ? 200 : 401, json: { ok: inside } }); }
    if (!inside) return r.fulfill({ status: 401, json: { ok: false } });
    if (u.includes('/salir')) { inside = false; return r.fulfill({ json: { ok: true } }); }
    return r.fulfill({ json: { usuario: 'belve', resumen, hayMas: false, pedidos: u.includes('estado=enviado') ? [] : [pedido] } });
  });
  await page.goto('/admin');
  await page.getByLabel('Usuario').fill('belve');
  await page.getByLabel('Contraseña').fill('mala');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('alert')).toHaveText('Usuario o contraseña incorrectos.');
  await page.screenshot({ path: info.outputPath('login.png') });
  await page.getByLabel('Contraseña').fill('correcta');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await page.getByText('BLV-261223-ABCDEF').click();
  await expect(page.getByText('Av. Larco 100')).toBeVisible();
  await expect(page.getByText('1 × Halter · Oliva · Talla M')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('panel.png'), fullPage: true });
  await page.getByLabel('Estado').selectOption('enviado');
  await expect(page.getByText('Ningún pedido coincide con la búsqueda.')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByLabel('Contraseña')).toBeVisible();
});
