import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  clickNote,
  hydrate,
  nativeFile,
  neume,
  note,
  savedDocument,
  staffPoint,
} from './helpers/palette.ts';
import {
  cachedText,
  redo,
  saveStatus,
  undo,
} from './helpers/preview-document.ts';

// Structural editing controls, PR 2 (docs/plans/structural-editing-
// controls.md, sections 3.2, 3.3, 4, 5.2, 5.3 and 9.2): mid-group insertion
// through Note entry in the production build. Through CN-5B-7 open groups
// were inactive there and every result was a named figure (owner decision
// D1); since CN-5B-8 a result may be an unnamed group. Contract:
// docs/editor-interactions.md, "Structural editing: mid-group insertion".
test.use({ baseURL: previewOrigin });

// C clef on line 4: B is staff position 5, never written here.
// t | u | a | b | q: two torculi, two puncta and a Podatus; syllables on t
// and q.
const file = nativeFile(10, 'Structural insertion', {
  neumes: [
    neume('torculus', 't', [1, 2, 1]),
    neume('torculus', 'u', [2, 3, 2]),
    neume('punctum', 'a', [1]),
    neume('punctum', 'b', [2]),
    neume('podatus', 'q', [1, 2]),
  ],
  syllables: [
    { id: 's0', text: 'Al', startsAtNeumeId: 't', boundaryBefore: 'word' },
    {
      id: 's1',
      text: 'le',
      startsAtNeumeId: 'q',
      boundaryBefore: 'continuation',
    },
  ],
});

const panel = (page: Page) =>
  page.getByRole('group', { name: 'Selected note properties' });
const insertButton = (page: Page, placement: 'before' | 'after') =>
  panel(page).getByRole('button', { name: `Insert note ${placement}` });
const entryScore = (page: Page) =>
  page.getByRole('group', { name: 'Note entry score' });
const location = (page: Page) => page.locator('.note-entry-location strong');
const feedback = (page: Page) => page.locator('.note-entry-feedback');
const candidate = (page: Page) =>
  page.locator('.score__entry-preview .score__placement-ghost');
const newGroup = (page: Page) =>
  page.getByRole('button', { name: 'New group' });
const kinds = async (page: Page) =>
  (await savedDocument(page)).neumes.map((group) => group.kind);
async function groupOf(page: Page, id: string) {
  const group = (await savedDocument(page)).neumes.find((g) => g.id === id);
  if (!group) throw new Error(`No group ${id}`);
  return group;
}
const pitchesOf = async (page: Page, id: string) =>
  (await groupOf(page, id)).notes.map((n) => n.staffPosition);
const focusedNote = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.getAttribute('data-note-id') ?? null,
  );
const newGroupReason =
  'Inserting into a group. Press Escape to end insertion before starting a new group.';

async function open(page: Page) {
  return hydrate(page, file);
}

test('Insert note before arms insertion, and a run lands in order before one anchor', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 'a-0');
  for (const placement of ['before', 'after'] as const)
    await expect(insertButton(page, placement)).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
  await insertButton(page, 'before').click();
  await expect(entryScore(page)).toBeFocused();
  await expect(panel(page)).toHaveCount(0);
  await expect(announcement(page)).toHaveText(
    'Inserting into the punctum before note 1. Up and Down choose the pitch, Enter places it, Escape ends.',
  );
  await expect(location(page)).toHaveText(
    'Inserting into the punctum before note 1',
  );

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 1]);
  await expect(announcement(page)).toHaveText('podatus, 2 notes.');
  await expect(entryScore(page)).toBeFocused();
  await expect(location(page)).toHaveText(
    'Inserting into the podatus before note 2',
  );
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 2, 1]);
  const run = (await groupOf(page, 'a')).notes.map((n) => n.id);
  expect(run[2]).toBe('a-0');
  expect(await kinds(page)).toEqual([
    'torculus',
    'torculus',
    'torculus',
    'punctum',
    'podatus',
  ]);

  // One Escape: Select, on the last inserted note, focused and selected.
  await page.keyboard.press('Escape');
  await expect(entryScore(page)).toHaveCount(0);
  await expect.poll(() => focusedNote(page)).toBe(run[1]);
  await expect(
    note(page, run[1]).and(page.getByRole('button')),
  ).toHaveAttribute('aria-pressed', 'true');
  await undo(page).click();
  await undo(page).click();
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);
  await expect(undo(page)).toBeDisabled();
});

test('by pointer the height chooses the pitch, after the last note; Left and Right move the boundary', async ({
  page,
}) => {
  await open(page);
  await clickNote(page, 'q-1');
  await insertButton(page, 'after').click();
  await expect(location(page)).toHaveText(
    'Inserting into the podatus after note 2',
  );
  const point = await staffPoint(page, 1);
  await page.mouse.move(point.x, point.y);
  await expect(candidate(page)).toHaveCount(1);
  await page.mouse.click(point.x, point.y);
  await expect.poll(() => pitchesOf(page, 'q')).toEqual([1, 2, 1]);
  await expect(location(page)).toHaveText(
    'Inserting into the torculus after note 3',
  );

  await entryScore(page).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(location(page)).toHaveText(
    'Inserting into the torculus before note 3',
  );
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
  await expect(location(page)).toHaveText(
    'Inserting into the torculus before note 1',
  );
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await expect(location(page)).toHaveText(
    'Inserting into the torculus after note 3',
  );
  // The pointer moves no boundary: its click inserts at the end.
  const low = await staffPoint(page, 2);
  await page.mouse.click(low.x, low.y);
  await expect.poll(() => pitchesOf(page, 'q')).toEqual([1, 2, 1, 2]);
  expect((await groupOf(page, 'q')).notes.slice(0, 2).map((n) => n.id)).toEqual(
    ['q-0', 'q-1'],
  );
});

// Through CN-5B-7 the starting candidate here (2 before t-1, forming
// 1 2 2 1) was refused: no ghost, the reason 'That pitch here would not form
// a supported neume…', and Enter announced it. Since CN-5B-8 it forms an
// unnamed group and is an ordinary candidate (split per decision G-E-5:
// the no-new-group half is unchanged).
test('a candidate forming an unnamed group shows its ghost; no route starts a group', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 't-1');
  await expect(insertButton(page, 'before')).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await insertButton(page, 'before').click();
  await expect(candidate(page)).toHaveCount(1);
  await expect(feedback(page)).toHaveText('');
  expect(await cachedText(page)).toBe(before);

  // At the end, 1 2 1 2 is a Torculus resupinus: a candidate.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(location(page)).toHaveText(
    'Inserting into the torculus after note 3',
  );
  await expect(candidate(page)).toHaveCount(1);
  await expect(feedback(page)).toHaveText('');

  // Shift+Enter, Shift+click and New group are refused with one reason.
  await page.keyboard.press('Shift+Enter');
  await expect(feedback(page)).toHaveText(newGroupReason);
  const point = await staffPoint(page, 2);
  await page.keyboard.down('Shift');
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up('Shift');
  await expect(feedback(page)).toHaveText(newGroupReason);
  await expect(newGroup(page)).toHaveAttribute('aria-disabled', 'true');
  await expect(newGroup(page)).toHaveAccessibleDescription(newGroupReason);
  // Playwright treats aria-disabled as disabled for click(): activate it.
  await newGroup(page).focus();
  await page.keyboard.press('Enter');
  await expect(feedback(page)).toHaveText(newGroupReason);
  expect(await cachedText(page)).toBe(before);

  await entryScore(page).focus();
  await page.keyboard.press('Escape');
  await expect.poll(() => focusedNote(page)).toBe('t-1');
  expect(await cachedText(page)).toBe(before);
});

test('undo and redo keep the boundary, and Lyrics returns to it', async ({
  page,
}) => {
  await open(page);
  await clickNote(page, 'a-0');
  await insertButton(page, 'before').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 1]);
  await undo(page).click();
  await expect(entryScore(page)).toBeFocused();
  await expect(location(page)).toHaveText(
    'Inserting into the punctum before note 1',
  );
  await expect.poll(() => pitchesOf(page, 'a')).toEqual([1]);
  await redo(page).click();
  await expect(entryScore(page)).toBeFocused();
  await expect(location(page)).toHaveText(
    'Inserting into the podatus before note 2',
  );

  // L opens Lyrics for the group; saving returns to the same boundary.
  await page.keyboard.press('l');
  const lyric = page.locator('input[data-target-neume-id="a"]');
  await expect(lyric).toBeFocused();
  await lyric.fill('lu');
  await page
    .getByRole('button', { name: 'Save and return to Note entry' })
    .click();
  await expect(entryScore(page)).toBeFocused();
  await expect(location(page)).toHaveText(
    'Inserting into the podatus before note 2',
  );
  await expect
    .poll(async () =>
      (await savedDocument(page)).syllables.find(
        (s) => s.startsAtNeumeId === 'a',
      ),
    )
    .toMatchObject({ text: 'lu' });
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 2, 1]);
});

for (const key of ['l', 'Shift+L'] as const) {
  test(`the ${key === 'l' ? 'L' : 'Shift+L'} Lyrics handoff keeps the selected note, apart from the boundary`, async ({
    page,
  }) => {
    await open(page);
    const handOff = async (groupId: string, expected: string) => {
      await page.keyboard.press(key);
      // Shift+L opens the anchor chooser on the group; Enter confirms it.
      if (key === 'Shift+L') await page.keyboard.press('Enter');
      const lyric = page.locator(`input[data-target-neume-id="${groupId}"]`);
      await expect(lyric).toBeFocused();
      await lyric.fill('la');
      await page
        .getByRole('button', { name: 'Save and return to Note entry' })
        .click();
      await expect(entryScore(page)).toBeFocused();
      await expect(location(page)).toHaveText(expected);
    };

    // Nothing inserted: one Escape ends on the originally selected note.
    // The note before the boundary (u-0) is not the selected note (u-1).
    await clickNote(page, 'u-1');
    await insertButton(page, 'before').click();
    await handOff('u', 'Inserting into the torculus before note 2');
    await page.keyboard.press('Escape');
    await expect.poll(() => focusedNote(page)).toBe('u-1');
    await expect(
      note(page, 'u-1').and(page.getByRole('button')),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => pitchesOf(page, 'u')).toEqual([2, 3, 2]);

    // One note inserted, then the boundary moved to the end: the last
    // inserted note stays selected across the handoff.
    await clickNote(page, 'a-0');
    await insertButton(page, 'before').click();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 1]);
    const inserted = (await groupOf(page, 'a')).notes[0]?.id;
    if (!inserted) throw new Error('No inserted note');
    await page.keyboard.press('ArrowRight');
    await expect(location(page)).toHaveText(
      'Inserting into the podatus after note 2',
    );
    await handOff('a', 'Inserting into the podatus after note 2');
    await page.keyboard.press('Escape');
    await expect.poll(() => focusedNote(page)).toBe(inserted);
    await expect(
      note(page, inserted).and(page.getByRole('button')),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 1]);
  });
}

test('an insertion saves and reloads', async ({ page }) => {
  await open(page);
  await clickNote(page, 'b-0');
  await insertButton(page, 'after').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect.poll(() => pitchesOf(page, 'b')).toEqual([2, 1]);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  const saved = await cachedText(page);
  await page.reload();
  await expect(note(page, 'b-0')).toBeVisible();
  expect(await cachedText(page)).toBe(saved);
  expect(await pitchesOf(page, 'b')).toEqual([2, 1]);
  expect((await groupOf(page, 'b')).kind).toBe('clivis');
});

for (const width of [320, 390])
  test(`at ${width} px the insertion controls are reachable and usable by touch and keyboard`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width, height: 640 },
      hasTouch: true,
      baseURL: previewOrigin,
    });
    const page = await context.newPage();
    try {
      await open(page);
      await clickNote(page, 'a-0');
      for (const placement of ['before', 'after'] as const) {
        const control = insertButton(page, placement);
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      const box = await panel(page).boundingBox();
      if (!box) throw Error('No panel');
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await insertButton(page, 'before').focus();
      await page.keyboard.press('Tab');
      await expect(insertButton(page, 'after')).toBeFocused();
      await insertButton(page, 'before').tap();
      await expect(entryScore(page)).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect.poll(() => pitchesOf(page, 'a')).toEqual([0, 1]);
    } finally {
      await context.close();
    }
  });
