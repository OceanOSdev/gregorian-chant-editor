// Layout timing by the protocol of CN-5B plan section 5 (see
// scripts/verification/README.md). Builds each revision's `layoutChant` into
// an optimized ES module in its own disposable worktree, then times it in
// Node and in Chromium and Firefox, alternating baseline and candidate.
//
//   node scripts/verification/layout-timing/measure.mjs <baseline-ref> [<candidate-ref>]
//        [--out <dir>] [--rounds 4] [--warmups 5] [--repetitions 30]
//        [--browsers chromium,firefox|none]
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
import { oversizedDocument, run, summarize } from './protocol.mjs';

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
  },
});
if (positionals.length < 1 || positionals.length > 2)
  fail('Usage: measure.mjs <baseline-ref> [<candidate-ref>] [options]');
const protocol = {
  rounds: Number(options.rounds),
  warmups: Number(options.warmups),
  repetitions: Number(options.repetitions),
};
if (protocol.warmups < 5 || protocol.repetitions < 30 || protocol.rounds < 2)
  fail('The protocol needs at least 5 warm-ups, 30 repetitions and 2 rounds.');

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
const { build } = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);

async function bundle(side, scratch) {
  side.tree = join(scratch, `${side.label}-tree`);
  git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
  await symlink(nodeModules, join(side.tree, 'node_modules'));
  await copyFile(
    new URL('entry.ts', here),
    join(side.tree, 'src', '__layout-timing__.ts'),
  );
  side.dir = join(scratch, side.label);
  await build({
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

async function measureNode() {
  const apis = {};
  for (const side of sides)
    apis[side.label] = await import(pathToFileURL(side.bundle).href);
  return run({
    sides: apis,
    cases: casesFor(apis.candidate.examples),
    ...protocol,
    now: () => performance.now(),
  });
}

const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html',
};
function serve(scratch) {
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
      // Cross-origin isolation gives both browsers fine-grained timers.
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    });
    response.end(await readFile(file));
  });
  void scratch;
  return new Promise((done) =>
    server.listen(0, '127.0.0.1', () => done(server)),
  );
}

async function measureBrowsers(names) {
  if (!names.length) return {};
  const playwright = await import(
    pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
  );
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const results = {};
  try {
    for (const name of names) {
      const browser = await playwright[name].launch(
        name === 'firefox'
          ? { firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false } }
          : {},
      );
      // A fresh page for the whole series of this browser (section 5.3).
      const page = await browser.newPage();
      await page.goto(`${base}/page.html`);
      results[name] = {
        version: browser.version(),
        isolated: await page.evaluate(() => globalThis.crossOriginIsolated),
        results: await page.evaluate(
          async ({ protocol, labels }) => {
            const { run, oversizedDocument } = await import('/protocol.mjs');
            const apis = {};
            for (const label of labels)
              apis[label] = await import(`/${label}/layout.js`);
            const cases = [
              ...Object.keys(apis.candidate.examples)
                .sort()
                .map((name) => ({
                  name,
                  source: apis.candidate.examples[name],
                  sides: labels,
                })),
              ...[46, 64, 128, 255].map((length) => ({
                name: `one group of ${length} notes`,
                document: oversizedDocument(length),
                sides: ['candidate'],
              })),
            ];
            return run({
              sides: apis,
              cases,
              ...protocol,
              now: () => performance.now(),
            });
          },
          { protocol, labels: sides.map((side) => side.label) },
        ),
      };
      await browser.close();
    }
  } finally {
    server.close();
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
  for (const side of sides) await bundle(side, scratch);
  const node = await measureNode();
  const browserNames =
    options.browsers === 'none' ? [] : options.browsers.split(',');
  const browsers = await measureBrowsers(browserNames);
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
    build: 'optimized (vite build, minified, es2022)',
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
