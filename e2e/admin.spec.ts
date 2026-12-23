import { expect, test } from '@playwright/test';

const pedido = {
  id: 1, numero: 'BLV-261223-ABCDEF', codigo_control: 'ABC1234', fecha_compra: '2026-12-23T15:00:00Z', nombre: 'Ana Paz', dni: '01234567', celular: '987654321',
  entrega: 'domicilio', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', direccion: 'Av. Larco 100', agencia_shalom: null, indicaciones: 'Llamar antes', observaciones: '',
  subtotal: 12990, costo_envio: 1000, total: 13990, monto_pagado: 0, saldo_pendiente: 13990, metodo_pago: 'yape', estado_pago: 'pendiente', estado_pedido: 'por_preparar', cantidad_prendas: 1,
  empresa_transporte: null, numero_seguimiento: null, categoria: null, fecha_confirmacion_pago: null, fecha_preparacion: null, fecha_envio: null, fecha_entrega: null, actualizado_en: 'v1', pagos: [] as object[], items: [{ sku: 'halter-oliva', prenda: 'Halter', color: 'Oliva', talla: 'M', cantidad: 1, precio_unitario: 12990 }],
};
const resumen = {
  pedidos_registrados: 1, pedidos_pagados: 0, pedidos_pendientes_pago: 1, pedidos_pago_parcial: 0, pedidos_por_enviar: 1, pedidos_enviados: 0, pedidos_entregados: 0, pedidos_cancelados: 0,
  total_ventas: 13990, total_recibido: 0, total_saldo_pendiente: 13990,
};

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
  await page.getByRole('search').getByLabel('Estado').selectOption('enviado');
  await expect(page.getByText('Ningún pedido coincide con la búsqueda.')).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page.getByLabel('Contraseña')).toBeVisible();
});

test('14 · panel: registra un pago, guarda el seguimiento, aprueba una cuenta y exporta a Excel', async ({ page }, info) => {
  const sent: Record<string, any> = {};
  let users = [{ id: 1, usuario: 'belve', estado: 'activo', creado_en: '' }, { id: 2, usuario: 'ana', estado: 'pendiente', creado_en: '' }];
  let now: typeof pedido = pedido;
  await page.route('**/api/admin/**', r => {
    const path = new URL(r.request().url()).pathname.replace('/api/admin/', '');
    if (r.request().method() === 'POST') sent[path] = r.request().postDataJSON();
    if (path === 'pagos/agregar') now = { ...now, monto_pagado: 5000, saldo_pendiente: 8990, estado_pago: 'pago_parcial', pagos: [{ id: 9, monto: 5000, metodo: 'yape', confirmado_en: '2026-12-23T17:00:00Z' }] };
    if (path === 'pedidos/guardar') now = { ...now, estado_pedido: 'enviado', fecha_envio: '2026-12-23' as any, actualizado_en: 'v2' };
    if (path === 'usuarios/aprobar') users = users.map(u => ({ ...u, estado: 'activo' }));
    if (path === 'usuarios') return r.fulfill({ json: { usuarios: users } });
    if (path === 'pedidos') return r.fulfill({ json: { usuario: 'belve', resumen, hayMas: false, pedidos: [now] } });
    return r.fulfill({ json: { ok: true, pedido: now, resumen: { ...resumen, total_recibido: now.monto_pagado } } });
  });
  await page.goto('/admin');
  await page.getByText('BLV-261223-ABCDEF').click();
  const pays = page.getByRole('region', { name: 'Pagos' }), track = page.getByRole('form', { name: 'Seguimiento' });
  await expect(pays.getByLabel('Monto (S/)')).toHaveValue('139.90');
  await pays.getByLabel('Monto (S/)').fill('500');
  await pays.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(page.getByText('El monto supera el saldo pendiente')).toBeVisible();
  await pays.getByLabel('Monto (S/)').fill('50');
  await pays.getByRole('button', { name: 'Registrar pago' }).click();
  await expect(page.getByText('Pago registrado.')).toBeVisible();
  expect(sent['pagos/agregar']).toMatchObject({ pedido: 1, monto: 5000, metodo: 'yape' });
  await expect(pays.getByLabel('Monto (S/)')).toHaveValue('89.90');
  await expect(page.getByRole('region', { name: 'Resumen de ventas' })).toContainText('S/ 50.00');

  await track.getByLabel('Estado del pedido').selectOption('enviado');
  await track.getByLabel('N.º de seguimiento').fill('S-123');
  await track.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('Cambios guardados.')).toBeVisible();
  expect(sent['pedidos/guardar']).toMatchObject({ id: 1, actualizado_en: 'v1', estado_pedido: 'enviado', numero_seguimiento: 'S-123' });
  await expect(track.getByLabel('Fecha de envío')).toHaveValue('2026-12-23');

  await page.getByRole('button', { name: 'Usuarios' }).click();
  await page.getByRole('button', { name: 'Aprobar a ana' }).click();
  await expect(page.getByText('Por aprobar')).toHaveCount(0);
  expect(sent['usuarios/aprobar']).toEqual({ id: 2 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('panel-edicion.png'), fullPage: true });

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar a Excel' }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^Pedidos-BELVE-\d{4}-\d\d-\d\d\.xlsx$/);
});

test('15 · panel: crear una cuenta valida los datos y queda por aprobar', async ({ page }, info) => {
  let sent: any = null;
  await page.route('**/api/admin/**', r => {
    if (r.request().url().endsWith('/registrar')) { sent = r.request().postDataJSON(); return r.fulfill({ status: 201, json: { ok: true } }); }
    return r.fulfill({ status: r.request().url().endsWith('/entrar') ? 403 : 401, json: { ok: false } });
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Crear una cuenta' }).click();
  await page.getByLabel('Usuario').fill('Ana.Paz');
  await page.getByLabel(/^Contraseña/).fill('corta');
  await page.getByRole('button', { name: 'Registrarme' }).click();
  await expect(page.getByRole('alert')).toContainText('al menos 12 caracteres');
  await page.getByLabel(/^Contraseña/).fill('una-clave-larga');
  await page.getByLabel('Repite la contraseña').fill('otra');
  await page.getByRole('button', { name: 'Registrarme' }).click();
  await expect(page.getByRole('alert')).toHaveText('Las contraseñas no coinciden.');
  expect(sent).toBeNull();
  await page.getByLabel('Repite la contraseña').fill('una-clave-larga');
  await page.screenshot({ path: info.outputPath('registro.png') });
  await page.getByRole('button', { name: 'Registrarme' }).click();
  await expect(page.getByText('Podrás entrar cuando un administrador la apruebe.')).toBeVisible();
  expect(sent).toEqual({ usuario: 'ana.paz', clave: 'una-clave-larga' });
  await page.getByLabel('Usuario').fill('ana.paz');
  await page.getByLabel('Contraseña').fill('una-clave-larga');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('alert')).toContainText('aún no está aprobada');
});
