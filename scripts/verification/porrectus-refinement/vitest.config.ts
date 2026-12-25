import { defineConfig } from 'vitest/config';

// Porrectus refinement specimens only. `npm test` uses the root config, whose
// default include pattern never matches `*.sheets.ts`.
export default defineConfig({
  test: {
    include: ['scripts/verification/porrectus-refinement/**/*.sheets.ts'],
    testTimeout: 120_000,
  },
});
