import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Builds one self-contained dist/index.html: opens from disk (file://) or any static host.
// Remove viteSingleFile() if the app grows large assets; record that in DECISIONS.md.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  test: { include: ['tests/**/*.test.ts'] },
});
