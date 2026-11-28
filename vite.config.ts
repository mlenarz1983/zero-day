import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Match GitHub Pages deployment base path (/zero-day/) so manifest id/start_url/scope,
// Service Worker, and asset URLs resolve identically in preview and production.
export default defineConfig({
  base: '/zero-day/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
