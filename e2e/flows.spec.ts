import { test, expect } from '@playwright/test';
import { isBaseline } from './helpers';
/* Flujos E2E de la app (Opción B). No se ejecutan al capturar la línea base. */
test.skip(isBaseline, 'solo app');
test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const addPanel = (page: import('@playwright/test').Page) => page.locator('aside[aria-label="Prenda del look"]').getByRole('button', { name: /^Añadir a la bolsa/ });

test('1 · añadir desde el panel (talla elegida) y persistir tras recargar', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside[aria-label="Prenda del look"]').getByRole('button', { name: 'XL', exact: true }).click();
  await addPanel(page).click();
  await expect(page.locator('#bagbtn')).toHaveAccessibleName('Abrir bolsa, 1 prenda', { timeout: 4000 });
  await expect(page.locator('aside[aria-label="Prenda del look"]')).toContainText('Ya tienes 1 en tu bolsa');
  await page.reload();
  await page.locator('#bagbtn').click();
  await expect(page.locator('#drawer')).toContainText('Burdeos · Talla XL');
});

test('2 · las fotos del look: el desfile, la pinza activa y el contador van juntos', async ({ page }) => {
  await page.goto('/');
  await page.locator('aside[aria-label="Prenda del look"]').getByRole('button', { name: 'Ver foto 3 de 3' }).click();
  await expect(page.locator('#desfile')).toContainText('3/3');
  await page.locator('[aria-label^="Ver otra foto de"]').click();
  await expect(page.locator('#desfile')).toContainText('1/3');
});

test('3 · detalle: sin talla avisa; con talla añade; la URL es /prenda/:color y sigue al cambiar de color', async ({ page }) => {
  await page.goto('/');
  await page.click('[aria-label="Look siguiente"]'); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Ver detalle →' }).click();
  await expect(page).toHaveURL(/\/prenda\/cruzado-negro$/);
  const det = page.locator('#detail');
  await det.getByRole('button', { name: 'Añadir a la bolsa', exact: true }).click();
  await expect(det.locator('[aria-live="polite"]')).toHaveText('· elige una talla');
  await det.getByRole('button', { name: 'Color Crudo' }).click();
  await expect(page).toHaveURL(/\/prenda\/cruzado-crudo$/);
  await det.getByRole('group', { name: /Talla/ }).getByRole('button', { name: 'S', exact: true }).click();
  await det.getByRole('button', { name: 'Añadir a la bolsa', exact: true }).click();
  await expect(det.getByRole('button', { name: 'Añadir otra' })).toBeVisible({ timeout: 5000 });
  await page.locator('#bagbtn').click();
  await expect(page.locator('#drawer')).toContainText('Crudo · Talla S');
});

test('4 · Escape cierra en orden cajón > menú > detalle (entrando por URL)', async ({ page }) => {
  await page.goto('/prenda/halter-oliva');
  await expect(page.getByRole('heading', { name: 'Vestido Halter Escalonado' })).toBeVisible();
  await page.locator('#menubtn').click();
  await page.getByRole('dialog', { name: 'Menú' }).getByRole('button', { name: 'Bolsa' }).click();
  await expect(page.getByRole('dialog', { name: /Tu bolsa/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /Tu bolsa/ })).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/$/, { timeout: 3000 });
  await expect(page.locator('#detail')).toBeHidden();
});

test('5 · teclado: el foco queda atrapado en el cajón y vuelve al botón que lo abrió', async ({ page }) => {
  await page.goto('/');
  await page.locator('#bagbtn').focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Cerrar bolsa' })).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('#drawer'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#bagbtn')).toBeFocused();
});

test('6 · video: "Ver en movimiento" muestra el video y "Añadir" vuelve a la foto', async ({ page }) => {
  await page.goto('/prenda/bordado-beige');
  const det = page.locator('#detail');
  await det.getByRole('button', { name: 'Ver en movimiento' }).first().click();
  await expect(det.locator('video')).toBeVisible();
  await expect(det.getByRole('button', { name: 'Ver fotos' })).toBeVisible();
  await det.getByRole('group', { name: /Talla/ }).getByRole('button', { name: 'M', exact: true }).click();
  await det.getByRole('button', { name: 'Añadir a la bolsa', exact: true }).click();
  await expect(det.locator('video')).toBeHidden();
  await expect(det.getByRole('button', { name: 'Añadir otra' })).toBeVisible({ timeout: 5000 });
});

test('7 · en el cajón, "+" con teclado mantiene el foco', async ({ page }) => {
  await page.goto('/');
  await addPanel(page).click();
  await expect(page.locator('#bagbtn')).toHaveAccessibleName('Abrir bolsa, 1 prenda', { timeout: 4000 });
  await page.locator('#bagbtn').click();
  await expect(page.getByRole('button', { name: 'Cerrar bolsa' })).toBeFocused();   // foco inicial del cajón (80 ms)
  const plus = page.getByRole('button', { name: /^Añadir una unidad/ });
  await plus.focus(); await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Añadir una unidad/ })).toBeFocused();
  await expect(page.locator('#drawer')).toContainText('S/ 298');
});

test('8 · reduced motion: añadir sin esperas y sin scroll suave', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('/');
  await addPanel(page).click();
  await expect(page.locator('#bagbtn')).toHaveAccessibleName('Abrir bolsa, 1 prenda', { timeout: 1000 });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
  await page.close();
});

test('9 · clic en el hueco a la derecha del panel del detalle lo cierra', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver detalle →' }).click();
  await expect(page.locator('#detail')).toBeVisible();
  await page.mouse.click(1430, 120);
  await expect(page.locator('#detail')).toBeHidden({ timeout: 3000 });
});

test('10 · Reel Closet: una prenda por producto con video; al abrir, foto y luego reel con características (sin talla, color ni precio)', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('#perchero button[data-id]');
  await expect(items).toHaveCount(1);                                   // solo el Conjunto Bordado tiene video; cuelga un color
  await expect(items).toHaveAttribute('data-id', /^bordado-/);
  await items.click();
  const reel = page.getByRole('dialog', { name: 'Conjunto Bordado' });
  await expect(reel).toBeVisible();
  await expect(reel.locator('img')).toBeVisible();                     // primero la foto
  await expect.poll(() => reel.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0), { timeout: 8000 }).toBe(true);
  await expect(reel.getByRole('list')).toContainText('Bordado floral en contraste');
  const text = await reel.innerText();
  expect(text).not.toMatch(/S\/\s?\d|Talla|Color|Añadir|Foto \d/);
  await reel.getByRole('button', { name: 'Pausar video' }).click();
  expect(await reel.locator('video').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(reel).toBeHidden({ timeout: 3000 });
  await expect(items).toBeFocused();
});

test('11 · formulario del pedido: valida, permite revisar y editar, confirma y genera el PDF', async ({ page }, info) => {
  const sent: any[] = [];
  await page.route('**/api/pedidos', r => {
    sent.push(r.request().postDataJSON());
    return sent.length === 1 ? r.fulfill({ status: 409, json: { ok: false, error: 'numero' } }) : r.fulfill({ status: 201, json: { ok: true } });   // el primer código ya existía
  });
  await page.goto('/');
  await addPanel(page).click();
  await expect(page.locator('#bagbtn')).toHaveAccessibleName('Abrir bolsa, 1 prenda', { timeout: 4000 });
  await page.locator('#bagbtn').click();
  const d = page.locator('#drawer');
  await d.getByRole('button', { name: 'Ir a pagar' }).click();
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await expect(d).toContainText('El DNI debe tener 8 dígitos.');
  await expect(d.getByLabel('Nombre y apellidos')).toBeFocused();
  await d.getByLabel('Nombre y apellidos').fill('María Ñahui Paz');
  await d.getByLabel('DNI').fill('01234567');
  await d.getByLabel('Número de celular').fill('+51 987 654 321');
  await expect(d.getByLabel('Número de celular')).toHaveValue('987654321');
  await expect(d.getByText(/Recojo en tienda|Tarjeta|Contraentrega/)).toHaveCount(0);
  await expect(d.getByLabel('Provincia')).toBeDisabled();
  await d.getByLabel('Departamento').selectOption('Callao');
  await expect(d.getByLabel('Provincia')).toHaveValue('Callao');           // única opción
  await expect(d).toContainText('S/ 159');
  await d.getByLabel('Departamento').selectOption('Cusco');
  await expect(d.getByLabel('Distrito')).toBeDisabled();                   // se vacía al cambiar
  await d.getByLabel('Provincia').selectOption('Cusco');
  await d.getByLabel('Distrito').selectOption('Wanchaq');
  await expect(d).toContainText('S/ 167');
  await expect(d.getByLabel('Dirección de envío')).toBeVisible();
  await d.getByRole('radio', { name: 'Agencia Shalom' }).check();
  await expect(d.getByLabel('Dirección de envío')).toHaveCount(0);
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await expect(d.getByLabel('Agencia Shalom más cercana')).toBeFocused();   // falta la agencia
  await d.getByLabel('Agencia Shalom más cercana').fill('Shalom Wanchaq');
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await expect(d.getByRole('checkbox', { name: /aviso de privacidad/ })).toBeFocused();   // falta aceptar
  await expect(d).toContainText('debes aceptar el aviso de privacidad');
  await d.getByRole('button', { name: 'Leer el aviso de privacidad' }).click();
  const aviso = page.getByRole('dialog', { name: 'Aviso de privacidad' });
  await expect(aviso).toContainText('Belén Santos, RUC 10708659067');
  await page.screenshot({ path: info.outputPath('aviso.png') });
  await page.keyboard.press('Escape');                                      // cierra el aviso, no la bolsa
  await expect(aviso).toBeHidden();
  await expect(d.getByLabel('DNI')).toHaveValue('01234567');
  await d.getByRole('button', { name: 'Leer el aviso de privacidad' }).click();
  await aviso.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(aviso).toBeHidden();
  await d.getByRole('checkbox', { name: /aviso de privacidad/ }).check();
  await d.getByLabel('Indicaciones u observaciones adicionales').fill('Llamar antes de la entrega 💕\nLo recoge mi hermana');
  await page.screenshot({ path: info.outputPath('formulario.png') });
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await expect(d).toContainText('Shalom Wanchaq');
  await d.getByRole('button', { name: '← Editar mis datos' }).click();
  await expect(d.getByLabel('DNI')).toHaveValue('01234567');
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await expect(d.getByText('Revisa tus datos')).toBeFocused();
  await page.screenshot({ path: info.outputPath('revision.png') });
  await d.getByRole('button', { name: 'CONFIRMAR DATOS DE MI PEDIDO' }).click();
  const r = page.getByRole('dialog', { name: '¡Gracias por comprar en BELVE! ♡' });
  await expect(r).toContainText('Hemos recibido tus datos correctamente.');
  expect(sent).toHaveLength(2);
  expect(sent[1].no).not.toBe(sent[0].no);                                   // se generó otro, y es el de la nota
  sent.shift();
  expect(sent[0]).toMatchObject({ total: 167, form: { dni: '01234567', dist: 'Wanchaq', agency: 'Shalom Wanchaq' }, lines: [{ q: 1 }] });
  await expect(r.getByRole('article')).toContainText(sent[0].no);
  await expect(r.getByRole('article')).toContainText('01234567');
  await expect(r.getByRole('article')).toContainText('Shalom Wanchaq');
  await expect(r.getByRole('article')).toContainText('Lo recoge mi hermana');
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: () => false }); });
  await r.getByRole('button', { name: 'Enviar por WhatsApp' }).click({ timeout: 15000 });
  const [dl] = await Promise.all([page.waitForEvent('download'), r.getByRole('button', { name: /Guardar la nota en PDF/ }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^Pedido-BLV-.*\.pdf$/);
  await dl.saveAs(info.outputPath('nota.pdf'));
  await page.screenshot({ path: info.outputPath('gracias.png') });
  await page.context().route('**/wa.me/**', w => w.fulfill({ body: 'chat' }));
  const [chat] = await Promise.all([page.waitForEvent('popup'), r.getByRole('link', { name: /Abrir el chat/ }).click()]);
  await chat.waitForURL(/wa\.me/);
  expect(decodeURIComponent(chat.url())).toContain(sent[0].no);
  await expect(r).toBeHidden();                                              // la nota se cierra y se vuelve al inicio
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => [scrollY, document.body.classList.contains('lock')])).toEqual([0, false]);
  expect(sent).toHaveLength(1);                                              // ya estaba registrado: no se repite
});

test('12 · si el pedido no se puede registrar, la nota lo avisa y WhatsApp sigue disponible', async ({ page }) => {
  const tries: string[] = [];
  let online = false;
  await page.route('**/api/pedidos', r => { tries.push(r.request().postDataJSON().no); return online ? r.fulfill({ status: 201, json: { ok: true } }) : r.abort(); });
  await page.goto('/');
  await addPanel(page).click();
  await expect(page.locator('#bagbtn')).toHaveAccessibleName('Abrir bolsa, 1 prenda', { timeout: 4000 });
  await page.locator('#bagbtn').click();
  const d = page.locator('#drawer');
  await d.getByRole('button', { name: 'Ir a pagar' }).click();
  await d.getByLabel('Nombre y apellidos').fill('Ana Paz');
  await d.getByLabel('DNI').fill('01234567');
  await d.getByLabel('Número de celular').fill('987654321');
  await d.getByLabel('Departamento').selectOption('Lima');
  await d.getByLabel('Provincia').selectOption('Lima');
  await d.getByLabel('Distrito').selectOption('Miraflores');
  await d.getByLabel('Dirección de envío').fill('Av. Larco 100');
  await d.getByRole('checkbox', { name: /aviso de privacidad/ }).check();
  await d.getByRole('button', { name: 'Revisar mis datos' }).click();
  await d.getByRole('button', { name: 'CONFIRMAR DATOS DE MI PEDIDO' }).click();
  const r = page.getByRole('dialog', { name: '¡Gracias por comprar en BELVE! ♡' });
  await expect(r.getByRole('alert')).toContainText('Tu pedido aún no nos ha llegado');
  await expect(r).not.toContainText('Hemos recibido tus datos correctamente.');
  expect(tries).toHaveLength(2);
  online = true;
  await page.evaluate(() => { Object.assign(navigator, { canShare: () => true, share: async () => {} }); });   // celular: menú de compartir
  await r.getByRole('button', { name: 'Enviar por WhatsApp' }).click({ timeout: 15000 });
  await expect(r).toBeHidden();
  await expect.poll(() => tries.length).toBe(3);                             // al enviar se registra el mismo pedido
  expect(new Set(tries).size).toBe(1);
});

test('16 · el aviso de privacidad se abre en una ventana desde el pie y tiene su propia página', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('button', { name: 'Aviso de privacidad' }).click();
  const aviso = page.getByRole('dialog', { name: 'Aviso de privacidad' });
  await expect(aviso).toContainText('Tus derechos');
  await aviso.getByRole('button', { name: 'Cerrar aviso' }).click();
  await expect(aviso).toBeHidden();
  await page.goto('/privacidad');
  await expect(page.getByRole('heading', { name: 'Aviso de privacidad' })).toBeVisible();
  await expect(page.getByText('Belén Santos, RUC 10708659067')).toBeVisible();
  await expect(page.getByRole('link', { name: 'santosanccobelen@gmail.com' }).first()).toHaveAttribute('href', 'mailto:santosanccobelen@gmail.com');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('privacidad.png'), fullPage: true });
});
