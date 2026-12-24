import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'about/index.html'] } },
  test: { include: ['src/core/**/*.test.ts', 'worker/**/*.test.ts'], passWithNoTests: true },
});
