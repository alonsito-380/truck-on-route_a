import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Integration tests share the MySQL test database, so files run one at a time.
    setupFiles: ['tests/setup/env.js'],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js'],
      thresholds: {
        'src/services/**': { lines: 70, functions: 70, branches: 70, statements: 70 },
      },
    },
  },
});
