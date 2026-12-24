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
} from './helpers/palette.ts';
import {
  cachedText,
  saveStatus,
  titleButton,
  titleInput,
  undo,
} from './helpers/preview-document.ts';

// Structural editing controls, PR 1 (docs/plans/structural-editing-
// controls.md, sections 3.1, 4, 5 and 9.2): split and merge from the
// selected note in the production build. Through CN-5B-7 open groups were
// inactive there and the controls acted on named figures only (owner
// decision D1); since CN-5B-8 a result may be an unnamed group. Contract:
// docs/editor-interactions.md, "Structural editing: split and merge".
test.use({ baseURL: previewOrigin });

// C clef on line 4: B is staff position 5, never written here.
// t | u | a | b | q: two torculi (merging them makes an unnamed group), two
// puncta (merging makes a Podatus) and a Podatus beginning a syllable. A v10
// file: the cache the application rewrites as v11 at its first commit.
const file = nativeFile(10, 'Structural editing', {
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
const groupRow = (page: Page) =>
  panel(page).getByRole('group', { name: 'Group', exact: true });
const splitButton = (page: Page, number: number) =>
  panel(page).getByRole('button', {
    name: `Split group before note ${number}`,
  });
const mergeButton = (page: Page) =>
  panel(page).getByRole('button', { name: 'Merge with previous group' });
const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));
const alert = (page: Page) => panel(page).getByRole('alert');
const kinds = async (page: Page) =>
  (await savedDocument(page)).neumes.map((group) => group.kind);
const focusedNote = (page: Page) =>
  page.evaluate(
    () => document.activeElement?.getAttribute('data-note-id') ?? null,
  );

async function open(page: Page) {
  return hydrate(page, file);
}

test('the Group row: presence by position, tab order and reasons', async ({
  page,
}) => {
  await open(page);
  // The first note of the first group: no Split and no Merge; since PR 2
  // the Group row holds only the two insertion controls.
  await clickNote(page, 't-0');
  await expect(panel(page)).toBeVisible();
  await expect(groupRow(page)).toHaveCount(1);
  await expect(groupRow(page).getByRole('button')).toHaveText([
    'Insert note before',
    'Insert note after',
  ]);
  await expect(panel(page).getByRole('button', { name: /^Split/ })).toHaveCount(
    0,
  );
  await expect(mergeButton(page)).toHaveCount(0);

  // An interior note of the first group: Split only, after the existing
  // fields and before Close in the tab order.
  await clickNote(page, 't-1');
  await expect(splitButton(page, 2)).toBeVisible();
  await expect(mergeButton(page)).toHaveCount(0);
  await expect(splitButton(page, 2)).not.toHaveAttribute(
    'aria-disabled',
    'true',
  );
  const order: string[] = [];
  await noteButton(page, 't-1').focus();
  for (let step = 0; step < 12; step++) {
    await page.keyboard.press('Tab');
    const name = await page.evaluate(
      () =>
        document.activeElement?.getAttribute('aria-label') ??
        document.activeElement?.textContent?.trim() ??
        '',
    );
    order.push(name);
    if (name === 'Close note properties') break;
  }
  expect(order.slice(-5)).toEqual([
    'Vertical episema',
    'Split group before note 2',
    'Insert note before',
    'Insert note after',
    'Close note properties',
  ]);

  // A first note of a later group: Merge only.
  await clickNote(page, 'u-0');
  await expect(mergeButton(page)).toBeVisible();
  await expect(panel(page).getByRole('button', { name: /^Split/ })).toHaveCount(
    0,
  );

  // An interior note of a later group: both, in tab order. Through CN-5B-7
  // the merge of two torculi formed no named figure and was disabled with
  // its reason; since CN-5B-8 it forms an unnamed group and is enabled.
  await clickNote(page, 'u-1');
  await expect(splitButton(page, 2)).toBeVisible();
  await expect(mergeButton(page)).not.toHaveAttribute('aria-disabled', 'true');
  await expect(mergeButton(page)).toHaveAccessibleDescription('');
  await splitButton(page, 2).focus();
  await page.keyboard.press('Tab');
  await expect(mergeButton(page)).toBeFocused();

  // A syllable begins at q: its merge is refused for that reason alone.
  await clickNote(page, 'q-0');
  await expect(mergeButton(page)).toHaveAccessibleDescription(
    'A syllable begins at this group.',
  );
});

test('split and merge by pointer: one Undo each, the note keeps selection and focus', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 't-1');
  // The decorative boundary appears only while Split has hover or focus.
  await expect(page.locator('.score__split-boundary')).toHaveCount(0);
  await splitButton(page, 2).hover();
  await expect(page.locator('.score__split-boundary')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  await splitButton(page, 2).click();
  await expect
    .poll(() => kinds(page))
    .toEqual([
      'punctum',
      'clivis',
      'torculus',
      'punctum',
      'punctum',
      'podatus',
    ]);
  const split = await savedDocument(page);
  expect(split.neumes[0].id).toBe('t');
  expect(split.neumes[1].notes.map((n) => n.id)).toEqual(['t-1', 't-2']);
  expect(split.syllables).toEqual(JSON.parse(before).document.syllables);
  await expect(noteButton(page, 't-1')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => focusedNote(page)).toBe('t-1');
  await expect(announcement(page)).toHaveText(
    'Group split into punctum and clivis.',
  );
  // t-1 now begins its group: Split gives way to Merge, and the boundary
  // is gone.
  await expect(panel(page).getByRole('button', { name: /^Split/ })).toHaveCount(
    0,
  );
  await expect(page.locator('.score__split-boundary')).toHaveCount(0);
  await undo(page).click();
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);

  await clickNote(page, 'b-0');
  await mergeButton(page).click();
  await expect
    .poll(() => kinds(page))
    .toEqual(['torculus', 'torculus', 'podatus', 'podatus']);
  await expect.poll(() => focusedNote(page)).toBe('b-0');
  await expect(announcement(page)).toHaveText('Groups merged into podatus.');
  await undo(page).click();
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);
  await expect(undo(page)).toBeDisabled();
});

// The boundary preview is the union of the Split button's focus and hover,
// and never outlives the button (review of PR #207).
test('the split boundary shows while Split has focus or hover, and never returns without them', async ({
  page,
}) => {
  const before = await open(page);
  const caret = page.locator('.score__split-boundary');
  const away = () => page.mouse.move(1, 1);
  const hover = async () => {
    const box = await splitButton(page, 2).boundingBox();
    expect(box).not.toBeNull();
    if (box)
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  };
  await clickNote(page, 'u-1');
  await away();
  await expect(caret).toHaveCount(0);

  // Focus alone, then neither.
  await splitButton(page, 2).focus();
  await expect(caret).toHaveCount(1);
  await expect(caret).toHaveAttribute('aria-hidden', 'true');
  await expect(caret).toHaveAttribute('pointer-events', 'none');
  await mergeButton(page).focus();
  await expect(caret).toHaveCount(0);
  // Hover alone, then neither.
  await hover();
  await expect(caret).toHaveCount(1);
  await away();
  await expect(caret).toHaveCount(0);
  // Focused and hovered: leaving keeps it while focused; blur then hides it.
  await splitButton(page, 2).focus();
  await hover();
  await away();
  await expect(caret).toHaveCount(1);
  await mergeButton(page).focus();
  await expect(caret).toHaveCount(0);
  // Hovered and focused: blur keeps it while hovered; leaving then hides it.
  await hover();
  await splitButton(page, 2).focus();
  await mergeButton(page).focus();
  await expect(caret).toHaveCount(1);
  await away();
  await expect(caret).toHaveCount(0);

  // Escape closes the panel and the preview; reopening does not revive it.
  await splitButton(page, 2).focus();
  await expect(caret).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(caret).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(panel(page)).toBeVisible();
  await expect(caret).toHaveCount(0);

  // A selection change ends it; returning to the note does not revive it.
  await splitButton(page, 2).focus();
  await expect(caret).toHaveCount(1);
  await clickNote(page, 't-1');
  await away();
  await expect(caret).toHaveCount(0);
  await clickNote(page, 'u-1');
  await away();
  await expect(caret).toHaveCount(0);

  // A mode change (Lyrics, from the selected note) ends a hover preview.
  await hover();
  await expect(caret).toHaveCount(1);
  await note(page, 'u-1').focus();
  await page.keyboard.press('l');
  await expect(panel(page)).toHaveCount(0);
  await expect(caret).toHaveCount(0);
  await away();
  await page.keyboard.press('Escape');
  await expect(caret).toHaveCount(0);

  // Split, merge and undo never revive a preview from before them.
  await clickNote(page, 'u-1');
  await away();
  await splitButton(page, 2).focus();
  await expect(caret).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(() => kinds(page)).toContain('clivis');
  await expect(caret).toHaveCount(0);
  await page.keyboard.press('j');
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);
  await expect(splitButton(page, 2)).toBeVisible();
  await expect(caret).toHaveCount(0);
  await undo(page).click();
  await away();
  await expect.poll(() => kinds(page)).toContain('clivis');
  await expect(caret).toHaveCount(0);
  await undo(page).click();
  await away();
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);
  await expect(caret).toHaveCount(0);
  await clickNote(page, 'u-1');
  await away();
  await expect(splitButton(page, 2)).toBeVisible();
  await expect(caret).toHaveCount(0);
});

test('by keyboard: the panel buttons, S and J, then save and reload', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 't-1');
  await splitButton(page, 2).focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => kinds(page)).toHaveLength(6);
  await expect.poll(() => focusedNote(page)).toBe('t-1');
  // J on the same, still selected note merges back: the original document.
  await page.keyboard.press('j');
  await expect.poll(() => cachedText(page)).not.toBe(before);
  expect(await savedDocument(page)).toEqual(JSON.parse(before).document);
  await page.keyboard.press('s');
  await expect
    .poll(() => kinds(page))
    .toEqual([
      'punctum',
      'clivis',
      'torculus',
      'punctum',
      'punctum',
      'podatus',
    ]);
  await expect(saveStatus(page)).toContainText('Saved locally.');
  const saved = await cachedText(page);
  await page.reload();
  await expect(page.locator('[data-note-id="t-1"]')).toBeVisible();
  expect(await cachedText(page)).toBe(saved);
  expect(
    await page
      .locator('[data-note-id="t-1"]')
      .evaluate((element) =>
        element.closest('[data-neume-id]')?.getAttribute('data-neume-kind'),
      ),
  ).toBe('clivis');
});

test('S and J apply only to the focused, selected note, unmodified and unrepeated', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 't-1');
  // A focused note that is not selected does nothing.
  await noteButton(page, 'u-1').focus();
  await page.keyboard.press('s');
  await page.keyboard.press('j');
  // Shift+S and Shift+J on the selected note do nothing.
  await noteButton(page, 't-1').focus();
  await page.keyboard.press('Shift+S');
  await page.keyboard.press('Shift+J');
  // Inside the panel, S and J reach no shortcut.
  await splitButton(page, 2).focus();
  await page.keyboard.press('j');
  await page.keyboard.press('s');
  expect(await cachedText(page)).toBe(before);
  // In a text input, S is text.
  await titleButton(page).click();
  await expect(titleInput(page)).toBeFocused();
  await page.keyboard.press('s');
  await page.keyboard.press('Escape');
  expect(await cachedText(page)).toBe(before);

  // Held, S splits once: the autorepeat would otherwise refuse on the
  // note that now begins its group, replacing the announcement.
  await clickNote(page, 't-1');
  await noteButton(page, 't-1').focus();
  await page.keyboard.down('s');
  await page.keyboard.down('s');
  await page.keyboard.down('s');
  await page.keyboard.up('s');
  await expect.poll(() => kinds(page)).toHaveLength(6);
  await expect(announcement(page)).toHaveText(
    'Group split into punctum and clivis.',
  );
  await undo(page).click();
  await expect
    .poll(() => savedDocument(page))
    .toEqual(JSON.parse(before).document);
  await expect(undo(page)).toBeDisabled();
});

test('a refusal is explained once: the panel alert, or the status when it is closed', async ({
  page,
}) => {
  const before = await open(page);
  await clickNote(page, 'q-0');
  // An aria-disabled control stays operable: activating it explains the
  // refusal. (Playwright's click waits for aria-disabled to clear, so the
  // control is activated with Enter, as from the keyboard.)
  await mergeButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(alert(page)).toHaveText('A syllable begins at this group.');
  await expect(alert(page)).toHaveCount(1);
  await expect(announcement(page)).not.toHaveText(
    'A syllable begins at this group.',
  );
  expect(await cachedText(page)).toBe(before);

  // With the panel closed, J's refusal goes to the polite status only.
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect.poll(() => focusedNote(page)).toBe('q-0');
  await page.keyboard.press('j');
  await expect(announcement(page)).toHaveText(
    'A syllable begins at this group.',
  );
  await expect(page.getByRole('alert')).toHaveCount(0);
  // S on a first note says so, and does not merge instead.
  await page.keyboard.press('s');
  await expect(announcement(page)).toHaveText(
    'This is the first note of its group, so there is nothing to split before it.',
  );
  expect(await cachedText(page)).toBe(before);
});

for (const width of [320, 390])
  test(`at ${width} px the Group row is reachable and usable by touch and keyboard`, async ({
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
      await clickNote(page, 'u-1');
      for (const control of [splitButton(page, 2), mergeButton(page)]) {
        await control.scrollIntoViewIfNeeded();
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      const box = await panel(page).boundingBox();
      if (!box) throw Error('No panel');
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      await splitButton(page, 2).focus();
      await page.keyboard.press('Tab');
      await expect(mergeButton(page)).toBeFocused();
      await splitButton(page, 2).tap();
      await expect
        .poll(() => kinds(page))
        .toEqual([
          'torculus',
          'punctum',
          'clivis',
          'punctum',
          'punctum',
          'podatus',
        ]);
      await expect.poll(() => focusedNote(page)).toBe('u-1');
    } finally {
      await context.close();
    }
  });
