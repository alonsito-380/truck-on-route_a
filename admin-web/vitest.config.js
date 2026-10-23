import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
    coverage: {
      provider: 'v8',
      include: ['src/services/**', 'src/hooks/**'],
      thresholds: {
        'src/services/**': { lines: 70, functions: 70, branches: 70, statements: 70 },
        'src/hooks/**': { lines: 70, functions: 70, branches: 70, statements: 70 },
      },
    },
  },
});
