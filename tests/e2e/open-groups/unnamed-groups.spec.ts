import { expect, test, type Page } from '@playwright/test';
import {
  openGroupsBuildOrigin,
  openGroupsDevOrigin,
} from '../helpers/origins.ts';
import {
  group,
  mountGroups,
  openOpenGroupsFixture,
} from '../helpers/open-groups.ts';
import {
  announcement,
  clickNote,
  note,
  noteProperties,
  property,
} from '../helpers/palette.ts';
import {
  redo,
  saveStatus,
  storageKey,
  undo,
} from '../helpers/preview-document.ts';
import { frames, selectedNoteId } from '../helpers/score.ts';
import {
  audioLog,
  instrumentAudio,
  pressPlay,
  pressStop,
} from '../helpers/audio.ts';

// CN-5B-5 editor surfaces for groups with no figure, with the domain
// enabled: in the dev fixture and in the isolated optimized build. Contracts:
// the CN-5A design (sections 1.3, 1.5 and 4), ADR 0031 decision 8 (no
// fallback indication) and docs/editor-interactions.md.

/** A Torculus, a seven-note unnamed group and a Punctum. */
const score = {
  neumes: [
    group('t', [1, 3, 2]),
    group('g', [2, 2, 3, 5, 4, 4, 6]),
    group('p', [2]),
  ],
};
const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));
const groupNotes = (page: Page, id: string) =>
  page.locator(`[data-neume-id="${id}"] [data-note-id]`);
const inkTop = (page: Page, id: string) =>
  note(page, id)
    .locator('.score__note-hit-target')
    .evaluate((element) => element.getBoundingClientRect().top);

/** A note's ink top relative to another note's. */
const offset = async (page: Page, id: string, reference: string) =>
  (await inkTop(page, id)) - (await inkTop(page, reference));

for (const [name, origin] of [
  ['dev fixture', openGroupsDevOrigin],
  ['optimized build', openGroupsBuildOrigin],
] as const)
  test.describe(`unnamed groups (${name})`, () => {
    test.use({ baseURL: origin });

    test.beforeEach(async ({ page }) => {
      await openOpenGroupsFixture(page);
      await mountGroups(page, score);
    });

    test('names the group by its note count and its notes by number', async ({
      page,
    }) => {
      for (let index = 0; index < 7; index++)
        await expect(noteButton(page, `g${index}`)).toHaveAccessibleName(
          `Select note ${index + 1} of 7-note group`,
        );
      // Named figures keep their names.
      await expect(noteButton(page, 't1')).toHaveAccessibleName(
        'Select second note of torculus',
      );
      // The group is drawn as one element, with no figure attribute and no
      // fallback indication anywhere.
      await expect(page.locator('[data-neume-id="g"]')).not.toHaveAttribute(
        'data-neume-kind',
        /./,
      );
      await expect(page.getByText(/unsupported|fallback/i)).toHaveCount(0);
    });

    test('note properties offer what an unnamed group allows, and say why', async ({
      page,
    }) => {
      await clickNote(page, 'g2');
      await expect(noteProperties(page)).toBeVisible();
      await expect(page.locator('.note-context-toolbar__target')).toHaveText(
        'Note 3 of 7-note group',
      );
      const help =
        'This 7-note group has no alternate note forms or liquescence, and a mora may mark only its final note.';
      await expect(property(page, 'Form')).toBeDisabled();
      await expect(property(page, 'Form')).toHaveAccessibleDescription(help);
      await expect(property(page, 'Mora scope')).toBeEnabled();
      await expect(property(page, 'Mora scope').locator('option')).toHaveText([
        'None',
        'Final note',
      ]);
      await expect(property(page, 'Horizontal episema')).toBeEnabled();
      await expect(property(page, 'Vertical episema')).toBeEnabled();
      await expect(page.getByText(/liquescen/i)).toHaveText([help]);

      // Marks: both episemata on an interior note, a mora on the final one.
      await property(page, 'Horizontal episema').selectOption('on');
      await property(page, 'Vertical episema').selectOption('on');
      await expect(noteButton(page, 'g2')).toHaveAccessibleName(
        'Select note 3 of 7-note group. Horizontal episema. Vertical episema',
      );
      await property(page, 'Mora scope').selectOption('final');
      await expect(noteButton(page, 'g6')).toHaveAccessibleName(
        'Select note 7 of 7-note group. Punctum mora',
      );
      await expect(property(page, 'Mora scope')).toHaveValue('final');
      // Three edits, three undo steps, exactly back.
      for (let step = 0; step < 3; step++) await undo(page).click();
      await expect(noteButton(page, 'g2')).toHaveAccessibleName(
        'Select note 3 of 7-note group',
      );
      await expect(noteButton(page, 'g6')).toHaveAccessibleName(
        'Select note 7 of 7-note group',
      );
      await expect(undo(page)).toBeDisabled();
    });

    test('selects, moves, deletes and undoes on an unnamed group', async ({
      page,
    }) => {
      // Move one note: 2, 2, 3, 5, 4, 4, 6 → 2, 2, 3, 5, 4, 4, 7.
      await clickNote(page, 'g6');
      expect(await selectedNoteId(page)).toBe('g6');
      // Measured against an unmoved note: a higher note may grow the
      // system's vertical band and move the whole staff.
      const before = await offset(page, 'g6', 'g0');
      await noteButton(page, 'g6').press('ArrowUp');
      await expect.poll(() => offset(page, 'g6', 'g0')).toBeLessThan(before);
      await expect(noteButton(page, 'g6')).toBeFocused();
      // CN-5B-6: the enabled writer saves the group as native v11.
      await expect(saveStatus(page)).toContainText('Saved locally.');
      const savedG6 = () =>
        page.evaluate((key) => {
          const text = localStorage.getItem(key);
          const file = text ? JSON.parse(text) : null;
          return file
            ? `v${file.version} ${file.document.neumes[1].notes[6].staffPosition}`
            : null;
        }, storageKey);
      expect(await savedG6()).toBe('v11 7');

      await undo(page).click();
      await expect.poll(() => offset(page, 'g6', 'g0')).toBeCloseTo(before, 0);
      await expect.poll(savedG6).toBe('v11 6');

      // Delete a note: six notes, renumbered; undo restores all seven.
      await clickNote(page, 'g3');
      await noteButton(page, 'g3').press('Delete');
      await expect(groupNotes(page, 'g')).toHaveCount(6);
      await expect(noteButton(page, 'g4')).toHaveAccessibleName(
        'Select note 4 of 6-note group',
      );
      await undo(page).click();
      await expect(groupNotes(page, 'g')).toHaveCount(7);
      await expect(noteButton(page, 'g4')).toHaveAccessibleName(
        'Select note 5 of 7-note group',
      );
      await redo(page).click();
      await expect(groupNotes(page, 'g')).toHaveCount(6);
      await undo(page).click();

      // Whole-group selection and move.
      await noteButton(page, 'g0').focus();
      await page.keyboard.press('Shift+Enter');
      await expect(noteButton(page, 'g0')).toHaveAccessibleDescription(
        /Whole 7-note group selected\. Arrow Up or Arrow Down moves it\./,
      );
      const groupTop = await offset(page, 'g0', 't0');
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(() => offset(page, 'g0', 't0'))
        .toBeGreaterThan(groupTop);
      await undo(page).click();
      await expect
        .poll(() => offset(page, 'g0', 't0'))
        .toBeCloseTo(groupTop, 0);
    });

    test('explains a refused move and a refused deletion', async ({ page }) => {
      await mountGroups(page, {
        neumes: [
          group('u', [2, 3, 3]),
          group('m', [2, 3, 3], { 2: { mora: 1 } }),
        ],
      });
      // 2, 3, 3 → 2, 3, 2 would be a Torculus: a move never reclassifies.
      await clickNote(page, 'u2');
      await noteButton(page, 'u2').press('ArrowDown');
      await expect(announcement(page)).toHaveText(
        'Edit rejected: moving this note would turn the group into a named neume. Select the whole group to move it.',
      );
      await expect(undo(page)).toBeDisabled();
      // Deleting the first note would leave a Bistropha, which takes no mora.
      await clickNote(page, 'm0');
      await noteButton(page, 'm0').press('Delete');
      await expect(announcement(page)).toHaveText(
        'Edit rejected: a mark on a remaining note is not available on the shorter group. Remove it before deleting this note, or delete the whole group.',
      );
      await expect(groupNotes(page, 'm')).toHaveCount(3);
      await expect(undo(page)).toBeDisabled();
    });

    test('plays every note in order, lengthening the final mora', async ({
      page,
    }) => {
      await instrumentAudio(page);
      await openOpenGroupsFixture(page);
      await mountGroups(page, {
        neumes: [
          group('t', [1, 3, 2]),
          group('g', [2, 2, 3, 5, 4, 4, 6], { 6: { mora: 1 } }),
          group('p', [2]),
        ],
      });
      await pressPlay(page);
      const [oscillator] = (await audioLog(page)).oscillators;
      expect(oscillator.frequencies).toHaveLength(3 + 7 + 1);
      const gaps = oscillator.times
        .slice(1)
        .map((time, index) => time - oscillator.times[index]);
      // Base note 0.4 s; the group's final note (index 9) lasts two.
      expect(gaps.map((gap) => Math.round(gap / 0.4))).toEqual([
        1, 1, 1, 1, 1, 1, 1, 1, 1, 2,
      ]);
      await pressStop(page);
    });

    test('Tab traverses a 64-note group and keeps each focused note in view', async ({
      page,
    }) => {
      await mountGroups(page, {
        neumes: [
          group(
            'h',
            Array.from({ length: 64 }, (_, index) => [2, 4, 3, 5][index % 4]),
          ),
        ],
      });
      await expect(groupNotes(page, 'h')).toHaveCount(64);
      const inView = (id: string) =>
        note(page, id).evaluate((element) => {
          const box = element.getBoundingClientRect();
          const clip = element
            .closest('.score-viewport')
            ?.getBoundingClientRect();
          const sticky = document
            .querySelector('.editor-sticky-toolbar')
            ?.getBoundingClientRect().bottom;
          return (
            box.left >= Math.max(0, clip?.left ?? 0) - 1 &&
            box.right <=
              Math.min(window.innerWidth, clip?.right ?? Infinity) + 1 &&
            box.top >= (sticky ?? 0) - 1 &&
            box.bottom <= window.innerHeight + 1
          );
        });
      // One programmatic entry, then keyboard only: Tab through all 64 notes
      // and Shift+Tab back through all 64, checking focus and viewport
      // containment at every transition (owner decision, PR #202 review).
      await noteButton(page, 'h0').focus();
      await frames(page);
      expect(await inView('h0'), 'note 1').toBe(true);
      for (let index = 1; index < 64; index++) {
        await page.keyboard.press('Tab');
        await expect(noteButton(page, `h${index}`)).toBeFocused();
        await frames(page);
        expect(await inView(`h${index}`), `note ${index + 1}`).toBe(true);
      }
      for (let index = 62; index >= 0; index--) {
        await page.keyboard.press('Shift+Tab');
        await expect(noteButton(page, `h${index}`)).toBeFocused();
        await frames(page);
        expect(await inView(`h${index}`), `back to ${index + 1}`).toBe(true);
      }
      await expect(noteButton(page, 'h63')).toHaveAccessibleName(
        'Select note 64 of 64-note group',
      );
    });
  });
