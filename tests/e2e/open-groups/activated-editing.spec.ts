import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from '../helpers/origins.ts';
import { clickNote, note } from '../helpers/palette.ts';
import {
  cached,
  cachedText,
  openWithCache,
  redo,
  undo,
} from '../helpers/preview-document.ts';

// CN-5B-8 browser specs (CN-5B plan, section 3, the CN-5B-8 gate): on the
// production preview, with open groups active, continuous Note entry past
// five notes, split and merge of unnamed groups, the relaxed deletion, Undo
// and Redo of each, and history depth across a long entry session. Each
// observes the saved v11 file, whose records store no kind.

test.use({ baseURL: previewOrigin });

interface Group {
  id: string;
  notes: { id: string; staffPosition: number }[];
}
const record = (id: string, positions: readonly number[]): Group => ({
  id,
  notes: positions.map((staffPosition, index) => ({
    id: `${id}-${index}`,
    staffPosition,
  })),
});
const file = (neumes: Group[]) =>
  JSON.stringify({
    format: 'gregorian-chant-editor',
    version: 11,
    document: {
      title: 'Activated editing',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 4 },
      neumes,
      syllables: [],
      divisions: [],
      clefChanges: [],
      accidentals: [],
    },
  });

const savedGroups = async (page: Page) => {
  const saved = (await cached(page)) as {
    version: number;
    document: { neumes: Group[] };
  } | null;
  if (!saved) return null;
  expect(saved.version).toBe(11);
  for (const group of saved.document.neumes)
    expect(group, `group ${group.id} stores no kind`).not.toHaveProperty(
      'kind',
    );
  return saved.document.neumes;
};
const contours = async (page: Page) =>
  ((await savedGroups(page)) ?? []).map((group) =>
    group.notes.map((n) => n.staffPosition),
  );
const noteEntry = (page: Page) =>
  page.getByRole('button', { name: 'Note entry', exact: true });
const entryScore = (page: Page) =>
  page.getByRole('group', { name: 'Note entry score' });
const groups = (page: Page) => page.locator('[data-neume-id]');
const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));

test('continuous Note entry past five notes builds one group, one Undo and Redo per note', async ({
  page,
}) => {
  await openWithCache(page, file([]));
  await noteEntry(page).click();
  await expect(entryScore(page)).toBeFocused();
  // Through CN-5B-7 the sixth note was refused: no named figure has six.
  const steps = [1, 1, -1, 2, -1, -1, 0, 1, -2, 1, 1];
  await page.keyboard.press('Enter');
  for (const [index, step] of steps.entries()) {
    const key = step > 0 ? 'ArrowUp' : 'ArrowDown';
    for (let k = 0; k < Math.abs(step); k++) await page.keyboard.press(key);
    await page.keyboard.press('Enter');
    await expect(groups(page)).toHaveCount(1);
    await expect(groups(page).locator('[data-note-id]')).toHaveCount(index + 2);
  }
  await expect(page.locator('.note-entry-feedback')).toHaveText('');
  const entered = await contours(page);
  expect(entered).toHaveLength(1);
  expect(entered[0]).toHaveLength(12);
  const start = entered[0][0];
  let pitch = start;
  expect(entered[0]).toEqual([start, ...steps.map((step) => (pitch += step))]);
  await expect(groups(page)).not.toHaveAttribute('data-neume-kind', /./);

  // Each note is its own history entry.
  for (let count = 11; count >= 1; count--) {
    await undo(page).click();
    await expect
      .poll(async () => (await contours(page))[0])
      .toEqual(entered[0].slice(0, count));
  }
  for (let count = 2; count <= 12; count++) {
    await redo(page).click();
    await expect
      .poll(async () => (await contours(page))[0])
      .toEqual(entered[0].slice(0, count));
  }
  await expect(redo(page)).toBeDisabled();

  // Saved and reloaded: the same group, drawn.
  const bytes = await cachedText(page);
  await page.reload();
  await expect(groups(page).locator('[data-note-id]')).toHaveCount(12);
  expect(await cachedText(page)).toBe(bytes);
});

test('splits and merges an unnamed group with S and J, each undone and redone', async ({
  page,
}) => {
  // Nine notes, no named figure: 2 4 3 3 5 6 4 2 3.
  const original = record('g', [2, 4, 3, 3, 5, 6, 4, 2, 3]);
  await openWithCache(page, file([original]));

  // Split before note 5 (g-4): the left keeps the group's ID.
  await clickNote(page, 'g-4');
  await noteButton(page, 'g-4').press('s');
  await expect(groups(page)).toHaveCount(2);
  const split = await savedGroups(page);
  if (!split) throw Error('Nothing saved');
  expect(split.map((g) => g.notes.map((n) => n.id))).toEqual([
    ['g-0', 'g-1', 'g-2', 'g-3'],
    ['g-4', 'g-5', 'g-6', 'g-7', 'g-8'],
  ]);
  expect(split[0].id).toBe('g');
  expect(split[1].id).not.toBe('g');
  await expect(noteButton(page, 'g-4')).toHaveAttribute('aria-pressed', 'true');

  await undo(page).click();
  await expect.poll(() => savedGroups(page)).toEqual([original]);
  await redo(page).click();
  await expect.poll(() => savedGroups(page)).toEqual(split);

  // Merge back from the right group's first note with J.
  await clickNote(page, 'g-4');
  await noteButton(page, 'g-4').press('j');
  await expect(groups(page)).toHaveCount(1);
  await expect.poll(() => savedGroups(page)).toEqual([original]);
  await undo(page).click();
  await expect.poll(() => savedGroups(page)).toEqual(split);
  await redo(page).click();
  await expect.poll(() => savedGroups(page)).toEqual([original]);
});

test('the relaxed deletion keeps the survivors as one unnamed group, undone and redone', async ({
  page,
}) => {
  // A Torculus resupinus 2 4 2 3: deleting its second note leaves 2 2 3,
  // which no named figure represents. Through CN-5B-7 that was refused.
  const figure = record('t', [2, 4, 2, 3]);
  await openWithCache(page, file([record('a', [1]), figure]));
  await expect(groups(page).nth(1)).toHaveAttribute(
    'data-neume-kind',
    'torculus-resupinus',
  );
  await clickNote(page, 't-1');
  await page.keyboard.press('Delete');
  const after = [
    record('a', [1]),
    {
      id: 't',
      notes: [figure.notes[0], figure.notes[2], figure.notes[3]],
    },
  ];
  await expect.poll(() => savedGroups(page)).toEqual(after);
  await expect(groups(page).nth(1)).not.toHaveAttribute('data-neume-kind', /./);
  await expect(page.locator('.editor-announcement')).not.toContainText(
    'Edit rejected',
  );
  await undo(page).click();
  await expect
    .poll(() => savedGroups(page))
    .toEqual([record('a', [1]), figure]);
  await expect(groups(page).nth(1)).toHaveAttribute(
    'data-neume-kind',
    'torculus-resupinus',
  );
  await redo(page).click();
  await expect.poll(() => savedGroups(page)).toEqual(after);
});

test('history depth: an 80-note entry session undoes to the empty score and redoes to its end', async ({
  page,
}) => {
  await openWithCache(page, file([]));
  await noteEntry(page).click();
  await expect(entryScore(page)).toBeFocused();
  // Four groups of 20 notes, a zigzag within the staff.
  const run = Array.from({ length: 19 }, (_, k) => (k % 4 < 2 ? 1 : -1));
  for (let group = 0; group < 4; group++) {
    // The first note of each group, then its other 19.
    await page.keyboard.press(group > 0 ? 'Shift+Enter' : 'Enter');
    for (const step of run) {
      await page.keyboard.press(step > 0 ? 'ArrowUp' : 'ArrowDown');
      await page.keyboard.press('Enter');
    }
  }
  await expect(groups(page)).toHaveCount(4);
  await expect(page.locator('[data-note-id]')).toHaveCount(80);
  const full = await contours(page);
  expect(full.map((g) => g.length)).toEqual([20, 20, 20, 20]);
  await page.keyboard.press('Escape');

  // Every entry is one step back, to the empty score.
  for (let k = 0; k < 80; k++) await undo(page).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(0);
  await expect(undo(page)).toBeDisabled();
  expect(await contours(page)).toEqual([]);
  // And forward again, to the end.
  for (let k = 0; k < 80; k++) await redo(page).click();
  await expect(page.locator('[data-note-id]')).toHaveCount(80);
  await expect(redo(page)).toBeDisabled();
  expect(await contours(page)).toEqual(full);
});
