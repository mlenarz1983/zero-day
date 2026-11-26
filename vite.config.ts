import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use relative base so the PWA works identically on GitHub Pages subpaths
// (https://<user>.github.io/zero-day/) and local dev servers.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
