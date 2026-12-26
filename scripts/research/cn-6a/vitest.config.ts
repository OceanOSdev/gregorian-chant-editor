import { defineConfig } from 'vitest/config';

// Research runner only; `npm test` never matches `*.research.ts`.
export default defineConfig({
  test: {
    include: ['scripts/research/cn-6a/**/*.research.ts'],
    testTimeout: 120_000,
  },
});
