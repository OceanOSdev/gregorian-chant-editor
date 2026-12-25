// CN-5B-7 long-group timing (CN-5B plan, sections 3 and 5; see
// scripts/verification/README.md). Candidate only: no earlier revision can
// append to an unnamed group, so there is no baseline to alternate with.
// The bundled-example layout comparison against a baseline is
// layout-timing/measure.mjs.
//
// The measured revision is checked out in a disposable worktree and built
// with open groups enabled, by a plugin of this script alone (as the
// Playwright launcher does), never into dist/. Two parts:
//
// - Library: `layoutChant`, one candidate preview (`previewNoteEntry`) and,
//   as a diagnostic, `resolveGroupEngraving`, in Node and in Chromium and
//   Firefox (a fresh page per series), from the call to its return.
// - Application: the enabled application itself, in Chromium and Firefox,
//   a fresh browser context per session. Note entry enters the long group
//   note by note with the keyboard, mid-score in Dies Irae. Each Enter is
//   timed from the key event to the end of the next painted frame that
//   contains the new note; at the measured lengths, pointer moves over the
//   group's staff are timed from the pointer event to the end of the next
//   painted frame that shows the preview at the new position. A counter
//   that this script adds to `renderNoteEntryPreview`, in the measured
//   build only, gives the preview computations per move.
//
// "The end of the painted frame" is a task posted from the first
// requestAnimationFrame callback that finds the DOM updated: it runs after
// that frame's rendering steps.
//
//   node scripts/verification/long-group-timing/measure.mjs [<ref>]
//        [--out <dir>] [--build optimized|development]
//        [--browsers chromium,firefox|none] [--parts library,application]
//        [--rounds 4] [--warmups 5] [--repetitions 30]
//        [--sessions 32] [--warmup-sessions 1] [--resume <dir of a failed run>]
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
import { extname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import {
  anchorNoteId,
  exampleName,
  lengths,
  pitchAt,
  resolutionLengths,
  summarizeSeries,
} from './long-group.mjs';
import { quantities } from './quantities.mjs';

const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'long-group-timing-results' },
    build: { type: 'string', default: 'optimized' },
    browsers: { type: 'string', default: 'chromium,firefox' },
    parts: { type: 'string', default: 'library,application' },
    rounds: { type: 'string', default: '4' },
    warmups: { type: 'string', default: '5' },
    resume: { type: 'string' },
    repetitions: { type: 'string', default: '30' },
    sessions: { type: 'string', default: '32' },
    'warmup-sessions': { type: 'string', default: '1' },
  },
});
const development = options.build === 'development';
if (!development && options.build !== 'optimized')
  fail('--build is optimized or development.');
if (positionals.length > 1) fail('Usage: measure.mjs [<ref>] [options]');
const protocol = {
  rounds: Number(options.rounds),
  warmups: Number(options.warmups),
  repetitions: Number(options.repetitions),
  sessions: Number(options.sessions),
  warmupSessions: Number(options['warmup-sessions']),
};
if (protocol.warmups < 5 || protocol.repetitions < 30 || protocol.rounds < 2)
  fail('The protocol needs at least 5 warm-ups, 30 repetitions and 2 rounds.');
if (protocol.sessions % protocol.rounds !== 0)
  fail('--sessions must be a multiple of --rounds (sessions per series).');
const parts = new Set(options.parts.split(','));
const browserNames =
  options.browsers === 'none' ? [] : options.browsers.split(',');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite')))
  fail('node_modules is missing: run `npm ci` first.');
const ref = positionals[0] ?? 'HEAD';
if (!positionals[0] && git('status', '--porcelain', '--untracked-files=normal'))
  fail('Commit your changes first, or name an explicit ref.');
const sha = git('rev-parse', '--verify', `${ref}^{commit}`);
const here = new URL('./', import.meta.url);
const scripts = new URL('../', here);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = browserNames.length
  ? await import(
      pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
    )
  : null;
const isolationHeaders = {
  // Cross-origin isolation gives both browsers fine-grained timers.
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};
const launch = (name) =>
  playwright[name].launch(
    name === 'firefox'
      ? { firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false } }
      : {},
  );

/** Open groups enabled: the activation module, served with true. */
function openGroups(tree) {
  const target = resolve(tree, 'src/editor/domain/open-groups.ts');
  // CN-5B-8 activated open groups and deleted this module: a revision
  // without it builds as it is. Only an earlier revision is substituted.
  if (!existsSync(target)) return null;
  let loaded = false;
  return {
    name: 'cn-5b-7-timing-open-groups',
    enforce: 'pre',
    load(id) {
      if (id.split('?')[0] !== target) return null;
      loaded = true;
      return 'export const openGroupsActive = true;\n';
    },
    buildEnd(error) {
      if (!error && !development && !loaded)
        throw Error('The activation module was never loaded.');
    },
  };
}

/** Counts `renderNoteEntryPreview` calls on `globalThis.__cn5b7Previews`. */
function previewCounter(tree) {
  const target = resolve(
    tree,
    'src/editor/interaction/incremental-note-entry.ts',
  );
  const marker = 'export function renderNoteEntryPreview(';
  return {
    name: 'cn-5b-7-timing-preview-counter',
    enforce: 'pre',
    transform(code, id) {
      if (id.split('?')[0] !== target) return null;
      if (!code.includes(marker))
        throw Error('renderNoteEntryPreview was not found.');
      return `${code.replace(marker, 'function __cn5b7Measured(')}
export function renderNoteEntryPreview(
  ...args: Parameters<typeof __cn5b7Measured>
): ReturnType<typeof __cn5b7Measured> {
  const counter = globalThis as unknown as { __cn5b7Previews?: number };
  counter.__cn5b7Previews = (counter.__cn5b7Previews ?? 0) + 1;
  return __cn5b7Measured(...args);
}
`;
    },
  };
}

// ---------------------------------------------------------------- library

const timingFiles = [
  ['layout-timing', 'protocol.mjs'],
  ['long-group-timing', 'long-group.mjs'],
  ['long-group-timing', 'quantities.mjs'],
  ['long-group-timing', 'page.html'],
];

/** The library cases: every quantity at every length, `rounds` series. */
const libraryCases = [
  ...[0, ...lengths].map((length) => ({ quantity: 'layout', length })),
  ...lengths.map((length) => ({ quantity: 'preview', length })),
  ...resolutionLengths.map((length) => ({ quantity: 'resolution', length })),
];
const caseName = ({ quantity, length }) => `${quantity} ${length}`;

async function prepareLibrary(tree, scratch) {
  await copyFile(
    new URL('entry.ts', here),
    join(tree, 'src', '__long-group-timing__.ts'),
  );
  if (development) {
    for (const [dir, name] of timingFiles) {
      await mkdir(join(tree, 'public', '__timing__', dir), { recursive: true });
      await copyFile(
        new URL(`${dir}/${name}`, scripts),
        join(tree, 'public', '__timing__', dir, name),
      );
    }
    const server = await vite.createServer({
      root: tree,
      configFile: false,
      logLevel: 'warn',
      appType: 'custom',
      plugins: [openGroups(tree)],
      optimizeDeps: { noDiscovery: true, include: [] },
      server: {
        host: '127.0.0.1',
        port: 0,
        hmr: false,
        watch: { ignored: ['**/*'] },
        headers: isolationHeaders,
      },
    });
    await server.listen();
    const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
    return {
      close: () => server.close(),
      page: `${origin}/__timing__/long-group-timing/page.html`,
      module: '/src/__long-group-timing__.ts',
      load: () => server.ssrLoadModule('/src/__long-group-timing__.ts'),
    };
  }
  const dir = join(scratch, 'library');
  await vite.build({
    root: tree,
    configFile: false,
    logLevel: 'warn',
    plugins: [openGroups(tree)],
    build: {
      outDir: dir,
      emptyOutDir: true,
      minify: true,
      target: 'es2022',
      lib: {
        entry: join(tree, 'src', '__long-group-timing__.ts'),
        formats: ['es'],
        fileName: () => 'bundle.js',
      },
    },
  });
  const bundle = join(dir, 'bundle.js');
  const files = {
    '/__timing__/bundle.js': pathToFileURL(bundle),
    ...Object.fromEntries(
      timingFiles.map(([d, name]) => [
        `/__timing__/${d}/${name}`,
        new URL(`${d}/${name}`, scripts),
      ]),
    ),
  };
  const types = {
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.html': 'text/html',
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
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    close: () => server.close(),
    page: `${origin}/__timing__/long-group-timing/page.html`,
    module: '/__timing__/bundle.js',
    load: () => import(pathToFileURL(bundle).href),
  };
}

/** Series in rounds, every case once per round, so drift spreads over all. */
async function collectLibrary(measure) {
  const results = libraryCases.map((c) => ({ name: caseName(c), samples: [] }));
  for (let round = 0; round < protocol.rounds; round++)
    for (const [index, testCase] of libraryCases.entries())
      results[index].samples.push(await measure(testCase));
  return results;
}

async function measureLibrary(library) {
  const api = await library.load();
  const node = await collectLibrary(async ({ quantity, length }) =>
    quantities[quantity](
      api,
      length,
      protocol.warmups,
      protocol.repetitions,
      () => performance.now(),
    ),
  );
  const browsers = {};
  for (const name of browserNames) {
    const browser = await launch(name);
    try {
      const context = await browser.newContext();
      let isolated = true;
      const results = await collectLibrary(async (testCase) => {
        const page = await context.newPage();
        try {
          await page.goto(library.page);
          const measured = await page.evaluate(
            async ({ moduleUrl, testCase, options }) => {
              const { quantities } =
                await import('/__timing__/long-group-timing/quantities.mjs');
              const api = await import(moduleUrl);
              return {
                isolated: globalThis.crossOriginIsolated,
                samples: quantities[testCase.quantity](
                  api,
                  testCase.length,
                  options.warmups,
                  options.repetitions,
                  () => performance.now(),
                ),
              };
            },
            { moduleUrl: library.module, testCase, options: protocol },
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
  return { node, browsers };
}

// ------------------------------------------------------------ application

async function prepareApplication(tree, scratch) {
  const common = {
    root: tree,
    configFile: join(tree, 'vite.config.ts'),
    logLevel: 'warn',
    clearScreen: false,
    plugins: [openGroups(tree), previewCounter(tree)],
  };
  if (development) {
    const server = await vite.createServer({
      ...common,
      cacheDir: join(scratch, 'vite-cache'),
      server: {
        host: '127.0.0.1',
        port: 0,
        hmr: false,
        watch: null,
        headers: isolationHeaders,
      },
    });
    await server.listen();
    return {
      origin: `http://127.0.0.1:${server.httpServer.address().port}`,
      close: () => server.close(),
    };
  }
  const outDir = join(scratch, 'application');
  await vite.build({ ...common, build: { outDir, emptyOutDir: true } });
  const server = await vite.preview({
    ...common,
    build: { outDir },
    preview: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      open: false,
      headers: isolationHeaders,
    },
  });
  return {
    origin: `http://127.0.0.1:${server.httpServer.address().port}`,
    close: () => server.close(),
  };
}

/** In the page: arms one timed interaction and keeps its result. */
function installProbe() {
  const pitchPath = () =>
    document.querySelector('.score__entry-pitch')?.getAttribute('d') ?? null;
  const count = () =>
    document.querySelectorAll('[data-entry-target="true"] [data-note-id]')
      .length;
  const previews = () => globalThis.__cn5b7Previews ?? 0;
  window.__cn5b7 = {
    count,
    arm(kind, expected, point) {
      const before = pitchPath();
      const type = kind === 'append' ? 'keydown' : 'pointermove';
      const done = () =>
        kind === 'append' ? count() >= expected : pitchPath() !== before;
      this.result = new Promise((resolve, reject) => {
        const listener = (event) => {
          if (kind === 'append' && event.key !== 'Enter') return;
          window.removeEventListener(type, listener, true);
          const start = event.timeStamp;
          const startPreviews = previews();
          const frame = () =>
            requestAnimationFrame(() => {
              if (!done()) {
                if (performance.now() - start > 10_000) {
                  const under =
                    point && document.elementFromPoint(point.x, point.y);
                  reject(
                    new Error(
                      `${kind} did not paint: ${JSON.stringify({
                        point,
                        before,
                        after: pitchPath(),
                        count: count(),
                        under: under && under.outerHTML.slice(0, 160),
                      })}`,
                    ),
                  );
                } else frame();
                return;
              }
              const channel = new MessageChannel();
              channel.port1.onmessage = () =>
                resolve({
                  ms: performance.now() - start,
                  previews: previews() - startPreviews,
                });
              channel.port2.postMessage(null);
            });
          frame();
        };
        window.addEventListener(type, listener, true);
      });
    },
  };
}

const storageKey = 'gregorian-chant-editor:active-document:v1';

/**
 * Where pointer moves land: two pitches of the group's own staff, both
 * different from the keyboard pitch, so every move changes the preview.
 * The staff step is scaled from the group's own notes at 2 and 4.
 */
function pointerTargets({ pitches, current }) {
  const target = document.querySelector('[data-entry-target="true"]');
  const notes = [...(target?.querySelectorAll('[data-note-id]') ?? [])];
  const centre = (index) => {
    const box = notes[index].getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  };
  const low = pitches.indexOf(2);
  const high = pitches.indexOf(4);
  if (low < 0 || high < 0 || high >= notes.length)
    throw new Error('The group has no notes at 2 and 4 to scale from.');
  const step = (centre(high).y - centre(low).y) / 2;
  const y = (pitch) => centre(low).y + (pitch - 2) * step;
  const [a, b] = [1, 4, 6, 0].filter((pitch) => pitch !== current);
  const last = centre(notes.length - 1);
  const x = Math.min(window.innerWidth - 20, Math.max(20, last.x));
  return { x, ys: [y(a), y(b)], pitches: [a, b] };
}

const started = performance.now();
const stage = (text) =>
  process.env.TIMING_TRACE &&
  console.error(
    `${((performance.now() - started) / 1000).toFixed(1)} s ${text}`,
  );

/**
 * Untimed setup: centres an element in the score viewport and in the window
 * below the sticky toolbar. Firefox's scrollIntoView neither scrolls the
 * score viewport for an SVG group nor centres it vertically, so both are
 * centred explicitly, as the long-group usability audit does.
 */
const centreOnScreen = (locator) =>
  locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const viewport = element.closest('.score-viewport');
    if (viewport) {
      const box = element.getBoundingClientRect();
      const frame = viewport.getBoundingClientRect();
      viewport.scrollLeft +=
        box.x + box.width / 2 - (frame.x + frame.width / 2);
    }
    for (let pass = 0; pass < 2; pass++) {
      const box = element.getBoundingClientRect();
      const top = Math.max(
        0,
        document
          .querySelector('.editor-sticky-toolbar')
          ?.getBoundingClientRect().bottom ?? 0,
      );
      window.scrollBy(
        0,
        box.top + box.height / 2 - (top + window.innerHeight) / 2,
      );
    }
  });

/** A timed probe's result; a probe that never resolves fails the run. */
const probeResult = (page) =>
  Promise.race([
    page.evaluate(() => window.__cn5b7.result),
    new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('A timing probe did not resolve in 10 s.')),
        10_000,
      ),
    ),
  ]);

async function session(page, origin, source, pointer) {
  stage('session');
  await page.goto(origin + '/');
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [storageKey, source],
  );
  await page.reload();
  await page.getByRole('region', { name: 'Document' }).waitFor();
  // The note's pointer target, as the e2e clickNote helper clicks: Firefox
  // reports the note's outer group outside the viewport even when centred.
  const anchor = page
    .locator(`[data-note-id="${anchorNoteId}"] .score__note-hit-target`)
    .first();
  // Firefox's scrollIntoView does not scroll the score viewport for an SVG
  // group, so centre that container explicitly (as the e2e revealCentered).
  await centreOnScreen(anchor);
  await anchor.click();
  await page.getByRole('button', { name: 'Note entry', exact: true }).click();
  await page.getByRole('group', { name: 'Note entry score' }).waitFor();
  await page.evaluate(installProbe);
  stage('note entry armed');
  const location = () =>
    page.locator('.note-entry-location').first().textContent();
  const pitchNow = async () => {
    const match = /Staff position (-?\d+)/.exec((await location()) ?? '');
    if (!match) throw new Error('The entry pitch is not shown.');
    return Number(match[1]);
  };
  let pitch = await pitchNow();
  const append = {};
  const moves = {};
  const pitches = [];
  for (let index = 0; index < 255; index++) {
    const length = index + 1;
    if (pointer && lengths.includes(length) && index > 0) {
      moves[length] = await pointerSeries(page, pitches, pitch);
      pitch = await pitchNow();
    }
    const wanted = pitchAt(index);
    while (pitch !== wanted) {
      await page.keyboard.press(pitch < wanted ? 'ArrowUp' : 'ArrowDown');
      pitch += pitch < wanted ? 1 : -1;
    }
    await page.evaluate((n) => window.__cn5b7.arm('append', n), length);
    await page.keyboard.press('Enter');
    append[length] = await probeResult(page);
    pitches.push(wanted);
    if (length % 32 === 0) stage(`${length} notes`);
  }
  // Sanity, untimed: the 256th note is refused, the group unchanged.
  await page.keyboard.press('Enter');
  await page
    .getByText("This group has reached the editor's technical limit of 255")
    .first()
    .waitFor();
  const final = await page.evaluate(() => window.__cn5b7.count());
  if (final !== 255) throw new Error(`The group has ${final} notes, not 255.`);
  return { append, moves };
}

/** Warm-ups, then timed moves alternating between two pitches. */
async function pointerSeries(page, pitches, current) {
  await centreOnScreen(
    page
      .locator(
        '[data-entry-target="true"] [data-note-id] .score__note-hit-target',
      )
      .last(),
  );
  const { x, ys } = await page.evaluate(pointerTargets, { pitches, current });
  const samples = [];
  for (let i = 0; i < protocol.warmups + protocol.repetitions; i++) {
    const point = { x: x + (i % 2), y: ys[i % 2] };
    await page.evaluate((p) => window.__cn5b7.arm('pointer', 0, p), point);
    await page.mouse.move(point.x, point.y);
    const result = await probeResult(page);
    if (i >= protocol.warmups) samples.push(result);
  }
  // Leave the score, so the keyboard drives the preview again.
  await page.mouse.move(2, 2);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => done())),
  );
  return samples;
}

async function measureApplication(application, source, completed) {
  const results = { ...completed };
  for (const name of browserNames) {
    if (results[name]) {
      console.error(`${name}: application sessions resumed from --resume`);
      continue;
    }
    const browser = await launch(name);
    try {
      const sessions = [];
      const total = protocol.warmupSessions + protocol.sessions;
      const perSeries = protocol.sessions / protocol.rounds;
      for (let s = 0; s < total; s++) {
        const measured = s - protocol.warmupSessions;
        // Pointer series in the first session of each series.
        const pointer = measured >= 0 && measured % perSeries === 0;
        const context = await browser.newContext({
          viewport: { width: 1440, height: 1100 },
        });
        const page = await context.newPage();
        try {
          const result = await session(
            page,
            application.origin,
            source,
            pointer,
          );
          if (measured >= 0)
            sessions.push({
              series: Math.floor(measured / perSeries),
              ...result,
            });
          console.error(`${name}: session ${s + 1}/${total}`);
        } finally {
          await context.close();
        }
      }
      results[name] = { version: browser.version(), sessions };
    } finally {
      await browser.close();
    }
    // Keep each browser's samples as soon as it finishes.
    await mkdir(options.out, { recursive: true });
    await writeFile(
      join(options.out, 'application-samples.partial.json'),
      JSON.stringify(results, null, 1),
    );
  }
  return results;
}

// ---------------------------------------------------------------- report

const ms = (value) => (value === undefined ? '–' : value.toFixed(3));
const percent = (value) => `${(value * 100).toFixed(1)}%`;

function libraryVerdict(quantity, length, summary) {
  if (development || quantity !== 'preview') return '';
  const budget = length <= 64 ? 16 : length === 255 ? 50 : null;
  if (budget === null) return 'no budget at this length';
  return summary.median <= budget
    ? `median ≤ ${budget} ms`
    : `OVER ${budget} ms BUDGET`;
}

function libraryTable(title, results) {
  const lines = [
    `### ${title}`,
    '',
    'Milliseconds per call.',
    '',
    '| Case | Median | p95 | Min | n | Series | Spread | Budget |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const [index, { name, samples }] of results.entries()) {
    const { quantity, length } = libraryCases[index];
    const s = summarizeSeries(samples);
    lines.push(
      `| ${name} | ${ms(s.median)} | ${ms(s.p95)} | ${ms(s.min)} | ${s.n} | ${s.series} | ${ms(s.seriesSpread)} | ${libraryVerdict(quantity, length, s)} |`,
    );
  }
  const resolution = Object.fromEntries(
    results
      .filter((_, index) => libraryCases[index].quantity === 'resolution')
      .map(({ name, samples }) => [
        Number(name.split(' ')[1]),
        summarizeSeries(samples).median,
      ]),
  );
  if (resolution[255] && resolution[1000])
    lines.push(
      '',
      `Resolution, median per note: ${ms(resolution[255] / 255)} ms at 255, ${ms(resolution[1000] / 1000)} ms at 1,000; ratio of medians 1,000 / 255 = ${(resolution[1000] / resolution[255]).toFixed(2)} (linear: ${(1000 / 255).toFixed(2)}).`,
    );
  return lines.join('\n') + '\n';
}

function applicationTables(name, { version, sessions }) {
  const lines = [
    `### ${name} ${version}: append to the next painted frame`,
    '',
    'Milliseconds from the Enter key event; one sample per session and length.',
    '',
    '| Group length after the append | Median | p95 | Min | n | Series | Spread | Over 16 ms | Over 50 ms | Budget |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];
  const series = (pick) => {
    const bySeries = [];
    for (const s of sessions) (bySeries[s.series] ??= []).push(...pick(s));
    return bySeries.filter(Boolean);
  };
  for (const length of lengths) {
    const s = summarizeSeries(series((x) => [x.append[length].ms]));
    const verdict =
      development || length !== 255
        ? ''
        : s.median <= 100
          ? 'median ≤ 100 ms'
          : 'OVER 100 ms BUDGET';
    lines.push(
      `| ${length} | ${ms(s.median)} | ${ms(s.p95)} | ${ms(s.min)} | ${s.n} | ${s.series} | ${ms(s.seriesSpread)} | ${percent(s.over16)} | ${percent(s.over50)} | ${verdict} |`,
    );
  }
  lines.push(
    '',
    `### ${name} ${version}: pointer move to the next painted preview`,
    '',
    'Milliseconds from the pointer event; no budget (owner judgement at G-D). Previews: `renderNoteEntryPreview` calls per move.',
    '',
    '| Candidate group length | Median | p95 | Min | n | Series | Spread | Over 16 ms | Over 50 ms | Previews per move (median / max) |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  );
  for (const length of lengths.filter((l) => l > 1)) {
    const moves = series((x) => x.moves[length] ?? []);
    const s = summarizeSeries(moves.map((m) => m.map((r) => r.ms)));
    const counts = moves
      .flat()
      .map((r) => r.previews)
      .sort((a, b) => a - b);
    lines.push(
      `| ${length} | ${ms(s.median)} | ${ms(s.p95)} | ${ms(s.min)} | ${s.n} | ${s.series} | ${ms(s.seriesSpread)} | ${percent(s.over16)} | ${percent(s.over50)} | ${counts[Math.floor(counts.length / 2)]} / ${counts.at(-1)} |`,
    );
  }
  return lines.join('\n') + '\n';
}

// ------------------------------------------------------------------ main

const scratch = await mkdtemp(join(tmpdir(), 'chant-long-group-timing-'));
const tree = join(scratch, 'tree');
const servers = [];
try {
  git('worktree', 'add', '--detach', '--quiet', tree, sha);
  await symlink(nodeModules, join(tree, 'node_modules'));
  const source = await readFile(
    join(tree, 'src', 'editor', 'examples', exampleName),
    'utf8',
  );
  const output = { library: null, application: null };
  // --resume <dir>: a run that failed part-way keeps what it completed: its
  // library samples and every browser whose application sessions finished.
  const resumed = (file) =>
    options.resume && existsSync(join(options.resume, file))
      ? readFile(join(options.resume, file), 'utf8').then(JSON.parse)
      : null;
  const resumedLibrary = parts.has('library')
    ? await resumed('library-samples.json')
    : null;
  const resumedApplication = parts.has('application')
    ? await resumed('application-samples.partial.json')
    : null;
  if (resumedLibrary) {
    output.library = resumedLibrary;
    await mkdir(options.out, { recursive: true });
    await writeFile(
      join(options.out, 'library-samples.json'),
      JSON.stringify(output.library, null, 1),
    );
    console.error('Library resumed from --resume.');
  } else if (parts.has('library')) {
    const library = await prepareLibrary(tree, scratch);
    servers.push(library);
    output.library = await measureLibrary(library);
    await mkdir(options.out, { recursive: true });
    await writeFile(
      join(options.out, 'library-samples.json'),
      JSON.stringify(output.library, null, 1),
    );
    console.error('Library measured.');
  }
  if (parts.has('application') && browserNames.length) {
    const application = await prepareApplication(tree, scratch);
    servers.push(application);
    output.application = await measureApplication(
      application,
      source,
      resumedApplication ?? {},
    );
  }
  const playwrightVersion = JSON.parse(
    await readFile(join(nodeModules, 'playwright', 'package.json'), 'utf8'),
  ).version;
  const environment = {
    ref,
    sha,
    node: process.version,
    platform: `${platform()} ${release()}`,
    cpu: cpus()[0]?.model,
    cpus: cpus().length,
    playwright: playwrightVersion,
    build: development
      ? 'development (Vite dev server, unbundled source; Node through its SSR transform)'
      : 'optimized (vite build, minified)',
    openGroups: existsSync(join(tree, 'src/editor/domain/open-groups.ts'))
      ? 'enabled by this script’s module substitution'
      : 'active in the measured revision (CN-5B-8 and later)',
    resumed: options.resume
      ? {
          from: options.resume,
          library: !!resumedLibrary,
          application: Object.keys(resumedApplication ?? {}),
          note: 'parts completed by an earlier run of the same revision that failed part-way, kept unchanged',
        }
      : null,
    document: `${exampleName} with one group after group 228, notes at long-group.mjs pitchAt`,
    protocol: {
      ...protocol,
      library:
        'candidate only; every case once per round; Node in one process, browsers a fresh page per series',
      application:
        'a fresh browser context per session; each session enters 255 notes; pointer series of warm-ups + repetitions in the first session of each series',
    },
    browsers: Object.fromEntries(
      browserNames.map((name) => [
        name,
        {
          version:
            output.library?.browsers[name]?.version ??
            output.application?.[name]?.version,
          crossOriginIsolated: output.library?.browsers[name]?.isolated,
        },
      ]),
    ),
  };
  await mkdir(options.out, { recursive: true });
  await writeFile(
    join(options.out, 'samples.json'),
    JSON.stringify({ environment, ...output }, null, 1),
  );
  const summary = [
    '# Long-group timing\n',
    '```json',
    JSON.stringify(environment, null, 2),
    '```\n',
    ...(output.library
      ? [
          libraryTable('Library: Node', output.library.node),
          ...Object.entries(output.library.browsers).map(([name, b]) =>
            libraryTable(`Library: ${name} ${b.version}`, b.results),
          ),
        ]
      : []),
    ...Object.entries(output.application ?? {}).map(([name, a]) =>
      applicationTables(`Application: ${name}`, a),
    ),
  ].join('\n');
  await writeFile(join(options.out, 'summary.md'), summary);
  console.log(summary);
} catch (error) {
  console.error(error.stack ?? error.message);
  process.exitCode = 2;
} finally {
  for (const server of servers) await server.close();
  try {
    git('worktree', 'remove', '--force', tree);
  } catch {
    console.error(`Could not remove ${tree}; run \`git worktree prune\`.`);
  }
  await rm(scratch, { recursive: true, force: true });
}
