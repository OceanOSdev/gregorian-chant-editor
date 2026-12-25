import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Attribution run (porrectus-refinement): the four pin suites the refined
// Porrectus changes, plus the bundled-example layout attribution, with the
// Porrectus recipe and `exactLine` redirected to the shims beside this file.
// Every pinned case is built with the superseded and the refined recipe; the
// refined line may differ from the superseded one only in Porrectus path
// pairs of one recipe call. By default the refined lines meet the current
// pins. With ATTRIBUTION_RETURN=old the superseded lines are returned and
// the suites are master's copies (`*.master-pins.ts`, written beside the
// originals by master-pins.sh), which they must reproduce.
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const src = (path: string) => here(`../../../../src/editor/${path}`);
const redirects = new Map([
  [src('layout/neumes/porrectus.ts'), here('./porrectus-shim.ts')],
  [
    src('layout/geometry-cases-test-support.ts'),
    here('./geometry-cases-shim.ts'),
  ],
]);
const shims = new Set(redirects.values());
const master = process.env.ATTRIBUTION_RETURN === 'old';
const suites = [
  'src/editor/layout/climacus-porrectus-geometry.test.ts',
  'src/editor/layout/supplemental-geometry-pins.test.ts',
  'src/editor/layout/engraving/unnamed-construction-pins.test.ts',
  'src/editor/persistence/persistence-baseline-pins.test.ts',
];

export default defineConfig({
  root: here('../../../..'),
  plugins: [
    {
      name: 'porrectus-attribution',
      enforce: 'pre',
      async resolveId(source, importer, options) {
        if (!importer || shims.has(importer)) return null;
        const resolved = await this.resolve(source, importer, {
          ...options,
          skipSelf: true,
        });
        return (resolved && redirects.get(resolved.id)) ?? null;
      },
    },
  ],
  test: {
    include: [
      ...(master ? ['src/editor/**/*.master-pins.ts'] : suites),
      'scripts/verification/porrectus-refinement/attribution/*.attribution.ts',
    ],
    setupFiles: [here('./report.setup.ts')],
    testTimeout: 300_000,
  },
});
