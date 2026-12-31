import { defineConfig, devices } from '@playwright/test';
import { REVALIDATE_SECRET, STUB_API_URL, WEB_PORT, WEB_URL } from './e2e/env';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  // En CI, además, el informe HTML: se sube como artefacto si algo falla.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: 'mobile.e2e.ts',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
    {
      name: 'mobile',
      testMatch: ['mobile.e2e.ts', 'accessibility.e2e.ts'],
      use: { ...devices['Pixel 7'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: `pnpm exec next start -H 127.0.0.1 -p ${WEB_PORT}`,
    // robots.txt no depende de la API, que recién se levanta en globalSetup.
    url: `${WEB_URL}/robots.txt`,
    env: { API_URL: STUB_API_URL, REVALIDATE_SECRET },
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
