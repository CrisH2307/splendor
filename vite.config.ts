import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works from any folder or sub path.
  base: './',
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
  worker: { format: 'es' },
});
