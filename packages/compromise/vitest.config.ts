import { defineConfig } from 'vitest/config';

// Pin the machine's own time zone to an unusual one (UTC+12:45/+13:45 with
// daylight saving) so any code that leaks the local zone fails loudly.
// `COMPROMISE_TEST_TZ` swaps it, to check the tests do not depend on it.
process.env.TZ = process.env.COMPROMISE_TEST_TZ ?? 'Pacific/Chatham';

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
