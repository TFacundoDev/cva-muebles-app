import { defineConfig, devices } from '@playwright/test';
import { REVALIDATE_SECRET, WEB_PORT, WEB_URL } from './e2e/env';
import { FULL_API_URL } from './e2e-full/env';

// Full stack: real web, real API and a disposable PostgreSQL database. Nothing is mocked.
// The web must be built with NEXT_PUBLIC_AUTH_MODE=dev and the API compiled.
export default defineConfig({
  testDir: './e2e-full',
  testMatch: '**/*.e2e.ts',
  // One shared database: the steps build on each other.
  workers: 1,
  // A step signs in, saves and waits for the web to refresh its cache.
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  outputDir: './e2e-full/test-results',
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: './e2e-full/playwright-report' }]]
    : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: [
    {
      command: 'node e2e-full/start-api.mjs',
      url: `${FULL_API_URL}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm exec next start -H 127.0.0.1 -p ${WEB_PORT}`,
      url: `${WEB_URL}/robots.txt`,
      // `next start` reads next.config.ts again: without these, a local .env file could turn image optimization off.
      env: { API_URL: FULL_API_URL, NEXT_PUBLIC_API_URL: FULL_API_URL, REVALIDATE_SECRET },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
