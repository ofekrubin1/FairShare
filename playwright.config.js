// End-to-end tests of the whole app, against the Firebase emulators (never real data).
// Run: npm run test:ui  (starts the emulators and the test server on port 5160 if they are not running yet)
// Every test signs in with fresh accounts, so data you are testing with by hand is left alone.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: process.env.APP_URL || 'http://localhost:5160',
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    permissions: ['clipboard-read', 'clipboard-write'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'desktop', use: { viewport: { width: 1280, height: 860 } } },
  ],
  webServer: [
    { command: 'npm run emu', url: 'http://127.0.0.1:4000', reuseExistingServer: true, timeout: 120_000 },
    { command: 'npm run test-server', url: 'http://localhost:5160', reuseExistingServer: true, timeout: 60_000 },
  ],
});
