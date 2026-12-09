/* Genera public/og.png (1200×630) a partir del desfile real. Uso: npm run og (con la app en preview) */
import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await p.goto('http://localhost:4173/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
await p.screenshot({ path: 'public/og.png' });
await b.close(); console.log('og.png listo');
