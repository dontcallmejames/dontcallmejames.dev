import { defineConfig } from '@playwright/test';

const CI = !!process.env.CI;
// Locally: the installed Microsoft Edge (no browser download). CI: Playwright's chromium.
const channel = CI ? undefined : 'msedge';
const PORT = 4321;
// npm sets npm_lifecycle_event to the script name (e.g. "test:tuner"), so each
// npm script keeps its own results file under qa/.
const runName = (process.env.npm_lifecycle_event || 'playwright').replace(/[^\w.-]+/g, '-');

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: false,
  workers: CI ? 2 : 1,
  retries: 0,
  forbidOnly: CI,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['list'], ['json', { outputFile: `qa/playwright-${runName}.json` }]],
  use: {
    baseURL: `http://localhost:${PORT}/`,
    channel,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run preview -- --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !CI,
    timeout: 60_000,
    env: { ASTRO_TELEMETRY_DISABLED: '1' },
  },
  // Tests run on edge-desktop unless tagged: @mobile runs only on edge-mobile,
  // @narrow only on edge-narrow.
  projects: [
    {
      name: 'edge-desktop',
      use: { browserName: 'chromium', channel, viewport: { width: 1440, height: 900 } },
      grepInvert: /@mobile|@narrow/,
    },
    {
      name: 'edge-mobile',
      use: { browserName: 'chromium', channel, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      grep: /@mobile/,
    },
    {
      name: 'edge-narrow',
      use: { browserName: 'chromium', channel, viewport: { width: 320, height: 640 } },
      grep: /@narrow/,
    },
  ],
});
