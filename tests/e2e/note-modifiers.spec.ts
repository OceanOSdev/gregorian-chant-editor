import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  clickNote,
  hydrate,
  neume,
  note,
  noteProperties,
  property,
  saved,
  savedDocument,
  type SavedFile,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  exportThroughDownload,
  importAlert,
  importThroughFileInput,
  openWithCache,
  recoveryAction,
  redo,
  saveStatus,
  undo,
} from './helpers/preview-document.ts';
import {
  expectUnmoved,
  pageIsContained,
  scorePlacement,
  selectedNoteId,
} from './helpers/score.ts';
import { comparableFile } from './helpers/saved-figures.ts';

// M2.12A: the Stage 8A note-modifiers driver
// (docs/verification/note-modifiers/browser-check.mjs, retired in M2.12A),
// ported to Playwright,
// with the issue #123 regression below kept as it was. Contracts: ADR 0018
// (conventional mora patterns), docs/editor-interactions.md ("Selected note
// modifiers (Stage 8A)", "Consolidated nearby note properties"),
// docs/engraving-metrics.md ("Rhythmic signs (Stage 8A)") and
// docs/persistence.md. Crosswalk: docs/verification/note-modifiers/README.md.
test.use({ baseURL: previewOrigin });

const casesUrl = new URL(
  '../../docs/verification/note-modifiers/conventional/editor-cases.chant.json',
  import.meta.url,
);
const retained = (path: string) =>
  readFile(
    new URL(`../../docs/verification/note-modifiers/${path}`, import.meta.url),
    'utf8',
  );

// All seven kinds, one neume each, note IDs `note-${neume}-${index}`, in the
// retained baseline's clef (C on line 3) at native version 8.
const kinds: [string, number[]][] = [
  ['punctum', [2]],
  ['podatus', [1, 3]],
  ['clivis', [4, 2]],
  ['scandicus', [1, 2, 3]],
  ['torculus', [1, 3, 2]],
  ['climacus', [4, 3, 2]],
  ['porrectus', [4, 1, 3]],
];
const specimen = {
  format: 'gregorian-chant-editor',
  version: 8,
  document: {
    title: 'Rhythmic signs — all seven neumes',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    accidentals: [],
    syllables: [],
    divisions: [],
    clefChanges: [],
    neumes: kinds.map(([kind, pitches], i) => ({
      id: `n${i}`,
      kind,
      notes: pitches.map((staffPosition, j) => ({
        id: `note-${i}-${j}`,
        staffPosition,
      })),
    })),
  },
};
// Every neume's final note carries a mora and a horizontal episema.
const ordinary = structuredClone(specimen);
ordinary.document.neumes.forEach((n) =>
  Object.assign(n.notes[n.notes.length - 1], { mora: 1, episema: true }),
);

// ADR 0018's scope choices and the notes each marks.
const scopes = (count: number): [string, string, number[]][] =>
  count === 1
    ? [
        ['none', 'None', []],
        ['sole', 'Sole note', [0]],
      ]
    : count === 2
      ? [
          ['none', 'None', []],
          ['first', 'First note', [0]],
          ['second', 'Second note', [1]],
          ['both', 'Both notes', [0, 1]],
        ]
      : [
          ['none', 'None', []],
          ['final', 'Final note', [2]],
          ['final-two', 'Final two notes', [1, 2]],
        ];

// Native keyboard selection: focus the note (setup) and press Enter. Compound
// pointer targets overlap their neighbours' padding.
async function selectByKeyboard(page: Page, id: string) {
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

async function closeProperties(page: Page) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
}

// Import a valid file, accept the replacement confirmation, and wait until
// the expected document is saved.
async function importAccepted(page: Page, text: string, expected: unknown) {
  await answerNextConfirm(page, true, () => importThroughFileInput(page, text));
  await expect.poll(() => savedDocument(page)).toEqual(expected);
}

// A native click on bare score background (no note, lyric or control under
// it) clears the selection.
async function clickScoreBackground(page: Page) {
  await closeProperties(page);
  await page.locator('svg.score').scrollIntoViewIfNeeded();
  const point = await page.locator('svg.score').evaluate((svg) => {
    const r = svg.getBoundingClientRect();
    for (
      let y = Math.max(8, r.top + 8);
      y < Math.min(window.innerHeight - 8, r.bottom - 8);
      y += 20
    )
      if (document.elementFromPoint(r.left + 8, y) === svg)
        return { x: r.left + 8, y };
    return null;
  });
  expect(point, 'a bare score point is visible').not.toBeNull();
  if (point) await page.mouse.click(point.x, point.y);
  await expect.poll(() => selectedNoteId(page)).toBeNull();
}

// Every painted ink box, signs included, lies inside the score's viewBox.
const inkInsideViewBox = (page: Page) =>
  page.locator('svg.score').evaluate((svg) => {
    const v = (svg as SVGSVGElement).viewBox.baseVal;
    return [...svg.querySelectorAll<SVGGraphicsElement>('.score__ink')].every(
      (e) => {
        const b = e.getBBox();
        return (
          b.x >= v.x - 0.1 &&
          b.y >= v.y - 0.1 &&
          b.x + b.width <= v.x + v.width + 0.1 &&
          b.y + b.height <= v.y + v.height + 0.1
        );
      },
    );
  });

const markedNotes = (file: SavedFile, neumeIndex: number) =>
  file.document.neumes[neumeIndex].notes.flatMap((n, i) => (n.mora ? [i] : []));

test.describe('historical documents', () => {
  for (const path of [
    'baseline-v1.chant.json',
    'baseline-events-v1.chant.json',
  ])
    test(`${path}: loading writes nothing; a native note click and Sole note write version 10 keeping every value; refresh restores; importing the file preserves it`, async ({
      page,
    }) => {
      const source = await retained(path);
      const baseline = JSON.parse(source);
      await openWithCache(page, source);
      await expect(page.locator('svg.score > title')).toHaveText(
        baseline.document.title,
      );
      expect(await cachedText(page), 'loading writes nothing').toBe(source);

      await clickNote(page, 'note-punctum-1');
      await expect(property(page, 'Mora scope')).toHaveValue('none');
      await property(page, 'Mora scope').selectOption('sole');
      const expected = structuredClone(baseline.document);
      expected.accidentals = [];
      expected.neumes[0].notes[0].mora = 1;
      await expect
        .poll(() => saved(page))
        .toEqual({ format: baseline.format, version: 11, document: expected });

      await page.reload();
      await expect(note(page, 'note-punctum-1')).toHaveAttribute(
        'aria-label',
        /Punctum mora/,
      );
      await importAccepted(page, source, {
        ...baseline.document,
        accidentals: [],
      });
      expect(await saved(page)).toEqual({
        ...baseline,
        version: 11,
        document: { ...baseline.document, accidentals: [] },
      });
    });
});

for (const width of [1440, 320])
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('selecting and deselecting every constituent of all seven kinds never moves the score, saves nothing and records no history', async ({
      page,
    }) => {
      const text = await hydrate(page, specimen);
      await expect(property(page, 'Mora scope')).toHaveCount(0);
      const before = await scorePlacement(page);

      await clickNote(page, 'note-0-0');
      expectUnmoved(await scorePlacement(page), before, 'pointer selection');
      await expect(property(page, 'Mora scope')).toBeEnabled();
      for (const [i, [, pitches]] of kinds.entries())
        for (let j = 0; j < pitches.length; j++) {
          await selectByKeyboard(page, `note-${i}-${j}`);
          expectUnmoved(
            await scorePlacement(page),
            before,
            `switch to note-${i}-${j}`,
          );
        }
      await clickScoreBackground(page);
      expectUnmoved(await scorePlacement(page), before, 'pointer deselection');

      await selectByKeyboard(page, 'note-1-0');
      await page.keyboard.press('Escape');
      await expect.poll(() => selectedNoteId(page)).toBeNull();
      expectUnmoved(await scorePlacement(page), before, 'Escape deselection');

      expect(await cachedText(page), 'selection saves nothing').toBe(text);
      await expect(undo(page)).toBeDisabled();
      expect(await pageIsContained(page)).toBe(true);
    });

    test('a Final two notes edit is one atomic Undo/Redo step, and the pair is announced on both notes', async ({
      page,
    }) => {
      // The Porrectus starts with a final mora, so None is a saved edit.
      await hydrate(page, ordinary);
      await selectByKeyboard(page, 'note-6-0');
      await property(page, 'Mora scope').selectOption('none');
      await expect
        .poll(async () => markedNotes(await saved(page), 6))
        .toEqual([]);
      const beforePair = await cachedText(page);
      await property(page, 'Mora scope').selectOption('final-two');
      await expect
        .poll(async () => markedNotes(await saved(page), 6))
        .toEqual([1, 2]);
      const afterPair = await cachedText(page);
      for (const id of ['note-6-1', 'note-6-2'])
        await expect(note(page, id)).toHaveAttribute(
          'aria-label',
          /part of auctum duplex affecting final two notes/,
        );
      await closeProperties(page);
      await undo(page).click();
      await expect.poll(() => cachedText(page)).toBe(beforePair);
      await redo(page).click();
      await expect.poll(() => cachedText(page)).toBe(afterPair);
    });

    test('mixed divisions, a clef change and continuation lyrics wrap the signed neumes onto several systems inside the viewBox and the page', async ({
      page,
    }) => {
      // Five copies of the seven kinds, each final note signed.
      const wide = structuredClone(ordinary);
      wide.document.title = 'Signed neumes across systems';
      wide.document.neumes = Array.from({ length: 5 }, (_, k) =>
        ordinary.document.neumes.map((n, i) => ({
          ...n,
          id: `wide-${k}-${i}`,
          notes: n.notes.map((x, j) => ({
            ...x,
            id: `wide-note-${k}-${i}-${j}`,
          })),
        })),
      ).flat();
      Object.assign(wide.document, {
        syllables: wide.document.neumes.map((n, i) => ({
          id: `s${i}`,
          text: i % 2 ? 'le' : 'Al',
          startsAtNeumeId: n.id,
          boundaryBefore: i === 0 ? 'word' : 'continuation',
        })),
        divisions: [{ id: 'bar', kind: 'minor', beforeNeumeId: 'wide-1-0' }],
        clefChanges: [
          {
            id: 'clef',
            clef: { type: 'f', staffLine: 2 },
            beforeNeumeId: 'wide-2-0',
            beforeDivisionId: null,
          },
        ],
      });
      await hydrate(page, wide);
      expect(await page.locator('[data-system-index]').count()).toBeGreaterThan(
        1,
      );
      expect(await pageIsContained(page)).toBe(true);
      expect(await inkInsideViewBox(page)).toBe(true);
      await selectByKeyboard(page, 'wide-note-0-1-0');
      expect(await pageIsContained(page)).toBe(true);
    });

    test('the retained conventional cases, also one step higher, import as version 10 and paint inside the viewBox and the page', async ({
      page,
    }) => {
      const comparison = JSON.parse(await readFile(casesUrl, 'utf8'));
      await hydrate(page, specimen);
      for (const offset of [0, 1]) {
        const fixture = structuredClone(comparison);
        fixture.document.title = `Conventional cases +${offset}`;
        fixture.document.neumes.forEach(
          (n: { notes: { staffPosition: number }[] }) =>
            n.notes.forEach((x) => (x.staffPosition += offset)),
        );
        await importAccepted(page, JSON.stringify(fixture), {
          ...fixture.document,
          accidentals: [],
        });
        expect(await saved(page)).toEqual({
          ...fixture,
          version: 11,
          document: { ...fixture.document, accidentals: [] },
        });
        expect(await pageIsContained(page), `offset ${offset}`).toBe(true);
        expect(await inkInsideViewBox(page), `offset ${offset}`).toBe(true);
      }
    });
  });

test('every constituent of all seven kinds offers its documented mora scopes, each saves its marked notes, and Horizontal episema saves independently with focus kept', async ({
  page,
}) => {
  test.slow(); // about seventy native select changes
  await hydrate(page, specimen);
  for (const [i, [kind, pitches]] of kinds.entries())
    for (let j = 0; j < pitches.length; j++) {
      const id = `note-${i}-${j}`;
      await selectByKeyboard(page, id);
      const choices = scopes(pitches.length);
      await expect(
        property(page, 'Mora scope').locator('option'),
        `${kind} ${id}`,
      ).toHaveText(choices.map(([, label]) => label));
      for (const [value, , marks] of choices) {
        await property(page, 'Mora scope').selectOption(value);
        await expect
          .poll(async () => markedNotes(await saved(page), i), `${id} ${value}`)
          .toEqual(marks);
      }
      // Focus the select (as Tab would), then change it.
      await property(page, 'Horizontal episema').focus();
      await property(page, 'Horizontal episema').selectOption('on');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[i].notes[j])
        .toMatchObject({ episema: true });
      await expect(property(page, 'Horizontal episema')).toBeFocused();
    }
});

test('signs survive refresh, single-note Undo/Redo and pitch movement; Tab and Shift+Tab traverse the note properties; Export and import keep every mark', async ({
  page,
}) => {
  // Final notes signed, plus the Porrectus final-two pair.
  const marked = structuredClone(ordinary);
  marked.document.title = 'Rhythmic signs — final pair';
  Object.assign(marked.document.neumes[6].notes[1], { mora: 1 });
  await hydrate(page, marked);

  // Single-note Undo/Redo.
  await selectByKeyboard(page, 'note-0-0');
  await property(page, 'Mora scope').selectOption('none');
  await property(page, 'Mora scope').selectOption('sole');
  await expect
    .poll(async () => (await savedDocument(page)).neumes[0].notes[0].mora)
    .toBe(1);
  const single = await cachedText(page);
  await closeProperties(page);
  await undo(page).click();
  await expect
    .poll(async () => (await savedDocument(page)).neumes[0].notes[0].mora)
    .toBeUndefined();
  await redo(page).click();
  await expect.poll(() => cachedText(page)).toBe(single);

  // A native pitch arrow moves the note and keeps both marks.
  await note(page, 'note-0-0').focus();
  await page.keyboard.press('ArrowUp');
  await expect
    .poll(async () => (await savedDocument(page)).neumes[0].notes[0])
    .toEqual({ id: 'note-0-0', staffPosition: 3, mora: 1, episema: true });

  // An immediate refresh restores exactly what was saved.
  const moved = await cachedText(page);
  await page.reload();
  await expect(note(page, 'note-0-0')).toHaveAttribute(
    'aria-label',
    /Punctum mora\. Horizontal episema/,
  );
  expect(await cachedText(page), 'refresh writes nothing').toBe(moved);

  // Tab from the selected Porrectus note reaches its first enabled field
  // (Form is disabled there), then Horizontal episema; Shift+Tab from the
  // first field returns to the note.
  await selectByKeyboard(page, 'note-6-0');
  await page.keyboard.press('Tab');
  await expect(property(page, 'Mora scope')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(property(page, 'Horizontal episema')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(note(page, 'note-6-0')).toBeFocused();

  // A real download, then importing it, keeps the complete semantics.
  await closeProperties(page);
  const current = await saved(page);
  const exported = await exportThroughDownload(page);
  expect(comparableFile(JSON.parse(exported.text))).toEqual(current);
  await importAccepted(page, exported.text, current.document);
  expect(await saved(page)).toEqual(comparableFile(JSON.parse(exported.text)));
});

// docs/engraving-metrics.md, "Rhythmic signs (Stage 8A)": mora dots have
// diameter 4; a single starts 5 units beyond the head cell, in the note's
// space or, for a line note, the space above; a pair shares one column 3
// units past the complete glyph. Horizontal episemata are 12 × 2 rules
// centred on the note, preferring 16 units above it.
test('mora dots and horizontal episemata paint at their documented sizes and places', async ({
  page,
}) => {
  const file = {
    ...specimen,
    document: {
      ...specimen.document,
      title: 'Sign geometry',
      neumes: [
        neume('punctum', 'space', [3], { 0: { mora: 1, episema: true } }),
        neume('punctum', 'line', [2], { 0: { mora: 1, episema: true } }),
        neume('podatus', 'pair', [1, 3], { 0: { mora: 1 }, 1: { mora: 1 } }),
      ],
    },
  };
  await hydrate(page, file);
  const geometry = await page.locator('svg.score').evaluate((svg) => {
    const bottom = Math.max(
      ...[...svg.querySelectorAll('.score__staff-line')]
        .slice(0, 4)
        .map((l) => Number(l.getAttribute('y1'))),
    );
    const box = (e: Element) => {
      const b = (e as SVGGraphicsElement).getBBox();
      return { x: b.x, y: b.y, width: b.width, height: b.height };
    };
    const ink = (id: string) => {
      const group = svg.querySelector(`[data-neume-id="${id}"] .score__ink`);
      if (!group) throw Error(`No ink for ${id}`);
      return {
        glyph: box(group.querySelector('path') ?? group),
        dots: [...group.querySelectorAll('rect[rx="2"]')].map(box),
        rules: [...group.querySelectorAll('rect[rx="0"]')].map(box),
      };
    };
    return {
      bottom,
      space: ink('space'),
      line: ink('line'),
      pair: ink('pair'),
    };
  });
  const anchor = (position: number) => geometry.bottom - position * 12;
  const dot = { width: 4, height: 4 };

  // Space note (position 3): its own row. Line note (position 2): the space
  // above.
  for (const [name, position, row] of [
    ['space', 3, anchor(3)],
    ['line', 2, anchor(2) - 12],
  ] as const) {
    const { glyph, dots, rules } = geometry[name];
    expect(dots, name).toEqual([
      { ...dot, x: glyph.x + glyph.width + 5, y: row - 2 },
    ]);
    expect(rules, name).toEqual([
      { x: glyph.x, y: anchor(position) - 16, width: 12, height: 2 },
    ]);
    expect(glyph.width, `${name} head cell`).toBe(12);
  }
  const { glyph, dots } = geometry.pair;
  expect(dots).toHaveLength(2);
  expect(
    dots
      .map((d) => ({ x: d.x, centre: d.y + 2, ...dot }))
      .sort((a, b) => a.centre - b.centre),
  ).toEqual(
    [anchor(3), anchor(1)].map((centre) => ({
      ...dot,
      x: glyph.x + glyph.width + 3,
      centre,
    })),
  );
});

test.describe('incompatible and invalid sources', () => {
  test('an incompatible draft-version-2 file is not imported, and its original bytes download', async ({
    page,
  }) => {
    const text = await hydrate(page, specimen);
    const incompatible = JSON.parse(await readFile(casesUrl, 'utf8'));
    incompatible.document.neumes[0].notes[0].mora = 2;
    const original = '\n' + JSON.stringify(incompatible, null, 3) + '\n';
    await importThroughFileInput(page, original);
    await expect(importAlert(page)).toContainText('requires resolution');
    expect(await cachedText(page)).toBe(text);
    const download = page.waitForEvent('download');
    await page
      .getByRole('region', { name: 'Document' })
      .getByRole('button', { name: 'Download original imported source' })
      .click();
    const file = await download;
    expect(await readFile(await file.path(), 'utf8')).toBe(original);
  });

  for (const [name, change] of [
    ['a future version', { version: 99 }],
    ['a foreign format', { format: 'foreign' }],
    [
      'a negative mora',
      {
        document: {
          ...ordinary.document,
          neumes: [
            {
              id: 'bad',
              kind: 'punctum',
              notes: [{ id: 'bad-note', staffPosition: 2, mora: -1 }],
            },
          ],
        },
      },
    ],
  ] as const)
    test(`a cache with ${name} is kept through a modifier edit, which reports Not saved`, async ({
      page,
    }) => {
      const text = JSON.stringify({ ...ordinary, ...change });
      await openWithCache(page, text);
      await clickNote(page, 'note-punctum-1');
      await property(page, 'Mora scope').selectOption('sole');
      await expect(saveStatus(page)).toContainText('Not saved');
      expect(await cachedText(page)).toBe(text);
    });
});

// Issue #123 (M2.4): the note-modifiers driver's intermittent null read was
// its own click on "Download original cached source" missing the button. The
// click was aimed at coordinates measured in the same frame as the editor's
// documented focus reveal, which then scrolled the page. See
// docs/verification/issue-123/README.md. The full driver migration is M2.12.
// Contracts: docs/persistence.md ("withdrawn draft recovery", "One active
// browser score") and docs/editor-interactions.md ("Focus": programmatic focus
// is revealed).
test('an incompatible cache is neither loaded nor overwritten, and its original bytes download after closing note properties', async ({
  page,
}) => {
  // The legacy scenario: a withdrawn draft-v2 value (mora 2) makes the
  // cached file incompatible; its exact bytes, including formatting, must be
  // recoverable.
  const incompatible = JSON.parse(await readFile(casesUrl, 'utf8'));
  incompatible.document.neumes[0].notes[0].mora = 2;
  const original = '\n' + JSON.stringify(incompatible, null, 3) + '\n';
  await openWithCache(page, original);
  await expect(saveStatus(page)).toContainText('requires resolution');

  // Edit the bundled example shown instead: select a note natively and change
  // its mora scope. Nothing is written over the incompatible cache.
  const note = page.locator('[data-note-id="note-punctum-1"]');
  await note.locator('.score__note-hit-target').click();
  await expect(note).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('combobox', { name: 'Mora scope' }).selectOption('sole');
  expect(await cachedText(page)).toBe(original);
  await expect(saveStatus(page)).toContainText('requires resolution');

  // Closing the panel restores focus to the note; the editor reveals it in
  // the next animation frame (the reveal that moved the legacy driver's
  // button between measurement and click).
  await page.getByRole('button', { name: 'Close note properties' }).click();
  await expect(note).toBeFocused();

  // A native click waits until the button is stable, then hits it.
  const download = page.waitForEvent('download');
  await recoveryAction(page, 'Download original cached source').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('recovered-original.chant.json');
  const path = await file.path();
  expect(await readFile(path, 'utf8')).toBe(original);

  // Export writes the current score, separately from source recovery.
  const exported = await exportThroughDownload(page);
  expect(exported.text).not.toBe(original);
  expect(await cachedText(page)).toBe(original);
});
