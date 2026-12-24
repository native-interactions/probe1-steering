import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 10_000,
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium', viewport: { width: 1280, height: 755 }, deviceScaleFactor: 2 },
    },
  ],
  webServer: {
    // Built apart from dist/, so that the mocked relay address never ends up in a real build.
    command: 'npx vite build --outDir node_modules/.e2e-dist && npx vite preview --outDir node_modules/.e2e-dist --port 4173 --strictPort',
    env: { VITE_RELAY_URL: 'http://relay.test' },
    url: 'http://localhost:4173',
  },
});
