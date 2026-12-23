/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  /* `npm run dev` usa la API de `npm run local`; Origin se cambia porque la API solo acepta su propio origen */
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', headers: { origin: 'http://127.0.0.1:8787' }, changeOrigin: true } } },
  build: { target: 'es2022', outDir: process.env.OUT_DIR || 'dist' }, // top-level await en main.tsx
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',                                  // core/: sin DOM (A-1)
    environmentMatchGlobs: [['src/behaviors/**', 'jsdom']],
  },
});
