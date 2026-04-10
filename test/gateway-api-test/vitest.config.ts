import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    testTimeout: 60_000,
    hookTimeout: 30_000,
    include: ['**/*.test.ts', '**/gateway-api-tests.ts'],
  },
});
