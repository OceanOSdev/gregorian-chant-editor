import { defineConfig } from 'vitest/config';

// Research runner only. `npm test` uses the root config, whose default
// include pattern (`*.test.ts`, `*.spec.ts`) never matches `*.research.ts`.
export default defineConfig({
  test: {
    include: ['scripts/research/cn-5a/**/*.research.ts'],
    testTimeout: 120_000,
  },
});
