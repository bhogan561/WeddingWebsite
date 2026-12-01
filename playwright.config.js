import { defineConfig, devices } from '@playwright/test';
import { previewUrls } from './tests/support/preview-urls.js';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  use: { baseURL: previewUrls.mock, trace: 'retain-on-failure', serviceWorkers: 'block' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
  ],
  webServer: [
    { command: `node scripts/serve.mjs --mock --port=${new URL(previewUrls.mock).port}`, url: previewUrls.mock, reuseExistingServer: false },
    { command: `node scripts/serve.mjs --production --port=${new URL(previewUrls.production).port}`, url: previewUrls.production, reuseExistingServer: false },
    { command: `node scripts/serve.mjs --live --port=${new URL(previewUrls.live).port}`, url: previewUrls.live, reuseExistingServer: false },
  ],
});
