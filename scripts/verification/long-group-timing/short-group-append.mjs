// CN-5B-7 diagnostic (owner decision at the G-D stop): ordinary short-group
// appends through Note entry, at a baseline and a candidate revision, in
// documents of the sizes the long-group application measurement reached, to
// tell a pre-existing general append cost from a candidate regression or a
// long-group cost (see scripts/verification/README.md). Not a test, not a
// gate, never run by CI.
//
// Both revisions are built optimized in disposable worktrees with open
// groups enabled by this script's module substitution (as measure.mjs, the
// preview counter included, so every build matches the long-group one) and
// served side by side with cross-origin isolation. The document is Dies Irae
// with F filler notes (three-note climacus groups) after group 228, where
// the long-group run built its group; F is chosen so that the measured
// appends happen at about the document sizes of the long-group samples at
// 8, 64, 128 and 255 notes (613 + length notes). In each series, a fresh
// browser context selects the anchor note, arms Note entry and enters
// three-note climacus groups (Shift+Enter, then Enter twice): the first
// appends are warm-ups, then each append is timed with the long-group
// boundary, from the key event to a task posted from the first animation
// frame that shows the new note. Every round runs each side once per
// level, the side order alternating between rounds (AB/BA).
//
//   node scripts/verification/long-group-timing/short-group-append.mjs
//        [<baseline-ref>] [<candidate-ref>] [--out <dir>]
//        [--browsers chromium,firefox] [--rounds 4] [--warmups 6]
//        [--repetitions 30] [--long <long-group samples.json>]
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { cpus, platform, release, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { roundOrders } from '../layout-timing/protocol.mjs';
import {
  anchorNeumeId,
  anchorNoteId,
  exampleName,
  summarizeSeries,
} from './long-group.mjs';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'short-group-append-results' },
    browsers: { type: 'string', default: 'chromium,firefox' },
    rounds: { type: 'string', default: '4' },
    warmups: { type: 'string', default: '6' },
    repetitions: { type: 'string', default: '30' },
    long: { type: 'string' },
  },
});
const fail = (message) => {
  console.error(message);
  process.exit(2);
};
const protocol = {
  rounds: Number(options.rounds),
  warmups: Number(options.warmups),
  repetitions: Number(options.repetitions),
};
if (protocol.warmups < 5 || protocol.repetitions < 30 || protocol.rounds < 2)
  fail('The protocol needs at least 5 warm-ups, 30 repetitions and 2 rounds.');
if (protocol.rounds % 2 !== 0)
  fail('Counterbalanced rounds must be an even number.');
const browserNames = options.browsers.split(',');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite')))
  fail('node_modules is missing: run `npm ci` first.');
const sides = [
  { label: 'baseline', ref: positionals[0] ?? 'cd50087' },
  { label: 'candidate', ref: positionals[1] ?? 'HEAD' },
].map((side) => ({
  ...side,
  sha: git('rev-parse', '--verify', `${side.ref}^{commit}`),
}));
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = await import(
  pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
);

/** The long-group lengths whose document sizes are matched. */
const levels = [8, 64, 128, 255].map((length) => ({
  length,
  // About half the series' appends happen before its midpoint, so the
  // filler leaves room for them; three notes per filler group.
  filler: Math.max(
    0,
    3 *
      Math.round(
        (length - Math.round((protocol.warmups + protocol.repetitions) / 2)) /
          3,
      ),
  ),
}));
/** Each group: Shift+Enter, then Enter twice, falling (a climacus). */
const groupPitches = [4, 3, 2];
const storageKey = 'gregorian-chant-editor:active-document:v1';
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};
const launch = (name) =>
  playwright[name].launch(
    name === 'firefox'
      ? { firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false } }
      : {},
  );

// As measure.mjs: open groups enabled, and the preview counter, so that
// these builds match the long-group application build.
function openGroups(tree) {
  const target = resolve(tree, 'src/editor/domain/open-groups.ts');
  // CN-5B-8 activated open groups and deleted this module: a revision
  // without it builds as it is. Only an earlier revision is substituted.
  if (!existsSync(target)) return null;
  let loaded = false;
  return {
    name: 'cn-5b-7-short-group-open-groups',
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
function previewCounter(tree) {
  const target = resolve(
    tree,
    'src/editor/interaction/incremental-note-entry.ts',
  );
  const marker = 'export function renderNoteEntryPreview(';
  return {
    name: 'cn-5b-7-short-group-preview-counter',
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

async function serve(tree, scratch, label) {
  const common = {
    root: tree,
    configFile: join(tree, 'vite.config.ts'),
    logLevel: 'warn',
    clearScreen: false,
    plugins: [openGroups(tree), previewCounter(tree)],
  };
  const outDir = join(scratch, `${label}-application`);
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

/** Dies Irae with `filler` notes of climacus groups after group 228. */
function documentWith(source, filler) {
  const file = JSON.parse(source);
  const neumes = file.document.neumes;
  const at = neumes.findIndex((neume) => neume.id === anchorNeumeId) + 1;
  if (at === 0) throw new Error('The anchor group is missing.');
  const groups = Array.from({ length: filler / 3 }, (_, index) => ({
    id: `cn-5b-7-filler-${index}`,
    kind: 'climacus',
    notes: groupPitches.map((staffPosition, note) => ({
      id: `cn-5b-7-filler-${index}-${note}`,
      staffPosition,
    })),
  }));
  neumes.splice(at, 0, ...groups);
  return JSON.stringify(file);
}
const notesIn = (text) =>
  JSON.parse(text).document.neumes.reduce(
    (total, neume) => total + neume.notes.length,
    0,
  );

/**
 * In the page: arms one timed append. Done when the entry target shows one
 * note more, or (`newGroup`) when it is another group, of one note: the
 * long-group probe's boundary, for appends that start a group too.
 */
function installProbe() {
  const target = () => document.querySelector('[data-entry-target="true"]');
  const count = () => target()?.querySelectorAll('[data-note-id]').length ?? 0;
  window.__cn5b7 = {
    arm(newGroup) {
      const beforeId = target()?.getAttribute('data-neume-id') ?? null;
      const beforeCount = count();
      const done = () =>
        newGroup
          ? (target()?.getAttribute('data-neume-id') ?? null) !== beforeId &&
            count() === 1
          : count() === beforeCount + 1;
      this.result = new Promise((resolveResult, reject) => {
        const listener = (event) => {
          if (event.key !== 'Enter') return;
          window.removeEventListener('keydown', listener, true);
          const start = event.timeStamp;
          const frame = () =>
            requestAnimationFrame(() => {
              if (!done()) {
                if (performance.now() - start > 10_000)
                  reject(new Error('The append did not paint in 10 s.'));
                else frame();
                return;
              }
              const channel = new MessageChannel();
              channel.port1.onmessage = () =>
                resolveResult({ ms: performance.now() - start });
              channel.port2.postMessage(null);
            });
          frame();
        };
        window.addEventListener('keydown', listener, true);
      });
    },
  };
}

/** Untimed setup, as measure.mjs: centred in the score and the window. */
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

/** One series: warm-up appends, then timed ones, in climacus groups. */
async function series(browser, origin, text, startNotes) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  try {
    const page = await context.newPage();
    await page.goto(origin + '/');
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, value),
      [storageKey, text],
    );
    await page.reload();
    await page.getByRole('region', { name: 'Document' }).waitFor();
    const anchor = page
      .locator(`[data-note-id="${anchorNoteId}"] .score__note-hit-target`)
      .first();
    await centreOnScreen(anchor);
    await anchor.click();
    await page.getByRole('button', { name: 'Note entry', exact: true }).click();
    await page.getByRole('group', { name: 'Note entry score' }).waitFor();
    await page.evaluate(installProbe);
    const pitchNow = async () => {
      const text = await page
        .locator('.note-entry-location')
        .first()
        .textContent();
      const match = /Staff position (-?\d+)/.exec(text ?? '');
      if (!match) throw new Error('The entry pitch is not shown.');
      return Number(match[1]);
    };
    let pitch = await pitchNow();
    const samples = [];
    const total = protocol.warmups + protocol.repetitions;
    for (let index = 0; index < total; index++) {
      const position = index % 3;
      const wanted = groupPitches[position];
      while (pitch !== wanted) {
        await page.keyboard.press(pitch < wanted ? 'ArrowUp' : 'ArrowDown');
        pitch += pitch < wanted ? 1 : -1;
      }
      const newGroup = position === 0;
      await page.evaluate((flag) => window.__cn5b7.arm(flag), newGroup);
      await page.keyboard.press(newGroup ? 'Shift+Enter' : 'Enter');
      const { ms } = await probeResult(page);
      if (index >= protocol.warmups)
        samples.push({
          ms,
          groupLength: position + 1,
          documentNotes: startNotes + index + 1,
        });
    }
    // Untimed check: every append landed, in named climacus groups.
    const groups = await page
      .locator('[data-entry-target="true"] [data-note-id]')
      .count();
    if (groups !== ((total - 1) % 3) + 1)
      throw new Error(`The last group has ${groups} notes.`);
    return samples;
  } finally {
    await context.close();
  }
}

// ---------------------------------------------------------------- report

const ms = (value) => (value === undefined ? '–' : value.toFixed(3));
const summaryOf = (seriesList) => summarizeSeries(seriesList);
const verdict = (a, b) =>
  Math.abs(b.median - a.median) <= Math.max(a.seriesSpread, b.seriesSpread)
    ? 'not distinguishable'
    : b.median > a.median
      ? 'candidate slower'
      : 'candidate faster';

function longGroupSummary(long, browser, length) {
  const sessions = long?.application?.[browser]?.sessions;
  if (!sessions) return null;
  const bySeries = new Map();
  for (const session of sessions) {
    const sample = session.append[String(length)];
    if (!sample) continue;
    if (!bySeries.has(session.series)) bySeries.set(session.series, []);
    bySeries.get(session.series).push(sample.ms);
  }
  return summaryOf([...bySeries.values()]);
}

function report(results, long) {
  const lines = [];
  for (const [browser, { version, data }] of Object.entries(results)) {
    lines.push(
      `### ${browser} ${version}: append to the next painted frame\n`,
      'Milliseconds from the Enter key event. Short: three-note climacus groups (lengths 1 to 3 after the append), pooled; document notes are those after each append. Long: the candidate long-group samples at that length (measure.mjs), for comparison.\n',
      '| Level | Document notes (short) | Baseline median | p95 | min | n | spread | Candidate median | p95 | min | n | spread | Ratio | Verdict | Long-group median | p95 | min | n | spread |',
      '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const level of levels) {
      const [b, c] = ['baseline', 'candidate'].map((side) =>
        summaryOf(data[side][level.length].map((s) => s.map((x) => x.ms))),
      );
      const notes = data.candidate[level.length]
        .flat()
        .map((x) => x.documentNotes);
      const l = longGroupSummary(long, browser, level.length);
      lines.push(
        `| ${level.length} (filler ${level.filler}) | ${Math.min(...notes)}–${Math.max(...notes)} (long: ${613 + level.length}) | ${ms(b.median)} | ${ms(b.p95)} | ${ms(b.min)} | ${b.n} | ${ms(b.seriesSpread)} | ${ms(c.median)} | ${ms(c.p95)} | ${ms(c.min)} | ${c.n} | ${ms(c.seriesSpread)} | ${(c.median / b.median).toFixed(3)} | ${verdict(b, c)} | ${ms(l?.median)} | ${ms(l?.p95)} | ${ms(l?.min)} | ${l?.n ?? '–'} | ${ms(l?.seriesSpread)} |`,
      );
    }
    lines.push(
      '',
      `#### ${browser}: by group length after the append, all levels pooled\n`,
      '| Group length | Baseline median | p95 | n | Candidate median | p95 | n |',
      '| --- | --- | --- | --- | --- | --- | --- |',
    );
    for (const groupLength of [1, 2, 3]) {
      const [b, c] = ['baseline', 'candidate'].map((side) =>
        summaryOf(
          levels.flatMap((level) =>
            data[side][level.length].map((s) =>
              s.filter((x) => x.groupLength === groupLength).map((x) => x.ms),
            ),
          ),
        ),
      );
      lines.push(
        `| ${groupLength} | ${ms(b.median)} | ${ms(b.p95)} | ${b.n} | ${ms(c.median)} | ${ms(c.p95)} | ${c.n} |`,
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------ main

const scratch = await mkdtemp(join(tmpdir(), 'chant-short-group-append-'));
const servers = [];
const trees = [];
try {
  for (const side of sides) {
    const tree = join(scratch, side.label);
    git('worktree', 'add', '--detach', '--quiet', tree, side.sha);
    trees.push(tree);
    await symlink(nodeModules, join(tree, 'node_modules'));
    side.server = await serve(tree, scratch, side.label);
    servers.push(side.server);
  }
  const source = await readFile(
    join(trees[1], 'src', 'editor', 'examples', exampleName),
    'utf8',
  );
  const documents = Object.fromEntries(
    levels.map((level) => {
      const text = documentWith(source, level.filler);
      return [level.length, { text, notes: notesIn(text) }];
    }),
  );
  const long = options.long
    ? JSON.parse(await readFile(options.long, 'utf8'))
    : null;
  const orders = roundOrders(
    sides.map((side) => side.label),
    protocol.rounds,
  );
  const results = {};
  for (const name of browserNames) {
    const browser = await launch(name);
    try {
      const data = { baseline: {}, candidate: {} };
      for (const side of sides)
        for (const level of levels) data[side.label][level.length] = [];
      for (let round = 0; round < protocol.rounds; round++) {
        const order = round % 2 === 0 ? sides : [...sides].reverse();
        for (const side of order)
          for (const level of levels) {
            const { text, notes } = documents[level.length];
            data[side.label][level.length].push(
              await series(browser, side.server.origin, text, notes),
            );
          }
        console.error(`${name}: round ${round + 1}/${protocol.rounds}`);
      }
      results[name] = { version: browser.version(), data };
    } finally {
      await browser.close();
    }
  }
  const environment = {
    baseline: { ref: sides[0].ref, sha: sides[0].sha },
    candidate: { ref: sides[1].ref, sha: sides[1].sha },
    node: process.version,
    platform: `${platform()} ${release()}`,
    cpu: cpus()[0]?.model,
    cpus: cpus().length,
    build:
      'optimized (vite build, minified), open groups enabled and the preview counter added by this script, both sides',
    document: `${exampleName} with filler climacus groups after group 228; levels ${JSON.stringify(levels)}; notes before the series ${JSON.stringify(Object.fromEntries(Object.entries(documents).map(([k, v]) => [k, v.notes])))}`,
    interaction:
      'select the anchor note, Note entry, then climacus groups: Shift+Enter, Enter, Enter',
    protocol: {
      ...protocol,
      order: orders,
      series:
        'a fresh browser context per series; every round runs each side once per level, the side order alternating between rounds',
    },
    long: options.long ?? null,
  };
  await mkdir(options.out, { recursive: true });
  await writeFile(
    join(options.out, 'samples.json'),
    JSON.stringify({ environment, results }, null, 1),
  );
  const summary = [
    '# Short-group append diagnostic\n',
    '```json',
    JSON.stringify(environment, null, 2),
    '```\n',
    report(results, long),
  ].join('\n');
  await writeFile(join(options.out, 'summary.md'), summary);
  console.log(summary);
} catch (error) {
  console.error(error.stack ?? error.message);
  process.exitCode = 2;
} finally {
  for (const server of servers) await server.close();
  for (const tree of trees)
    try {
      git('worktree', 'remove', '--force', tree);
    } catch {
      console.error(`Could not remove ${tree}; run \`git worktree prune\`.`);
    }
  await rm(scratch, { recursive: true, force: true });
}
