import { defineConfig, devices } from '@playwright/test';

// Browser tests run against the production build, served by `vite preview`. Port 4176 is solar's
// own, so a preview server from another project is never tested by mistake.
export default defineConfig({
  testDir: 'e2e',
  // The measurements in e2e/perf run on their own (`npm run perf`), and so does the build under
  // the Pages base path in e2e/pages (`npm run test:pages`), and the screenshots in e2e/shots
  // (`npm run shots`).
  testIgnore: ['**/perf/**', '**/pages/**', '**/shots/**'],
  fullyParallel: true,
  // CI renders WebGL on the CPU: one worker keeps two scenes from sharing it.
  ...(process.env.CI ? { workers: 1 } : {}),
  timeout: process.env.CI ? 120_000 : 30_000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4176' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4176 --strictPort',
    url: 'http://localhost:4176',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
