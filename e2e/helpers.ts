import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
export const REF = 'file:///' + path.resolve(import.meta.dirname, '../reference/opcionB/index.baseline.html').replace(/\\/g, '/');
export const isBaseline = !!process.env.BASELINE;
/* la referencia pide Archivo a Google Fonts: se le sirve el mismo woff2 que usa la app,
   incrustado porque Chrome no deja a una página file:// pedirlo a localhost */
const font = (f: string) => `data:font/woff2;base64,${fs.readFileSync(path.resolve(import.meta.dirname, '../public/fonts', f)).toString('base64')}`;
const FONT_CSS = () => `@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url(${font('archivo-variable-latin.woff2')}) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;src:url(${font('archivo-variable-latin-ext.woff2')}) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113}`;

export async function open(page: Page) {
  await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: FONT_CSS() }));
  await page.goto(isBaseline ? REF : '/');
  /* el original no desactiva el scroll suave con reduced motion (V-07): se iguala para capturar */
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).every(i => i.complete), null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);
}
export const imagesReady = async (page: Page) => { await page.waitForFunction(() => [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).every(i => i.complete), null, { timeout: 10000 }).catch(() => {}); };
export const settle = (page: Page, ms = 350) => page.waitForTimeout(ms);
export const toRail = (page: Page) => page.evaluate(() => document.querySelector('#perchero')!.scrollIntoView());
