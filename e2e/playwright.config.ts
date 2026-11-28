import { defineConfig } from '@playwright/test';

/* NoosGuard end-to-end journeys against a running deployment.
   Addresses come from the environment so the same suite runs on this
   machine, in CI and in the e2e-runner container. Every step is recorded:
   video, screenshots and a trace, collected in the HTML report. */

const out = process.env.E2E_OUT || 'e2e-results';

export default defineConfig({
  testDir: './specs',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  retries: 0,
  outputDir: `${out}/artifacts`,
  reporter: [
    ['list'],
    ['json', { outputFile: `${out}/results.json` }],
    ['html', { outputFolder: `${out}/report`, open: 'never' }],
  ],
  use: {
    ...(process.env.E2E_CHANNEL ? { channel: process.env.E2E_CHANNEL } : {}),
    viewport: { width: 1366, height: 860 },
    locale: 'vi-VN',
    video: 'on',
    screenshot: 'on',
    trace: 'retain-on-failure',
    actionTimeout: 20_000,
    navigationTimeout: 45_000,
  },
});
