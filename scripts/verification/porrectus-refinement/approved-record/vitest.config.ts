import { defineConfig } from 'vitest/config';

// Regenerates the approved refined Porrectus record, and only that. Neither
// the root config nor the specimen config collects `*.approved.ts`, so routine
// specimen reproduction can never rewrite approved geometry. The generator
// also refuses to write unless APPROVE_PORRECTUS_RECORD=1.
export default defineConfig({
  test: {
    include: [
      'scripts/verification/porrectus-refinement/approved-record/*.approved.ts',
    ],
  },
});
