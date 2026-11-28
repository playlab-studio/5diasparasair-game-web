import { defineConfig } from 'vite';

// base relativa: o build funciona em qualquer subcaminho (GitHub/GitLab Pages, Nginx, S3...)
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
  server: { host: true },
});
