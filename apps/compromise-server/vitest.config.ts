import { defaultServerConditions } from 'vite';
import { defineConfig } from 'vitest/config';

const conditions = ['@dawn.academy/source', ...defaultServerConditions];

export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/compromise-server',
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: {
    name: '@dawn.academy/compromise-server',
    watch: false,
    include: ['src/**/*.{test,spec}.ts'],
    environment: 'node',
    reporters: ['default'],
    server: { deps: { inline: [/@dawn\.academy/] } },
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});
