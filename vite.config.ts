import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Use portable relative base so the PWA works identically on GitHub Pages subpaths
// (https://mlenarz1983.github.io/zero-day/), custom domain roots, and local previews.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
