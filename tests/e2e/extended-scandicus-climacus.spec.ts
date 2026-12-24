import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  arrowTo,
  chevron,
  chooseVariant,
  clickNote,
  contours,
  distinctIds,
  expectActiveVariant,
  expectMenuInViewport,
  exposed,
  familyMenu,
  hydrate,
  menuItem,
  menus,
  nativeFile,
  neume,
  note,
  ownerAtCentre,
  pageContained,
  paletteTabStops,
  placeAt,
  pressedTools,
  primary,
  property,
  renderedGroups,
  saved,
  savedDocument,
  staffPoint,
  systemCount,
  tools,
  type SavedDocument,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  exportThroughDownload,
  importAlert,
  importThroughFileChooser,
  importThroughFileInput,
  redo,
  undo,
} from './helpers/preview-document.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// Four- and five-note Scandicus and Climacus (Stage 9B-2, ADR 0024 and the
// ADR 0023 amendment): split-family menus, placement, recall, contextual
// editing, normalization and persistence on the production preview.
// Migrated from docs/verification/extended-scandicus-climacus/browser-check.mjs
// (M2.8). It absorbs the issue #123 reproduction (M2.4): placement targets a
// visible staff point that the score, not the sticky tools, receives, and the
// placement and Quilisma tests run on the tall multi-system score that
// exposed the legacy fixed hover point. See
// docs/verification/issue-123/README.md.
// Contract: docs/editor-interactions.md, "Scandicus and Climacus family split
// controls (Stage 9B-2)" and "Palette and contextual keyboard insertion".
test.use({ baseURL: previewOrigin });

const title = 'Stage 9B-2 extended scandicus and climacus';
// The longer groups arrived in native version 8; the driver's fixtures are v8.
const file = (document: Record<string, unknown> = {}) =>
  nativeFile(8, title, document);
type Marks = Parameters<typeof neume>[3];
const scandicus = (id: string, pitches: number[], marks?: Marks) =>
  neume('scandicus', id, pitches, marks);
const climacus = (id: string, pitches: number[], marks?: Marks) =>
  neume('climacus', id, pitches, marks);
const punctum = (id: string, pitch: number) => neume('punctum', id, [pitch]);
const syl = (
  id: string,
  text: string,
  at: string,
  boundaryBefore = 'word',
) => ({ id, text, startsAtNeumeId: at, boundaryBefore });

// A tall multi-system score, like the legacy driver's state when it failed
// (issue #123): centring the whole score leaves the first system under the
// sticky tools.
const tallScore = nativeFile(
  10,
  'Issue 123 — extended Scandicus and Climacus',
  {
    neumes: Array.from({ length: 60 }, (_, i) => punctum(`p${i}`, 3)),
  },
);

const families = [
  { family: 'Scandicus', sign: 1, first: 2 },
  { family: 'Climacus', sign: -1, first: 5 },
] as const;
// Ghost ink per variant: the Scandicus staircase draws one body per
// Pes/Punctum element; the Climacus a virga and one diamond per later note.
const variants = [
  { family: 'Scandicus', count: 4, ink: 2 },
  { family: 'Scandicus', count: 5, ink: 3 },
  { family: 'Climacus', count: 4, ink: 4 },
  { family: 'Climacus', count: 5, ink: 5 },
] as const;
const label = (family: string, count: number) => `${family} (${count} notes)`;
const stepwise = (first: number, count: number, sign: number) =>
  Array.from({ length: count }, (_, i) => first + sign * i);
const neumeIds = async (page: Page) =>
  new Set((await savedDocument(page)).neumes.map((n) => n.id));

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 1100 });
    });

    test('the Scandicus and Climacus menus browse, dismiss, reset to the primary and switch among four family menus; a dismissal-only score click leaves I and T working', async ({
      page,
    }) => {
      const original = await hydrate(page, file());
      const unchanged = async () =>
        expect(await cachedText(page), 'no score edit').toBe(original);

      for (const { family } of families) {
        await chevron(page, family).click();
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, family)).toBeVisible();
        await expect(chevron(page, family)).toHaveAttribute(
          'aria-expanded',
          'true',
        );
        await expect(menuItem(page, family, family)).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(menuItem(page, family, label(family, 4))).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(menuItem(page, family, label(family, 5))).toBeFocused();
        await expectMenuInViewport(page);
        await page.keyboard.press('Escape');
        await expect(chevron(page, family)).toBeFocused();
        await expect(menus(page)).toHaveCount(0);
        await expectActiveVariant(page, family, null);
        await unchanged();

        await chooseVariant(page, family, label(family, 5));
        await expect(pressedTools(page)).toHaveCount(0);

        // Primary with the menu open: the ordinary figure, menu closed,
        // focus on the primary.
        await chevron(page, family).click();
        await expect(menuItem(page, family, label(family, 5))).toHaveAttribute(
          'aria-checked',
          'true',
        );
        await primary(page, family).click();
        await expect(menus(page)).toHaveCount(0);
        await expectActiveVariant(page, family, family);
        await expect(pressedTools(page)).toHaveAccessibleName(family);
        await expect(primary(page, family)).toBeFocused();
        await unchanged();

        // Tab leaves and closes.
        await chevron(page, family).click();
        await page.keyboard.press('Tab');
        await expect(menus(page)).toHaveCount(0);
        await unchanged();
      }

      // Switching around four family menus never leaves two open.
      const ring = ['Punctum', 'Podatus', 'Scandicus', 'Climacus'];
      for (const [i, from] of ring.entries()) {
        const to = ring[(i + 1) % ring.length];
        await chevron(page, from).click();
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, from)).toBeVisible();
        if (await exposed(chevron(page, to))) {
          await chevron(page, to).click();
        } else {
          // At 320px an open menu covers some wrapped chevrons (Stage 9A);
          // switch with the keyboard instead.
          expect(width).toBe(320);
          await page.keyboard.press('Escape');
          await expect(menus(page)).toHaveCount(0);
          await arrowTo(page, chevron(page, to));
          await page.keyboard.press('Enter');
        }
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, to)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menus(page)).toHaveCount(0);
      }
      await unchanged();

      // A score click with the menu open only dismisses; then I and T.
      for (const { family, first } of families) {
        // An earlier Undo may have re-serialized the same empty score.
        const bytes = await cachedText(page);
        await chooseVariant(page, family, label(family, 5));
        await chevron(page, family).click();
        const point = await staffPoint(page, first);
        expect(point.onScore, 'the score is the pointer target').toBe(true);
        await page.mouse.click(point.x, point.y);
        await expect(menus(page)).toHaveCount(0);
        await expect(chevron(page, family)).toBeFocused();
        await expectActiveVariant(page, family, label(family, 5));
        expect(await cachedText(page), 'the click only dismisses').toBe(bytes);
        await page.keyboard.press('i');
        await expect
          .poll(async () =>
            (await savedDocument(page)).neumes.map((n) => [
              n.kind,
              n.notes.length,
            ]),
          )
          .toEqual([[family.toLowerCase(), 5]]);
        await page.keyboard.press('t');
        await expect(chevron(page, family)).toBeFocused();
        await undo(page).click();
        await expect
          .poll(async () => (await savedDocument(page)).neumes)
          .toEqual([]);
      }
    });

    test('on a tall multi-system score each extended variant previews its ink, places its exact contour twice with fresh IDs, stays armed and is recalled by I and T', async ({
      page,
    }) => {
      await hydrate(page, tallScore);
      expect(await systemCount(page)).toBeGreaterThan(1);
      for (const { family, count, ink } of variants) {
        const { sign, first } = families.find((f) => f.family === family) ?? {
          sign: 0,
          first: 0,
        };
        const name = label(family, count);
        await chooseVariant(page, family, name);
        // placeAt asserts that the score is the hit target at a visible
        // staff point, the exact ghost path count, and that the committed
        // ink has the ghost's size and vertical position.
        const a = await placeAt(page, first, ink);
        const b = await placeAt(page, first + 1, ink);
        expect([a.kind, b.kind]).toEqual([
          family.toLowerCase(),
          family.toLowerCase(),
        ]);
        expect(contours([a, b])).toEqual([
          stepwise(first, count, sign),
          stepwise(first + 1, count, sign),
        ]);
        expect(distinctIds((await savedDocument(page)).neumes)).toBe(true);
        expect((await saved(page)).version).toBe(11);
        await expectActiveVariant(page, family, name);

        await primary(page, 'Select').click();
        await clickNote(page, a.notes[0].id);
        await page.keyboard.press('t');
        await expect(chevron(page, family)).toBeFocused();
        await expectActiveVariant(page, family, null);
        const before = await neumeIds(page);
        await page.keyboard.press('i');
        await expect
          .poll(async () =>
            (await savedDocument(page)).neumes
              .filter((n) => !before.has(n.id))
              .map((n) => [n.kind, n.notes.length]),
          )
          .toEqual([[family.toLowerCase(), count]]);
        await primary(page, family).click();
        await expectActiveVariant(page, family, family);
      }
    });

    test('on a tall multi-system score the Quilisma figure places the ordinary quilismatic Scandicus and the primary resets to the default form', async ({
      page,
    }) => {
      await hydrate(page, tallScore);
      expect(await systemCount(page)).toBeGreaterThan(1);
      await page
        .getByRole('combobox', { name: 'Quilisma figure' })
        .selectOption('scandicus');
      await expect(pressedTools(page)).toHaveAccessibleName('Quilisma');
      // The quilismatic Scandicus ghost is drawn as one ink path.
      const added = await placeAt(page, 1, 1);
      expect(added.kind).toBe('scandicus');
      expect(added.notes.map((n) => n.staffPosition)).toEqual([1, 2, 3]);
      expect(added.notes.map((n) => n.form ?? null)).toEqual([
        null,
        'quilisma',
        null,
      ]);
      // Placement stays armed after the commit.
      await expect(pressedTools(page)).toHaveAccessibleName('Quilisma');
      await primary(page, 'Scandicus').click();
      await expect(pressedTools(page)).toHaveAccessibleName('Scandicus');
      await expectActiveVariant(page, 'Scandicus', 'Scandicus');
    });

    test('keyboard-only variant choice inserts with I; refresh, Export and Import keep the bytes; a version-7 file with a longer group is rejected', async ({
      page,
    }) => {
      await hydrate(page, file());
      for (const { family } of families) {
        // Setup: focus the primary as the roving stop, unactivated.
        await primary(page, family).focus();
        await page.keyboard.press('ArrowRight');
        await expect(chevron(page, family)).toBeFocused();
        const beforeMenu = await cachedText(page);
        await page.keyboard.press('Enter');
        await page.keyboard.press('End');
        // Stage 9B-3 appended the named compound figure to each menu.
        await expect(
          menuItem(
            page,
            family,
            family === 'Scandicus' ? 'Scandicus flexus' : 'Climacus resupinus',
          ),
        ).toBeFocused();
        await page.keyboard.press('Home');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expectActiveVariant(page, family, label(family, 4));
        expect(await cachedText(page)).toBe(beforeMenu);
        await page.keyboard.press('Escape');
        await expect(pressedTools(page)).toHaveAccessibleName('Select');
        const before = await neumeIds(page);
        await page.keyboard.press('i');
        await expect
          .poll(async () =>
            (await savedDocument(page)).neumes
              .filter((n) => !before.has(n.id))
              .map((n) => [n.kind, n.notes.length]),
          )
          .toEqual([[family.toLowerCase(), 4]]);
      }

      const bytes = await cachedText(page);
      if (bytes === null) throw Error('Nothing saved');
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(page.locator('[data-neume-kind="climacus"]')).toHaveCount(1);
      expect(await cachedText(page), 'refresh writes nothing').toBe(bytes);

      const exported = await exportThroughDownload(page);
      expect(JSON.parse(exported.text)).toEqual(JSON.parse(bytes));
      expect(JSON.parse(exported.text).version).toBe(11);
      await answerNextConfirm(page, true, () =>
        importThroughFileChooser(page, exported.text),
      );
      await expect
        .poll(() => savedDocument(page))
        .toEqual(comparableDocument(JSON.parse(bytes)));

      // Intentional legacy check: v7 predates longer groups, so a v7 file
      // containing a four-note Scandicus is rejected and leaves the score.
      const imported = await cachedText(page);
      await importThroughFileInput(
        page,
        JSON.stringify({ ...JSON.parse(exported.text), version: 7 }),
      );
      await expect(importAlert(page)).toContainText('Import failed');
      expect(await cachedText(page)).toBe(imported);
    });

    test('constituents own their pointer targets; longer groups offer exactly None and Final note with no form; marks, rejected and valid moves, transposition and deletion keep IDs with history', async ({
      page,
    }) => {
      await hydrate(
        page,
        file({
          neumes: [
            scandicus('s4', [2, 3, 4, 6]),
            scandicus('s5', [1, 2, 3, 4, 6]),
            climacus('c4', [6, 5, 4, 3]),
            climacus('c5', [7, 6, 4, 3, 1]),
            scandicus('q', [2, 3, 5], { 1: { form: 'quilisma' } }),
          ],
          syllables: [
            syl('l1', 'Al', 's4'),
            syl('l2', 'le', 's5', 'continuation'),
            syl('l3', 'lu', 'c4', 'continuation'),
            syl('l4', 'ia', 'c5', 'continuation'),
          ],
        }),
      );
      for (const [id, count] of [
        ['s4', 4],
        ['s5', 5],
        ['c4', 4],
        ['c5', 5],
        ['q', 3],
      ] as const)
        for (let i = 0; i < count; i++)
          expect(await ownerAtCentre(page, `${id}-${i}`)).toBe(`${id}-${i}`);

      await clickNote(page, 's5-3');
      await expect(note(page, 's5-3')).toHaveAttribute(
        'aria-label',
        /fourth note of five-note scandicus/,
      );
      // Owner-approved matrix for longer groups: exactly None and Final
      // note; no authorable form.
      const mora = property(page, 'Mora scope');
      await expect(mora).toBeEnabled();
      await expect(mora.locator('option')).toHaveText(['None', 'Final note']);
      await expect(property(page, 'Form')).toBeDisabled();
      await property(page, 'Vertical episema').selectOption('on');
      await property(page, 'Horizontal episema').selectOption('on');
      // The ordinary three-note matrix and quilisma remain.
      await clickNote(page, 'q-1');
      await expect(property(page, 'Mora scope').locator('option')).toHaveText([
        'None',
        'Final note',
        'Final two notes',
      ]);
      await expect(property(page, 'Form')).toHaveValue('quilisma');
      // A B on a later constituent: C clef line 4, staff position 5 is B.
      await clickNote(page, 'c4-1');
      await property(page, 'Written accidental').selectOption('flat');
      await expect
        .poll(async () => (await savedDocument(page)).accidentals.length)
        .toBe(1);
      const marked = await savedDocument(page);
      expect(marked.neumes[1].notes[3]).toMatchObject({
        episema: true,
        verticalEpisema: true,
      });
      // Only the edited constituent carries the episemata.
      expect(
        marked.neumes[1].notes.filter((n) => n.episema || n.verticalEpisema),
      ).toHaveLength(1);
      expect(marked.accidentals.map((a) => a.ownerNoteId)).toEqual(['c4-1']);
      const expectMarked = () =>
        expect.poll(() => savedDocument(page)).toEqual(marked);

      // Rejected single moves are atomic and announced.
      await clickNote(page, 's5-2');
      await page.keyboard.press('ArrowUp');
      await expect(announcement(page)).toContainText(
        'five-note scandicus must be strictly higher',
      );
      expect(await savedDocument(page)).toEqual(marked);
      await clickNote(page, 'c4-1');
      await page.keyboard.press('ArrowUp');
      await expect(announcement(page)).toContainText(
        'four-note climacus must be strictly lower',
      );
      expect(await savedDocument(page)).toEqual(marked);
      // A valid single move keeps IDs.
      await clickNote(page, 's5-4');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1].notes[4])
        .toEqual({ id: 's5-4', staffPosition: 7 });
      await undo(page).click();
      await expectMarked();
      // Whole-group transposition.
      await clickNote(page, 'c5-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(async () => contours((await savedDocument(page)).neumes)[3])
        .toEqual([6, 5, 3, 2, 0]);
      await undo(page).click();
      await expectMarked();

      // Deletion keeps the family from five to four and four to three, then
      // three to two follows the established rule; marks stay on their notes.
      await clickNote(page, 's5-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[1].notes.map((n) => n.id),
        )
        .toEqual(['s5-1', 's5-2', 's5-3', 's5-4']);
      const four = await savedDocument(page);
      expect(four.neumes[1].kind).toBe('scandicus');
      expect(four.neumes[1].notes[2].verticalEpisema, 'mark kept').toBe(true);
      await clickNote(page, 's5-4');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[1].notes.map((n) => n.id),
        )
        .toEqual(['s5-1', 's5-2', 's5-3']);
      expect((await savedDocument(page)).neumes[1].kind).toBe('scandicus');
      await clickNote(page, 's5-2');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1].kind)
        .toBe('podatus');
      for (let i = 0; i < 3; i++) await undo(page).click();
      await expectMarked();
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(four);
      await undo(page).click();
      await expectMarked();
      await clickNote(page, 'c5-3');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[3])
        .toMatchObject({
          kind: 'climacus',
          notes: [
            { id: 'c5-0' },
            { id: 'c5-1' },
            { id: 'c5-2' },
            { id: 'c5-4' },
          ],
        });
      await undo(page).click();
      await expectMarked();

      // A final-note mora on a five-note Climacus is kept on its stable note
      // when an earlier note is deleted and removed, not transferred, with
      // its note; Undo and Redo are exact.
      await clickNote(page, 'c5-0');
      await property(page, 'Mora scope').selectOption('final');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[3].notes.map((n) => n.mora ?? 0),
        )
        .toEqual([0, 0, 0, 0, 1]);
      const scoped = await savedDocument(page);
      await clickNote(page, 'c5-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[3].notes.map((n) => [
            n.id,
            n.mora ?? 0,
          ]),
        )
        .toEqual([
          ['c5-0', 0],
          ['c5-2', 0],
          ['c5-3', 0],
          ['c5-4', 1],
        ]);
      const keptMark = (await savedDocument(page)).neumes[3];
      expect(keptMark.kind).toBe('climacus');
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);
      await redo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes[3])
        .toEqual(keptMark);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);
      await clickNote(page, 'c5-4');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[3].notes.length)
        .toBe(4);
      expect(
        (await savedDocument(page)).neumes[3].notes.every((n) => !n.mora),
        'mora not transferred',
      ).toBe(true);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);
      // Moving the marked note keeps the mark on it.
      await clickNote(page, 'c5-4');
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[3].notes.map((n) => [
            n.staffPosition,
            n.mora ?? 0,
          ]),
        )
        .toEqual([
          [7, 0],
          [6, 0],
          [4, 0],
          [3, 0],
          [0, 1],
        ]);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);

      // A final note on a four-note Scandicus too, kept across a refresh.
      await clickNote(page, 's4-1');
      await property(page, 'Mora scope').selectOption('final');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[0].notes.map((n) => n.mora ?? 0),
        )
        .toEqual([0, 0, 0, 1]);
      const bytes = await cachedText(page);
      expect(JSON.parse(bytes ?? 'null').version).toBe(11);
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(note(page, 's4-3')).toBeVisible();
      expect(await cachedText(page), 'refresh keeps marked bytes').toBe(bytes);
    });

    test('a vertical episema authored on the crowded five-note Scandicus is drawn, undone, redone and kept across a refresh', async ({
      page,
    }) => {
      // PR #81: this contour formerly had no local tick placement.
      await hydrate(
        page,
        file({
          neumes: [
            scandicus(
              'crowded',
              [-2, -1, 0, 2, 3],
              Object.fromEntries(
                [0, 1, 2, 3, 4].map((i) => [
                  i,
                  { episema: true, ...(i === 4 ? { mora: 1 } : {}) },
                ]),
              ),
            ),
          ],
        }),
      );
      const before = await savedDocument(page);
      await clickNote(page, 'crowded-1');
      await property(page, 'Vertical episema').selectOption('on');
      const expected: SavedDocument = {
        ...before,
        neumes: [
          {
            ...before.neumes[0],
            notes: before.neumes[0].notes.map((n, i) =>
              i === 1 ? { ...n, verticalEpisema: true } : n,
            ),
          },
        ],
      };
      await expect.poll(() => savedDocument(page)).toEqual(expected);
      const tick = page.locator(
        '[data-neume-id="crowded"] .score__vertical-episema',
      );
      await expect(tick).toHaveCount(1);
      // The tick's drawn length (score units) from the shared geometry.
      expect(
        await tick.evaluate((t) => (t as SVGGraphicsElement).getBBox().height),
      ).toBe(7);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(before);
      await expect(tick).toHaveCount(0);
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(expected);
      const bytes = await cachedText(page);
      await page.reload();
      await expect(tick).toHaveCount(1);
      expect(await cachedText(page)).toBe(bytes);
    });

    test('deleting a Pes subtripunctis note that leaves four descending notes makes a four-note Climacus that keeps marks, B, lyrics and labels across a refresh; equal survivors are rejected', async ({
      page,
    }) => {
      const pes = (id: string, pitches: number[], marks?: Marks) =>
        neume('pes-subpunctis', id, pitches, marks);
      const pesFile = file({
        neumes: [
          pes('pf', [4, 6, 5, 3, 2], {
            2: { verticalEpisema: true },
            3: { episema: true },
            4: { mora: 1 },
          }),
          pes('pa', [4, 5, 3, 2, 1]),
          pes('pe', [4, 5, 4, 3, 2]),
        ],
        syllables: [syl('p1', 'Ky', 'pf'), syl('p2', 'ri', 'pa')],
        accidentals: [{ id: 'pacc', kind: 'flat', ownerNoteId: 'pf-2' }],
      });
      await hydrate(page, pesFile);
      const pesBefore = await savedDocument(page);

      // Marked first-note deletion: marks, B ownership and lyric anchor kept.
      await clickNote(page, 'pf-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0].kind)
        .toBe('climacus');
      const normalized = await savedDocument(page);
      expect(
        normalized.neumes[0].notes.map((n) => [
          n.id,
          n.mora ?? 0,
          !!n.episema,
          !!n.verticalEpisema,
        ]),
      ).toEqual([
        ['pf-1', 0, false, false],
        ['pf-2', 0, false, true],
        ['pf-3', 0, true, false],
        ['pf-4', 1, false, false],
      ]);
      expect(normalized.accidentals).toEqual(pesBefore.accidentals);
      expect(normalized.syllables).toEqual(pesBefore.syllables);
      await expect(note(page, 'pf-4')).toHaveAttribute(
        'aria-label',
        /fourth note of four-note climacus/,
      );
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(pesBefore);
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(normalized);

      // The normalized group reloads unchanged; a refresh resets history.
      const bytes = await cachedText(page);
      expect(JSON.parse(bytes ?? 'null').version).toBe(11);
      await page.reload();
      await expect(note(page, 'pf-4')).toHaveAttribute(
        'aria-label',
        /fourth note of four-note climacus/,
      );
      expect(await cachedText(page), 'normalized group reloads').toBe(bytes);
      await expect(undo(page)).toBeDisabled();

      await hydrate(page, pesFile);
      // Unmarked apex deletion with descending survivors.
      await clickNote(page, 'pa-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1])
        .toMatchObject({
          kind: 'climacus',
          notes: [
            { id: 'pa-0' },
            { id: 'pa-2' },
            { id: 'pa-3' },
            { id: 'pa-4' },
          ],
        });
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(pesBefore);
      // Through CN-5B-7 equal adjacent survivors stayed rejected with an
      // announcement ('two equal adjacent pitches'). Since CN-5B-8 the
      // relaxed deletion keeps them as one unnamed group, and one Undo
      // restores the Pes subtripunctis.
      await clickNote(page, 'pe-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => {
          const group = (await savedDocument(page)).neumes.find(
            (n) => n.id === 'pe',
          );
          return (
            group && {
              kind: group.kind,
              notes: group.notes.map((n) => n.staffPosition),
            }
          );
        })
        .toEqual({ kind: null, notes: [4, 4, 3, 2] });
      await expect(announcement(page)).not.toContainText('Edit rejected');
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(pesBefore);
    });

    test('the clef-boundary Insert controls insert five-note groups before and after the clef with fresh IDs', async ({
      page,
    }) => {
      for (const { family } of families) {
        await hydrate(
          page,
          file({
            neumes: [punctum('a', 2), punctum('b', 3)],
            clefChanges: [
              {
                id: 'C',
                clef: { type: 'c', staffLine: 3 },
                beforeNeumeId: 'b',
                beforeDivisionId: null,
              },
            ],
          }),
        );
        await chooseVariant(page, family, label(family, 5));
        await primary(page, 'Select').click();
        for (const side of ['after', 'before']) {
          await page.locator('[data-clef-change-id="C"]').click();
          const known = await neumeIds(page);
          await page
            .getByRole('button', {
              name: `Insert ${label(family, 5)} ${side} clef`,
              exact: true,
            })
            .click();
          await expect
            .poll(
              async () =>
                (await savedDocument(page)).neumes.filter(
                  (n) => !known.has(n.id),
                ).length,
            )
            .toBe(1);
          const after = await savedDocument(page);
          const added = after.neumes.filter((n) => !known.has(n.id));
          expect(added.map((n) => [n.kind, n.notes.length])).toEqual([
            [family.toLowerCase(), 5],
          ]);
          expect(distinctIds(after.neumes)).toBe(true);
          const anchor = after.clefChanges[0].beforeNeumeId;
          if (side === 'after') expect(anchor).toBe(added[0].id);
          else
            expect(
              after.neumes[
                after.neumes.findIndex((n) => n.id === added[0].id) + 1
              ].id,
            ).toBe(anchor);
        }
      }
    });

    test('engraved specimens keep every group whole across systems in a contained page with one palette Tab stop', async ({
      page,
    }) => {
      await hydrate(
        page,
        file({
          neumes: [
            punctum('a', 2),
            scandicus('sc3', [2, 3, 4]),
            scandicus('scq', [2, 3, 5], { 1: { form: 'quilisma' } }),
            scandicus('fig34a', [2, 3, 4, 6]),
            scandicus('fig34b', [1, 2, 3, 4, 6]),
            scandicus('s4-step', [1, 2, 3, 4]),
            scandicus('s4-skip', [0, 2, 4, 6]),
            scandicus('s5-mixed', [-2, 0, 1, 4, 5]),
            climacus('cl3', [5, 4, 3]),
            climacus('dem40', [6, 5, 4, 3]),
            climacus('c4-skip', [8, 5, 3, 0]),
            climacus('c5-step', [6, 5, 4, 3, 2]),
            climacus('c5-mixed', [7, 4, 3, 1, -2]),
            scandicus('s-signs', [1, 2, 3, 4, 6], {
              0: { episema: true },
              1: { verticalEpisema: true },
              2: { episema: true, verticalEpisema: true },
              4: { episema: true },
            }),
            climacus('c-signs', [6, 5, 4, 3, 2], {
              0: { episema: true },
              2: { verticalEpisema: true },
              4: { episema: true, verticalEpisema: true },
            }),
            scandicus('s-flat', [2, 3, 5, 6]),
            scandicus('s4-mora', [2, 3, 4, 6], { 3: { mora: 1 } }),
            scandicus('s5-mora', [1, 2, 3, 4, 6], {
              2: { verticalEpisema: true },
              4: { mora: 1 },
            }),
            climacus('c4-mora', [6, 5, 4, 3], { 3: { mora: 1 } }),
            climacus('c5-mora', [7, 6, 5, 4, 3], {
              1: { episema: true },
              4: { mora: 1 },
            }),
            ...Array.from({ length: 12 }, (_, i) =>
              i % 2
                ? climacus(`wrap${i}`, [6, 5, 4, 3, 2])
                : scandicus(`wrap${i}`, [1, 2, 3, 4, 6]),
            ),
          ],
          syllables: [
            syl('l1', 'Al', 'a'),
            syl('l2', 'le', 'sc3', 'continuation'),
            syl('l3', 'lú', 'scq', 'continuation'),
            syl('l4', 'ia', 'fig34a', 'continuation'),
            syl('l5', 'Ky', 'fig34b'),
            syl('l6', 'ri', 's4-step', 'continuation'),
            syl('l7', 'e', 's4-skip', 'continuation'),
            syl('l8', 'e', 's5-mixed'),
            syl('l9', 'lé', 'cl3', 'continuation'),
            syl('l10', 'i', 'dem40', 'continuation'),
            syl('l11', 'son', 'c4-skip', 'continuation'),
            syl('l12', 'Chri', 'c5-step'),
            syl('l13', 'ste', 'c5-mixed', 'continuation'),
            syl('l14', 'e', 's-signs'),
            syl('l15', 'lé', 'c-signs', 'continuation'),
            syl('l16', 'i', 's-flat', 'continuation'),
            syl('l17', 'son', 'wrap0', 'continuation'),
          ],
          accidentals: [{ id: 'acc', kind: 'flat', ownerNoteId: 's-flat-2' }],
        }),
      );
      expect(await pageContained(page)).toBe(true);
      await expect(paletteTabStops(page)).toHaveCount(1);
      const groups = [
        ...(await renderedGroups(page, 'scandicus')),
        ...(await renderedGroups(page, 'climacus')),
      ];
      expect(groups).toHaveLength(31);
      for (const group of groups) {
        expect(group.notes).toBeGreaterThanOrEqual(3);
        expect(group.notes).toBeLessThanOrEqual(5);
        expect(group.width).toBeGreaterThan(0);
        // A whole group on one system, never split across two.
        expect(group.height).toBeLessThan(200);
      }
      expect(await systemCount(page)).toBeGreaterThan(1);
    });
  });
}
