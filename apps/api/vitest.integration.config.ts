import { defineConfig } from 'vitest/config';

// Real API + real PostgreSQL. Run with: pnpm --filter @cva/api test:integration
export default defineConfig({
  test: {
    globals: true,
    include: ['test/integration/**/*.test.ts'],
    globalSetup: ['./test/support/global-setup.ts'],
    // Every file shares one database and one API process.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
