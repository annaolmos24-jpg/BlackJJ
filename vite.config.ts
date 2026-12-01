import { defineConfig } from 'vite';

// Static multi-page site (ADR 0002): index.html = Play, lab.html = Lab.
// Output goes to dist/, which Netlify publishes as-is. No server code.
export default defineConfig({
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        play: 'index.html',
        lab: 'lab.html',
      },
    },
  },
  worker: {
    format: 'es',
  },
});
