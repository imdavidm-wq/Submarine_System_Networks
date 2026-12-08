import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// PILOT build: one self-contained dist/index.html, as the root app (ADR-0009).
// Reads docs/status.json and docs/paper-test/*.json from the repository root at build time.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  server: { fs: { allow: ['../..'] } },
  test: { include: ['tests/**/*.test.ts'] },
});
