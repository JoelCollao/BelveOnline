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

test('10 · perchero: solo prendas con video; al abrir, foto y luego reel con características (sin talla, color ni precio)', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('#perchero button[data-id]');
  await expect(items).toHaveCount(3);                                   // solo el Conjunto Bordado tiene video
  for (const id of await items.evaluateAll(els => els.map(e => e.getAttribute('data-id')))) expect(id).toMatch(/^bordado-/);
  await page.locator('#perchero button[data-id="bordado-rosa"]').click();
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
  await expect(page.locator('#perchero button[data-id="bordado-rosa"]')).toBeFocused();
});
