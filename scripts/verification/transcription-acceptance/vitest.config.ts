import { defineConfig } from 'vitest/config';

// CN-5B-8 transcription acceptance, structural half only. `npm test` uses
// the root config, whose default include pattern never matches
// `*.sheets.ts`.
export default defineConfig({
  test: {
    include: ['scripts/verification/transcription-acceptance/**/*.sheets.ts'],
    testTimeout: 120_000,
  },
});
