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
  titleButton,
} from './helpers/preview-document.ts';

// CN-5B-6 introduced the v11 reader with open groups disabled (owner
// decision O5): the production preview then accepted a v11 file only when
// every group was a named figure, refused an unnamed group, refused a file
// too large to save as v10, and wrote v10. Since CN-5B-8 (decision G-E-3)
// it reads any valid v11 file and writes v11, so each of those tests is
// restated for the activated outcome; the 1 MiB limit itself still holds.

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

// Canonical Punctums, as either writer would format them. Each costs more
// in v10 (its kind), so this v11 file fits the 1 MiB limit while its v10
// form does not: through CN-5B-7 the preview, which wrote v10, refused it.
const limit = 1024 * 1024;
const punctums = (count: number, kind: boolean) =>
  JSON.stringify(
    {
      format: 'gregorian-chant-editor',
      version: kind ? 10 : 11,
      document: {
        accidentals: [],
        title: 'Punctums',
        lyricLanguage: 'la',
        clef: { type: 'c', staffLine: 3 },
        neumes: Array.from({ length: count }, (_, k) => ({
          id: `g${k}-`,
          ...(kind ? { kind: 'punctum' } : {}),
          notes: [{ id: `g${k}-0`, staffPosition: k % 4 }],
        })),
        syllables: [],
        divisions: [],
        clefChanges: [],
      },
    },
    null,
    2,
  );
const bytes = (text: string) => Buffer.byteLength(text, 'utf8');
let count = 6_000;
while (bytes(punctums(count, true)) <= limit) count += 100;
const oversizedAsV10 = punctums(count, false);

test('imports a v11 file of named figures and saves it as v11', async ({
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
      version: 11,
      document: JSON.parse(named).document,
    });
  await expect(page.locator('[data-neume-id="t"] [data-note-id]')).toHaveCount(
    3,
  );
});

// Through CN-5B-7: refused ('Import failed') with the cache kept.
test('imports a v11 file with an unnamed group and saves it as v11', async ({
  page,
}) => {
  await page.goto('/');
  await answerNextConfirm(page, true, () =>
    importThroughFileInput(page, unnamed),
  );
  await expect(importAlert(page)).toHaveCount(0);
  await expect(page.locator('[data-neume-id="g"] [data-note-id]')).toHaveCount(
    7,
  );
  await expect
    .poll(() => cached(page))
    .toEqual({
      format: 'gregorian-chant-editor',
      version: 11,
      document: JSON.parse(unnamed).document,
    });
});

// Split in CN-5B-8: the named half is unchanged but for the version; the
// unnamed half, through CN-5B-7 kept unsaved for recovery, now recovers.
test('recovers a cached v11 score of named figures and saves v11', async ({
  page,
}) => {
  await openWithCache(page, named);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  await lyricLanguage(page).selectOption('el');
  await expect.poll(() => cached(page)).toMatchObject({ version: 11 });
});

test('recovers a cached v11 score with an unnamed group and saves it', async ({
  page,
}) => {
  await openWithCache(page, unnamed);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  await lyricLanguage(page).selectOption('en');
  await expect
    .poll(() => cached(page))
    .toEqual({
      format: 'gregorian-chant-editor',
      version: 11,
      document: { ...JSON.parse(unnamed).document, lyricLanguage: 'en' },
    });
});

// Through CN-5B-7 both were refused by the v10-size check that decision
// G-E-3 removed: the import ('… when saved as version 10') and the cached
// file (kept unsaved). The file fits the 1 MiB limit as v11.
test('imports a v11 file that fits 1 MiB though its v10 form would not', async ({
  page,
}) => {
  expect(bytes(oversizedAsV10)).toBeLessThan(limit);
  expect(bytes(punctums(count, true))).toBeGreaterThan(limit);
  await page.goto('/');
  await answerNextConfirm(page, true, () =>
    importThroughFileInput(page, oversizedAsV10),
  );
  await expect(importAlert(page)).toHaveCount(0);
  await expect(titleButton(page)).toHaveAccessibleName(/Punctums/);
  await expect.poll(() => cached(page)).toMatchObject({ version: 11 });
});

test('recovers such a cached file and saves it', async ({ page }) => {
  await openWithCache(page, oversizedAsV10);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  await lyricLanguage(page).selectOption('en');
  await expect.poll(() => cachedText(page)).not.toBe(oversizedAsV10);
  expect(await cached(page)).toMatchObject({ version: 11 });
});
