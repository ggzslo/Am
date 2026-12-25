import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, sourcemap: false, rollupOptions: { input: { spiel: resolve(import.meta.dirname, 'index.html'), papa: resolve(import.meta.dirname, 'papa.html') } } },
  server: { port: 5173, host: '127.0.0.1', proxy: { '/api': { target: 'http://127.0.0.1:8099', changeOrigin: false } } }
});
