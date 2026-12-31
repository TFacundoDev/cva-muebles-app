import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html'],
      // Files without any test count as 0%, instead of being left out.
      include: ['src/**/*.ts'],
      // Wiring (modules, controllers, queries) is covered by the integration tests.
      exclude: [
        'src/generated/**',
        'src/types/**',
        'src/main.ts',
        'src/app.module.ts',
        'src/**/*.controller.ts',
        'src/**/*.repository.ts',
        'src/**/__tests__/**',
      ],
      // Floor, not a goal: a bit below the current value. Raise it as coverage grows.
      thresholds: { statements: 80, branches: 79, functions: 64, lines: 80 },
    },
  },
});
