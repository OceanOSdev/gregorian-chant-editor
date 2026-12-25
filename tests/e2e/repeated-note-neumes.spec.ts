import { expect, test } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  chevron,
  chooseVariant,
  clickNote,
  contours,
  expectActiveVariant,
  familyMenu,
  hydrate,
  menuItem,
  menus,
  nativeFile,
  neume,
  note,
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
  tools,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  exportThroughDownload,
  importAlert,
  importThroughFileChooser,
  importThroughFileInput,
  undo,
  redo,
} from './helpers/preview-document.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// Bistropha and Tristropha (Stage 9A, ADR 0022): the Punctum family split
// control, placement of whole repeated-note groups, recall, contextual
// editing and persistence on the production preview. Migrated from
// docs/verification/repeated-note-neumes/browser-check.mjs (M2.7).
// Contract: docs/editor-interactions.md, "Punctum family split control
// (Stage 9A)".
test.use({ baseURL: previewOrigin });

// Bistropha arrived in native version 6, so the driver's empty v6 file loads.
const empty = nativeFile(6, 'Stage 9A repeated square heads');
// A repeated group at one pitch, optionally with the same marks on every
// head.
const repeated = (
  kind: string,
  id: string,
  pitch: number,
  marks: { episema?: boolean; verticalEpisema?: boolean } = {},
) => {
  const count = kind === 'bistropha' ? 2 : 3;
  return neume(
    kind,
    id,
    Array(count).fill(pitch),
    Object.fromEntries(Array.from({ length: count }, (_, i) => [i, marks])),
  );
};

const Punctum = 'Punctum';

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 1100 });
    });

    test('the Punctum menu browses, dismisses and switches tools without editing the score', async ({
      page,
    }) => {
      const original = await hydrate(page, empty);
      const unchanged = async () =>
        expect(await cachedText(page), 'no score edit').toBe(original);

      // Pointer opening focuses the remembered item; arrows browse; Escape
      // restores chevron focus and arms nothing.
      await chevron(page, Punctum).click();
      await expect(menuItem(page, Punctum, 'Punctum')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(menuItem(page, Punctum, 'Bistropha')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(menus(page)).toHaveCount(0);
      await expect(chevron(page, Punctum)).toBeFocused();
      await expectActiveVariant(page, Punctum, null);
      await unchanged();

      // Choosing Tristropha arms it; ordinary Punctum is not pressed.
      await chooseVariant(page, Punctum, 'Tristropha');
      await chevron(page, Punctum).click();
      await expect(menuItem(page, Punctum, 'Tristropha')).toHaveAttribute(
        'aria-checked',
        'true',
      );
      await page.keyboard.press('Escape');
      await expect(pressedTools(page)).toHaveCount(0);
      await expectActiveVariant(page, Punctum, 'Tristropha');

      // Tab leaves and closes; an outside click closes; neither edits.
      await chevron(page, Punctum).click();
      await page.keyboard.press('Tab');
      await expect(menus(page)).toHaveCount(0);
      await expectActiveVariant(page, Punctum, 'Tristropha');
      await chevron(page, Punctum).click();
      await page.getByRole('heading', { level: 1 }).click();
      await expect(menus(page)).toHaveCount(0);
      await unchanged();

      // Primary Punctum with the menu open: arms Punctum, closes the menu
      // and keeps focus on the primary button. No stale open state remains.
      await chevron(page, Punctum).click();
      await expect(menus(page)).toHaveCount(1);
      await primary(page, Punctum).click();
      await expect(menus(page)).toHaveCount(0);
      await expectActiveVariant(page, Punctum, 'Punctum');
      await expect(pressedTools(page)).toHaveAccessibleName(Punctum);
      await expect(primary(page, Punctum)).toBeFocused();
      await unchanged();
      await chevron(page, Punctum).click();
      await expect(familyMenu(page, Punctum)).toBeVisible();
      await page.keyboard.press('Escape');

      // A score click that only dismisses the menu is consumed and returns
      // focus to the chevron, so I and T keep working.
      await chooseVariant(page, Punctum, 'Tristropha');
      await chevron(page, Punctum).click();
      const point = await staffPoint(page, 2);
      await page.mouse.click(point.x, point.y);
      await expect(menus(page)).toHaveCount(0);
      await expect(chevron(page, Punctum)).toBeFocused();
      await expectActiveVariant(page, Punctum, 'Tristropha');
      await unchanged();
      await page.keyboard.press('i');
      await expect
        .poll(async () => (await savedDocument(page)).neumes.map((n) => n.kind))
        .toEqual(['tristropha']);
      await page.keyboard.press('t');
      await expect(chevron(page, Punctum)).toBeFocused();
      await undo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toEqual([]);

      // Clicking another exposed control while the menu is open closes it
      // and that control keeps its native focus. (At 320px the open menu
      // covers wrapped neighbours, so Select, before the family, is used.)
      await chevron(page, Punctum).click();
      const select = primary(page, 'Select');
      await select.click();
      await expect(menus(page)).toHaveCount(0);
      await expect(select).toBeFocused();
      expect((await savedDocument(page)).neumes).toEqual([]);
      await primary(page, Punctum).click();
      await expectActiveVariant(page, Punctum, 'Punctum');
      await expect(pressedTools(page)).toHaveAccessibleName(Punctum);
    });

    test('Bistropha and Tristropha preview every head, place same-pitch groups and stay armed for recall', async ({
      page,
    }) => {
      await hydrate(page, empty);
      for (const [variant, count] of [
        ['Bistropha', 2],
        ['Tristropha', 3],
      ] as const) {
        const kind = variant.toLowerCase();
        await chooseVariant(page, Punctum, variant);
        const first = await placeAt(page, 2, count);
        const second = await placeAt(page, 3, count);
        expect([first.kind, second.kind]).toEqual([kind, kind]);
        expect(contours([first, second])).toEqual([
          Array(count).fill(2),
          Array(count).fill(3),
        ]);
        await expectActiveVariant(page, Punctum, variant);
        expect((await saved(page)).version).toBe(11);

        // Select exits placement; T focuses the chevron without re-arming
        // the variant; I inserts the remembered variant.
        await primary(page, 'Select').click();
        await clickNote(page, first.notes[0].id);
        await page.keyboard.press('t');
        await expect(chevron(page, Punctum)).toBeFocused();
        await expectActiveVariant(page, Punctum, null);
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
          .toEqual([[kind, count]]);
        await primary(page, Punctum).click();
        await expectActiveVariant(page, Punctum, 'Punctum');
      }
    });

    test('keyboard-only variant choice inserts with I; refresh, Export and Import keep the bytes; an older format is rejected', async ({
      page,
    }) => {
      await hydrate(page, empty);
      // Setup: put focus on the primary Punctum button, as the roving
      // toolbar stop would after Tab, without activating it.
      await primary(page, Punctum).focus();
      await page.keyboard.press('ArrowRight');
      await expect(chevron(page, Punctum)).toBeFocused();
      const beforeMenu = await cachedText(page);
      await page.keyboard.press('Enter');
      await page.keyboard.press('End');
      await expect(menuItem(page, Punctum, 'Tristropha')).toBeFocused();
      await page.keyboard.press('Enter');
      await expectActiveVariant(page, Punctum, 'Tristropha');
      expect(await cachedText(page)).toBe(beforeMenu);
      await page.keyboard.press('Escape');
      await expect(pressedTools(page)).toHaveAccessibleName('Select');
      await page.keyboard.press('i');
      await expect
        .poll(async () => (await savedDocument(page)).neumes.map((n) => n.kind))
        .toEqual(['tristropha']);

      const bytes = await cachedText(page);
      if (bytes === null) throw Error('Nothing saved');
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(page.locator('[data-neume-kind="tristropha"]')).toHaveCount(
        1,
      );
      expect(await cachedText(page), 'refresh writes nothing').toBe(bytes);

      const exported = await exportThroughDownload(page);
      expect(JSON.parse(exported.text)).toEqual(JSON.parse(bytes));
      await answerNextConfirm(page, true, () =>
        importThroughFileChooser(page, exported.text),
      );
      await expect
        .poll(async () => savedDocument(page))
        .toEqual(comparableDocument(JSON.parse(bytes)));

      // A version-5 file cannot contain the kinds: rejected, cache intact.
      const imported = await cachedText(page);
      await importThroughFileInput(
        page,
        JSON.stringify({ ...JSON.parse(exported.text), version: 5 }),
      );
      await expect(importAlert(page)).toContainText('Import failed');
      expect(await cachedText(page)).toBe(imported);
    });

    test('constituents carry independent marks; mora is unavailable; a single-note pitch change is rejected and whole-group movement and deletion normalize with history', async ({
      page,
    }) => {
      await hydrate(
        page,
        nativeFile(6, 'Stage 9A repeated square heads', {
          neumes: [
            repeated('tristropha', 'tri', 5),
            repeated('bistropha', 'bi', 4),
          ],
        }),
      );
      await clickNote(page, 'tri-1');
      await expect(property(page, 'Mora scope')).toBeDisabled();
      await expect(property(page, 'Mora scope')).toHaveAccessibleDescription(
        /Mora authoring is unavailable for tristropha/,
      );
      await property(page, 'Horizontal episema').selectOption('on');
      await property(page, 'Vertical episema').selectOption('on');
      await property(page, 'Written accidental').selectOption('flat');
      await expect
        .poll(async () => (await savedDocument(page)).accidentals.length)
        .toBe(1);
      const marked = await savedDocument(page);
      // ADR 0021: a repeated B's accidental is owned by its first head.
      expect(marked.accidentals[0].ownerNoteId).toBe('tri-0');
      expect(
        marked.neumes[0].notes.map((n) => [!!n.episema, !!n.verticalEpisema]),
      ).toEqual([
        [false, false],
        [true, true],
        [false, false],
      ]);

      // Selecting values leaves focus on the selected note (Playwright's
      // selectOption, like the driver's programmatic change, does not move
      // focus into the panel). A single-note pitch change is rejected.
      await expect(note(page, 'tri-1')).toBeFocused();
      await expect(note(page, 'tri-1')).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('ArrowUp');
      await expect(announcement(page)).toContainText('same pitch');
      expect(await savedDocument(page)).toEqual(marked);

      // Shift+Enter promotes the neume; the whole group moves.
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => contours((await savedDocument(page)).neumes)[0])
        .toEqual([6, 6, 6]);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(marked);

      // Constituent deletion: Tristropha → Bistropha → Punctum, keeping the
      // survivors' IDs and the first head's flat.
      await clickNote(page, 'tri-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0].kind)
        .toBe('bistropha');
      const reduced = await savedDocument(page);
      expect(reduced.neumes[0].notes.map((n) => n.id)).toEqual([
        'tri-0',
        'tri-2',
      ]);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(marked);
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(reduced);
      await clickNote(page, 'tri-2');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0])
        .toEqual({
          id: 'tri',
          kind: 'punctum',
          notes: [{ id: 'tri-0', staffPosition: 5 }],
        });
      expect((await savedDocument(page)).accidentals).toEqual(
        marked.accidentals,
      );
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(reduced);
    });

    test('engraved specimens render every head of each group in a contained page with one palette Tab stop', async ({
      page,
    }) => {
      // Line and space, both lengths, and both signs on every head.
      const signs = { episema: true, verticalEpisema: true };
      const specimens = [
        repeated('bistropha', 'line-bi', 4),
        repeated('bistropha', 'space-bi', 3),
        repeated('tristropha', 'line-tri', 2),
        repeated('tristropha', 'space-tri', 1),
        repeated('bistropha', 'sign-bi', 4, signs),
        repeated('tristropha', 'sign-tri', 3, signs),
      ];
      await hydrate(
        page,
        nativeFile(6, 'Stage 9A repeated square heads', {
          neumes: specimens,
        }),
      );
      expect(await pageContained(page)).toBe(true);
      await expect(paletteTabStops(page)).toHaveCount(1);
      const groups = await renderedGroups(page);
      expect(groups.map((g) => g.notes)).toEqual(
        specimens.map((n) => n.notes.length),
      );
      for (const group of groups) expect(group.width).toBeGreaterThan(0);
      for (const { id, kind } of specimens)
        await expect(page.locator(`[data-neume-id="${id}"]`)).toHaveAttribute(
          'data-neume-kind',
          kind,
        );
    });
  });
}
