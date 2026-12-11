import { defineConfig } from 'vite';

// base './' : GitHub Pages alt dizininde de Cloudflare Pages kökünde de çalışır.
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
