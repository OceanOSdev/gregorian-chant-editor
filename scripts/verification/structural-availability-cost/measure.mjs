// Structural editing controls PR 1 (docs/plans/structural-editing-
// controls.md, section 5.1): the cost of one split-and-merge availability
// dry run, measured, not budgeted. Not a test, and not part of any gate run
// by CI. See scripts/verification/README.md.
//
// node scripts/verification/structural-availability-cost/measure.mjs \
//   [--out <dir>] [--browsers chromium,firefox|none] \
//   [--rounds 4] [--warmups 5] [--repetitions 30]
//
// The working tree is built once, optimized, with open groups enabled by a
// module substitution of this script alone (as the Playwright launcher
// does), into a temporary directory, never dist/. The quantity
// (quantity.mjs) runs at 46, 128 and 255 notes in Node and in each browser,
// a fresh page per series, every length once per round.
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { summarizeSeries } from '../long-group-timing/long-group.mjs';
import { availabilitySeries } from './quantity.mjs';

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: 'structural-availability-cost' },
    browsers: { type: 'string', default: 'chromium,firefox' },
    rounds: { type: 'string', default: '4' },
    warmups: { type: 'string', default: '5' },
    repetitions: { type: 'string', default: '30' },
  },
});
const protocol = {
  rounds: Number(options.rounds),
  warmups: Number(options.warmups),
  repetitions: Number(options.repetitions),
};
const lengths = [46, 128, 255];
const browserNames =
  options.browsers === 'none' ? [] : options.browsers.split(',');
const here = new URL('./', import.meta.url);
const scripts = new URL('../', here);
const root = fileURLToPath(new URL('../../', scripts));
const nodeModules = join(root, 'node_modules');
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = browserNames.length
  ? await import(
      pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
    )
  : null;
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/** Open groups enabled: the activation module, served with true. */
function openGroups() {
  const target = resolve(root, 'src/editor/domain/open-groups.ts');
  // CN-5B-8 activated open groups and deleted this module: a revision
  // without it builds as it is. Only an earlier revision is substituted.
  if (!existsSync(target)) return null;
  let loaded = false;
  return {
    name: 'structural-availability-open-groups',
    enforce: 'pre',
    load(id) {
      if (id.split('?')[0] !== target) return null;
      loaded = true;
      return 'export const openGroupsActive = true;\n';
    },
    buildEnd(error) {
      if (!error && !loaded)
        throw Error('The activation module was never loaded.');
    },
  };
}

const scratch = await mkdtemp(join(tmpdir(), 'structural-availability-'));
try {
  await vite.build({
    root,
    configFile: false,
    logLevel: 'warn',
    plugins: [openGroups()],
    build: {
      outDir: scratch,
      emptyOutDir: true,
      minify: true,
      target: 'es2022',
      lib: {
        entry: fileURLToPath(new URL('entry.ts', here)),
        formats: ['es'],
        fileName: () => 'bundle.js',
      },
    },
  });
  const bundle = join(scratch, 'bundle.js');

  /** Series in rounds, every length once per round. */
  async function collect(measure) {
    const results = lengths.map((length) => ({ length, samples: [] }));
    for (let round = 0; round < protocol.rounds; round++)
      for (const [index, length] of lengths.entries())
        results[index].samples.push(await measure(length));
    return results;
  }

  const api = await import(pathToFileURL(bundle).href);
  const node = await collect(async (length) =>
    availabilitySeries(
      api,
      length,
      protocol.warmups,
      protocol.repetitions,
      () => performance.now(),
    ),
  );

  const files = {
    '/bundle.js': pathToFileURL(bundle),
    '/page.html': new URL('page.html', here),
    '/structural-availability-cost/quantity.mjs': new URL('quantity.mjs', here),
    '/layout-timing/protocol.mjs': new URL(
      'layout-timing/protocol.mjs',
      scripts,
    ),
    '/long-group-timing/long-group.mjs': new URL(
      'long-group-timing/long-group.mjs',
      scripts,
    ),
  };
  const server = createServer(async (request, response) => {
    const file = files[new URL(request.url, 'http://x').pathname];
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, {
      'Content-Type':
        extname(String(file)) === '.html' ? 'text/html' : 'text/javascript',
      ...isolationHeaders,
    });
    response.end(await readFile(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const browsers = {};
  try {
    for (const name of browserNames) {
      const browser = await playwright[name].launch(
        name === 'firefox'
          ? { firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false } }
          : {},
      );
      try {
        const context = await browser.newContext();
        let isolated = true;
        const results = await collect(async (length) => {
          const page = await context.newPage();
          try {
            await page.goto(`${origin}/page.html`);
            const measured = await page.evaluate(
              async ({ length, options }) => {
                const { availabilitySeries } =
                  await import('/structural-availability-cost/quantity.mjs');
                const api = await import('/bundle.js');
                return {
                  isolated: globalThis.crossOriginIsolated,
                  samples: availabilitySeries(
                    api,
                    length,
                    options.warmups,
                    options.repetitions,
                    () => performance.now(),
                  ),
                };
              },
              { length, options: protocol },
            );
            isolated &&= measured.isolated;
            return measured.samples;
          } finally {
            await page.close();
          }
        });
        browsers[name] = { version: browser.version(), isolated, results };
      } finally {
        await browser.close();
      }
    }
  } finally {
    server.close();
  }

  const ms = (value) => value.toFixed(3);
  const table = (title, results) => [
    `### ${title}`,
    '',
    'Milliseconds per call (split and merge dry runs for the middle note).',
    '',
    '| Notes | Median | p95 | Min | n | Series | Spread |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...results.map(({ length, samples }) => {
      const s = summarizeSeries(samples);
      return `| ${length} | ${ms(s.median)} | ${ms(s.p95)} | ${ms(s.min)} | ${s.n} | ${s.series} | ${ms(s.seriesSpread)} |`;
    }),
    '',
  ];
  const environment = {
    node: process.version,
    platform: `${process.platform} ${process.arch}`,
    protocol,
    browsers: Object.fromEntries(
      Object.entries(browsers).map(([name, b]) => [
        name,
        { version: b.version, crossOriginIsolated: b.isolated },
      ]),
    ),
  };
  await mkdir(options.out, { recursive: true });
  await writeFile(
    join(options.out, 'samples.json'),
    JSON.stringify({ environment, node, browsers }, null, 1),
  );
  const summary = [
    '# Split and merge availability: dry-run cost',
    '',
    'Measured, not budgeted (structural editing controls plan, section 5.1).',
    'Optimized build of the working tree, open groups enabled; Dies Irae with',
    'one long group after group 228.',
    '',
    `Environment: ${JSON.stringify(environment)}`,
    '',
    ...table('Node', node),
    ...Object.entries(browsers).flatMap(([name, b]) =>
      table(`${name} ${b.version}`, b.results),
    ),
  ].join('\n');
  await writeFile(join(options.out, 'summary.md'), summary);
  console.log(summary);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
