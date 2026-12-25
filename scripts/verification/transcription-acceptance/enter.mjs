// CN-5B-8 practical transcription acceptance, browser half (CN-5B plan,
// section 4; see scripts/verification/README.md). Not a test. In the
// optimized build of a committed revision, served by `vite preview`, it
// enters music with the Note entry tool by keyboard, as a user does: Up and
// Down choose the pitch, Enter places it, Shift+Enter starts the next group
// at each printed cut. Nothing is loaded as a fixture, except the documents
// of the decorated-figure exercise. For each exercise it records what was
// entered, a screenshot, and the saved file, reloaded and compared.
//
// - corpus: the 22 CN-5A examples, entered with their printed cuts;
// - the eight exercises of the plan's section 4 table, including BD-1
//   entered uncut, then split at its printed cuts with S, and merged back
//   with J;
// - decorated figures: every bundled example, drawn by this build and by a
//   baseline revision (default master), compared pixel for pixel; and the
//   refused extension of a quilismatic Podatus and of a liquescent Podatus.
//
//   node scripts/verification/transcription-acceptance/enter.mjs [<ref>]
//        [--baseline <ref>] [--out <dir>] [--browser chromium|firefox]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'transcription-acceptance-results' },
    baseline: { type: 'string', default: 'master' },
    browser: { type: 'string', default: 'chromium' },
  },
});
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const root = git('rev-parse', '--show-toplevel');
const nodeModules = join(root, 'node_modules');
if (!existsSync(join(nodeModules, '.bin', 'vite'))) {
  console.error('node_modules is missing: run `npm ci` first.');
  process.exit(2);
}
const sha = git(
  'rev-parse',
  '--verify',
  `${positionals[0] ?? 'HEAD'}^{commit}`,
);
const baselineSha = git(
  'rev-parse',
  '--verify',
  `${options.baseline}^{commit}`,
);
const vite = await import(
  pathToFileURL(join(nodeModules, 'vite', 'dist', 'node', 'index.js')).href
);
const playwright = await import(
  pathToFileURL(join(nodeModules, 'playwright', 'index.mjs')).href
);

const storageKey = 'gregorian-chant-editor:active-document:v1';
const letters = 'abcdefghijklm';
const pitchOf = (letter) => letters.indexOf(letter) - 3;
const letterOf = (position) => letters[position + 3] ?? `(${position})`;

/**
 * The CN-5A corpus as the structural half parsed it (acceptance.sheets.ts
 * writes it): each example's elements between printed cuts, as staff
 * positions. Run the structural half first.
 */
const entryFile = join(
  root,
  'docs/verification/cn-5b-8-activation/transcription/corpus-entry.generated.json',
);
if (!existsSync(entryFile)) {
  console.error(
    'Run the structural half first: npx vitest run --config scripts/verification/transcription-acceptance/vitest.config.ts',
  );
  process.exit(2);
}
const corpus = JSON.parse(readFileSync(entryFile, 'utf8'));
const example = (id) => corpus.find((entry) => entry.id === id);

/** A plain contour, as letters, as one element. */
const contour = (letters) => [[...letters].map(pitchOf)];
const lettersOf = (elements) =>
  elements.map((pitches) => pitches.map(letterOf).join('')).join(' / ');

const emptyDocument = JSON.stringify({
  format: 'gregorian-chant-editor',
  version: 11,
  document: {
    title: 'Transcription acceptance',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 4 },
    neumes: [],
    syllables: [],
    divisions: [],
    clefChanges: [],
    accidentals: [],
  },
});

async function build(ref, scratch, name) {
  const tree = join(scratch, `${name}-tree`);
  git('worktree', 'add', '--detach', '--quiet', tree, ref);
  await symlink(nodeModules, join(tree, 'node_modules'));
  const common = {
    root: tree,
    configFile: join(tree, 'vite.config.ts'),
    logLevel: 'warn',
  };
  const outDir = join(scratch, `${name}-dist`);
  await vite.build({ ...common, build: { outDir, emptyOutDir: true } });
  const server = await vite.preview({
    ...common,
    build: { outDir },
    preview: { host: '127.0.0.1', port: 0, open: false },
  });
  return {
    tree,
    server,
    origin: `http://127.0.0.1:${server.httpServer.address().port}`,
  };
}

const cached = (page) =>
  page.evaluate((key) => localStorage.getItem(key), storageKey);
const cachedGroups = async (page) => {
  const text = await cached(page);
  return text ? JSON.parse(text).document.neumes : [];
};

async function open(page, origin, text) {
  await page.goto(origin + '/');
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [storageKey, text],
  );
  await page.reload();
  await page.getByRole('region', { name: 'Document' }).waitFor();
}

/** Waits until the autosaved groups satisfy `test`. */
async function until(page, test, what) {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const groups = await cachedGroups(page);
    if (test(groups)) return groups;
    if (Date.now() > deadline)
      throw new Error(
        `${what}: saved ${JSON.stringify(groups.map((g) => g.notes.map((n) => n.staffPosition)))}`,
      );
    await page.waitForTimeout(50);
  }
}

/** Selects a note by its hit target, as a user's click, and focuses it. */
async function selectNote(page, id) {
  const note = page.locator(`[data-note-id="${id}"]`).first();
  await note.scrollIntoViewIfNeeded();
  await note.locator('.score__note-hit-target').first().click();
  return note;
}

const positionsOf = (groups) =>
  groups.map((group) => group.notes.map((note) => note.staffPosition));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Enters `elements` (each a list of staff positions) after the document's
 * groups with Note entry, one keyboard step at a time, and checks the saved
 * document after every note. The first pitch of an empty score is the
 * tool's own; it is read, undone and re-entered at the wanted pitch.
 */
async function enter(page, elements) {
  await page.getByRole('button', { name: 'Note entry', exact: true }).click();
  await page.getByRole('group', { name: 'Note entry score' }).waitFor();
  const before = positionsOf(await cachedGroups(page));
  let current = null;
  const expected = [...before];
  for (const [e, pitches] of elements.entries()) {
    for (const [n, target] of pitches.entries()) {
      const start = n === 0 && (e > 0 || before.length > 0);
      if (current === null) {
        // Find the tool's starting pitch once.
        await page.keyboard.press('Enter');
        const groups = await until(
          page,
          (g) => g.length === expected.length + 1,
          'first note',
        );
        current = groups.at(-1).notes[0].staffPosition;
        await page.getByRole('button', { name: 'Undo last edit' }).click();
        await page.getByRole('group', { name: 'Note entry score' }).focus();
        await until(page, (g) => g.length === expected.length, 'undo');
      }
      for (; current < target; current++) await page.keyboard.press('ArrowUp');
      for (; current > target; current--)
        await page.keyboard.press('ArrowDown');
      await page.keyboard.press(start ? 'Shift+Enter' : 'Enter');
      if (n === 0) expected.push([target]);
      else expected.at(-1).push(target);
      await until(
        page,
        (g) => same(positionsOf(g), expected),
        `entering ${letterOf(target)}`,
      );
    }
  }
  await page.keyboard.press('Escape');
  return expected;
}

/** Saves the file, reloads, and checks the reloaded document equals it. */
async function saveAndReload(page, origin, out, name) {
  const saved = await cached(page);
  await writeFile(join(out, 'saved', `${name}.chant.json`), `${saved}\n`);
  await page.goto(origin + '/');
  await page.getByRole('region', { name: 'Document' }).waitFor();
  const reloaded = await cached(page);
  const drawn = await page.locator('[data-neume-id]').count();
  const groups = JSON.parse(saved).document.neumes;
  return {
    version: JSON.parse(saved).version,
    kindless: groups.every((group) => !('kind' in group)),
    reloadedEqual: reloaded === saved,
    drawnGroups: drawn,
    savedGroups: groups.length,
  };
}

async function shot(page, out, name) {
  const path = join('screenshots', `${name}.png`);
  await page
    .locator('.score-viewport')
    .first()
    .screenshot({
      path: join(out, path),
    });
  return path;
}

/** One exercise: enter, screenshot, save, reload. */
async function exercise(context, origin, out, name, elements, extra) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await open(page, origin, emptyDocument);
    // Note entry's keyboard reaches staff positions -1 to 7 (TX-1,
    // boundedPitch). An example beyond it is entered transposed by the
    // smallest shift that fits, which keeps its contour; the record says so.
    const all = elements.flat();
    const shift =
      Math.max(...all) > 7
        ? 7 - Math.max(...all)
        : Math.min(...all) < -1
          ? -1 - Math.min(...all)
          : 0;
    const shifted = elements.map((pitches) => pitches.map((p) => p + shift));
    const entered = await enter(page, shifted);
    const record = { name, entered: lettersOf(entered) };
    if (shift) record.transposed = shift;
    if (extra) Object.assign(record, await extra(page));
    record.screenshot = await shot(page, out, name);
    Object.assign(record, await saveAndReload(page, origin, out, name));
    record.pass =
      record.reloadedEqual &&
      record.kindless &&
      record.version === 11 &&
      record.drawnGroups === record.savedGroups &&
      errors.length === 0 &&
      record.extraPass !== false;
    record.errors = errors;
    return record;
  } catch (error) {
    return { name, pass: false, error: String(error), errors };
  } finally {
    await page.close();
  }
}

/** BD-1 entered uncut, split at its printed cuts with S, then merged. */
function splitAndMerge(printed) {
  return async (page) => {
    const groups = await cachedGroups(page);
    const ids = groups[0].notes.map((note) => note.id);
    const groupId = groups[0].id;
    const cuts = [];
    let at = 0;
    for (const pitches of printed.slice(0, -1))
      cuts.push((at += pitches.length));
    // Split from the right, so each cut leaves the earlier notes in place.
    for (const cut of [...cuts].reverse()) {
      const note = await selectNote(page, ids[cut]);
      await note.press('s');
      await until(
        page,
        (g) => g.length === groups.length + cuts.length - cuts.indexOf(cut),
        `split before note ${cut + 1}`,
      );
    }
    const split = await cachedGroups(page);
    const splitMatches = same(positionsOf(split), printed);
    const keptLeftId = split[0].id === groupId;
    const sameNotes = same(
      split.flatMap((g) => g.notes.map((n) => n.id)),
      ids,
    );
    // Merge the first two printed elements back with J.
    const second = await selectNote(page, ids[cuts[0]]);
    await second.press('j');
    const merged = await until(
      page,
      (g) => g.length === split.length - 1,
      'merge',
    );
    const mergeRestores =
      same(positionsOf(merged)[0], [...printed[0], ...printed[1]]) &&
      merged[0].id === groupId;
    return {
      split: lettersOf(positionsOf(split)),
      splitMatches,
      keptLeftId,
      sameNotes,
      mergeRestores,
      extraPass: splitMatches && keptLeftId && sameNotes && mergeRestores,
    };
  };
}

/** A decorated group, then Note entry on its last note: refused, unchanged. */
async function refusedExtension(context, origin, out, name, group) {
  const page = await context.newPage();
  try {
    const text = JSON.stringify({
      ...JSON.parse(emptyDocument),
      document: { ...JSON.parse(emptyDocument).document, neumes: [group] },
    });
    await open(page, origin, text);
    const before = await cached(page);
    // Extending a group is insertion after its last note, from the Group
    // row (Note entry from a selection appends a new group instead).
    await selectNote(page, group.notes.at(-1).id);
    const insert = page
      .getByRole('group', { name: 'Selected note properties' })
      .getByRole('button', { name: 'Insert note after' });
    await insert.waitFor();
    const disabled = (await insert.getAttribute('aria-disabled')) === 'true';
    let reason = '';
    if (disabled) {
      reason = (
        await insert.evaluate((button) => {
          const ids = (button.getAttribute('aria-describedby') ?? '').split(
            ' ',
          );
          return ids
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ');
        })
      ).trim();
    } else {
      await insert.click();
      await page.getByRole('group', { name: 'Note entry score' }).waitFor();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      reason = (
        await page.locator('.note-entry-feedback').first().innerText()
      ).trim();
    }
    const screenshot = await shot(page, out, name);
    const unchanged = (await cached(page)) === before;
    return {
      name,
      route: disabled
        ? 'Insert note after, disabled'
        : 'Insert note after, then Enter',
      screenshot,
      reason,
      unchanged,
      pass: unchanged && reason.length > 0,
    };
  } finally {
    await page.close();
  }
}

/** Every bundled example drawn by two builds: identical pixels? */
async function bundledComparison(browser, candidate, baseline, out) {
  const directory = join(root, 'src/editor/examples');
  const rows = [];
  for (const file of readdirSync(directory)
    .filter((f) => f.endsWith('.chant.json'))
    .sort()) {
    const text = readFileSync(join(directory, file), 'utf8');
    const images = [];
    for (const build of [candidate, baseline]) {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 1100 },
      });
      const page = await context.newPage();
      await open(page, build.origin, text);
      await page.locator('[data-note-id]').first().waitFor();
      images.push(await page.locator('.score-viewport').first().screenshot());
      await context.close();
    }
    const name = `bundled-${file.replace('.chant.json', '')}`;
    await writeFile(join(out, 'screenshots', `${name}.png`), images[0]);
    rows.push({
      name,
      identicalToBaseline: Buffer.compare(images[0], images[1]) === 0,
      screenshot: join('screenshots', `${name}.png`),
    });
  }
  return rows;
}

const scratch = await mkdtemp(join(tmpdir(), 'chant-transcription-'));
const servers = [];
let browser;
try {
  const candidate = await build(sha, scratch, 'candidate');
  servers.push(candidate);
  const baseline = await build(baselineSha, scratch, 'baseline');
  servers.push(baseline);
  await mkdir(join(options.out, 'screenshots'), { recursive: true });
  await mkdir(join(options.out, 'saved'), { recursive: true });
  browser = await playwright[options.browser].launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
  });
  const run = (name, elements, extra) =>
    exercise(context, candidate.origin, options.out, name, elements, extra);
  const results = [];
  for (const { id, elements } of corpus) {
    results.push(await run(`corpus-${id}`, elements));
    console.error(`${id}: ${results.at(-1).pass ? 'pass' : 'FAIL'}`);
  }
  const uncut = (...ids) => [ids.flatMap((id) => example(id).elements.flat())];
  // Every four- and five-note contour that is no named figure: each
  // direction pattern (up, down, unison) by steps of one from f, less the
  // ten patterns of the named figures (CN-5B plan, section 4: "sampled";
  // here, all 98).
  const named = new Set([
    'uuu',
    'ddd',
    'udu',
    'dud',
    'uud',
    'ddu',
    'udd',
    'uuuu',
    'dddd',
    'uddd',
  ]);
  const patterns = (length) =>
    length === 0
      ? ['']
      : patterns(length - 1).flatMap((p) => ['u', 'd', '='].map((x) => p + x));
  const shortContours = [...patterns(3), ...patterns(4)]
    .filter((pattern) => !named.has(pattern))
    .map((pattern) => {
      let pitch = pitchOf('f');
      return [
        pitch,
        ...[...pattern].map(
          (x) => (pitch += x === 'u' ? 1 : x === 'd' ? -1 : 0),
        ),
      ];
    });
  const plan = [
    ['continuous-VA-1', uncut('VA-1')],
    ['continuous-ten-notes', contour('cdefgfedcd')],
    ...shortContours.map((pitches) => [
      `short-contour-${pitches.map(letterOf).join('')}`,
      [pitches],
    ]),
    ['repeated-PN-8', uncut('PN-8')],
    ['repeated-PN-11', uncut('PN-11')],
    ['repeated-torculus-then-unison', contour('dfee')],
    ['alternating-VA-6', uncut('VA-6')],
    ['alternating-PN-7', uncut('PN-7')],
    ['alternating-six-note-zigzag', contour('dfdfdf')],
    ['extended-seven-note-ascent', contour('cdefghi')],
    ['extended-seven-note-descent', contour('ihgfedc')],
    ['extended-VA-4', uncut('VA-4')],
    ['extended-PN-12', uncut('PN-12')],
    ['long-BD-1-uncut', uncut('BD-1')],
    ['long-PN-jubilus-uncut', uncut('PN-3', 'PN-4', 'PN-5')],
  ];
  const exercises = [];
  for (const [name, elements] of plan) {
    exercises.push(await run(name, elements));
    console.error(`${name}: ${exercises.at(-1).pass ? 'pass' : 'FAIL'}`);
  }
  // The jubilus, cut into its printed elements after uncut entry: entered
  // uncut, then split at each printed cut, as BD-1 below.
  for (const [name, ids] of [
    ['boundaries-BD-1-uncut-split-merge', ['BD-1']],
    ['long-PN-jubilus-uncut-then-cut', ['PN-3', 'PN-4', 'PN-5']],
  ]) {
    const printed = ids.flatMap((id) => example(id).elements);
    exercises.push(
      await exercise(
        context,
        candidate.origin,
        options.out,
        name,
        [printed.flat()],
        splitAndMerge(printed),
      ),
    );
    console.error(`${name}: ${exercises.at(-1).pass ? 'pass' : 'FAIL'}`);
  }
  const note = (id, staffPosition, extra = {}) => ({
    id,
    staffPosition,
    ...extra,
  });
  const decorated = [
    await refusedExtension(
      context,
      candidate.origin,
      options.out,
      'decorated-quilismatic-podatus',
      {
        id: 'q',
        notes: [note('q0', 1, { form: 'quilisma' }), note('q1', 2)],
      },
    ),
    await refusedExtension(
      context,
      candidate.origin,
      options.out,
      'decorated-liquescent-podatus',
      {
        id: 'l',
        notes: [note('l0', 1), note('l1', 3)],
        liquescence: 'diminutive',
      },
    ),
  ];
  const bundled = await bundledComparison(
    browser,
    candidate,
    baseline,
    options.out,
  );
  const result = {
    revision: sha,
    baseline: baselineSha,
    browser: options.browser,
    version: browser.version(),
    corpus: results,
    exercises,
    decorated,
    bundled,
  };
  await writeFile(
    join(options.out, 'results.json'),
    `${JSON.stringify(result, null, 2)}\n`,
  );
  const all = [...results, ...exercises, ...decorated];
  console.error(
    `${all.filter((r) => r.pass).length}/${all.length} passed; bundled identical: ${bundled.filter((r) => r.identicalToBaseline).length}/${bundled.length}`,
  );
} finally {
  await browser?.close();
  for (const { server, tree } of servers) {
    await server.close();
    git('worktree', 'remove', '--force', tree);
  }
  await rm(scratch, { recursive: true, force: true });
}
