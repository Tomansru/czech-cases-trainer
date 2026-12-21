/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readVzorExamples } from './scripts/build/vzorExamples.ts';

// Absolute base: the site is served from the domain root with real paths (BrowserRouter), and every
// page — including nested ones like /reference/hrad/ — loads /assets/… and /data/… from the root.
export default defineConfig(({ isSsrBuild }) => ({
  base: '/',
  plugins: [react()],
  // the server bundle (.ssr/, build-time prerender only) does not need a copy of public/
  build: { copyPublicDir: !isSsrBuild },
  define: {
    __VZOR_EXAMPLES__: JSON.stringify(readVzorExamples(fileURLToPath(new URL('./public/data/nouns.json', import.meta.url)))),
  },
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
    // Real-data tests walk the whole dictionary; the default 5 s is too tight on a busy machine.
    testTimeout: 30000,
  },
}));
