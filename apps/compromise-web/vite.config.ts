import { foldkit } from '@foldkit/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss(), foldkit()],
  resolve: {
    conditions: ['@dawn.academy/source', ...defaultClientConditions],
  },
  optimizeDeps: {
    entries: ['src/entry.ts'],
  },
});
