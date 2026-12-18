import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? '/',
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  },
  build: {
    sourcemap: true,
    // The API serves pages with `font-src 'self'`, so a font inlined as a data: URI is blocked.
    assetsInlineLimit: (filePath) => (filePath.endsWith('.woff2') ? false : undefined)
  }
});
