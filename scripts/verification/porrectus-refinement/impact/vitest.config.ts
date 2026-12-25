import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

// Runs the ordinary unit suite with the production Porrectus recipe
// redirected to a candidate (PORRECTUS_VARIANT), to measure which tests an
// implementation would affect. Production files are not modified.
const production = fileURLToPath(
  new URL('../../../../src/editor/layout/neumes/porrectus.ts', import.meta.url),
);
const shim = fileURLToPath(new URL('./shim.ts', import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL('../../../..', import.meta.url)),
  plugins: [
    {
      name: 'redirect-porrectus',
      enforce: 'pre',
      async resolveId(source, importer, options) {
        if (!importer || importer === shim || !source.includes('porrectus'))
          return null;
        const resolved = await this.resolve(source, importer, {
          ...options,
          skipSelf: true,
        });
        return resolved?.id === production ? shim : null;
      },
    },
  ],
  test: {
    exclude: [...configDefaults.exclude, 'tests/e2e/**'],
  },
});
