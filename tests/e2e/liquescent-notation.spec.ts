import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  chevron,
  chooseVariant,
  clickNote,
  familyMenu,
  hydrate,
  menus,
  nativeFile,
  note,
  pageContained,
  placeAt,
  pressedTools,
  primary,
  property,
  savedDocument,
  tools,
  type SavedDocument,
  type SavedFile,
  type SavedNeume,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  exportThroughDownload,
  importAlert,
  importThroughFileChooser,
  importThroughFileInput,
  openWithCache,
  undo,
} from './helpers/preview-document.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// Liquescent Podatus and Clivis (Stage 10B, ADR 0027): the Epiphonus,
// Cephalicus and Augmentative pes (Dominican) entries, contextual appearance
// editing, the owner's Dominican Salve Regina continuation, and persistence on
// the production preview. Migrated from
// docs/verification/liquescent-notation/browser-check.mjs (M2.8).
// Contract: docs/editor-interactions.md, "Liquescent entry and appearance
// (Stage 10B)". Engraving shapes are owned by ADR 0027 and the shared
// geometry tests (liquescent-geometry.test.ts); the browser checks only the
// documented relations, never print-matched pixel values.
test.use({ baseURL: previewOrigin });

const fixtures = new URL(
  '../../docs/verification/liquescent-notation/fixtures/',
  import.meta.url,
);
// The owner's v9 work in progress and the v10 acceptance fixture holding the
// six inventory figures (research record, section 2).
const wipBytes = () =>
  readFile(new URL('salve-regina-dominican-wip.chant.json', fixtures), 'utf8');
const acceptanceBytes = () =>
  readFile(
    new URL('salve-regina-liquescent-acceptance.chant.json', fixtures),
    'utf8',
  );

// Controlled setup: restore exact file bytes from the cache. Loading must not
// write, and the score must show the file rather than a fallback.
async function hydrateBytes(page: Page, bytes: string) {
  await openWithCache(page, bytes);
  await expect(page.locator('svg.score > title')).toHaveText(
    (JSON.parse(bytes) as SavedFile).document.title,
  );
  expect(await cachedText(page), 'loading writes nothing').toBe(bytes);
}

const neumeById = async (page: Page, id: string) =>
  (await savedDocument(page)).neumes.find((n) => n.id === id);
const added = (before: SavedDocument, after: SavedDocument) => {
  const known = new Set(before.neumes.map((n) => n.id));
  return after.neumes.filter((n) => !known.has(n.id));
};
const pitches = (neume: SavedNeume | undefined) =>
  neume?.notes.map((n) => n.staffPosition);

// Move the selected note or whole neume with the arrow keys until its first
// pitch reaches the target.
async function moveTo(page: Page, id: string, target: number[]) {
  const current = pitches(await neumeById(page, id)) ?? [];
  const delta = target[0] - current[0];
  for (let i = 0; i < Math.abs(delta); i++)
    await page.keyboard.press(delta > 0 ? 'ArrowUp' : 'ArrowDown');
  await expect
    .poll(async () => pitches(await neumeById(page, id)))
    .toEqual(target);
}

const contextToolbar = (page: Page) => page.locator('.note-context-toolbar');
const appearance = (page: Page) =>
  contextToolbar(page).getByRole('combobox', { name: 'Appearance' });
const cephalicusToggle = (page: Page) =>
  contextToolbar(page).getByRole('button', {
    name: 'Liquescent (Cephalicus)',
  });
const rejections = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Edit rejected' });
const wholeSelection = (page: Page, id: string) =>
  page.locator(`[data-selected-neume-id="${id}"]`);

// Rejection feedback: exactly one visible role="alert" reason in the
// contextual toolbar and no copy in the polite live region.
async function expectOneVisibleRejection(page: Page, reason: RegExp) {
  await expect(rejections(page)).toHaveCount(1);
  await expect(rejections(page)).toBeVisible();
  await expect(rejections(page)).toHaveText(reason);
  await expect(contextToolbar(page).getByRole('alert')).toHaveCount(1);
  await expect(announcement(page)).not.toContainText('Edit rejected');
}

// The union of a neume group's ink in client coordinates, and whether it lies
// inside the score.
const inkExtent = (page: Page, id: string) =>
  page.locator(`g[data-neume-id="${id}"]`).evaluate((group) => {
    const svg = group.closest('svg');
    const shapes = [
      ...group.querySelectorAll<SVGGraphicsElement>('.score__ink > *'),
    ];
    if (!svg || !shapes.length) return null;
    const boxes = shapes.map((s) => s.getBoundingClientRect());
    const left = Math.min(...boxes.map((b) => b.left));
    const right = Math.max(...boxes.map((b) => b.right));
    const top = Math.min(...boxes.map((b) => b.top));
    const bottom = Math.max(...boxes.map((b) => b.bottom));
    const frame = svg.getBoundingClientRect();
    return {
      width: right - left,
      height: bottom - top,
      inside:
        left >= frame.left &&
        right <= frame.right &&
        top >= frame.top &&
        bottom <= frame.bottom,
    };
  });

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      // The legacy driver's viewport.
      await page.setViewportSize({ width, height: 900 });
    });

    test('the Podatus and Clivis menus offer the liquescent variants, and each places its exact figure in one click from a matching ghost', async ({
      page,
    }) => {
      await hydrate(page, nativeFile(10, 'Stage 10B liquescence entry'));
      await chevron(page, 'Podatus').click();
      await expect(menus(page)).toHaveCount(1);
      await expect(
        familyMenu(page, 'Podatus').getByRole('menuitemradio'),
      ).toHaveText([
        'Podatus',
        'Pes subbipunctis',
        'Pes subtripunctis',
        'Epiphonus',
        'Augmentative pes (Dominican)',
      ]);
      await page.keyboard.press('Escape');
      await chevron(page, 'Clivis').click();
      await expect(menus(page)).toHaveCount(1);
      await expect(
        familyMenu(page, 'Clivis').getByRole('menuitemradio'),
      ).toHaveText(['Clivis', 'Cephalicus']);
      await page.keyboard.press('Escape');
      await expect(menus(page)).toHaveCount(0);

      const entries = [
        {
          family: 'Podatus',
          variant: 'Epiphonus',
          kind: 'podatus',
          liquescence: 'diminutive',
          figure: 'epiphonus',
          contour: [2, 3],
          ink: 1,
        },
        {
          family: 'Podatus',
          variant: 'Augmentative pes (Dominican)',
          kind: 'podatus',
          liquescence: 'augmentative-descending',
          figure: 'augmentative-pes',
          contour: [2, 3],
          ink: 2,
        },
        {
          family: 'Clivis',
          variant: 'Cephalicus',
          kind: 'clivis',
          liquescence: 'diminutive',
          figure: 'cephalicus',
          contour: [3, 2],
          ink: 1,
        },
      ];
      for (const [i, entry] of entries.entries()) {
        await chooseVariant(page, entry.family, entry.variant);
        // placeAt checks the visible staff point is on the score, the ghost
        // ink count and that the committed ink matches the ghost's size and
        // vertical position. The augmentative pes draws its offset heads and
        // tail as two paths; the diminutive figures one.
        const placed = await placeAt(page, entry.contour[0], entry.ink, {
          x: 120 + 70 * i,
        });
        expect(placed.kind).toBe(entry.kind);
        expect(placed.liquescence).toBe(entry.liquescence);
        expect(pitches(placed)).toEqual(entry.contour);
        await expect(
          page.locator(`g[data-neume-id="${placed.id}"]`),
        ).toHaveAttribute('data-liquescent-figure', entry.figure);
        const ink = await inkExtent(page, placed.id);
        expect(ink?.inside, `${entry.figure} ink inside the score`).toBe(true);
        await page.keyboard.press('Escape');
      }
      expect(await pageContained(page)).toBe(true);
    });

    test(
      'the Dominican Salve Regina WIP hydrates unchanged and continues with "Ad te" after the final division through contextual Insert, I and lyrics',
      // Hosted CI smoke: the representative real-transcription workflow at
      // 1440px (docs/testing.md).
      { tag: width === 1440 ? ['@smoke'] : [] },
      async ({ page }) => {
        const bytes = await wipBytes();
        await hydrateBytes(page, bytes);
        const wip = (JSON.parse(bytes) as SavedFile).document;
        const finalBar = wip.divisions.find((d) => d.beforeNeumeId === null);
        if (!finalBar) throw Error('The WIP has no final division');

        // Punctum is the remembered insertion kind; Escape returns to Select.
        await primary(page, 'Punctum').click();
        await page.keyboard.press('Escape');
        // Setup: focus the final division (keyboard path), Enter selects it.
        await page.locator(`[data-division-id="${finalBar.id}"]`).focus();
        await page.keyboard.press('Enter');
        await page
          .getByRole('button', { name: 'Insert Punctum after division' })
          .click();
        await expect
          .poll(async () => added(wip, await savedDocument(page)).length)
          .toBe(1);
        let now = await savedDocument(page);
        const [ad] = added(wip, now);
        expect(ad.kind).toBe('punctum');
        expect(
          now.divisions.find((d) => d.id === finalBar.id)?.beforeNeumeId,
          'Ad follows the final division',
        ).toBe(ad.id);
        await clickNote(page, ad.notes[0].id);
        await moveTo(page, ad.id, [0]);

        // Remember Epiphonus from its family, then insert it after Ad with I.
        await chooseVariant(page, 'Podatus', 'Epiphonus');
        await page.keyboard.press('Escape');
        await clickNote(page, ad.notes[0].id);
        // T focuses the remembered family without arming it; I still inserts
        // after the selected note.
        await page.keyboard.press('t');
        await expect(chevron(page, 'Podatus')).toBeFocused();
        await expect(pressedTools(page)).toHaveAccessibleName('Select');
        let before = await savedDocument(page);
        await page.keyboard.press('i');
        await expect
          .poll(async () => added(before, await savedDocument(page)).length)
          .toBe(1);
        const [epiphonus] = added(before, await savedDocument(page));
        expect(epiphonus).toMatchObject({
          kind: 'podatus',
          liquescence: 'diminutive',
        });
        await clickNote(page, epiphonus.notes[0].id);
        await page.keyboard.press('Shift+Enter');
        await expect(wholeSelection(page, epiphonus.id)).toHaveCount(1);
        await moveTo(page, epiphonus.id, [2, 3]);
        await expect(announcement(page)).not.toBeEmpty();

        // Punctum again, inserted after the Epiphonus with I.
        await primary(page, 'Punctum').click();
        await page.keyboard.press('Escape');
        await clickNote(page, epiphonus.notes[1].id);
        before = await savedDocument(page);
        await page.keyboard.press('i');
        await expect
          .poll(async () => added(before, await savedDocument(page)).length)
          .toBe(1);
        const [te] = added(before, await savedDocument(page));
        await clickNote(page, te.notes[0].id);
        await moveTo(page, te.id, [4]);

        // Lyrics: "Ad" on its punctum (the Epiphonus continues it), "te".
        for (const [id, text] of [
          [ad.notes[0].id, 'Ad'],
          [te.notes[0].id, 'te'],
        ]) {
          await clickNote(page, id);
          await page.keyboard.press('l');
          const syllable = page.getByRole('textbox', { name: 'New syllable' });
          await expect(syllable).toBeFocused();
          await page.keyboard.type(text);
          await page.keyboard.press('Enter');
          await page.getByRole('button', { name: 'Done', exact: true }).click();
        }
        await expect
          .poll(async () => (await savedDocument(page)).syllables.length)
          .toBe(wip.syllables.length + 2);

        now = await savedDocument(page);
        expect(JSON.parse((await cachedText(page)) ?? 'null').version).toBe(11);
        // The 35 WIP neumes are unchanged and in order, followed by Ad te.
        expect(now.neumes.slice(0, wip.neumes.length)).toEqual(wip.neumes);
        expect(now.neumes.slice(wip.neumes.length).map((n) => n.id)).toEqual([
          ad.id,
          epiphonus.id,
          te.id,
        ]);
        expect(
          now.neumes
            .slice(wip.neumes.length)
            .map((n) => [n.kind, n.liquescence ?? null, pitches(n)]),
        ).toEqual([
          ['punctum', null, [0]],
          ['podatus', 'diminutive', [2, 3]],
          ['punctum', null, [4]],
        ]);
        // The WIP's own syllables are kept; Ad and te are added.
        const lyric = (id: string) =>
          now.syllables.find((s) => s.startsAtNeumeId === id);
        expect(now.syllables.slice(0, wip.syllables.length)).toEqual(
          wip.syllables,
        );
        expect(lyric(ad.id)?.text).toBe('Ad');
        expect(lyric(epiphonus.id), 'the Epiphonus belongs to Ad').toBe(
          undefined,
        );
        expect(lyric(te.id)?.text).toBe('te');

        const engraved = page.locator(`g[data-neume-id="${epiphonus.id}"]`);
        await expect(engraved).toHaveAttribute(
          'data-liquescent-figure',
          'epiphonus',
        );
        await expect(note(page, epiphonus.notes[0].id)).toHaveAttribute(
          'aria-label',
          /^Select lower note of epiphonus(\.|$)/,
        );
        await expect(note(page, epiphonus.notes[1].id)).toHaveAttribute(
          'aria-label',
          /^Select upper liquescent note of epiphonus(\.|$)/,
        );
        expect(await pageContained(page)).toBe(true);
      },
    );

    test('the acceptance fixture engraves its six liquescent figures with labels, a score description count and the documented width relations', async ({
      page,
    }) => {
      await hydrateBytes(page, await acceptanceBytes());
      await expect(page.locator('g[data-liquescent-figure]')).toHaveCount(6);
      const figures = await page
        .locator('g[data-liquescent-figure]')
        .evaluateAll((groups) =>
          groups.map((g) => [
            (g as HTMLElement).dataset.neumeId,
            (g as HTMLElement).dataset.liquescentFigure,
          ]),
        );
      expect(figures).toEqual([
        ['ad1e', 'epiphonus'],
        ['ad2e', 'epiphonus'],
        ['eia', 'augmentative-pes'],
        ['er', 'epiphonus'],
        ['cor', 'cephalicus'],
        ['dul', 'cephalicus'],
      ]);
      const labels: Record<string, [string, string]> = {
        epiphonus: [
          'Select lower note of epiphonus',
          'Select upper liquescent note of epiphonus',
        ],
        'augmentative-pes': [
          'Select lower note of augmentative pes (Dominican)',
          // Only the diminutive figures name a liquescent constituent
          // (note-accessible-label.ts): the Epiphonus and Cephalicus end in
          // a reduced liquescent terminal, while the augmentative pes keeps
          // two full-pitch heads (ADR 0027), so its upper note is plain.
          'Select upper note of augmentative pes (Dominican)',
        ],
        cephalicus: [
          'Select upper note of cephalicus',
          'Select lower liquescent note of cephalicus',
        ],
      };
      for (const [id, figure] of figures as [string, string][])
        for (const i of [0, 1])
          await expect(note(page, `${id}-${i}`)).toHaveAttribute(
            'aria-label',
            new RegExp(`^${labels[figure][i].replace(/[()]/g, '\\$&')}(\\.|$)`),
          );
      await expect(page.locator('#score-description')).toContainText(
        '14 neumes, 22 notes, and 12 rendered lyric syllables.',
      );
      await expect(page.locator('#score-description')).toContainText(
        '6 liquescent neumes.',
      );

      // Documented relations (ADR 0027; research record "Sourced
      // comparison"), against the ordinary figures at the same interval: the
      // Cephalicus is narrower than the Clivis, the Epiphonus keeps the
      // Podatus column, and the augmentative pes is wider than the Podatus.
      const ink = async (id: string) => {
        const extent = await inkExtent(page, id);
        expect(extent?.inside, `${id} ink inside the score`).toBe(true);
        return extent?.width ?? Number.NaN;
      };
      const clivis = await ink('des');
      const podatus = await ink('cis');
      expect(await ink('cor')).toBeLessThan(clivis);
      expect(await ink('dul')).toBeLessThan(clivis);
      expect(await ink('er')).toBeLessThanOrEqual(podatus + 0.5);
      expect(await ink('eia')).toBeGreaterThan(podatus);
      expect(await pageContained(page)).toBe(true);
    });

    test('the Podatus Appearance changes keep IDs, pitches and selection; liquescent pairs offer None or First mora, no quilisma and no second-note marks', async ({
      page,
    }) => {
      await hydrateBytes(page, await acceptanceBytes());
      const eia = await neumeById(page, 'eia');
      await clickNote(page, 'eia-0');
      await expect(contextToolbar(page)).toHaveAttribute(
        'data-note-context-for',
        'eia-0',
      );
      // The toolbar is visible and lies across the window's width.
      const noteToolbar = page.getByRole('group', {
        name: 'Selected note properties',
      });
      await expect(noteToolbar).toBeInViewport();
      const box = await noteToolbar.evaluate((t) => {
        const r = t.getBoundingClientRect();
        return { left: r.left, right: r.right };
      });
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(width + 1);
      await expect(appearance(page)).toHaveValue('augmentative-descending');
      await expect(property(page, 'Mora scope').locator('option')).toHaveText([
        'None',
        'First note',
      ]);
      // A liquescent pes offers no quilisma: only the default form.
      await expect(property(page, 'Form').locator('option')).toHaveText([
        'Default form',
      ]);
      for (const value of [
        'diminutive',
        'ordinary',
        'augmentative-descending',
      ]) {
        await appearance(page).selectOption(value);
        await expect
          .poll(async () => (await neumeById(page, 'eia'))?.liquescence)
          .toBe(value === 'ordinary' ? undefined : value);
        const changed = await neumeById(page, 'eia');
        expect(changed?.notes).toEqual(eia?.notes);
        if (value === 'ordinary')
          expect(changed).not.toHaveProperty('liquescence');
        await expect(note(page, 'eia-0')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
      }

      // Second note: episemata unavailable, with the explanation as the
      // controls' accessible description.
      await clickNote(page, 'eia-1');
      for (const name of ['Horizontal episema', 'Vertical episema']) {
        await expect(property(page, name)).toBeDisabled();
        await expect(property(page, name)).toHaveAccessibleDescription(
          /second note of an augmentative pes \(Dominican\) cannot carry/,
        );
      }
    });

    test('the Clivis toggle and rejected appearance edits keep the document and history, showing one visible alert and no live duplicate', async ({
      page,
    }) => {
      await hydrateBytes(page, await acceptanceBytes());
      await clickNote(page, 'cor-0');
      await expect(cephalicusToggle(page)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await cephalicusToggle(page).click();
      await expect(cephalicusToggle(page)).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      await expect
        .poll(async () => await neumeById(page, 'cor'))
        .not.toHaveProperty('liquescence');
      await cephalicusToggle(page).click();
      await expect(cephalicusToggle(page)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect
        .poll(async () => (await neumeById(page, 'cor'))?.liquescence)
        .toBe('diminutive');

      // An ordinary Podatus with a second-note episema rejects visibly.
      await clickNote(page, 'cis-1');
      await property(page, 'Horizontal episema').selectOption('on');
      await expect
        .poll(async () => (await neumeById(page, 'cis'))?.notes[1].episema)
        .toBe(true);
      const marked = await cachedText(page);
      await appearance(page).selectOption('diminutive');
      await expectOneVisibleRejection(
        page,
        /Remove marks from the second note first/,
      );
      await expect(appearance(page)).toHaveValue('ordinary');
      expect(await cachedText(page), 'no edit and no autosave').toBe(marked);

      // The same rejection from whole-neume selection: one visible alert,
      // no bottom fallback, no live duplicate, no history entry.
      await clickNote(page, 'cis-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Tab');
      const neumeToolbar = page.getByRole('group', {
        name: 'Selected neume properties',
      });
      await expect(neumeToolbar).toBeVisible();
      await expect(contextToolbar(page)).toHaveAttribute(
        'data-neume-context-for',
        'cis',
      );
      await expect(contextToolbar(page)).not.toHaveAttribute(
        'data-note-context-for',
      );
      const undoEnabled = await undo(page).isEnabled();
      await appearance(page).selectOption('diminutive');
      await expectOneVisibleRejection(
        page,
        /Remove marks from the second note first/,
      );
      await expect(appearance(page)).toHaveValue('ordinary');
      expect(await cachedText(page), 'no edit and no autosave').toBe(marked);
      expect(await undo(page).isEnabled(), 'no history entry').toBe(
        undoEnabled,
      );
      await expect(wholeSelection(page, 'cis')).toHaveCount(1);
    });

    test('the whole-neume toolbar returns focus to its entry note on Escape and Shift+Tab, edits only the appearance with Undo, and constituent deletion announces the ordinary punctum', async ({
      page,
    }) => {
      const bytes = await acceptanceBytes();
      await hydrateBytes(page, bytes);
      for (const exit of ['Escape', 'Shift+Tab']) {
        await clickNote(page, 'er-1');
        await page.keyboard.press('Shift+Enter');
        await expect(wholeSelection(page, 'er')).toHaveCount(1);
        await page.keyboard.press('Tab');
        await expect(appearance(page)).toBeFocused();
        await page.keyboard.press(exit);
        await expect(note(page, 'er-1'), `${exit} returns focus`).toBeFocused();
        await expect(wholeSelection(page, 'er')).toHaveCount(1);
        // Focus is visible: below the sticky tools and inside the window.
        expect(
          await note(page, 'er-1').evaluate((element) => {
            const r = element.getBoundingClientRect();
            const sticky = document.querySelector('.editor-sticky-toolbar');
            const top =
              sticky && getComputedStyle(sticky).position === 'sticky'
                ? sticky.getBoundingClientRect().bottom
                : 0;
            return r.top >= top - 1 && r.bottom <= window.innerHeight + 1;
          }),
          `${exit} focus visible`,
        ).toBe(true);
        await page.keyboard.press('Escape');
      }

      // Whole-neume selection exposes only the appearance control.
      await clickNote(page, 'er-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Tab');
      const neumeToolbar = page.getByRole('group', {
        name: 'Selected neume properties',
      });
      await expect(neumeToolbar).toBeVisible();
      await expect(neumeToolbar).toHaveAccessibleDescription('Whole epiphonus');
      const controls = neumeToolbar.locator('select, button');
      await expect(controls).toHaveCount(2);
      await expect(controls.nth(0)).toHaveAccessibleName('Appearance');
      await expect(controls.nth(1)).toHaveAccessibleName(
        'Close note properties',
      );
      await appearance(page).selectOption('augmentative-descending');
      await expect
        .poll(async () => (await neumeById(page, 'er'))?.liquescence)
        .toBe('augmentative-descending');
      await undo(page).click();
      await expect
        .poll(async () => (await neumeById(page, 'er'))?.liquescence)
        .toBe('diminutive');
      await expect.poll(() => cachedText(page)).not.toBe(null);
      const withEpiphonus = await cachedText(page);

      // D5: deleting a constituent leaves an ordinary Punctum; Undo
      // restores the exact bytes.
      await clickNote(page, 'ad1e-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(() => neumeById(page, 'ad1e'))
        .toEqual({
          id: 'ad1e',
          kind: 'punctum',
          notes: [{ id: 'ad1e-0', staffPosition: 2 }],
        });
      await expect(announcement(page)).toHaveText(
        /^Note deleted from the epiphonus\. The remaining note is now an ordinary punctum\./,
      );
      await undo(page).click();
      await expect.poll(() => cachedText(page)).toBe(withEpiphonus);
    });

    test('a copied augmentative pes pastes with fresh IDs; refresh, Export and Import keep the bytes; a version-9 file is rejected', async ({
      page,
    }) => {
      await hydrateBytes(page, await acceptanceBytes());
      await clickNote(page, 'eia-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Control+c');
      await expect(announcement(page)).toHaveText(/^Copied/);
      await clickNote(page, 'cis-0');
      await page.keyboard.press('Shift+Enter');
      const beforePaste = await savedDocument(page);
      await page.keyboard.press('Control+v');
      await expect
        .poll(async () => added(beforePaste, await savedDocument(page)).length)
        .toBe(1);
      const after = await savedDocument(page);
      const [pasted] = added(beforePaste, after);
      expect(pasted).toMatchObject({
        kind: 'podatus',
        liquescence: 'augmentative-descending',
      });
      expect(pitches(pasted)).toEqual([2, 3]);
      expect(['eia', 'eia-0', 'eia-1']).not.toContain(pasted.id);
      expect(pasted.notes.map((n) => n.id)).not.toContain('eia-0');
      // Pasted after the whole selected "cis".
      const order = after.neumes.map((n) => n.id);
      expect(order[order.indexOf('cis') + 1]).toBe(pasted.id);

      const bytes = await cachedText(page);
      if (bytes === null) throw Error('Nothing saved');
      expect(JSON.parse(bytes).version).toBe(11);
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(
        page.locator(`g[data-neume-id="${pasted.id}"]`),
      ).toHaveAttribute('data-liquescent-figure', 'augmentative-pes');
      expect(await cachedText(page), 'refresh writes nothing').toBe(bytes);

      const exported = await exportThroughDownload(page);
      expect(JSON.parse(exported.text)).toEqual(JSON.parse(bytes));
      await answerNextConfirm(page, true, () =>
        importThroughFileChooser(page, exported.text),
      );
      await expect
        .poll(() => savedDocument(page))
        .toEqual(comparableDocument(JSON.parse(bytes)));

      // Intentional legacy check: v9 predates the liquescence field, so the
      // same file tagged v9 is rejected and leaves the score.
      const imported = await cachedText(page);
      await importThroughFileInput(
        page,
        JSON.stringify({ ...JSON.parse(exported.text), version: 9 }),
      );
      await expect(importAlert(page)).toContainText('Import failed');
      expect(await cachedText(page)).toBe(imported);
    });
  });
}
