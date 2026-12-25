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
  primary,
  property,
  renderedGroups,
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

// Torculus resupinus, Porrectus flexus, Scandicus flexus and Climacus
// resupinus (Stage 9B-3, ADR 0025): six family split controls, placement,
// recall, contextual editing, normalization and persistence on the
// production preview. Migrated from
// docs/verification/compound-directional-neumes/browser-check.mjs (M2.7).
// Contract: docs/editor-interactions.md, "Compound directional neumes
// (Stage 9B-3)".
test.use({ baseURL: previewOrigin });

const title = 'Stage 9B-3 compound directional neumes';
// The kinds arrived in native version 9.
const file = (document: Record<string, unknown> = {}) =>
  nativeFile(9, title, document);
const syl = (
  id: string,
  text: string,
  at: string,
  boundaryBefore = 'word',
) => ({ id, text, startsAtNeumeId: at, boundaryBefore });

interface Figure {
  kind: string;
  name: string;
  family: string;
  // Down presses from the ordinary item to this one in its menu.
  position: number;
  // A clicked pitch inside the placement range and the default contour.
  first: number;
  contour: number[];
  // Ghost paths: Punctum + Porrectus; Porrectus + fourth head (the join is
  // a rect); Podatus + Clivis; virga + two diamonds + Punctum.
  ink: number;
}
const figures: Figure[] = [
  {
    kind: 'torculus-resupinus',
    name: 'Torculus resupinus',
    family: 'Torculus',
    position: 1,
    first: 2,
    contour: [0, 2, 1, 3],
    ink: 2,
  },
  {
    kind: 'porrectus-flexus',
    name: 'Porrectus flexus',
    family: 'Porrectus',
    position: 1,
    first: 4,
    contour: [0, -2, 1, -1],
    ink: 2,
  },
  {
    kind: 'scandicus-flexus',
    name: 'Scandicus flexus',
    family: 'Scandicus',
    position: 3,
    first: 2,
    contour: [0, 1, 3, 2],
    ink: 2,
  },
  {
    kind: 'climacus-resupinus',
    name: 'Climacus resupinus',
    family: 'Climacus',
    position: 3,
    first: 5,
    contour: [0, -1, -3, -2],
    ink: 4,
  },
];
const families = [
  'Punctum',
  'Podatus',
  'Scandicus',
  'Torculus',
  'Climacus',
  'Porrectus',
];

// One neume of each kind, an extra Torculus resupinus whose middle note
// deletion would leave equal neighbours, lyrics, a division and a B-flat
// (C clef on line 4: staff position 5 is B).
const fixture = file({
  neumes: [
    neume('torculus-resupinus', 'tr', [2, 4, 3, 5]),
    neume('porrectus-flexus', 'pf', [4, 2, 3, 1]),
    neume('scandicus-flexus', 'sf', [2, 3, 5, 4]),
    neume('climacus-resupinus', 'cr', [5, 4, 3, 4]),
    neume('torculus-resupinus', 'tz', [2, 4, 2, 3]),
  ],
  syllables: [
    syl('l1', 'Chri', 'tr'),
    syl('l2', 'ste', 'pf', 'continuation'),
    syl('l3', 'e', 'sf'),
    syl('l4', 'le', 'cr'),
    syl('l5', 'i', 'tz', 'continuation'),
  ],
  divisions: [{ id: 'd1', kind: 'minor', beforeNeumeId: 'sf' }],
  accidentals: [{ id: 'b1', kind: 'flat', ownerNoteId: 'tr-3' }],
});

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 1100 });
    });

    test('each family menu browses to its compound figure, dismisses with Escape and Tab, and only one of six menus is ever open', async ({
      page,
    }) => {
      const original = await hydrate(page, file());
      for (const { family, name, position } of figures) {
        await chevron(page, family).click();
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, family)).toBeVisible();
        for (let i = 0; i < position; i++)
          await page.keyboard.press('ArrowDown');
        await expect(menuItem(page, family, name)).toBeFocused();
        await expectMenuInViewport(page);
        await page.keyboard.press('Escape');
        await expect(chevron(page, family)).toBeFocused();
        await expect(menus(page)).toHaveCount(0);
        await chevron(page, family).click();
        await page.keyboard.press('Tab');
        await expect(menus(page)).toHaveCount(0);
        expect(await cachedText(page)).toBe(original);
      }

      // Cross-menu switching across all six families. Where the open menu
      // covers the next chevron (narrow widths), switch with the keyboard.
      for (const [i, from] of families.entries()) {
        const to = families[(i + 1) % families.length];
        await chevron(page, from).click();
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, from)).toBeVisible();
        if (await exposed(chevron(page, to))) await chevron(page, to).click();
        else {
          await page.keyboard.press('Escape');
          await expect(chevron(page, from)).toBeFocused();
          await arrowTo(page, chevron(page, to));
          await page.keyboard.press('Enter');
        }
        await expect(menus(page)).toHaveCount(1);
        await expect(familyMenu(page, to)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menus(page)).toHaveCount(0);
        await expect(chevron(page, to)).toBeFocused();
      }
      await expect(paletteTabStops(page)).toHaveCount(1);
      expect(await cachedText(page)).toBe(original);
    });

    test('each figure: a dismissal-only score click, I/T recall, then an exact ghost and repeated one-click placement', async ({
      page,
    }) => {
      const original = await hydrate(page, file());
      const empty = JSON.parse(original).document;
      for (const { kind, name, family, first, contour, ink } of figures) {
        // Undo restores the document; its bytes may be re-serialized.
        const unchanged = await cachedText(page);
        await chooseVariant(page, family, name);
        await chevron(page, family).click();
        const point = await staffPoint(page, first);
        await page.mouse.click(point.x, point.y);
        await expect(menus(page)).toHaveCount(0);
        await expect(chevron(page, family)).toBeFocused();
        expect(await cachedText(page), 'the click only dismisses').toBe(
          unchanged,
        );
        await page.keyboard.press('i');
        await expect
          .poll(async () =>
            (await savedDocument(page)).neumes.map((n) => n.kind),
          )
          .toEqual([kind]);
        await page.keyboard.press('t');
        await expect(chevron(page, family)).toBeFocused();
        await undo(page).click();
        await expect.poll(() => savedDocument(page)).toEqual(empty);

        // Choose again (as the driver did), then one click places all four
        // notes and the tool stays armed. A second, different pitch moves
        // the real pointer.
        await chooseVariant(page, family, name);
        const one = await placeAt(page, first, ink);
        const two = await placeAt(page, first + 1, ink);
        expect([one.kind, two.kind]).toEqual([kind, kind]);
        expect(contours([one, two])).toEqual([
          contour.map((o) => first + o),
          contour.map((o) => first + 1 + o),
        ]);
        expect(distinctIds([one, two])).toBe(true);
        await expectActiveVariant(page, family, name);
        await undo(page).click();
        await undo(page).click();
        await expect.poll(() => savedDocument(page)).toEqual(empty);
        await primary(page, 'Select').click();
      }
    });

    test('constituents own their targets and labels; marks, moves, deletion normalization and history follow the contract; native files round trip', async ({
      page,
    }) => {
      await hydrate(page, fixture);
      const before = await savedDocument(page);
      for (const id of ['tr', 'pf', 'sf', 'cr'])
        for (let i = 0; i < 4; i++)
          expect(await ownerAtCentre(page, `${id}-${i}`)).toBe(`${id}-${i}`);
      // Pointer selection of both ends of the diagonal strokes.
      for (const id of ['tr-1', 'tr-2', 'pf-0', 'pf-1', 'pf-3', 'cr-3'])
        await clickNote(page, id);
      for (const [id, { name }] of ['tr', 'pf', 'sf', 'cr'].map(
        (id, i) => [id, figures[i]] as const,
      ))
        await expect(note(page, `${id}-3`)).toHaveAttribute(
          'aria-label',
          new RegExp(`fourth note of ${name.toLowerCase()}`),
        );

      // Exactly None/Final note mora and no authorable form.
      await clickNote(page, 'tr-3');
      await expect(property(page, 'Mora scope').locator('option')).toHaveText([
        'None',
        'Final note',
      ]);
      await expect(property(page, 'Form')).toBeDisabled();
      await property(page, 'Mora scope').selectOption('final');
      await property(page, 'Vertical episema').selectOption('on');
      await clickNote(page, 'tr-1');
      await property(page, 'Horizontal episema').selectOption('on');
      const marks = async () =>
        (await savedDocument(page)).neumes[0].notes.map((n) => [
          n.mora ?? 0,
          !!n.episema,
          !!n.verticalEpisema,
        ]);
      await expect.poll(marks).toEqual([
        [0, false, false],
        [0, true, false],
        [0, false, false],
        [1, false, true],
      ]);
      const marked = await savedDocument(page);
      expect(marked.accidentals).toEqual(before.accidentals);
      const expectMarked = () =>
        expect.poll(() => savedDocument(page)).toEqual(marked);

      // An invalid individual move rejects atomically with an announcement.
      await clickNote(page, 'sf-0');
      await page.keyboard.press('ArrowUp');
      await expect(announcement(page)).toContainText(
        'scandicus flexus must keep its contour',
      );
      expect(await savedDocument(page)).toEqual(marked);
      // A valid individual move keeps IDs.
      await clickNote(page, 'cr-3');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes[3].notes.map((n) => [
            n.id,
            n.staffPosition,
          ]),
        )
        .toEqual([
          ['cr-0', 5],
          ['cr-1', 4],
          ['cr-2', 3],
          ['cr-3', 5],
        ]);
      await undo(page).click();
      await expectMarked();
      // Whole-neume transposition.
      await clickNote(page, 'pf-0');
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(async () => contours((await savedDocument(page)).neumes)[1])
        .toEqual([3, 1, 2, 0]);
      await undo(page).click();
      await expectMarked();

      // First-note deletion yields a Porrectus, keeping IDs, marks, the B
      // and the lyric anchor; exact Undo/Redo.
      await clickNote(page, 'tr-0');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0].kind)
        .toBe('porrectus');
      const normalized = await savedDocument(page);
      expect(normalized.neumes[0].notes).toEqual(
        marked.neumes[0].notes.slice(1),
      );
      expect(normalized.accidentals).toEqual(marked.accidentals);
      expect(normalized.syllables).toEqual(marked.syllables);
      await undo(page).click();
      await expectMarked();
      await redo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(normalized);
      await undo(page).click();
      await expectMarked();
      // Deleting the marked note removes its mora and B with it.
      await clickNote(page, 'tr-3');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[0].kind)
        .toBe('torculus');
      const ownerless = await savedDocument(page);
      expect(ownerless.neumes[0].notes.every((n) => !n.mora)).toBe(true);
      expect(ownerless.accidentals).toEqual([]);
      await undo(page).click();
      await expectMarked();
      // Scandicus flexus middle deletion yields a Torculus.
      await clickNote(page, 'sf-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => (await savedDocument(page)).neumes[2].kind)
        .toBe('torculus');
      await undo(page).click();
      await expectMarked();
      // Through CN-5B-7 equal adjacent survivors were rejected with an
      // announcement ('two equal adjacent pitches'). Since CN-5B-8 the
      // relaxed deletion keeps them as one unnamed group, and one Undo
      // restores the figure.
      await clickNote(page, 'tz-1');
      await page.keyboard.press('Delete');
      await expect
        .poll(async () => {
          const group = (await savedDocument(page)).neumes.find(
            (n) => n.id === 'tz',
          );
          return (
            group && {
              kind: group.kind,
              notes: group.notes.map((n) => n.staffPosition),
            }
          );
        })
        .toEqual({ kind: null, notes: [2, 2, 3] });
      await expect(announcement(page)).not.toContainText('Edit rejected');
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(marked);

      // Current-version refresh, Export and Import; a v8 file is rejected.
      const bytes = await cachedText(page);
      if (bytes === null) throw Error('Nothing saved');
      expect(JSON.parse(bytes).version).toBe(11);
      await page.reload();
      await expect(tools(page)).toBeVisible();
      await expect(note(page, 'tz-3')).toBeVisible();
      expect(await cachedText(page), 'refresh writes nothing').toBe(bytes);
      const exported = await exportThroughDownload(page);
      expect(JSON.parse(exported.text)).toEqual(JSON.parse(bytes));
      await answerNextConfirm(page, true, () =>
        importThroughFileChooser(page, exported.text),
      );
      await expect
        .poll(() => savedDocument(page))
        .toEqual(comparableDocument(JSON.parse(bytes)));
      const imported = await cachedText(page);
      await importThroughFileInput(
        page,
        JSON.stringify({ ...JSON.parse(exported.text), version: 8 }),
      );
      await expect(importAlert(page)).toContainText('Import failed');
      expect(await cachedText(page), 'v8 rejects compound kinds').toBe(
        imported,
      );
      expect(await pageContained(page)).toBe(true);
    });

    test('many compound figures wrap across systems as whole four-note groups', async ({
      page,
    }) => {
      const contoursByKind = [
        [2, 4, 3, 5],
        [4, 2, 3, 1],
        [2, 3, 5, 4],
        [5, 4, 3, 4],
      ];
      await hydrate(
        page,
        file({
          neumes: Array.from({ length: 24 }, (_, i) =>
            neume(figures[i % 4].kind, `w${i}`, contoursByKind[i % 4]),
          ),
          syllables: Array.from({ length: 24 }, (_, i) =>
            syl(`ws${i}`, 'la', `w${i}`),
          ),
        }),
      );
      const groups = await renderedGroups(page);
      expect(groups).toHaveLength(24);
      for (const group of groups) {
        expect(group.notes).toBe(4);
        expect(group.height).toBeLessThan(200);
      }
      expect(await systemCount(page)).toBeGreaterThan(1);
      expect(await pageContained(page)).toBe(true);
    });
  });
}
