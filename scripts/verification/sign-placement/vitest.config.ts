import { defineConfig } from 'vitest/config';

// Rhythmic-sign placement audit only (CN-5B-4 preflight). `npm test` uses the
// root config, whose default include pattern never matches `*.audit.ts`.
export default defineConfig({
  test: {
    include: ['scripts/verification/sign-placement/**/*.audit.ts'],
    testTimeout: 1_800_000,
  },
});
