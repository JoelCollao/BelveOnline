import { defineConfig } from '@playwright/test';
/* BASELINE=1 → captura la copia renombrada del original como línea base (F0); sin ella, compara la app (SDD §12.2) */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  snapshotPathTemplate: 'e2e/__baseline__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: 'disabled' } },
  use: { baseURL: 'http://localhost:4173', contextOptions: { reducedMotion: 'reduce' }, channel: process.env.PW_CHANNEL || 'chrome' },
  webServer: process.env.BASELINE ? undefined : { command: 'npx vite preview --outDir dist-e2e --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true },   // la línea base se captura desde un archivo local
  projects: [
    { name: 'desk-1440', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'tab-1024', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'mob-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
});
