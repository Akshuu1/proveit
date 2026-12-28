import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  root: import.meta.dirname, base: './', plugins: [react()],
  build: { outDir: 'dist', emptyOutDir: true, modulePreload: false },
  server: { proxy: { '/api': 'http://127.0.0.1:4000', '/live': { target: 'ws://127.0.0.1:4000', ws: true } } },
});
