import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { rolldownOptions: { input: ['index.html', 'about/index.html', 'privacy/index.html'] } },
  test: { include: ['src/**/*.test.ts', 'worker/**/*.test.ts'], passWithNoTests: true, testTimeout: 20_000 },
});
