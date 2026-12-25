// CN-5B-7 long-group usability records (CN-5B plan, CN-5B-7 "Evaluation";
// see scripts/verification/README.md). Not a test: the uninterrupted
// play-through of a 255-note group lasts longer than the Playwright test
// timeout, which is not raised. The Playwright spec
// tests/e2e/open-groups/long-groups.spec.ts asserts everything else.
//
// The measured revision is built in a disposable worktree with open groups
// enabled (this script's own module substitution, never into dist/) and
// served by `vite preview`. For each browser, viewport (1440, 390 and 320
// CSS pixels wide) and group length (46, 128 and 255), on a fresh browser
// context holding the same document as the spec:
//
// - plays the whole score from the beginning at the default speed to its
//   natural end, recording every note that carried the sounding cue and
//   whether it was wholly in view in some frame while it sounded;
// - saves screenshots of representative states (Chromium: every state;
//   Firefox: the opening view), and of Note entry at the technical limit
//   once per viewport.
//
//   node scripts/verification/long-group-usability/play-through.mjs [<ref>]
//        [--out <dir>] [--browsers chromium,firefox]
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'long-group-usability-results' },
    browsers: { type: 'string', default: 'chromium,firefox' },
  },
});
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite'))) {
  console.error('node_modules is missing: run `npm ci` first.');
  process.exit(2);
}
const ref = positionals[0] ?? 'HEAD';
const sha = git('rev-parse', '--verify', `${ref}^{commit}`);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = await import(
  pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
);

const walk = [2, 3, 4, 6, 4, 3, 2, 1, 0, 1, 2, 4, 3, 1, 2, 3];
const viewports = [
  { width: 1440, height: 1100 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
];
const lengths = [46, 128, 255];
const storageKey = 'gregorian-chant-editor:active-document:v1';

/** The spec's document: Punctum a, group L, Punctum z, a syllable each. */
function file(length) {
  const neumes = [
    { id: 'a', notes: [{ id: 'a0', staffPosition: 2 }] },
    {
      id: 'L',
      notes: Array.from({ length }, (_, i) => ({
        id: `L${i}`,
        staffPosition: walk[i % walk.length],
      })),
    },
    { id: 'z', notes: [{ id: 'z0', staffPosition: 2 }] },
  ];
  return JSON.stringify({
    format: 'gregorian-chant-editor',
    version: 11,
    document: {
      accidentals: [],
      title: 'Long group',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 4 },
      neumes,
      syllables: neumes.map((group, index) => ({
        id: `s${index}`,
        text: ['Al', 'le', 'lu'][index],
        startsAtNeumeId: group.id,
        boundaryBefore: index === 0 ? 'word' : 'continuation',
      })),
      divisions: [],
      clefChanges: [],
    },
  });
}

function openGroups(tree) {
  const target = resolve(tree, 'src/editor/domain/open-groups.ts');
  // CN-5B-8 activated open groups and deleted this module: a revision
  // without it builds as it is. Only an earlier revision is substituted.
  if (!existsSync(target)) return null;
  let loaded = false;
  return {
    name: 'cn-5b-7-usability-open-groups',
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

/** In the page: logs the sounding note every frame, and if it was seen. */
function recordFollow() {
  const visible = (element) => {
    if (!element) return false;
    const box = element.getBoundingClientRect();
    const clip = element.closest('.score-viewport')?.getBoundingClientRect();
    const sticky = document
      .querySelector('.editor-sticky-toolbar')
      ?.getBoundingClientRect().bottom;
    return (
      box.left >= Math.max(0, clip?.left ?? 0) - 1 &&
      box.right <= Math.min(window.innerWidth, clip?.right ?? Infinity) + 1 &&
      box.top >= Math.max(sticky ?? 0, clip?.top ?? 0) - 1 &&
      box.bottom <= Math.min(window.innerHeight, clip?.bottom ?? Infinity) + 1
    );
  };
  const log = { sounded: [], seen: [], frames: 0 };
  window.followLog = log;
  const tick = () => {
    log.frames++;
    const element = document
      .querySelector('.score__note-sounding')
      ?.closest('[data-note-id]');
    const id = element?.getAttribute('data-note-id');
    if (id) {
      if (log.sounded.at(-1) !== id) log.sounded.push(id);
      if (visible(element) && !log.seen.includes(id)) log.seen.push(id);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function open(page, origin, text) {
  await page.goto(origin + '/');
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [storageKey, text],
  );
  await page.reload();
  await page.locator('[data-note-id]').first().waitFor();
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-long-group-usability-'));
const tree = join(scratch, 'tree');
let server;
const records = [];
try {
  git('worktree', 'add', '--detach', '--quiet', tree, sha);
  await symlink(nodeModules, join(tree, 'node_modules'));
  const common = {
    root: tree,
    configFile: join(tree, 'vite.config.ts'),
    logLevel: 'warn',
    plugins: [openGroups(tree)],
  };
  const outDir = join(scratch, 'application');
  await vite.build({ ...common, build: { outDir, emptyOutDir: true } });
  server = await vite.preview({
    ...common,
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const shots = join(options.out, 'screenshots');
  await mkdir(shots, { recursive: true });
  for (const name of options.browsers.split(',')) {
    const browser = await playwright[name].launch();
    try {
      for (const viewport of viewports) {
        for (const length of lengths) {
          const context = await browser.newContext({ viewport });
          try {
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', (error) => errors.push(error.message));
            const shot = (state) =>
              page.screenshot({
                path: join(
                  shots,
                  `${name}-${viewport.width}-${length}-${state}.jpg`,
                ),
                type: 'jpeg',
                quality: 85,
              });
            await open(page, origin, file(length));
            await shot('opening');
            const every = name === 'chromium';
            if (every) {
              const middle = page.locator(`[data-note-id="L${length >> 1}"]`);
              await middle.locator('.score__note-hit-target').click();
              await shot('note-selected');
              await page
                .getByRole('button', { name: 'Close note properties' })
                .click();
              await middle.focus();
              await page.keyboard.press('Shift+Enter');
              await shot('group-selected');
              await page.keyboard.press('Escape');
            }
            // The whole score, from the beginning, at the default speed.
            await page.evaluate(() => document.activeElement?.blur());
            await page.evaluate(recordFollow);
            const started = Date.now();
            await page
              .getByRole('group', { name: 'Playback', exact: true })
              .locator('.editor-playback__toggle')
              .click();
            const playback = page.getByRole('group', {
              name: 'Playback',
              exact: true,
            });
            await playback
              .and(page.locator('[data-playback-status="playing"]'))
              .waitFor();
            if (every) {
              await page.waitForFunction(
                (target) => window.followLog.sounded.length >= target,
                length >> 1,
                { timeout: 120_000 },
              );
              await shot('playing');
            }
            await playback
              .and(page.locator('[data-playback-status="idle"]'))
              .waitFor({ timeout: (length + 2) * 400 + 30_000 });
            const seconds = (Date.now() - started) / 1000;
            const log = await page.evaluate(() => window.followLog);
            const expected = [
              'a0',
              ...Array.from({ length }, (_, i) => `L${i}`),
              'z0',
            ];
            const record = {
              browser: `${name} ${browser.version()}`,
              viewport: viewport.width,
              length,
              seconds,
              frames: log.frames,
              soundedAll:
                JSON.stringify(log.sounded) === JSON.stringify(expected),
              sounded: log.sounded.length,
              outOfView: log.sounded.filter((id) => !log.seen.includes(id)),
              errors,
            };
            records.push(record);
            console.error(JSON.stringify(record));
            if (every) {
              await page
                .locator(`[data-note-id="L${length - 1}"]`)
                .and(page.getByRole('button'))
                .focus();
              await shot('last-note-focused');
            }
          } finally {
            await context.close();
          }
        }
        if (name !== 'chromium') continue;
        // Note entry at the limit, once per viewport.
        const context = await browser.newContext({ viewport });
        try {
          const page = await context.newPage();
          await open(page, origin, file(46));
          await page
            .locator('[data-note-id="a0"] .score__note-hit-target')
            .click();
          await page
            .getByRole('button', { name: 'Note entry', exact: true })
            .click();
          await page.getByRole('group', { name: 'Note entry score' }).waitFor();
          await page.evaluate(() => {
            const press = (key) =>
              document.activeElement?.dispatchEvent(
                new KeyboardEvent('keydown', { key, bubbles: true }),
              );
            for (let n = 0; n < 255; n++) {
              press('Enter');
              press(n % 2 ? 'ArrowDown' : 'ArrowUp');
            }
          });
          await page
            .getByText("This group has reached the editor's technical limit")
            .first()
            .waitFor();
          await limitShot(page, viewport.width);
        } finally {
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }
  }
  await writeFile(
    join(options.out, 'play-through.json'),
    JSON.stringify({ ref, sha, records }, null, 1),
  );
} catch (error) {
  console.error(error.stack ?? error.message);
  process.exitCode = 2;
} finally {
  await server?.close();
  try {
    git('worktree', 'remove', '--force', tree);
  } catch {
    console.error(`Could not remove ${tree}; run \`git worktree prune\`.`);
  }
  await rm(scratch, { recursive: true, force: true });
}

async function limitShot(page, width) {
  await page.screenshot({
    path: join(
      options.out,
      'screenshots',
      `chromium-${width}-note-entry-limit.jpg`,
    ),
    type: 'jpeg',
    quality: 85,
  });
}
