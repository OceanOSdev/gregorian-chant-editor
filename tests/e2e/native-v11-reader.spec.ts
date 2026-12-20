import { expect, test } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  answerNextConfirm,
  cached,
  cachedText,
  importAlert,
  importThroughFileInput,
  lyricLanguage,
  openWithCache,
  saveStatus,
} from './helpers/preview-document.ts';

// CN-5B-6 (owner decision O5): the production preview, with open groups
// disabled, reads native v11. It accepts a v11 file only when every group
// is a named figure, which v10 represents exactly, and it still writes v10.
// A v11 file with an unnamed group is refused like any invalid document.

test.use({ baseURL: previewOrigin });

const wireGroup = (id: string, positions: readonly number[]) => ({
  id,
  notes: positions.map((staffPosition, index) => ({
    id: `${id}${index}`,
    staffPosition,
  })),
});
const chant = (title: string, neumes: ReturnType<typeof wireGroup>[]) =>
  JSON.stringify({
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
const named = chant('Named only', [
  { ...wireGroup('p', [0, 1]), liquescence: 'diminutive' } as ReturnType<
    typeof wireGroup
  >,
  wireGroup('t', [1, 3, 2]),
]);
const unnamed = chant('Unnamed', [wireGroup('g', [2, 2, 3, 5, 4, 4, 6])]);

test('imports a v11 file of named figures and saves it as v10', async ({
  page,
}) => {
  await page.goto('/');
  await answerNextConfirm(page, true, () =>
    importThroughFileInput(page, named),
  );
  await expect
    .poll(() => cached(page))
    .toEqual({
      format: 'gregorian-chant-editor',
      version: 10,
      document: {
        ...JSON.parse(named).document,
        neumes: [
          {
            id: 'p',
            kind: 'podatus',
            notes: wireGroup('p', [0, 1]).notes,
            liquescence: 'diminutive',
          },
          { id: 't', kind: 'torculus', notes: wireGroup('t', [1, 3, 2]).notes },
        ],
      },
    });
  await expect(page.locator('[data-neume-id="t"] [data-note-id]')).toHaveCount(
    3,
  );
});

test('refuses a v11 file with an unnamed group and keeps the cache', async ({
  page,
}) => {
  await page.goto('/');
  await lyricLanguage(page).selectOption('el');
  await expect.poll(() => cachedText(page)).not.toBeNull();
  const before = await cachedText(page);
  await importThroughFileInput(page, unnamed);
  await expect(importAlert(page)).toContainText('Import failed');
  expect(await cachedText(page)).toBe(before);
});

test('recovers a cached v11 score of named figures; a cached unnamed group is kept for recovery', async ({
  page,
}) => {
  await openWithCache(page, named);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  await lyricLanguage(page).selectOption('el');
  await expect.poll(() => cached(page)).toMatchObject({ version: 10 });

  await openWithCache(page, unnamed);
  await expect(saveStatus(page)).toContainText('Not saved:');
  await lyricLanguage(page).selectOption('en');
  expect(await cachedText(page)).toBe(unnamed);
});
