import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

// `npm run test:pages`: the production build served under `/solar/`, as GitHub Pages serves it
// (ADR 15), on its own port, so a path that skips the base shows up as a failed request.
export default defineConfig({
  ...base,
  testDir: 'e2e/pages',
  testIgnore: [],
  use: { ...base.use, baseURL: 'http://localhost:4178' },
  webServer: {
    command:
      'npm run build -- --base /solar/ --outDir dist-pages && npx vite preview --base /solar/ --outDir dist-pages --port 4178 --strictPort',
    url: 'http://localhost:4178/solar/',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
