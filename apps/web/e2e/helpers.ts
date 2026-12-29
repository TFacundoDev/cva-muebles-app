import { expect, type Page } from '@playwright/test';

interface TrackRuntimeErrorsOptions {
  allow404?: boolean;
}

const EXPECTED_BACKEND_PATTERNS = [
  /Failed to load resource: net::ERR_CONNECTION_REFUSED/i,
  /localhost:3001/i,
  /127\.0\.0\.1:3001/i,
];

function isExpectedError(message: string, options: TrackRuntimeErrorsOptions): boolean {
  if (EXPECTED_BACKEND_PATTERNS.some((pattern) => pattern.test(message))) {
    return true;
  }
  if (options.allow404 && /status of 404/i.test(message)) {
    return true;
  }
  return false;
}

export function trackRuntimeErrors(page: Page, options: TrackRuntimeErrorsOptions = {}): () => void {
  const errors: string[] = [];

  page.on('pageerror', (error) => {
    const message = error.message || String(error);
    if (!isExpectedError(message, options)) {
      errors.push(`pageerror: ${message}`);
    }
  });

  page.on('console', (msg) => {
    if (msg.type() !== 'error') {
      return;
    }
    const text = msg.text();
    if (!isExpectedError(text, options)) {
      errors.push(`console.error: ${text} (${msg.location().url})`);
    }
  });

  return () => {
    expect(errors).toEqual([]);
  };
}

export async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
    .toBeLessThanOrEqual(0);
}
