import { expect, test } from '@playwright/test';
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

// Pes subbipunctis and Pes subtripunctis (Stage 9B-1, ADR 0023 and its
// Stage 9B-2 amendment): the Podatus family split control, placement,
// recall, contextual editing, normalization and persistence on the
// production preview. Migrated from
// docs/verification/pes-subpunctis/browser-check.mjs (M2.7).
// Contract: docs/editor-interactions.md, "Podatus family split control
// (Stage 9B-1)" and "Scandicus and Climacus family split controls (Stage
// 9B-2)".
test.use({ baseURL: previewOrigin });

const title = 'Stage 9B-1 pes subpunctis';
// The kind arrived in native version 7; the driver's fixtures are version 8.
const file = (document: Record<string, unknown> = {}) =>
  nativeFile(8, title, document);
const pes = (
  id: string,
  pitches: number[],
  marks?: Parameters<typeof neume>[3],
) => neume('pes-subpunctis', id, pitches, marks);
const syl = (
  id: string,
  text: string,
  at: string,
  boundaryBefore = 'word',
) => ({ id, text, startsAtNeumeId: at, boundaryBefore });

const Podatus = 'Podatus';
const Punctum = 'Punctum';
const variants = [
  { name: 'Pes subbipunctis', count: 4 },
  { name: 'Pes subtripunctis', count: 5 },
] as const;

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 1100 });
    });

    test('the Podatus menu browses, dismisses, resets to the primary and switches menus without editing the score', async ({
      page,
    }) => {
      const original = await hydrate(page, file());
      const unchanged = async () =>
        expect(await cachedText(page), 'no score edit').toBe(original);

      await chevron(page, Podatus).click();
      await expect(menus(page)).toHaveCount(1);
      await expect(familyMenu(page, Podatus)).toBeVisible();
      await expect(chevron(page, Podatus)).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await expect(menuItem(page, Podatus, 'Podatus')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(menuItem(page, Podatus, 'Pes subbipunctis')).toBeFocused();
      await expectMenuInViewport(page);
      await page.keyboard.press('Escape');
      await expect(chevron(page, Podatus)).toBeFocused();
      await expect(menus(page)).toHaveCount(0);
      await expectActiveVariant(page, Podatus, null);
      await unchanged();

      await chooseVariant(page, Podatus, 'Pes subtripunctis');
      await expect(pressedTools(page)).toHaveCount(0);

      // Primary Podatus with the menu open: plain Podatus, menu closed,
      // focus on the primary; no stale open state.
      await chevron(page, Podatus).click();
      await expect(
        menuItem(page, Podatus, 'Pes subtripunctis'),
      ).toHaveAttribute('aria-checked', 'true');
      await primary(page, Podatus).click();
      await expect(menus(page)).toHaveCount(0);
      await expectActiveVariant(page, Podatus, 'Podatus');
      await expect(pressedTools(page)).toHaveAccessibleName(Podatus);
      await expect(primary(page, Podatus)).toBeFocused();
      await unchanged();
      await chevron(page, Podatus).click();
      await expect(familyMenu(page, Podatus)).toBeVisible();

      // Cross-menu switching never leaves two menus open or edits.
      await chevron(page, Punctum).click();
      await expect(menus(page)).toHaveCount(1);
      await expect(familyMenu(page, Punctum)).toBeVisible();
      if (await exposed(chevron(page, Podatus))) {
        await chevron(page, Podatus).click();
      } else {
        // At 320px the open Punctum menu covers the wrapped Podatus chevron
        // (documented); switch with the keyboard instead.
        expect(width).toBe(320);
        await page.keyboard.press('Escape');
        await expect(menus(page)).toHaveCount(0);
        await expect(chevron(page, Punctum)).toBeFocused();
        await arrowTo(page, chevron(page, Podatus));
        await page.keyboard.press('Enter');
      }
      await expect(menus(page)).toHaveCount(1);
      await expect(familyMenu(page, Podatus)).toBeVisible();
      await page.keyboard.press('Escape');
      await chevron(page, Punctum).click();
      await page.keyboard.press('Escape');
      await expect(menus(page)).toHaveCount(0);
      await unchanged();

      // Tab leaves and closes.
      await chevron(page, Podatus).click();
      await page.keyboard.press('Tab');
      await expect(menus(page)).toHaveCount(0);
      await unchanged();

      // A dismissal-only score click; then I and T.
      await chooseVariant(page, Podatus, 'Pes subtripunctis');
      await chevron(page, Podatus).click();
      const point = await staffPoint(page, 2);
      await page.mouse.click(point.x, point.y);
      await expect(menus(page)).toHaveCount(0);
      await expect(chevron(page, Podatus)).toBeFocused();
      await unchanged();
      await page.keyboard.press('i');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes.map((n) => [
            n.kind,
            n.notes.length,
          ]),
        )
        .toEqual([['pes-subpunctis', 5]]);
      await page.keyboard.press('t');
      await expect(chevron(page, Podatus)).toBeFocused();
      await undo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toEqual([]);
    });

    test(
      'each variant previews its ink, places its exact contour with Undo and Redo, stays armed and is recalled by I and T',
      // Hosted CI smoke: the representative neume-palette placement
      // workflow at 1440px (docs/testing.md).
      { tag: width === 1440 ? ['@smoke'] : [] },
      async ({ page }) => {
        await hydrate(page, file());
        for (const { name, count } of variants) {
          await chooseVariant(page, Podatus, name);
          // A Podatus body and one diamond per later note.
          const first = await placeAt(page, 2, count - 1);
          const second = await placeAt(page, 3, count - 1);
          expect([first.kind, second.kind]).toEqual([
            'pes-subpunctis',
            'pes-subpunctis',
          ]);
          expect(contours([first, second])).toEqual(
            count === 4
              ? [
                  [2, 3, 2, 1],
                  [3, 4, 3, 2],
                ]
              : [
                  [2, 3, 2, 1, 0],
                  [3, 4, 3, 2, 1],
                ],
          );
          expect(distinctIds((await savedDocument(page)).neumes)).toBe(true);
          expect((await saved(page)).version).toBe(11);
          await expectActiveVariant(page, Podatus, name);

          // Each placement is one history entry: Undo removes exactly the
          // second group and its ink; Redo restores it with its IDs.
          const placed = await savedDocument(page);
          await undo(page).click();
          await expect
            .poll(async () =>
              (await savedDocument(page)).neumes.map((n) => n.id),
            )
            .toEqual(
              placed.neumes.filter((n) => n.id !== second.id).map((n) => n.id),
            );
          await expect(
            page.locator(`[data-neume-id="${second.id}"]`),
          ).toHaveCount(0);
          await redo(page).click();
          await expect.poll(() => savedDocument(page)).toEqual(placed);

          await primary(page, 'Select').click();
          await clickNote(page, first.notes[0].id);
          await page.keyboard.press('t');
          await expect(chevron(page, Podatus)).toBeFocused();
          await expectActiveVariant(page, Podatus, null);
          const before = new Set(
            (await savedDocument(page)).neumes.map((n) => n.id),
          );
          await page.keyboard.press('i');
          await expect
            .poll(async () =>
              (await savedDocument(page)).neumes
                .filter((n) => !before.has(n.id))
                .map((n) => [n.kind, n.notes.length]),
            )
            .toEqual([['pes-subpunctis', count]]);
          await primary(page, Podatus).click();
          await expectActiveVariant(page, Podatus, 'Podatus');
        }
      },
    );

    test('keyboard-only variant choice inserts with I; refresh, Export and Import keep the bytes; a version-6 file is rejected', async ({
      page,
    }) => {
      await hydrate(page, file());
      // Setup: focus the primary Podatus as the roving stop, unactivated.
      await primary(page, Podatus).focus();
      await page.keyboard.press('ArrowRight');
      await expect(chevron(page, Podatus)).toBeFocused();
      const beforeMenu = await cachedText(page);
      await page.keyboard.press('Enter');
      await page.keyboard.press('End');
      // Stage 10B appended Epiphonus and Augmentative pes (Dominican).
      await expect(
        menuItem(page, Podatus, 'Augmentative pes (Dominican)'),
      ).toBeFocused();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await expect(menuItem(page, Podatus, 'Pes subtripunctis')).toBeFocused();
      await page.keyboard.press('Home');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expectActiveVariant(page, Podatus, 'Pes subbipunctis');
      expect(await cachedText(page)).toBe(beforeMenu);
      await page.keyboard.press('Escape');
      await expect(pressedTools(page)).toHaveAccessibleName('Select');
      await page.keyboard.press('i');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes.map((n) => n.notes.length),
        )
        .toEqual([4]);

      const bytes = await cachedText(page);
      if (bytes === null) throw Error('Nothing saved');
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(
        page.locator('[data-neume-kind="pes-subpunctis"]'),
      ).toHaveCount(1);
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

      // Intentional legacy check: a v6 file containing the kind (introduced
      // in v7) is rejected and leaves the score.
      const imported = await cachedText(page);
      await importThroughFileInput(
        page,
        JSON.stringify({ ...JSON.parse(exported.text), version: 6 }),
      );
      await expect(importAlert(page)).toContainText('Import failed');
      expect(await cachedText(page)).toBe(imported);
    });

    test('constituents own their pointer targets and marks; invalid moves and deletions are rejected; deletion normalizes with history', async ({
      page,
    }) => {
      await hydrate(
        page,
        file({
          neumes: [
            pes('k', [6, 7, 6, 4, 3]),
            pes('p', [2, 4, 3, 2]),
            pes('b', [5, 6, 5, 4]),
          ],
          syllables: [syl('s1', 'Chri', 'k'), syl('s2', 'ste', 'p')],
        }),
      );
      for (const [id, count] of [
        ['k', 5],
        ['p', 4],
        ['b', 4],
      ] as const)
        for (let i = 0; i < count; i++)
          expect(await ownerAtCentre(page, `${id}-${i}`)).toBe(`${id}-${i}`);

      await clickNote(page, 'k-3');
      await expect(note(page, 'k-3')).toHaveAttribute(
        'aria-label',
        /fourth note of pes subtripunctis/,
      );
      // Owner-approved matrix: exactly None and Final note.
      const mora = property(page, 'Mora scope');
      await expect(mora).toBeEnabled();
      await expect(mora.locator('option')).toHaveText(['None', 'Final note']);
      await property(page, 'Vertical episema').selectOption('on');
      await property(page, 'Horizontal episema').selectOption('on');
      await clickNote(page, 'b-2');
      await property(page, 'Written accidental').selectOption('flat');
      await expect
        .poll(async () => (await savedDocument(page)).accidentals.length)
        .toBe(1);
      const marked = await savedDocument(page);
      expect(marked.neumes[0].notes[3]).toMatchObject({
        episema: true,
        verticalEpisema: true,
      });
      expect(marked.accidentals[0].ownerNoteId).toBe('b-0');
      const expectMarked = () =>
        expect.poll(() => savedDocument(page)).toEqual(marked);

      // The inner diamond cannot reach the apex.
      await clickNote(page, 'k-2');
      await page.keyboard.press('ArrowUp');
      await expect(announcement(page)).toContainText('strictly descend');
      expect(await savedDocument(page)).toEqual(marked);
      // A valid single move keeps IDs.
      await clickNote(page, 'k-4');
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(async () => contours((await savedDocument(page)).neumes)[0])
        .toEqual([6, 7, 6, 4, 2]);
      await undo(page).click();
      await expectMarked();
      // Whole-group transposition.
      await clickNote(page, 'p-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => contours((await savedDocument(page)).neumes)[1])
        .toEqual([3, 5, 4, 3]);
      await undo(page).click();
      await expectMarked();

      // Four-note deletion normalizes to a Climacus (Stage 9B-1).
      await clickNote(page, 'p-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1].kind)
        .toBe('climacus');
      const reduced = await savedDocument(page);
      expect(reduced.neumes[1].notes.map((n) => n.id)).toEqual([
        'p-1',
        'p-2',
        'p-3',
      ]);
      await undo(page).click();
      await expectMarked();
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(reduced);
      await undo(page).click();
      await expectMarked();

      // Stage 9B-2 amendment (ADR 0023): deleting the first note of
      // [6,7,6,4,3] leaves four strictly descending notes, a four-note
      // Climacus that keeps IDs and the ictus marks on k-3.
      await clickNote(page, 'k-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0].kind)
        .toBe('climacus');
      const climacus4 = (await savedDocument(page)).neumes[0];
      expect(climacus4.notes.map((n) => n.id)).toEqual([
        'k-1',
        'k-2',
        'k-3',
        'k-4',
      ]);
      expect(climacus4.notes[2]).toMatchObject({
        episema: true,
        verticalEpisema: true,
      });
      await undo(page).click();
      await expectMarked();
      // Through CN-5B-7 equal adjacent survivors were rejected with an
      // announcement ('two equal adjacent pitches'). Since CN-5B-8 the
      // relaxed deletion keeps them as one unnamed group, and one Undo
      // restores the figure.
      await clickNote(page, 'k-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => {
          const group = (await savedDocument(page)).neumes.find(
            (n) => n.id === 'k',
          );
          return (
            group && {
              kind: group.kind,
              notes: group.notes.map((n) => n.staffPosition),
            }
          );
        })
        .toEqual({ kind: null, notes: [6, 6, 4, 3] });
      await expect(announcement(page)).not.toContainText('Edit rejected');
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(marked);

      // Final-note mora: kept on its stable note through deletion of an
      // earlier note, removed (not transferred) with its note.
      await clickNote(page, 'p-1');
      await property(page, 'Mora scope').selectOption('final');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[1].notes.map((n) => n.mora ?? 0),
        )
        .toEqual([0, 0, 0, 1]);
      const scoped = await savedDocument(page);
      await clickNote(page, 'p-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1])
        .toMatchObject({ kind: 'climacus' });
      const withMora = (await savedDocument(page)).neumes[1];
      expect(withMora.notes.map((n) => [n.id, n.mora ?? 0])).toEqual([
        ['p-1', 0],
        ['p-2', 0],
        ['p-3', 1],
      ]);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);
      await redo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1])
        .toEqual(withMora);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);
      await clickNote(page, 'p-3');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[1].kind)
        .toBe('torculus');
      expect(
        (await savedDocument(page)).neumes[1].notes.every((n) => !n.mora),
        'mora not transferred',
      ).toBe(true);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(scoped);

      // A five-note final mora combined with the ictus episemata survives a
      // refresh unchanged.
      await clickNote(page, 'k-0');
      await property(page, 'Mora scope').selectOption('final');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[0].notes.map((n) => [
            n.mora ?? 0,
            !!n.episema,
            !!n.verticalEpisema,
          ]),
        )
        .toEqual([
          [0, false, false],
          [0, false, false],
          [0, false, false],
          [0, true, true],
          [1, false, false],
        ]);
      const bytes = await cachedText(page);
      expect(JSON.parse(bytes ?? 'null').version).toBe(11);
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(note(page, 'k-4')).toBeVisible();
      expect(await cachedText(page), 'refresh keeps marked bytes').toBe(bytes);
    });

    test('the clef-boundary Insert controls insert a five-note group before and after the clef with fresh IDs', async ({
      page,
    }) => {
      await hydrate(
        page,
        file({
          neumes: [neume('punctum', 'a', [2]), neume('punctum', 'b', [3])],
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
      await chooseVariant(page, Podatus, 'Pes subtripunctis');
      await primary(page, 'Select').click();
      for (const side of ['after', 'before']) {
        const clef = page.locator('[data-clef-change-id="C"]');
        await clef.click();
        const before = await savedDocument(page);
        await page
          .getByRole('button', {
            name: `Insert Pes subtripunctis ${side} clef`,
            exact: true,
          })
          .click();
        await expect
          .poll(async () => (await savedDocument(page)).neumes.length)
          .toBe(before.neumes.length + 1);
        const after = await savedDocument(page);
        const added = after.neumes.filter(
          (n) => !before.neumes.some((o) => o.id === n.id),
        );
        expect(added.map((n) => [n.kind, n.notes.length])).toEqual([
          ['pes-subpunctis', 5],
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
    });

    test('engraved specimens keep every group whole across systems in a contained page with one palette Tab stop', async ({
      page,
    }) => {
      await hydrate(
        page,
        file({
          neumes: [
            neume('punctum', 'a', [2]),
            pes('bi-line', [2, 4, 3, 2]),
            pes('bi-space', [1, 3, 2, 1]),
            pes('bi-wide', [0, 4, 2, -1]),
            pes('tri-line', [2, 5, 4, 3, 2], { 4: { mora: 1 } }),
            pes('tri-space', [1, 4, 3, 2, 1]),
            neume('punctum', 'z', [3]),
            pes('christe', [6, 7, 6, 4, 3], { 3: { verticalEpisema: true } }),
            pes('kyrie', [2, 3, 2, 0, -1], { 3: { verticalEpisema: true } }),
            pes('signs', [2, 4, 3, 2], {
              0: { episema: true },
              1: { episema: true },
              2: { verticalEpisema: true },
              3: { episema: true, verticalEpisema: true, mora: 1 },
            }),
            pes('bi-mora', [1, 3, 2, 1], { 3: { mora: 1 } }),
            pes('tri-signs', [6, 7, 6, 4, 3], {
              3: { verticalEpisema: true },
              4: { episema: true, mora: 1 },
            }),
            pes('flat', [5, 6, 5, 4]),
            ...Array.from({ length: 10 }, (_, i) =>
              pes(`wrap${i}`, i % 2 ? [2, 4, 3, 2] : [1, 4, 3, 2, 1]),
            ),
          ],
          syllables: [
            syl('l1', 'in', 'a'),
            syl('l2', 'ten', 'bi-line', 'continuation'),
            syl('l3', 'tá', 'bi-space', 'continuation'),
            syl('l4', 'ti', 'bi-wide', 'continuation'),
            syl('l5', 'o', 'tri-line', 'continuation'),
            syl('l6', 'nem', 'tri-space', 'continuation'),
            syl('l7', 'Chri', 'z'),
            syl('l8', 'ste', 'christe', 'continuation'),
            syl('l9', 'e', 'kyrie'),
            syl('l10', 'lé', 'signs', 'continuation'),
            syl('l11', 'i', 'flat', 'continuation'),
            syl('l12', 'son', 'wrap0', 'continuation'),
          ],
          accidentals: [{ id: 'acc', kind: 'flat', ownerNoteId: 'flat-0' }],
        }),
      );
      expect(await pageContained(page)).toBe(true);
      await expect(paletteTabStops(page)).toHaveCount(1);
      const groups = await renderedGroups(page, 'pes-subpunctis');
      expect(groups).toHaveLength(21);
      for (const group of groups) {
        expect(group.notes === 4 || group.notes === 5).toBe(true);
        expect(group.width).toBeGreaterThan(0);
        // A whole group on one system, never split across two.
        expect(group.height).toBeLessThan(160);
      }
      expect(await systemCount(page)).toBeGreaterThan(1);
    });
  });
}
