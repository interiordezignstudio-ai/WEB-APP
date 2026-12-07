import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Builds into ../v2 so GitHub Pages serves the new app at /v2/, next to the studio app.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: '../v2', emptyOutDir: true },
});
