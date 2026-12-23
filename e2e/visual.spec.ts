import { test, expect, type Page } from '@playwright/test';
import { open, settle, imagesReady } from './helpers';
/* Mismos pasos para la Opción B de referencia y para la app (SDD §12.2) */
const img = async (page: Page) => { await imagesReady(page); await settle(page, 300); };
const snap = async (page: Page, name: string, mask: string[] = []) => { await img(page); await expect(page).toHaveScreenshot(`${name}.png`, { mask: mask.map(m => page.locator(m)) }); };
/* bajo el desfile la app ya no es la Opción B: catálogo nuevo y Reel Closet solo con prendas con video */
const SECCIONES = ['#catalogo', '#perchero'];
const nextLook = async (page: Page) => { await page.click('[aria-label="Look siguiente"]'); await settle(page, 1300); };

test('inicio, scroll y looks', async ({ page }) => {
  await open(page);
  await snap(page, '01-inicio', SECCIONES);
  await page.evaluate(() => scrollTo(0, innerHeight * .5)); await settle(page);
  await snap(page, '02-scroll', SECCIONES);
  await page.evaluate(() => scrollTo(0, 0));
  for (const n of [2, 3]) { await nextLook(page); await snap(page, `03-look${n}`, SECCIONES); }
});

test('otra foto, color, talla y añadir desde el panel', async ({ page }) => {
  await open(page);
  await page.locator('[aria-label^="Ver otra foto de"]').click(); await settle(page, 600);
  await snap(page, '04-otra-foto', SECCIONES);
  await page.getByRole('button', { name: 'Color Chocolate' }).first().click(); await settle(page, 1300);
  await page.locator('aside').getByRole('button', { name: 'L', exact: true }).click(); await settle(page);
  await snap(page, '05-color-talla', SECCIONES);
  await page.locator('aside').getByRole('button', { name: /^Añadir a la bolsa/ }).click(); await settle(page, 600);
  await snap(page, '06-añadido', SECCIONES);
});

test('detalle desde el panel', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ver detalle →' }).click(); await settle(page, 700);
  await snap(page, '08-detalle');
  await page.getByRole('button', { name: 'Foto 2', exact: true }).click(); await settle(page, 600);
  await snap(page, '09-detalle-foto2');
  await page.locator('#detail').getByRole('button', { name: 'Color Oliva' }).click(); await settle(page, 600);
  await page.locator('#detail').getByRole('button', { name: 'Añadir a la bolsa', exact: true }).click(); await settle(page);
  await snap(page, '10-detalle-color-sin-talla');
});

test('cajón y menú', async ({ page }) => {
  await open(page);
  await page.locator('header button').first().click(); await settle(page, 600);
  await snap(page, '11-bolsa-vacia');
  await page.keyboard.press('Escape'); await settle(page, 600);
  for (let i = 0; i < 3; i++) {
    await page.locator('aside').getByRole('button', { name: /^Añadir a la bolsa/ }).click(); await settle(page, 400);
    await nextLook(page);
  }
  await page.locator('header button').first().click(); await settle(page, 600);
  await snap(page, '12-bolsa-3');
  await page.keyboard.press('Escape'); await settle(page, 600);
  await page.locator('header button').nth(1).click(); await settle(page, 600);
  await snap(page, '13-menu');
});
