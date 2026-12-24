import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  clickNote,
  ghost,
  hydrate,
  note,
  noteProperties,
  primary,
  property,
  saved,
  savedDocument,
  staffPoint,
  type SavedDocument,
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
  storageKey,
  undo,
} from './helpers/preview-document.ts';
import {
  expectUnmoved,
  pageIsContained,
  scorePlacement,
} from './helpers/score.ts';
import { comparableFile } from './helpers/saved-figures.ts';

// M2.12A: the Stage 8B note-shapes driver
// (docs/verification/note-shapes/browser-check.mjs, retired in M2.12A),
// ported to Playwright.
// Contracts: ADR 0019 (authored note forms), docs/editor-interactions.md
// ("Authored forms and placement (Stage 8B)", "Consolidated nearby note
// properties", "Palette and contextual keyboard insertion"),
// docs/engraving-metrics.md ("Authored forms (Stage 8B)", "Project units")
// and docs/layout-and-rendering.md (first nominal anchor x = 150, six-unit
// first bearing). Crosswalk: docs/verification/note-shapes/README.md.
test.use({ baseURL: previewOrigin });

const retained = (path: string) =>
  readFile(
    new URL(`../../docs/verification/note-modifiers/${path}`, import.meta.url),
    'utf8',
  );

// A blank score at native version 5 in C on line 3 (staff position 0 is the
// bottom line), as the legacy driver used.
const blank = {
  format: 'gregorian-chant-editor',
  version: 5,
  document: {
    accidentals: [],
    title: 'Stage 8B',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: [] as unknown[],
    syllables: [] as unknown[],
    divisions: [],
    clefChanges: [],
  },
};

type Form = 'virga' | 'inclinatum' | 'quilisma';
// The legacy specimen: every authorable form at adjacent and wider
// intervals, plus a Climacus whose constituents offer no authored form.
const cases: [string, number[], Form | null, string][] = [
  ['punctum', [3], null, 'Square'],
  ['punctum', [3], 'virga', 'Virga'],
  ['punctum', [3], 'inclinatum', 'Upright'],
  ['podatus', [3, 4], 'quilisma', 'PesClose'],
  ['podatus', [0, 4], 'quilisma', 'PesWide'],
  ['scandicus', [2, 3, 4], 'quilisma', 'ScandClose'],
  ['scandicus', [0, 2, 4], 'quilisma', 'ScandWide'],
  ['scandicus', [0, 3, 5], 'quilisma', 'ScandBoth'],
  ['climacus', [5, 3, 1], null, 'Climacus'],
];
function specimen(withForms = true) {
  const file = structuredClone(blank);
  file.document.title = 'Authored forms — adjacent and wider intervals';
  file.document.neumes = cases.map(([kind, pitches, form], i) => ({
    id: `n${i}`,
    kind,
    notes: pitches.map((staffPosition, j) => ({
      id: `note-${i}-${j}`,
      staffPosition,
      ...(withForms && form && j === (kind === 'scandicus' ? 1 : 0)
        ? { form }
        : {}),
    })),
  }));
  file.document.syllables = cases.map((c, i) => ({
    id: `s${i}`,
    text: c[3],
    startsAtNeumeId: `n${i}`,
    boundaryBefore: 'word',
  }));
  return file;
}

// Native keyboard selection: focus the note (setup) and press Enter. Compound
// pointer targets overlap their neighbours' padding, so the legacy driver
// and this spec select constituents with the keyboard.
async function selectByKeyboard(page: Page, id: string) {
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// Note properties open beside the selected note and may cover document or
// toolbar buttons; they are closed with their own Close button first.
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

// The painted path commands of a root's ink, translated so the ink's own
// bounding box starts at (0, 0). A ghost and the committed neume must have
// the same contour up to translation (ADR 0019 item 6: shared geometry).
const localPaths = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const ink = document.querySelector(`${selector} .score__ink`);
    if (!(ink instanceof SVGGraphicsElement)) throw Error('No ink');
    const b = ink.getBBox();
    const arity: Record<string, number> = {
      M: 2,
      L: 2,
      C: 6,
      Q: 4,
      H: 1,
      V: 1,
    };
    const paths = [...ink.querySelectorAll('path')].map((path) => {
      const tokens =
        path
          .getAttribute('d')
          ?.match(/[MLCQHVZ]|[-+]?(?:\d*\.\d+|\d+)(?:e[-+]?\d+)?/gi) ?? [];
      const out: (string | number)[][] = [];
      let i = 0;
      let command = '';
      while (i < tokens.length) {
        if (/^[MLCQHVZ]$/i.test(tokens[i])) command = tokens[i++];
        if (command === 'Z') {
          out.push(['Z']);
          continue;
        }
        const count = arity[command];
        if (!count) throw Error(`Unexpected path command ${command}`);
        const values = tokens.slice(i, i + count).map(Number);
        i += count;
        out.push([
          command,
          ...values.map(
            (n, j) =>
              Number(
                (
                  n -
                  (command === 'H'
                    ? b.x
                    : command === 'V'
                      ? b.y
                      : j % 2
                        ? b.y
                        : b.x)
                ).toFixed(4),
              ) + 0, // normalizes -0
          ),
        ]);
      }
      return out;
    });
    return {
      x: b.x,
      width: Number(b.width.toFixed(4)),
      height: Number(b.height.toFixed(4)),
      paths,
    };
  }, selector);

test.describe('historical documents', () => {
  for (const [name, path] of [
    ['version-1 baseline', 'baseline-v1.chant.json'],
    ['version-2 conventional cases', 'conventional/editor-cases.chant.json'],
  ] as const)
    test(`the ${name}: loading writes nothing, the first Form edit writes version 10 with every other value kept, refresh restores it, and importing the original file restores it unchanged`, async ({
      page,
    }) => {
      const source = await retained(path);
      const original = { ...JSON.parse(source).document, accidentals: [] };
      await openWithCache(page, source);
      await expect(page.locator('svg.score > title')).toHaveText(
        original.title,
      );
      expect(await cachedText(page), 'loading writes nothing').toBe(source);

      const first = original.neumes[0];
      // Punctum offers Virga; a lower Podatus note offers Quilisma.
      const form = first.kind === 'punctum' ? 'virga' : 'quilisma';
      await clickNote(page, first.notes[0].id);
      await property(page, 'Form').selectOption(form);
      const expected = structuredClone(original);
      expected.neumes[0].notes[0].form = form;
      await expect.poll(() => saved(page)).toMatchObject({ version: 11 });
      expect((await saved(page)).document).toEqual(expected);
      await expect(note(page, first.notes[0].id)).toHaveAttribute(
        'aria-label',
        new RegExp(form === 'virga' ? 'Virga' : 'Quilisma'),
      );

      await page.reload();
      await expect(note(page, first.notes[0].id)).toBeVisible();
      expect(await savedDocument(page)).toEqual(expected);

      await importAccepted(page, source, original);
    });
});

test.describe('one-click placement and keyboard insertion', () => {
  for (const [tool, figure, kind, label] of [
    ['Virga', null, 'punctum', 'Virga'],
    ['Punctum inclinatum', null, 'punctum', 'Punctum inclinatum'],
    ['Quilisma', 'podatus', 'podatus', 'Quilisma Podatus'],
    ['Quilisma', 'scandicus', 'scandicus', 'Quilisma Scandicus'],
  ] as const)
    test(`${label}: one staff click commits the complete figure and form matching its ghost; Undo, Redo and refresh are exact; I inserts the remembered form`, async ({
      page,
    }) => {
      const form: Form =
        tool === 'Virga'
          ? 'virga'
          : tool === 'Quilisma'
            ? 'quilisma'
            : 'inclinatum';
      const shaped = kind === 'scandicus' ? 1 : 0;
      await hydrate(page, blank);
      // The figure is chosen before the click; choosing it arms Quilisma.
      if (figure)
        await page
          .getByRole('combobox', { name: 'Quilisma figure' })
          .selectOption(figure);
      await primary(page, tool).click();
      await expect(primary(page, tool)).toHaveAttribute('aria-pressed', 'true');

      // A native hover shows the shaped ghost; one press commits it.
      const point = await staffPoint(page, 3, { x: 210 });
      expect(point.onScore, 'the score is the pointer target').toBe(true);
      await page.mouse.move(point.x, point.y);
      await expect(ghost(page).first()).toBeVisible();
      const preview = await localPaths(page, '.score__placement-ghost');
      expect(preview.paths.length).toBeGreaterThan(0);
      await page.mouse.down();
      await page.mouse.up();
      await expect
        .poll(async () => (await saved(page)).document.neumes)
        .toHaveLength(1);
      const doc = await savedDocument(page);
      const [added] = doc.neumes;
      expect(added.kind).toBe(kind);
      expect(added.notes.map((n) => n.form ?? null)).toEqual(
        added.notes.map((_, i) => (i === shaped ? form : null)),
      );
      expect(doc.syllables).toEqual([]);
      // The committed contour is the ghost's, up to translation.
      const committed = await localPaths(page, `[data-neume-id="${added.id}"]`);
      expect({ ...committed, x: 0 }).toEqual({ ...preview, x: 0 });
      // The first figure's ink starts at the system's first nominal anchor
      // (x = 150) less the six-unit first bearing, Inclinatum included.
      expect(committed.x).toBe(144);
      await expect(announcement(page)).toHaveText(`${label} added.`);
      await expect(note(page, added.notes[shaped].id)).toHaveAttribute(
        'aria-label',
        new RegExp(tool === 'Quilisma' ? 'Quilisma' : tool),
      );

      await primary(page, 'Select').click();
      await undo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toEqual([]);
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(doc);
      await page.reload();
      await expect(note(page, added.notes[0].id)).toBeVisible();
      expect(await savedDocument(page)).toEqual(doc);

      // The figure resets with a new session; choose it again, arm the tool
      // with a native click, and I inserts the remembered kind and form.
      if (figure)
        await page
          .getByRole('combobox', { name: 'Quilisma figure' })
          .selectOption(figure);
      await primary(page, 'Select').click();
      await primary(page, tool).click();
      await expect(announcement(page)).toHaveText(`Placing ${label}.`);
      await page.keyboard.press('i');
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toHaveLength(2);
      const inserted = (await savedDocument(page)).neumes[1];
      expect(inserted.kind).toBe(kind);
      expect(inserted.notes[shaped].form).toBe(form);
    });
});

for (const width of [1440, 320])
  test.describe(`contextual Form editing at ${width}px`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('selecting authored and default notes never moves the score; Form changes keep mora and episema; ineligible notes disable Form', async ({
      page,
    }) => {
      // Defaults first, then the authored specimen replaces them by import.
      await hydrate(page, specimen(false));
      const fixture = specimen();
      await importAccepted(page, JSON.stringify(fixture), fixture.document);

      const geometry = () => scorePlacement(page);
      const before = await geometry();
      for (const id of [
        'note-0-0',
        'note-1-0',
        'note-2-0',
        'note-3-0',
        'note-5-1',
        'note-5-2',
        'note-8-1',
      ]) {
        await selectByKeyboard(page, id);
        expectUnmoved(await geometry(), before, `selecting ${id}`);
      }
      await page.keyboard.press('Escape');
      await closeProperties(page);
      expectUnmoved(await geometry(), before, 'deselection');
      expect(await pageIsContained(page)).toBe(true);

      // The middle of a quilismatic Scandicus offers Default or Quilisma.
      await selectByKeyboard(page, 'note-5-1');
      await expect(property(page, 'Form').locator('option')).toHaveText([
        'Default form',
        'Quilisma',
      ]);
      await property(page, 'Horizontal episema').selectOption('on');
      await property(page, 'Mora scope').selectOption('final-two');
      await property(page, 'Form').selectOption('default');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[5].notes[1])
        .toEqual({ id: 'note-5-1', staffPosition: 3, episema: true, mora: 1 });
      await property(page, 'Form').selectOption('quilisma');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[5].notes[1].form)
        .toBe('quilisma');
      const edited = await saved(page);

      // Only the documented roles are authorable.
      await selectByKeyboard(page, 'note-5-0');
      await expect(property(page, 'Form')).toBeDisabled();
      await expect(property(page, 'Form')).toHaveAccessibleDescription(
        'No alternate form for this note.',
      );
      await selectByKeyboard(page, 'note-8-1');
      await expect(property(page, 'Form')).toBeDisabled();

      // An ordinary invalid contour move ([2,3,4] terminal down) is refused
      // without suggesting the form is at fault.
      await selectByKeyboard(page, 'note-5-2');
      await page.keyboard.press('ArrowDown');
      await expect(note(page, 'note-5-2')).toBeFocused();
      expect(await savedDocument(page)).toEqual(edited.document);
      await expect(page.locator('.note-form-error')).toHaveCount(0);

      // Deleting the terminal would leave an unsupported upper-note
      // quilisma: rejected beside the controls, nothing saved.
      await page.keyboard.press('Delete');
      await expect(
        page
          .getByRole('group', { name: 'Selected note properties' })
          .getByRole('alert'),
      ).toContainText('Edit rejected');
      expect(await savedDocument(page)).toEqual(edited.document);
      await expect(undo(page)).toBeEnabled();

      // A successful insertion clears the stale feedback; Undo removes it.
      await note(page, 'note-5-2').focus();
      await page.keyboard.press('i');
      await expect
        .poll(async () => (await savedDocument(page)).neumes.length)
        .toBe(edited.document.neumes.length + 1);
      await expect(page.locator('.note-form-error')).toHaveCount(0);
      await closeProperties(page);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(edited.document);

      // Movement keeps an authored form.
      await selectByKeyboard(page, 'note-1-0');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1].notes[0])
        .toEqual({ id: 'note-1-0', staffPosition: 4, form: 'virga' });
    });
  });

test('Export writes the edited forms and marks, and importing that download restores them', async ({
  page,
}) => {
  await hydrate(page, specimen());
  await selectByKeyboard(page, 'note-5-1');
  await property(page, 'Horizontal episema').selectOption('on');
  await property(page, 'Mora scope').selectOption('final-two');
  await property(page, 'Form').selectOption('default');
  await property(page, 'Form').selectOption('quilisma');
  await expect
    .poll(async () => (await savedDocument(page)).neumes[5].notes[2].mora)
    .toBe(1);
  const edited = await saved(page);
  await closeProperties(page);
  const exported = await exportThroughDownload(page);
  expect(comparableFile(JSON.parse(exported.text))).toEqual(edited);
  await importAccepted(page, exported.text, edited.document);
});

test.describe('persistence protection', () => {
  test('imports with a future version or a form on an unsupported note are rejected and keep the cache', async ({
    page,
  }) => {
    const fixture = specimen();
    const text = await hydrate(page, fixture);
    for (const [name, invalid] of [
      ['future version', { ...fixture, version: 12 }],
      // CN-5B-6: v11 is read, and it stores no kind.
      ['v11 with stored kinds', { ...fixture, version: 11 }],
      [
        'quilisma on a Punctum',
        {
          ...fixture,
          document: {
            ...fixture.document,
            neumes: [
              {
                id: 'bad',
                kind: 'punctum',
                notes: [{ id: 'bad-note', staffPosition: 2, form: 'quilisma' }],
              },
            ],
            syllables: [],
          },
        },
      ],
    ] as const) {
      await importThroughFileInput(page, JSON.stringify(invalid));
      await expect(importAlert(page), name).toContainText('Import failed');
      expect(await cachedText(page), name).toBe(text);
      await expect(note(page, 'note-1-0'), name).toBeVisible();
    }
  });

  test('a withdrawn draft-version-2 cache is not overwritten by a Virga placement, and its original bytes stay recoverable', async ({
    page,
  }) => {
    const draft = JSON.parse(
      await retained('conventional/editor-cases.chant.json'),
    );
    draft.document.neumes[0].notes[0].mora = 2;
    const draftText = '\n' + JSON.stringify(draft, null, 3) + '\n';
    await openWithCache(page, draftText);
    await expect(saveStatus(page)).toContainText('requires resolution');
    await primary(page, 'Virga').click();
    const point = await staffPoint(page, 3, { x: 210 });
    expect(point.onScore).toBe(true);
    await page.mouse.click(point.x, point.y);
    await expect(announcement(page)).toHaveText('Virga added.');
    expect(await cachedText(page)).toBe(draftText);
    await expect(
      recoveryAction(page, 'Download original cached source'),
    ).toBeVisible();
  });

  test('a Form edit after another tab replaced the cache is not written over it', async ({
    page,
  }) => {
    await hydrate(page, specimen());
    const other = JSON.stringify(blank);
    // Controlled setup: another tab's committed write to the same key.
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
      storageKey,
      other,
    ] as const);
    await clickNote(page, 'note-1-0');
    await property(page, 'Form').selectOption('default');
    await expect(saveStatus(page)).toContainText('another tab');
    expect(await cachedText(page)).toBe(other);
  });
});

// Painted geometry against the documented metrics, hit ownership of every
// painted point, and the connected Scandicus/quilisma-pes shafts.
test('each authored form paints its documented extent; every painted point belongs to exactly one note target; both rising shafts contain ink', async ({
  page,
}) => {
  const fixture = specimen();
  await hydrate(page, fixture);
  const neumes = (fixture.document as unknown as SavedDocument).neumes.slice(
    0,
    8,
  );
  const measured = await page.evaluate((neumes) => {
    const svg = document.querySelector('svg.score');
    if (!svg) throw Error('No score');
    return neumes.map((n) => {
      const group = svg.querySelector(`[data-neume-id="${n.id}"]`);
      // The bottom line of the neume's own system.
      const bottom = Math.max(
        ...[
          ...(group
            ?.closest('[data-system-index]')
            ?.querySelectorAll('.score__staff-line') ?? []),
        ].map((l) => Number(l.getAttribute('y1'))),
      );
      const path = group?.querySelector<SVGPathElement>('.score__ink path');
      const firstTarget = group?.querySelector<SVGGraphicsElement>(
        '.score__note-hit-target',
      );
      if (!group || !path || !firstTarget) throw Error(`Missing ${n.id}`);
      const b = path.getBBox();
      const pitches = n.notes.map((x) => x.staffPosition);
      const y = (p: number) => bottom - p * 12;
      // Probes inside each rising shaft, from the documented construction.
      const shafts: boolean[] = [];
      if (n.kind === 'scandicus')
        shafts.push(
          path.isPointInFill(
            new DOMPoint(
              b.x + 11.25,
              (y(pitches[0]) - 6 + y(pitches[1]) + 7) / 2,
            ),
          ),
        );
      if (n.kind !== 'punctum') {
        const h = n.kind === 'scandicus' ? 10.5 : 0;
        const adjacent =
          pitches[pitches.length - 1] - pitches[pitches.length - 2] === 1;
        const upperBottom = y(pitches[pitches.length - 1]) + (adjacent ? 4 : 6);
        const waveTop = y(pitches[pitches.length - 2]) - 3;
        shafts.push(
          path.isPointInFill(
            new DOMPoint(b.x + h + 11.25, (upperBottom + waveTop) / 2),
          ),
        );
      }
      const targets = [
        ...group.querySelectorAll<SVGGeometryElement>(
          '.score__note-hit-target',
        ),
      ];
      let samples = 0;
      let unowned = 0;
      let ambiguous = 0;
      for (let x = b.x + 0.25; x < b.x + b.width; x += 0.5)
        for (let yy = b.y + 0.25; yy < b.y + b.height; yy += 0.5) {
          const point = new DOMPoint(x, yy);
          if (!path.isPointInFill(point)) continue;
          samples++;
          const owners = targets.filter((t) => t.isPointInFill(point)).length;
          if (!owners) unowned++;
          if (owners > 1) ambiguous++;
        }
      return {
        id: n.id,
        // The note hit padding is six units (engraving metrics).
        targetLeft: firstTarget.getBBox().x + 6,
        bottom,
        box: { x: b.x, y: b.y, width: b.width, height: b.height },
        samples,
        unowned,
        ambiguous,
        shafts,
      };
    });
  }, neumes);

  for (const [i, m] of measured.entries()) {
    const n = neumes[i];
    const pitches = n.notes.map((x) => x.staffPosition);
    const y = (p: number) => m.bottom - p * 12;
    const firstY = y(pitches[0]);
    // docs/engraving-metrics.md: Punctum 12 × 12 centred on its pitch;
    // Virga head top −6 and height 33; Inclinatum 14 × 20 centred; the
    // terminal top is v−10 for an adjacent ascent, v−6 otherwise; the lower
    // quilisma reaches u+7 and a Scandicus's first square head u+6; widths
    // 22.5 (Scandicus) and 12 (pes).
    let expected: { x: number; y: number; width: number; height: number };
    if (n.kind === 'punctum') {
      const form = n.notes[0].form;
      expected =
        form === 'virga'
          ? { x: m.targetLeft, y: firstY - 6, width: 12, height: 33 }
          : form === 'inclinatum'
            ? { x: m.targetLeft, y: firstY - 10, width: 14, height: 20 }
            : { x: m.targetLeft, y: firstY - 6, width: 12, height: 12 };
    } else {
      const adjacent =
        pitches[pitches.length - 1] - pitches[pitches.length - 2] === 1;
      const top = y(pitches[pitches.length - 1]) - (adjacent ? 10 : 6);
      expected = {
        x: m.targetLeft,
        y: top,
        width: n.kind === 'scandicus' ? 22.5 : 12,
        height: firstY + (n.kind === 'scandicus' ? 6 : 7) - top,
      };
    }
    for (const key of ['x', 'y', 'width', 'height'] as const)
      expect(
        Math.abs(m.box[key] - expected[key]),
        `${m.id} ${key}`,
      ).toBeLessThan(0.02);
    expect(m.samples, m.id).toBeGreaterThan(0);
    expect(m.unowned, `${m.id} unowned painted points`).toBe(0);
    expect(m.ambiguous, `${m.id} doubly owned painted points`).toBe(0);
    expect(m.shafts.every(Boolean), `${m.id} shafts`).toBe(true);
  }
});
