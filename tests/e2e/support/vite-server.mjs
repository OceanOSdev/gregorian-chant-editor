// Playwright's Vite launcher: `dev`, `preview` or `build` using the
// repository's own vite.config.ts (unchanged base and plugins). Only the
// loopback host, the given port, a private dependency cache and a private
// output directory are overridden.
//
// Usage (the webServer commands in playwright.config.ts):
//   node tests/e2e/support/vite-server.mjs --mode dev|preview|build --root <repo>
//        [--cache-dir <dir>] [--out-dir <dir>] [--port <n>] [--open-groups]
//
// --open-groups (CN-5B plan, section 2; owner decision O1) is the only path
// to the enabled domain in a browser. It adds, in this test launcher alone,
// a plugin that serves the activation module
// (src/editor/domain/open-groups.ts) with its constant true. The
// application's vite.config.ts, package.json and the Pages workflow know
// nothing of it, and `npm run build` cannot reach it. A build with it must
// write under .playwright/ (ignored by Git), never to dist/, and also builds
// the open-groups fixture page so the optimized bundle can be driven. The
// specs check the loaded state behaviourally, not by this flag.
//
// dev and preview need --port and serve on exactly that port (strict; an
// occupied port is an error, never retried) until SIGTERM/SIGINT. Playwright
// waits for the server's URL.
import { join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { build, createServer, preview } from 'vite';

// Ports Firefox (and Chromium) refuse to load over HTTP.
const BROWSER_BLOCKED_PORTS = new Set([
  1, 7, 9, 11, 13, 15, 17, 19, 20, 21, 22, 23, 25, 37, 42, 43, 53, 69, 77, 79,
  87, 95, 101, 102, 103, 104, 109, 110, 111, 113, 115, 117, 119, 123, 135, 137,
  139, 143, 161, 179, 389, 427, 465, 512, 513, 514, 515, 526, 530, 531, 532,
  540, 548, 554, 556, 563, 587, 601, 636, 989, 990, 993, 995, 1719, 1720, 1723,
  2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6679, 6697, 10080,
]);

const isBrowserSafePort = (port) =>
  port >= 1024 && !BROWSER_BLOCKED_PORTS.has(port);

const HOST = '127.0.0.1';

// The enabled fixture page, built beside index.html by an enabled build.
const OPEN_GROUPS_FIXTURE = 'tests/e2e/fixtures/open-groups-fixture.html';

/**
 * Serves the activation module with its constant true. A build that never
 * loads the module fails, so a moved or renamed switch cannot silently
 * produce a disabled "enabled" bundle.
 */
function openGroupsSubstitution(root, { requireLoad = false } = {}) {
  const target = resolve(root, 'src/editor/domain/open-groups.ts');
  let substituted = false;
  return {
    name: 'cn-5b-open-groups-substitution',
    enforce: 'pre',
    load(id) {
      if (id.split('?')[0] !== target) return null;
      substituted = true;
      return 'export const openGroupsActive = true;\n';
    },
    buildEnd(error) {
      if (requireLoad && !error && !substituted)
        throw Error(`The activation module was never loaded: ${target}`);
    },
  };
}

/** An enabled build writes only below <root>/.playwright/, never to dist. */
function enabledOutDir(root, outDir) {
  const base = resolve(root, '.playwright');
  const out = resolve(root, outDir ?? 'dist');
  const inside = relative(base, out);
  if (!inside || inside.startsWith('..') || inside.split(sep)[0] === '..')
    throw Error(`An enabled build must write below .playwright/: ${out}`);
  return out;
}

async function startServer(mode, { root, cacheDir, outDir, port, openGroups }) {
  const configFile = join(root, 'vite.config.ts');
  const common = {
    configFile,
    root,
    clearScreen: false,
    logLevel: 'info',
    plugins: openGroups ? [openGroupsSubstitution(root)] : [],
  };
  if (mode === 'dev') {
    const server = await createServer({
      ...common,
      cacheDir,
      server: { host: HOST, port, strictPort: true, watch: null },
    });
    await server.listen();
    return { close: () => server.close() };
  }
  const server = await preview({
    ...common,
    build: { outDir },
    preview: { host: HOST, port, strictPort: true, open: false },
  });
  return { close: () => server.close() };
}

async function main() {
  const { values } = parseArgs({
    options: {
      mode: { type: 'string' },
      root: { type: 'string' },
      'cache-dir': { type: 'string' },
      'out-dir': { type: 'string' },
      port: { type: 'string' },
      'open-groups': { type: 'boolean', default: false },
    },
    strict: true,
  });
  const { mode, root } = values;
  const openGroups = values['open-groups'];
  if (!['dev', 'preview', 'build'].includes(mode) || !root) {
    throw Error('Usage: --mode dev|preview|build --root <repo>');
  }
  if (mode === 'build') {
    await build({
      configFile: join(root, 'vite.config.ts'),
      root,
      clearScreen: false,
      plugins: openGroups
        ? [openGroupsSubstitution(root, { requireLoad: true })]
        : [],
      build: openGroups
        ? {
            outDir: enabledOutDir(root, values['out-dir']),
            emptyOutDir: true,
            rollupOptions: {
              input: {
                index: resolve(root, 'index.html'),
                fixture: resolve(root, OPEN_GROUPS_FIXTURE),
              },
            },
          }
        : { outDir: values['out-dir'], emptyOutDir: true },
    });
    return;
  }
  if (values.port === undefined) {
    throw Error(`--port is required for --mode ${mode}`);
  }
  const port = Number(values.port);
  if (!isBrowserSafePort(port)) {
    throw Error(`Port ${values.port} is blocked by browsers or privileged`);
  }
  const server = await startServer(mode, {
    root,
    cacheDir: values['cache-dir'],
    outDir: values['out-dir'],
    port,
    openGroups,
  });
  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

main().catch((error) => {
  console.error(error?.stack ?? String(error));
  process.exit(1);
});
