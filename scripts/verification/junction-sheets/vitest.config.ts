import { defineConfig } from 'vitest/config';

// Junction contact sheets only. `npm test` uses the root config, whose
// default include pattern never matches `*.sheets.ts`.
export default defineConfig({
  test: {
    include: ['scripts/verification/junction-sheets/**/*.sheets.ts'],
    testTimeout: 120_000,
  },
});
