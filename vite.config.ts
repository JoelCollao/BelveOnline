/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022' }, // top-level await en main.tsx
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',                                  // core/: sin DOM (A-1)
    environmentMatchGlobs: [['src/behaviors/**', 'jsdom']],
  },
});
