import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config.ts';

// `npm run shots`: the social card and the README's screenshots (e2e/shots), taken from the
// production build in Chromium on the GPU, one at a time, as a visitor's browser would draw them.
export default defineConfig({
  ...base,
  testDir: 'e2e/shots',
  testIgnore: [],
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 120_000,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  use: {
    ...base.use,
    launchOptions: {
      args:
        process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-gpu'],
    },
  },
});
