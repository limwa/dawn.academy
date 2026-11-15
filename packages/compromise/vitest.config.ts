import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/packages/compromise',
  test: {
    name: '@dawn.academy/compromise',
    watch: false,
    include: ['src/**/*.{test,spec}.ts'],
    environment: 'node',
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});
