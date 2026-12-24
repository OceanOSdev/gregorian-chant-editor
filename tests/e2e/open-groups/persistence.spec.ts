import { expect, test, type Page } from '@playwright/test';
import { devOrigin, previewOrigin } from '../helpers/origins.ts';
import { group } from '../helpers/group-fixture.ts';
import { announcement, clickNote, note } from '../helpers/palette.ts';
import {
  answerNextConfirm,
  cached,
  cachedText,
  documentAction,
  exportThroughDownload,
  importThroughFileInput,
  lyricLanguage,
  openWithCache,
  recoveryAction,
  saveStatus,
  storageKey,
  undo,
} from '../helpers/preview-document.ts';

// CN-5B-6: native v11 persistence of the real application with open groups,
// in the ordinary dev server and the production preview (CN-5B plan, CN-5B-6
// verification gate; through CN-5B-7 the enabled dev server and the
// isolated optimized build, CN-5B-8). Every surface: hydration and
// autosave recovery, autosave, file export and import, cross-tab
// protection and the musical-passage clipboard. Exhaustive codec checks
// are in src/editor/persistence/native-v11.test.ts.

interface SavedNote {
  id: string;
  staffPosition: number;
  mora?: 1;
  episema?: true;
  verticalEpisema?: true;
}
interface Saved {
  format: string;
  version: number;
  document: { title: string; neumes: { id: string; notes: SavedNote[] }[] };
}

const chant = (title: string, neumes: ReturnType<typeof group>[]) => ({
  format: 'gregorian-chant-editor',
  version: 11,
  document: {
    accidentals: [],
    title,
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes,
    syllables: [],
    divisions: [],
    clefChanges: [],
  },
});

/** A Torculus, a marked seven-note unnamed group and a Punctum. */
const score = chant('Open groups', [
  group('t', [1, 3, 2]),
  group('g', [2, 2, 3, 5, 4, 4, 6], {
    1: { verticalEpisema: true },
    3: { episema: true },
    6: { mora: 1 },
  }),
  group('p', [2]),
]);

const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));
const groupNotes = (page: Page, id: string) =>
  page.locator(`[data-neume-id="${id}"] [data-note-id]`);
const saved = async (page: Page) => (await cached(page)) as Saved | null;
const withoutIds = (notes: readonly SavedNote[]) =>
  notes.map(({ id: _id, ...rest }) => rest);

for (const [name, origin] of [
  ['dev server', devOrigin],
  ['production preview', previewOrigin],
] as const)
  test.describe(`native v11 persistence (${name})`, () => {
    test.use({ baseURL: origin });

    test('recovers a cached v11 score, autosaves an edit as v11, and keeps it across reload', async ({
      page,
    }) => {
      await openWithCache(page, JSON.stringify(score));
      await expect(saveStatus(page)).toContainText('Saved locally.');
      await expect(noteButton(page, 'g3')).toHaveAccessibleName(
        'Select note 4 of 7-note group. Horizontal episema',
      );

      await clickNote(page, 'g6');
      await noteButton(page, 'g6').press('ArrowUp');
      await expect(saveStatus(page)).toContainText('Saved locally.');
      const after = await saved(page);
      expect(after?.version).toBe(11);
      const [, g] = after?.document.neumes ?? [];
      expect(g.notes).toEqual([
        { id: 'g0', staffPosition: 2 },
        { id: 'g1', staffPosition: 2, verticalEpisema: true },
        { id: 'g2', staffPosition: 3 },
        { id: 'g3', staffPosition: 5, episema: true },
        { id: 'g4', staffPosition: 4 },
        { id: 'g5', staffPosition: 4 },
        { id: 'g6', staffPosition: 7, mora: 1 },
      ]);
      // Nothing derived is stored.
      for (const neume of after?.document.neumes ?? [])
        expect(Object.keys(neume).sort()).toEqual(['id', 'notes']);

      const bytes = await cachedText(page);
      await page.reload();
      await expect(saveStatus(page)).toContainText('Saved locally.');
      await expect(groupNotes(page, 'g')).toHaveCount(7);
      expect(await cachedText(page)).toBe(bytes);
    });

    test('exports v11, and importing the export restores the score exactly', async ({
      page,
    }) => {
      await openWithCache(page, JSON.stringify(score));
      const exported = await exportThroughDownload(page);
      expect(exported.name).toBe('Open-groups.chant.json');
      const file = JSON.parse(exported.text) as Saved;
      expect(file.version).toBe(11);
      expect(file).toEqual(score);

      await answerNextConfirm(page, true, () =>
        documentAction(page, 'New').click(),
      );
      await expect(page.locator('[data-note-id]')).toHaveCount(0);
      await answerNextConfirm(page, true, () =>
        importThroughFileInput(page, exported.text),
      );
      await expect.poll(() => cachedText(page)).toBe(exported.text);
      await expect(groupNotes(page, 'g')).toHaveCount(7);
      await expect(undo(page)).toBeDisabled();
    });

    test('a v11 write from another tab is detected, and loading it shows its unnamed group', async ({
      page,
      context,
    }) => {
      await openWithCache(page, JSON.stringify(score));
      await lyricLanguage(page).selectOption('el');
      await expect.poll(() => saved(page)).toMatchObject({ version: 11 });

      const other = await context.newPage();
      await other.goto('/');
      await expect(
        other.getByRole('region', { name: 'Document' }),
      ).toBeVisible();
      const otherText = JSON.stringify(
        chant('Other tab', [group('o', [0, 0, 1, 3, 2, 2, 4, 5, 3])]),
      );
      // Controlled setup: the other tab's committed score, written directly.
      await other.evaluate(([key, text]) => localStorage.setItem(key, text), [
        storageKey,
        otherText,
      ] as const);
      await other.close();

      await expect(saveStatus(page)).toContainText('another tab');
      await lyricLanguage(page).selectOption('und');
      expect(await cachedText(page)).toBe(otherText);

      await answerNextConfirm(page, true, () =>
        recoveryAction(page, 'Load cached score').click(),
      );
      await expect(groupNotes(page, 'o')).toHaveCount(9);
      await expect(noteButton(page, 'o8')).toHaveAccessibleName(
        'Select note 9 of 9-note group',
      );
      expect(await cachedText(page)).toBe(otherText);
    });

    test('copies and pastes an unnamed group with its marks, saved as v11', async ({
      page,
    }) => {
      await openWithCache(page, JSON.stringify(score));
      await noteButton(page, 'g0').focus();
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Control+c');
      await expect(announcement(page)).toHaveText('Copied 1 neume.');

      await noteButton(page, 'p0').focus();
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Control+v');
      await expect
        .poll(async () => (await saved(page))?.document.neumes.length)
        .toBe(4);
      const after = await saved(page);
      expect(after?.version).toBe(11);
      const [, g, , pasted] = after?.document.neumes ?? [];
      // Fresh IDs, the same notes and marks.
      expect(pasted.id).not.toBe('g');
      expect(pasted.notes.map((n) => n.id)).not.toContain('g0');
      expect(withoutIds(pasted.notes)).toEqual(withoutIds(g.notes));
      await expect(groupNotes(page, pasted.id)).toHaveCount(7);

      await undo(page).click();
      await expect
        .poll(async () => (await saved(page))?.document.neumes.length)
        .toBe(3);
    });
  });
