// Layout timing by the protocol of CN-5B plan section 5 (see
// scripts/verification/README.md). Prepares each revision's `layoutChant`
// in its own disposable worktree, either as an optimized ES module or
// served by a Vite development server, then times it in Node and in
// Chromium and Firefox, alternating baseline and candidate with the order
// counterbalanced between rounds (AB, BA, …; an even number of rounds).
// Every browser series runs on a fresh page.
//
//   node scripts/verification/layout-timing/measure.mjs <baseline-ref> [<candidate-ref>]
//        [--out <dir>] [--rounds 4] [--warmups 5] [--repetitions 30]
//        [--browsers chromium,firefox|none] [--build optimized|development]
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { cpus, platform, release, tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import {
  collect,
  oversizedDocument,
  roundOrders,
  seriesOf,
  summarize,
} from './protocol.mjs';

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'layout-timing-results' },
    rounds: { type: 'string', default: '4' },
    warmups: { type: 'string', default: '5' },
    repetitions: { type: 'string', default: '30' },
    browsers: { type: 'string', default: 'chromium,firefox' },
    build: { type: 'string', default: 'optimized' },
  },
});
const development = options.build === 'development';
if (!development && options.build !== 'optimized')
  fail('--build is optimized or development.');
if (positionals.length < 1 || positionals.length > 2)
  fail('Usage: measure.mjs <baseline-ref> [<candidate-ref>] [options]');
const protocol = {
  rounds: Number(options.rounds),
  warmups: Number(options.warmups),
  repetitions: Number(options.repetitions),
};
if (protocol.warmups < 5 || protocol.repetitions < 30 || protocol.rounds < 2)
  fail('The protocol needs at least 5 warm-ups, 30 repetitions and 2 rounds.');
if (protocol.rounds % 2 !== 0)
  fail('Rounds alternate AB and BA, so their number must be even.');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite')))
  fail('node_modules is missing: run `npm ci` first.');
const [baselineRef, candidateArg] = positionals;
const candidateRef = candidateArg ?? 'HEAD';
if (!candidateArg && git('status', '--porcelain', '--untracked-files=normal'))
  fail('Commit your changes first, or name an explicit candidate ref.');
const sides = [
  { label: 'baseline', ref: baselineRef },
  { label: 'candidate', ref: candidateRef },
].map((side) => ({
  ...side,
  sha: git('rev-parse', '--verify', `${side.ref}^{commit}`),
}));
const here = new URL('./', import.meta.url);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const isolationHeaders = {
  // Cross-origin isolation gives both browsers fine-grained timers.
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

async function checkout(side, scratch) {
  side.tree = join(scratch, `${side.label}-tree`);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  await copyFile(
    new URL('entry.ts', here),
    join(side.tree, 'src', '__layout-timing__.ts'),
  );
}

/** Optimized: one minified ES module, served by `serve` below. */
async function bundle(side, scratch) {
  side.dir = join(scratch, side.label);
  await vite.build({
    root: side.tree,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: side.dir,
      emptyOutDir: true,
      minify: true,
      target: 'es2022',
      lib: {
        entry: join(side.tree, 'src', '__layout-timing__.ts'),
        formats: ['es'],
        fileName: () => 'layout.js',
      },
    },
  });
  side.bundle = join(side.dir, 'layout.js');
  side.load = () => import(pathToFileURL(side.bundle).href);
}

/**
 * Development: the revision's own source, served unbundled by a Vite
 * development server, as `npm run dev` serves it (context only, plan
 * section 5.3). Node loads it through the same server's SSR transform.
 */
async function serveDevelopment(side) {
  const pages = join(side.tree, 'public', '__layout-timing__');
  await mkdir(pages, { recursive: true });
  for (const name of ['page.html', 'protocol.mjs'])
    await copyFile(new URL(name, here), join(pages, name));
  side.server = await vite.createServer({
    root: side.tree,
    configFile: false,
    logLevel: 'warn',
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: {
      host: '127.0.0.1',
      port: 0,
      hmr: false,
      watch: { ignored: ['**/*'] },
      headers: isolationHeaders,
    },
  });
  await side.server.listen();
  const origin = `http://127.0.0.1:${side.server.httpServer.address().port}`;
  side.page = `${origin}/__layout-timing__/page.html`;
  side.protocol = '/__layout-timing__/protocol.mjs';
  side.module = '/src/__layout-timing__.ts';
  side.load = () => side.server.ssrLoadModule(side.module);
}

function casesFor(examples) {
  return [
    ...Object.keys(examples)
      .sort()
      .map((name) => ({
        name,
        source: examples[name],
        sides: ['baseline', 'candidate'],
      })),
    // Only the candidate draws a group with no figure.
    ...[46, 64, 128, 255].map((length) => ({
      name: `one group of ${length} notes`,
      document: oversizedDocument(length),
      sides: ['candidate'],
    })),
  ];
}

/** Node: one process, the series alternating in it. */
async function measureNode(cases) {
  const apis = {};
  for (const side of sides) apis[side.label] = await side.load();
  return collect(cases, protocol.rounds, (testCase, label) =>
    seriesOf(
      apis[label],
      testCase,
      protocol.warmups,
      protocol.repetitions,
      () => performance.now(),
    ),
  );
}

const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html',
};
/** Optimized: serves the page, the protocol and both bundles. */
function serve() {
  const files = {
    '/page.html': new URL('page.html', here),
    '/protocol.mjs': new URL('protocol.mjs', here),
    ...Object.fromEntries(
      sides.map((side) => [`/${side.label}/layout.js`, side.bundle]),
    ),
  };
  const server = createServer(async (request, response) => {
    const file = files[new URL(request.url, 'http://x').pathname];
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, {
      'Content-Type': types[extname(String(file))] ?? 'text/plain',
      ...isolationHeaders,
    });
    response.end(await readFile(file));
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => {
      const origin = `http://127.0.0.1:${server.address().port}`;
      for (const side of sides) {
        side.page = `${origin}/page.html`;
        side.protocol = '/protocol.mjs';
        side.module = `/${side.label}/layout.js`;
      }
      done(server);
    }),
  );
}

/**
 * Chromium and Firefox. Every series runs on a fresh page (plan section
 * 5.3) that loads only its own side's module, then closes.
 */
async function measureBrowsers(names, cases) {
  if (!names.length) return {};
  const playwright = await import(
    pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
  );
  const server = development ? null : await serve();
  const bySide = Object.fromEntries(sides.map((side) => [side.label, side]));
  const results = {};
  try {
    for (const name of names) {
      const browser = await playwright[name].launch(
        name === 'firefox'
          ? { firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false } }
          : {},
      );
      const context = await browser.newContext();
      let pages = 0;
      let isolated = true;
      const measured = await collect(
        cases,
        protocol.rounds,
        async (testCase, label) => {
          const side = bySide[label];
          const page = await context.newPage();
          try {
            await page.goto(side.page);
            const { samples, crossOriginIsolated } = await page.evaluate(
              async ({ protocolUrl, moduleUrl, testCase, options }) => {
                const { seriesOf } = await import(protocolUrl);
                const api = await import(moduleUrl);
                return {
                  crossOriginIsolated: globalThis.crossOriginIsolated,
                  samples: seriesOf(
                    api,
                    testCase,
                    options.warmups,
                    options.repetitions,
                    () => performance.now(),
                  ),
                };
              },
              {
                protocolUrl: side.protocol,
                moduleUrl: side.module,
                testCase: {
                  source: testCase.source,
                  document: testCase.document,
                },
                options: protocol,
              },
            );
            pages++;
            isolated &&= crossOriginIsolated;
            return samples;
          } finally {
            await page.close();
          }
        },
      );
      results[name] = {
        version: browser.version(),
        isolated,
        pages,
        results: measured,
      };
      await browser.close();
    }
  } finally {
    server?.close();
  }
  return results;
}

function report(environment, results) {
  const lines = [
    `| Case | Baseline median | Candidate median | Ratio | p95 (b / c) | min (b / c) | Series spread (b / c) | n | Verdict |`,
    `| --- | --- | --- | --- | --- | --- | --- | --- | --- |`,
  ];
  const ms = (value) => (value === undefined ? '–' : value.toFixed(3));
  for (const { name, samples } of results) {
    const b = samples.baseline && summarize(samples.baseline);
    const c = summarize(samples.candidate);
    let ratio = '–';
    let verdict = 'candidate only';
    if (b) {
      ratio = (c.median / b.median).toFixed(3);
      const difference = Math.abs(c.median - b.median);
      verdict =
        difference <= Math.max(b.seriesSpread, c.seriesSpread)
          ? 'not distinguishable'
          : c.median <= b.median * 1.1
            ? 'within budget (≤ +10%)'
            : 'OVER BUDGET';
    }
    lines.push(
      `| ${name} | ${ms(b?.median)} | ${ms(c.median)} | ${ratio} | ${ms(b?.p95)} / ${ms(c.p95)} | ${ms(b?.min)} / ${ms(c.min)} | ${ms(b?.seriesSpread)} / ${ms(c.seriesSpread)} | ${c.n} | ${verdict} |`,
    );
  }
  return `### ${environment}\n\nMilliseconds per \`layoutChant\` call.\n\n${lines.join('\n')}\n`;
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-layout-timing-'));
try {
  for (const side of sides) {
    await checkout(side, scratch);
    await (development ? serveDevelopment(side) : bundle(side, scratch));
  }
  const candidate = await sides[1].load();
  const cases = casesFor(candidate.examples);
  const node = await measureNode(cases);
  const browserNames =
    options.browsers === 'none' ? [] : options.browsers.split(',');
  const browsers = await measureBrowsers(browserNames, cases);
  const playwrightVersion = JSON.parse(
    await readFile(join(nodeModules, 'playwright', 'package.json'), 'utf8'),
  ).version;
  const environment = {
    baseline: { ref: sides[0].ref, sha: sides[0].sha },
    candidate: { ref: sides[1].ref, sha: sides[1].sha },
    node: process.version,
    platform: `${platform()} ${release()}`,
    cpu: cpus()[0]?.model,
    cpus: cpus().length,
    playwright: playwrightVersion,
    build: development
      ? 'development (Vite dev server, unbundled source; Node through its SSR transform)'
      : 'optimized (vite build, minified, es2022)',
    protocol: {
      ...protocol,
      node: 'one process, series alternating',
      browsers: 'a fresh page per series',
      order: roundOrders(
        sides.map((side) => side.label),
        protocol.rounds,
      ),
    },
    browsers: Object.fromEntries(
      Object.entries(browsers).map(([name, b]) => [
        name,
        {
          version: b.version,
          crossOriginIsolated: b.isolated,
          pages: b.pages,
        },
      ]),
    ),
  };
  await mkdir(options.out, { recursive: true });
  await writeFile(
    join(options.out, 'samples.json'),
    JSON.stringify(
      {
        environment,
        node,
        browsers: Object.fromEntries(
          Object.entries(browsers).map(([name, b]) => [name, b.results]),
        ),
      },
      null,
      1,
    ),
  );
  const summary = [
    `# Layout timing\n`,
    '```json',
    JSON.stringify(environment, null, 2),
    '```\n',
    report('Node', node),
    ...Object.entries(browsers).map(([name, b]) =>
      report(`${name} ${b.version}`, b.results),
    ),
  ].join('\n');
  await writeFile(join(options.out, 'summary.md'), summary);
  console.log(summary);
} catch (error) {
  console.error(error.stack ?? error.message);
  process.exitCode = 2;
} finally {
  for (const side of sides) await side.server?.close();
  for (const side of sides)
    if (side.tree)
      try {
        git('worktree', 'remove', '--force', side.tree);
      } catch {
        console.error(
          `Could not remove ${side.tree}; run \`git worktree prune\`.`,
        );
      }
  await rm(scratch, { recursive: true, force: true });
}
