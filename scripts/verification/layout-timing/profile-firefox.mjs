// Instrumented diagnostic: a Gecko profiler capture of repeated layout in
// Firefox (see scripts/verification/README.md). Its timings are not
// measurements: the profiler and the unminified build both change them.
//
// Builds each side unminified (names kept), opens one fresh page per side
// in a Firefox started with the Gecko profiler, runs `--warmups` untimed
// calls of one bundled example, then `--calls` more, and writes the raw
// profile plus a table of samples per function and side, read from the
// frames whose script is that side's bundle: running (the function is on
// the stack) and self (it is the innermost bundle frame, so time in engine
// or native code it calls counts as its own).
//
//   node scripts/verification/layout-timing/profile-firefox.mjs \
//        --side <label>=<ref> [--side …] --case <example file>
//        [--warmups 400] [--calls 3000] [--out <dir>]
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: options } = parseArgs({
  options: {
    side: { type: 'string', multiple: true, default: [] },
    case: { type: 'string' },
    warmups: { type: 'string', default: '400' },
    calls: { type: 'string', default: '3000' },
    out: { type: 'string', default: 'layout-profile' },
  },
});
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
const sides = options.side.map((spec) => {
  const [label, ref] = spec.split('=');
  return { label, ref, sha: git('rev-parse', '--verify', `${ref}^{commit}`) };
});
if (!sides.length || !options.case)
  throw new Error('Name at least one --side label=ref and a --case.');
const here = new URL('./', import.meta.url);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = await import(
  pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
);

const scratch = await mkdtemp(join(tmpdir(), 'chant-layout-profile-'));
const profilePath = join(scratch, 'profile.json');
let server;
try {
  for (const side of sides) {
    side.tree = join(scratch, `${side.label}-tree`);
    git('worktree', 'add', '--detach', '--quiet', side.tree, side.sha);
    await symlink(nodeModules, join(side.tree, 'node_modules'));
    await copyFile(
      new URL('entry.ts', here),
      join(side.tree, 'src', '__layout-timing__.ts'),
    );
    await vite.build({
      root: side.tree,
      configFile: false,
      logLevel: 'warn',
      build: {
        outDir: join(scratch, side.label),
        emptyOutDir: true,
        minify: false,
        target: 'es2022',
        lib: {
          entry: join(side.tree, 'src', '__layout-timing__.ts'),
          formats: ['es'],
          fileName: () => 'layout.js',
        },
      },
    });
  }
  server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://x').pathname;
    const side = sides.find((s) => path === `/${s.label}/layout.js`);
    const file = side
      ? join(scratch, side.label, 'layout.js')
      : path === '/protocol.mjs'
        ? new URL('protocol.mjs', here)
        : path === '/page.html'
          ? new URL('page.html', here)
          : null;
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, {
      'Content-Type': path.endsWith('html') ? 'text/html' : 'text/javascript',
    });
    response.end(await readFile(file));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.firefox.launch({
    firefoxUserPrefs: { 'privacy.reduceTimerPrecision': false },
    env: {
      ...process.env,
      MOZ_PROFILER_STARTUP: '1',
      MOZ_PROFILER_STARTUP_INTERVAL: '0.2',
      MOZ_PROFILER_STARTUP_ENTRIES: '67108864',
      MOZ_PROFILER_STARTUP_FEATURES: 'js,stackwalk',
      MOZ_PROFILER_STARTUP_FILTERS: 'GeckoMain',
      MOZ_PROFILER_SHUTDOWN: profilePath,
    },
  });
  const wall = {};
  for (const side of sides) {
    const page = await browser.newPage();
    await page.goto(`${origin}/page.html`);
    wall[side.label] = await page.evaluate(
      async ({ moduleUrl, name, warmups, calls }) => {
        const { measureText } = await import('/protocol.mjs');
        const api = await import(moduleUrl);
        const document = api.decodeDocument(api.examples[name]);
        for (let i = 0; i < warmups; i++)
          api.layoutChant(document, measureText);
        const start = performance.now();
        for (let i = 0; i < calls; i++) api.layoutChant(document, measureText);
        return performance.now() - start;
      },
      {
        moduleUrl: `/${side.label}/layout.js`,
        name: options.case,
        warmups: Number(options.warmups),
        calls: Number(options.calls),
      },
    );
    await page.close();
  }
  await browser.close();
  const profile = JSON.parse(await readFile(profilePath, 'utf8'));
  const tables = summarizeProfile(profile);
  await mkdir(options.out, { recursive: true });
  await copyFile(profilePath, join(options.out, 'profile.json'));
  const lines = [
    `# Firefox profile (instrumented; diagnostic)\n`,
    '```json',
    JSON.stringify(
      {
        sides: sides.map(({ label, ref, sha }) => ({ label, ref, sha })),
        case: options.case,
        warmups: Number(options.warmups),
        calls: Number(options.calls),
        firefox: browser.version(),
        build: 'unminified (vite build, minify: false, es2022)',
        profiler: 'Gecko profiler, 0.2 ms interval, js + stackwalk',
        wallMsPerCallUnderProfiler: Object.fromEntries(
          Object.entries(wall).map(([k, v]) => [k, v / Number(options.calls)]),
        ),
      },
      null,
      2,
    ),
    '```\n',
    ...tables,
  ];
  await writeFile(join(options.out, 'summary.md'), lines.join('\n'));
  console.log(lines.join('\n'));
} finally {
  server?.close();
  for (const side of sides)
    if (side.tree)
      try {
        git('worktree', 'remove', '--force', side.tree);
      } catch {
        console.error(`Could not remove ${side.tree}.`);
      }
  await rm(scratch, { recursive: true, force: true });
}

/**
 * Self and running sample counts per JS function of each side's bundle,
 * from every thread of every process in a raw Gecko profile. A frame is
 * attributed to a side when its location names that side's bundle.
 */
function summarizeProfile(profile) {
  const self = {};
  const running = {};
  const totals = {};
  const visit = (p) => {
    for (const thread of p.threads ?? []) countThread(thread);
    for (const child of p.processes ?? []) visit(child);
  };
  const countThread = (thread) => {
    const strings = thread.stringTable;
    const fieldOf = (table, name) => table.schema[name];
    const frameLocation = fieldOf(thread.frameTable, 'location');
    const stackPrefix = fieldOf(thread.stackTable, 'prefix');
    const stackFrame = fieldOf(thread.stackTable, 'frame');
    const sampleStack = fieldOf(thread.samples, 'stack');
    const frameName = (frame) =>
      strings[thread.frameTable.data[frame][frameLocation]] ?? '';
    for (const sample of thread.samples.data) {
      let stack = sample[sampleStack];
      const seen = new Set();
      let leaf = true;
      let sideOfSample = null;
      while (stack !== null && stack !== undefined) {
        const row = thread.stackTable.data[stack];
        const name = frameName(row[stackFrame]);
        const match =
          /^(.*?) \(.*\/([\w.-]+)\/layout\.js:\d+:\d+\)(?:\[\d+\])?$/.exec(
            name,
          );
        if (match) {
          const [, fn, side] = match;
          sideOfSample = side;
          const key = `${side}\u0000${fn}`;
          if (leaf) self[key] = (self[key] ?? 0) + 1;
          if (!seen.has(key)) running[key] = (running[key] ?? 0) + 1;
          seen.add(key);
          leaf = false;
        }
        stack = row[stackPrefix];
      }
      if (sideOfSample) totals[sideOfSample] = (totals[sideOfSample] ?? 0) + 1;
    }
  };
  visit(profile);
  const bySide = {};
  for (const [key, count] of Object.entries(running)) {
    const [side, fn] = key.split('\u0000');
    (bySide[side] ??= []).push({ fn, running: count, self: self[key] ?? 0 });
  }
  return Object.entries(bySide).map(([side, rows]) => {
    rows.sort((a, b) => b.running - a.running);
    const total = totals[side];
    return [
      `## ${side}: ${total} samples in its bundle\n`,
      '| Function | Running | Running % | Self | Self % |',
      '| --- | --- | --- | --- | --- |',
      ...rows.map(
        (r) =>
          `| ${r.fn} | ${r.running} | ${((100 * r.running) / total).toFixed(1)} | ${r.self} | ${((100 * r.self) / total).toFixed(1)} |`,
      ),
      '',
    ].join('\n');
  });
}
