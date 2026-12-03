import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html (brand rule: never split into multiple files), plus the
// PWA files that must stay separate: sw.js, manifest and icons. base './' so it works from
// any folder, e.g. livingsanatan.com/antariksh/
export default defineConfig({
  base: './',
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: { target: 'es2020', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 2000, cssCodeSplit: false },
});
