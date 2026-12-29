import type { TestProject } from 'vitest/node';
import { startTestApi } from './test-api.mjs';

declare module 'vitest' {
  export interface ProvidedContext {
    apiUrl: string;
    databaseUrl: string;
    storageDir: string;
  }
}

/** Runs once for the whole suite: starts the real API and shares its address with the test files. */
export default async function globalSetup(project: TestProject): Promise<() => Promise<void>> {
  const api = await startTestApi({ port: 3199 });
  project.provide('apiUrl', api.url);
  project.provide('databaseUrl', api.databaseUrl);
  project.provide('storageDir', api.storageDir);
  return api.stop;
}
