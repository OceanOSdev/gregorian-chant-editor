// Diagnostic layout timing across several revisions (see
// scripts/verification/README.md). Not the accepted measurement: the
// budgets of CN-5B plan section 5 are read only from `measure.mjs`.
//
// Builds each side as `measure.mjs` does (one optimized ES module from its
// own worktree; a ref named twice is built twice, for an A/A comparison),
// then times chosen bundled examples in Node, Chromium and Firefox with
// the sides interleaved, rotating their order every round.
//
//   node scripts/verification/layout-timing/compare.mjs \
//        --side <label>=<ref> --side <label>=<ref> [--side …] \
//        --case <example file> [--case …] [--mode fresh|steady]
//        [--rounds 8] [--out <dir>] [--browsers chromium,firefox|none]
//        [--minify true|false]
//
// - `fresh`: the accepted protocol's series (`seriesOf`, 5 warm-ups
//   discarded, 30 timed calls), each browser series on a fresh page.
// - `steady`: on a fresh page, 400 consecutive calls of one case, every
//   call timed. The summary reads calls 6–35 (the accepted window) and
//   calls 201–400 (sustained cost after warm-up) separately.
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
import { cpus, loadavg, platform, release, tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { seriesOf, summarize } from './protocol.mjs';

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const { values: options } = parseArgs({
  options: {
    side: { type: 'string', multiple: true, default: [] },
    case: { type: 'string', multiple: true, default: [] },
    mode: { type: 'string', default: 'fresh' },
    rounds: { type: 'string', default: '8' },
    out: { type: 'string', default: 'layout-timing-compare' },
    browsers: { type: 'string', default: 'chromium,firefox' },
    minify: { type: 'string', default: 'true' },
  },
});
if (options.side.length < 2 || !options.case.length)
  fail('Name at least two --side label=ref and one --case.');
if (options.mode !== 'fresh' && options.mode !== 'steady')
  fail('--mode is fresh or steady.');
const minify = options.minify !== 'false';
const rounds = Number(options.rounds);
if (!(rounds >= 2)) fail('--rounds is at least 2.');
const protocol =
  options.mode === 'fresh'
    ? { warmups: 5, repetitions: 30 }
    : { warmups: 0, repetitions: 400 };
const windows =
  options.mode === 'fresh'
    ? { 'calls 6–35 (accepted)': [0, 30] }
    : {
        'calls 1–5': [0, 5],
        'calls 6–35': [5, 35],
        'calls 201–400 (steady)': [200, 400],
      };

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite')))
  fail('node_modules is missing: run `npm ci` first.');
const sides = options.side.map((spec) => {
  const [label, ref] = spec.split('=');
  if (!label || !ref || !/^[\w.-]+$/.test(label))
    fail(`Bad --side ${spec}: use label=ref.`);
  return { label, ref, sha: git('rev-parse', '--verify', `${ref}^{commit}`) };
});
if (new Set(sides.map((s) => s.label)).size !== sides.length)
  fail('Side labels must differ.');
const here = new URL('./', import.meta.url);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

/** As `measure.mjs`: a worktree and one minified ES module per side. */
async function prepare(side, scratch) {
  side.tree = join(scratch, `${side.label}-tree`);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  await copyFile(
    new URL('entry.ts', here),
    join(side.tree, 'src', '__layout-timing__.ts'),
  );
  side.dir = join(scratch, side.label);
  await vite.build({
    root: side.tree,
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: side.dir,
      emptyOutDir: true,
      minify,
      target: 'es2022',
      lib: {
        entry: join(side.tree, 'src', '__layout-timing__.ts'),
        formats: ['es'],
        fileName: () => 'layout.js',
      },
    },
  });
  side.bundle = join(side.dir, 'layout.js');
}

/** Rounds of every case; the side order rotates by one each round. */
function schedule(cases) {
  const order = [];
  for (let round = 0; round < rounds; round++)
    cases.forEach((_, caseIndex) => {
      for (let i = 0; i < sides.length; i++)
        order.push({ caseIndex, side: sides[(i + round) % sides.length] });
    });
  return order;
}

async function collect(cases, measure) {
  const results = cases.map((testCase) => ({
    name: testCase.name,
    samples: Object.fromEntries(sides.map((side) => [side.label, []])),
  }));
  for (const { caseIndex, side } of schedule(cases))
    results[caseIndex].samples[side.label].push(
      await measure(cases[caseIndex], side),
    );
  return results;
}

async function measureNode(cases) {
  const apis = {};
  for (const side of sides)
    apis[side.label] = await import(pathToFileURL(side.bundle).href);
  return collect(cases, (testCase, side) =>
    seriesOf(
      apis[side.label],
      testCase,
      protocol.warmups,
      protocol.repetitions,
      () => performance.now(),
    ),
  );
}

const types = { '.js': 'text/javascript', '.mjs': 'text/javascript' };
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
      'Content-Type': types[extname(String(file))] ?? 'text/html',
      ...isolationHeaders,
    });
    response.end(await readFile(file));
  });
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => done(server)),
  );
}

async function measureBrowsers(names, cases) {
  if (!names.length) return {};
  const playwright = await import(
    pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
  );
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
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
      const measured = await collect(cases, async (testCase, side) => {
        const page = await context.newPage();
        try {
          await page.goto(`${origin}/page.html`);
          const { samples, crossOriginIsolated } = await page.evaluate(
            async ({ moduleUrl, testCase, options }) => {
              const { seriesOf } = await import('/protocol.mjs');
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
              moduleUrl: `/${side.label}/layout.js`,
              testCase: { source: testCase.source },
              options: protocol,
            },
          );
          pages++;
          isolated &&= crossOriginIsolated;
          return samples;
        } finally {
          await page.close();
        }
      });
      results[name] = {
        version: browser.version(),
        isolated,
        pages,
        results: measured,
      };
      await browser.close();
    }
  } finally {
    server.close();
  }
  return results;
}

const ms = (value) => value.toFixed(3);
function report(environment, results) {
  const out = [`### ${environment}\n`];
  for (const [window, [from, to]] of Object.entries(windows)) {
    out.push(
      `#### ${window}\n`,
      `| Case | Side | Median | p95 | min | Series spread | n | Series medians |`,
      `| --- | --- | --- | --- | --- | --- | --- | --- |`,
    );
    for (const { name, samples } of results)
      for (const side of sides) {
        const list = samples[side.label].map((s) => s.slice(from, to));
        const s = summarize(list);
        const medians = list.map((one) => ms(summarize([one]).median));
        out.push(
          `| ${name} | ${side.label} | ${ms(s.median)} | ${ms(s.p95)} | ${ms(s.min)} | ${ms(s.seriesSpread)} | ${s.n} | ${medians.join(' ')} |`,
        );
      }
    out.push('');
    out.push(
      `| Case | Comparison | Ratio | Difference | Max spread | Verdict |`,
      `| --- | --- | --- | --- | --- | --- |`,
    );
    for (const { name, samples } of results)
      for (let i = 0; i < sides.length; i++)
        for (let j = i + 1; j < sides.length; j++) {
          const [a, b] = [sides[i], sides[j]].map((side) =>
            summarize(samples[side.label].map((s) => s.slice(from, to))),
          );
          const difference = b.median - a.median;
          const spread = Math.max(a.seriesSpread, b.seriesSpread);
          // The rule of `measure.mjs`, reported for every pair.
          const verdict =
            Math.abs(difference) <= spread
              ? 'not distinguishable'
              : b.median <= a.median * 1.1
                ? 'within +10%'
                : 'over +10%';
          out.push(
            `| ${name} | ${sides[j].label} ÷ ${sides[i].label} | ${(b.median / a.median).toFixed(3)} | ${ms(difference)} | ${ms(spread)} | ${verdict} |`,
          );
        }
    out.push('');
  }
  return out.join('\n');
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-layout-compare-'));
try {
  for (const side of sides) await prepare(side, scratch);
  const { examples } = await import(pathToFileURL(sides[0].bundle).href);
  const cases = options.case.map((name) => {
    if (!(name in examples)) fail(`No bundled example ${name}.`);
    return { name, source: examples[name] };
  });
  const loadBefore = loadavg();
  const node = await measureNode(cases);
  const browserNames =
    options.browsers === 'none' ? [] : options.browsers.split(',');
  const browsers = await measureBrowsers(browserNames, cases);
  const environment = {
    sides: sides.map(({ label, ref, sha }) => ({ label, ref, sha })),
    mode: options.mode,
    rounds,
    protocol: {
      ...protocol,
      order: 'every case each round; side order rotated by one per round',
      browsers: 'a fresh page per series',
      node: 'one process',
    },
    node: process.version,
    platform: `${platform()} ${release()}`,
    cpu: cpus()[0]?.model,
    cpus: cpus().length,
    loadAverage: { before: loadBefore, after: loadavg() },
    playwright: JSON.parse(
      await readFile(join(nodeModules, 'playwright', 'package.json'), 'utf8'),
    ).version,
    build: minify
      ? 'optimized (vite build, minified, es2022), one bundle per side'
      : 'unminified (vite build, minify: false, es2022), one bundle per side',
    browsers: Object.fromEntries(
      Object.entries(browsers).map(([name, b]) => [
        name,
        { version: b.version, crossOriginIsolated: b.isolated, pages: b.pages },
      ]),
    ),
  };
  await mkdir(options.out, { recursive: true });
  await writeFile(
    join(options.out, 'samples.json'),
    JSON.stringify({
      environment,
      node,
      browsers: Object.fromEntries(
        Object.entries(browsers).map(([name, b]) => [name, b.results]),
      ),
    }),
  );
  const summary = [
    `# Layout timing comparison (${options.mode}; diagnostic)\n`,
    '```json',
    JSON.stringify(environment, null, 2),
    '```\n',
    report('Node', node),
    ...Object.entries(browsers).map(([name, b]) =>
      report(`${name} ${b.version}`, b.results),
    ),
  ].join('\n');
  await writeFile(join(options.out, 'summary.md'), summary);
  console.log(`Wrote ${options.out}/summary.md and samples.json.`);
} catch (error) {
  console.error(error.stack ?? error.message);
  process.exitCode = 2;
} finally {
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
