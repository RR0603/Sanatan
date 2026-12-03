import { defineConfig } from 'vite';

// base './' so the build works from any folder, e.g. livingsanatan.com/antariksh/
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
