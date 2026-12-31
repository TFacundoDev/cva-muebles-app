import type { Page, Request, Route } from '@playwright/test';

// Shared pieces for the tests that fake the API calls made by the browser.

export const API_ORIGIN = 'http://localhost:3001';
export const DEV_TOKEN_KEY = 'cva.dev.token';
/** Dev token of eva@example.com. */
export const EVA_TOKEN = 'dev.eyJlbWFpbCI6ImV2YUBleGFtcGxlLmNvbSIsIm5hbWUiOiJFdmEifQ';
/** Dev token of cliente@example.com. */
export const CUSTOMER_TOKEN = 'dev.eyJlbWFpbCI6ImNsaWVudGFAZXhhbXBsZS5jb20iLCJuYW1lIjoiTHVjXHUwMGVkYSBDbGllbnRlIn0';

export const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
};

/** Leaves a dev session open from the next navigation on. */
export async function seedDevSession(page: Page, token = EVA_TOKEN) {
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
    key: DEV_TOKEN_KEY,
    value: token,
  });
}

export async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: 'application/json', headers: CORS_HEADERS, body: JSON.stringify(body) });
}

export async function fulfillNoContent(route: Route) {
  await route.fulfill({ status: 204, headers: CORS_HEADERS });
}

/** Answers the request and returns `true`, or returns `false` to get the "Unhandled mock" 404. */
export type MockHandler = (route: Route, request: Request, url: URL) => Promise<boolean>;

export async function mockApi(page: Page, handler: MockHandler) {
  await page.route(`${API_ORIGIN}/**`, async (route) => {
    const request = route.request();
    const method = request.method();
    if (method === 'OPTIONS') {
      await fulfillNoContent(route);
      return;
    }
    const url = new URL(request.url());
    if (await handler(route, request, url)) return;
    await fulfillJson(route, { message: `Unhandled mock: ${method} ${url.pathname}` }, 404);
  });
}
