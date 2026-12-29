import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.spec.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'html'],
      // Files without any test count as 0%, instead of being left out.
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/types/**', 'src/test/**', 'src/**/__tests__/**'],
      // Floor, not a goal: a bit below the current value. Raise it as coverage grows.
      thresholds: { statements: 85, branches: 78, functions: 80, lines: 87 },
    },
  },
});
