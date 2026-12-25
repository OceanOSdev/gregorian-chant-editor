import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  cached,
  openWithCache,
  redo,
  undo,
} from './helpers/preview-document.ts';
import { punctumScore } from './helpers/punctum-score.ts';
import { centre, revealCentered } from './helpers/score.ts';
import { figureKinds } from './helpers/saved-figures.ts';

test.use({ baseURL: previewOrigin });

function fixture(count: number) {
  const document = {
    ...punctumScore(count),
    divisions: [],
    syllables: [],
    accidentals: [],
  };
  return JSON.stringify({
    format: 'gregorian-chant-editor',
    version: 10,
    document,
  });
}

const noteEntry = (page: Page) =>
  page.getByRole('button', { name: 'Note entry', exact: true });
const entryScore = (page: Page) =>
  page.getByRole('group', { name: 'Note entry score' });
const groups = (page: Page) => page.locator('[data-neume-id]');
const target = (page: Page) => page.locator('[data-entry-target="true"]');
const preview = (page: Page) => page.locator('.score__entry-preview');
const lyricInput = (page: Page) => page.locator('#lyric-input');
const saveAndReturn = (page: Page) =>
  page.getByRole('button', { name: 'Save and return to Note entry' });

test('keyboard handoff anchors an earlier group and returns after the last entered group', async ({
  page,
}) => {
  await openWithCache(page, fixture(1));
  await noteEntry(page).click();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Shift+Enter');
  const first = groups(page).nth(0);
  const last = groups(page).nth(1);
  await expect(first).toHaveAttribute('data-neume-kind', 'podatus');
  const firstId = (await first.getAttribute('data-neume-id')) ?? '';
  const lastId = (await last.getAttribute('data-neume-id')) ?? '';
  await page.keyboard.press('Shift+l');
  await expect(entryScore(page)).toHaveAccessibleDescription(
    /Choose lyric anchor.*Group 2/,
  );
  await expect(page.locator('.score__lyric-return-caret')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
  await expect(preview(page)).toHaveCount(0);
  await page.keyboard.press('ArrowLeft');
  await expect(first).toHaveAttribute('data-lyric-anchor-candidate', 'true');
  await page.keyboard.press('Enter');
  await expect(lyricInput(page)).toBeFocused();
  await expect(lyricInput(page)).toHaveAttribute(
    'data-target-neume-id',
    firstId,
  );
  await expect(saveAndReturn(page)).toHaveAccessibleDescription(
    /Ctrl\/Cmd\+Enter/,
  );
  await lyricInput(page).fill('Ky ri');
  await page.keyboard.press('Control+Enter');
  await expect(lyricInput(page)).toBeFocused();
  await expect(page.locator('.editor-announcement')).toContainText(
    /Enter one syllable/,
  );
  await lyricInput(page).fill('Ky');
  await lyricInput(page).evaluate((input) =>
    input.dispatchEvent(
      new CompositionEvent('compositionstart', { bubbles: true }),
    ),
  );
  await page.keyboard.press('Control+Enter');
  await expect(lyricInput(page)).toBeFocused();
  await lyricInput(page).evaluate((input) =>
    input.dispatchEvent(
      new CompositionEvent('compositionend', { bubbles: true }),
    ),
  );
  await page.keyboard.press('Control+Enter');
  await expect(entryScore(page)).toBeFocused();
  await expect(target(page)).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(groups(page)).toHaveCount(4);
  await expect(groups(page).nth(1)).toHaveAttribute('data-neume-id', lastId);
  await expect(groups(page).last()).toHaveAttribute('data-neume-id', 'n0');
  const resumedId = await target(page).getAttribute('data-neume-id');
  await page.keyboard.press('l');
  await expect(lyricInput(page)).toBeFocused();
  await page
    .getByRole('combobox', { name: 'Word boundary' })
    .selectOption('continuation');
  await lyricInput(page).fill('ri');
  await saveAndReturn(page).click();
  await expect(entryScore(page)).toBeFocused();
  const expectedSyllables = [
    { text: 'Ky', boundaryBefore: 'word', startsAtNeumeId: firstId },
    { text: 'ri', boundaryBefore: 'continuation', startsAtNeumeId: resumedId },
  ];
  await expect
    .poll(() => cached(page))
    .toMatchObject({ version: 11, document: { syllables: expectedSyllables } });
  await undo(page).click();
  await expect(groups(page)).toHaveCount(4);
  await expect
    .poll(() => cached(page))
    .toMatchObject({ document: { syllables: expectedSyllables.slice(0, 1) } });
  await redo(page).click();
  await page.reload();
  await expect(noteEntry(page)).toHaveAttribute('aria-pressed', 'false');
  await expect
    .poll(() => cached(page))
    .toMatchObject({ version: 11, document: { syllables: expectedSyllables } });
  await expect(saveAndReturn(page)).toHaveCount(0);
});

test('pointer chooser cancels cleanly and opens occupied lyrics without overwriting', async ({
  page,
}) => {
  await openWithCache(page, fixture(0));
  await noteEntry(page).click();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Lyrics for active group' }).click();
  await lyricInput(page).fill('Ky');
  await page.keyboard.press('Enter');
  await expect(saveAndReturn(page)).toBeVisible();
  await saveAndReturn(page).click();
  await page.keyboard.press('Enter');
  const activeId = (await target(page).getAttribute('data-neume-id')) ?? '';
  const choose = page.getByRole('button', { name: 'Choose lyric anchor' });
  await choose.click();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await expect(groups(page).first()).toHaveAttribute(
    'data-lyric-anchor-candidate',
    'true',
  );
  await page.keyboard.press('Escape');
  await expect(entryScore(page)).toBeFocused();
  await expect(target(page)).toHaveAttribute('data-neume-id', activeId);
  await choose.click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(target(page)).toHaveAttribute('data-neume-id', activeId);
  await choose.click();
  const first = groups(page).first();
  const occupied = first.locator('.score__lyric-anchor-hit-target');
  await occupied.click();
  await expect(
    page.getByRole('button', { name: 'Edit syllable', exact: true }),
  ).toBeFocused();
  await expect(lyricInput(page)).toHaveCount(0);
  await expect(saveAndReturn(page)).toBeVisible();
  await saveAndReturn(page).click();
  await expect(entryScore(page)).toBeFocused();
  await expect(target(page)).toHaveCount(0);
  await expect
    .poll(() => cached(page))
    .toMatchObject({ document: { syllables: [{ text: 'Ky' }] } });
});

// CN-5B-8 split this test (decision G-E-5): its refused step, a third Enter
// at the Podatus's upper pitch, is the next test, since open groups accept
// it. The sequence here enters the same Torculus and Bistropha as before.
test('keyboard pitch entry, explicit boundaries, history and reload', async ({
  page,
}) => {
  await openWithCache(page, fixture(0));
  await noteEntry(page).click();
  await expect(entryScore(page)).toBeFocused();
  await expect(
    page
      .locator('.note-entry-controls')
      .getByText(/Left\/Right chooses a slot/),
  ).toBeVisible();

  await page.keyboard.down('Enter');
  await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(target(page).locator('[data-note-id]')).toHaveCount(1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'podatus');
  const groupId = await target(page).getAttribute('data-neume-id');
  const savedNotes = await target(page)
    .locator('[data-note-id]')
    .evaluateAll((notes) =>
      notes.map((note) => note.getAttribute('data-note-id')),
    );
  await expect(
    page
      .locator('.note-entry-controls')
      .getByText(/Shift\+click or Shift\+Enter/),
  ).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'torculus');
  await page.keyboard.press('Shift+Enter');
  await expect(groups(page)).toHaveCount(2);
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'bistropha');

  await undo(page).click();
  await expect(entryScore(page)).toBeFocused();
  await expect(target(page)).toHaveCount(0);
  await expect(groups(page).last()).toHaveAttribute(
    'data-neume-kind',
    'punctum',
  );
  await redo(page).click();
  await expect(groups(page).last()).toHaveAttribute(
    'data-neume-kind',
    'bistropha',
  );
  await expect(target(page)).toHaveCount(0);
  await expect
    .poll(async () => {
      const file = (await cached(page)) as {
        version: number;
        document: { neumes: Parameters<typeof figureKinds>[0] };
      };
      return {
        version: file.version,
        kinds: figureKinds(file.document.neumes),
      };
    })
    .toEqual({ version: 11, kinds: ['torculus', 'bistropha'] });
  await page.reload();
  await expect(noteEntry(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(groups(page).first()).toHaveAttribute(
    'data-neume-id',
    groupId ?? '',
  );
  const restored = await groups(page)
    .first()
    .locator('[data-note-id]')
    .evaluateAll((notes) =>
      notes.map((note) => note.getAttribute('data-note-id')),
    );
  expect(restored.slice(0, 2)).toEqual(savedNotes);
});

test('a repeated pitch joins the active group, with no refusal', async ({
  page,
}) => {
  // Through CN-5B-7 the production domain refused this entry ("That pitch
  // cannot extend this figure") and kept two notes. Since CN-5B-8 the note
  // joins the same group, which has no named figure.
  await openWithCache(page, fixture(0));
  await noteEntry(page).click();
  await expect(entryScore(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'podatus');
  const groupId = await target(page).getAttribute('data-neume-id');
  await page.keyboard.press('Enter');
  await expect(target(page).locator('[data-note-id]')).toHaveCount(3);
  await expect(target(page)).toHaveAttribute('data-neume-id', groupId ?? '');
  await expect(target(page)).not.toHaveAttribute('data-neume-kind', /./);
  await expect(page.getByText(/cannot extend/)).toHaveCount(0);
  await expect(groups(page)).toHaveCount(1);
  await undo(page).click();
  await expect(groups(page).first().locator('[data-note-id]')).toHaveCount(2);
  await expect(groups(page).first()).toHaveAttribute(
    'data-neume-kind',
    'podatus',
  );
});

test('pointer over another group stays on the active group, with explicit next-group placement', async ({
  page,
}) => {
  await openWithCache(page, fixture(3));
  await page.locator('[data-note-id="note0"]').click();
  await noteEntry(page).click();
  await page.keyboard.press('Enter');
  const activeId = await target(page).getAttribute('data-neume-id');
  const neighbor = page.locator('[data-neume-id="n1"]');
  await revealCentered(neighbor);
  const point = await centre(
    neighbor.locator('.score__ink > :first-child').first(),
  );
  await page.mouse.move(point.x, point.y);
  await expect(
    page.getByText('Appending to group 2', { exact: true }),
  ).toBeVisible();
  await expect(preview(page).locator('.score__placement-ghost')).toBeVisible();
  await expect(neighbor).not.toHaveAttribute('data-entry-target');
  await page.mouse.click(point.x, point.y);
  await expect(target(page)).toHaveAttribute('data-neume-id', activeId ?? '');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'bistropha');
  await expect(neighbor.locator('[data-note-id="note1"]')).toHaveCount(1);
  await expect(neighbor).toHaveAttribute('data-neume-kind', 'punctum');

  await page.mouse.move(point.x + 2, point.y);
  await page.keyboard.down('Shift');
  await expect(preview(page).locator('.score__placement-caret')).toBeVisible();
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up('Shift');
  await expect(groups(page)).toHaveCount(5);
  await expect(groups(page).nth(2)).toHaveAttribute(
    'data-entry-target',
    'true',
  );
  await expect(groups(page).nth(3)).toHaveAttribute('data-neume-id', 'n1');

  const newGroup = page.getByRole('button', { name: 'New group', exact: true });
  await newGroup.click();
  await expect(newGroup).toHaveAttribute('aria-pressed', 'true');
  await expect(entryScore(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(groups(page)).toHaveCount(6);
  await page.keyboard.press('Escape');
  await expect(noteEntry(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator(':focus[data-note-id]')).toHaveCount(1);
});

test('continues in score order through wrapping at a narrow viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 420, height: 760 });
  await openWithCache(page, fixture(24));
  await noteEntry(page).click();
  await page.keyboard.press('Enter');
  const initialStaff = await preview(page).getAttribute('data-system-index');
  for (
    let i = 0;
    i < 40 &&
    (await preview(page).getAttribute('data-system-index')) === initialStaff;
    i++
  ) {
    await page.keyboard.press('Shift+Enter');
  }
  await expect(preview(page)).not.toHaveAttribute(
    'data-system-index',
    initialStaff ?? '',
  );
  const id = await target(page).getAttribute('data-neume-id');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-id', id ?? '');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'podatus');
  await expect(groups(page).last()).toHaveAttribute('data-neume-id', id ?? '');
});

test.describe('touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 420, height: 760 } });

  test('tap an earlier anchor, then return to the music slot on the later staff', async ({
    page,
  }) => {
    await openWithCache(page, fixture(70));
    await noteEntry(page).tap();
    const finalInk = groups(page)
      .last()
      .locator('.score__ink > :first-child')
      .first();
    await revealCentered(finalInk);
    const pitch = await centre(finalInk);
    await page.touchscreen.tap(pitch.x + 12, pitch.y);
    await expect(groups(page)).toHaveCount(71);
    const finalStaff = await preview(page).getAttribute('data-system-index');
    const active = await target(page).getAttribute('data-neume-id');
    expect(Number(finalStaff)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Choose lyric anchor' }).tap();
    const first = groups(page).first();
    await first.locator('.score__lyric-anchor-hit-target').tap();
    await expect(lyricInput(page)).toBeFocused();
    await expect(lyricInput(page)).toHaveAttribute(
      'data-target-neume-id',
      'n0',
    );
    await lyricInput(page).fill('Ky');
    await saveAndReturn(page).tap();
    await expect(entryScore(page)).toBeFocused();
    const returnedStaff = await groups(page)
      .last()
      .evaluate((group) =>
        group.closest('[data-system-index]')?.getAttribute('data-system-index'),
      );
    expect(Number(returnedStaff)).toBeGreaterThan(0);
    await expect(preview(page)).toHaveAttribute(
      'data-system-index',
      returnedStaff ?? '',
    );
    await expect(preview(page)).toBeInViewport();
    await expect(groups(page).last()).toHaveAttribute(
      'data-neume-id',
      active ?? '',
    );
    await expect
      .poll(() => cached(page))
      .toMatchObject({
        document: { syllables: [{ startsAtNeumeId: 'n0', text: 'Ky' }] },
      });
  });

  test('taps can start and extend a group, then explicitly start another', async ({
    page,
  }) => {
    await openWithCache(page, fixture(1));
    await noteEntry(page).tap();
    const original = groups(page)
      .first()
      .locator('.score__ink > :first-child')
      .first();
    await revealCentered(original);
    const pitch = await centre(original);
    await page.touchscreen.tap(pitch.x + 20, pitch.y);
    await expect(target(page)).toHaveAttribute('data-neume-kind', 'punctum');
    const repeat = await centre(
      target(page).locator('.score__ink > :first-child').first(),
    );
    await page.touchscreen.tap(repeat.x, repeat.y);
    await expect(target(page)).toHaveAttribute('data-neume-kind', 'bistropha');
    await page.getByRole('button', { name: 'New group', exact: true }).tap();
    const refreshed = await centre(original);
    await page.touchscreen.tap(refreshed.x + 20, refreshed.y);
    await expect(groups(page)).toHaveCount(3);
    await expect(target(page)).toHaveAttribute('data-neume-kind', 'punctum');
  });
});

test('keyboard Shift previews a new group without pointer hover', async ({
  page,
}) => {
  await openWithCache(page, fixture(0));
  await noteEntry(page).focus();
  await page.keyboard.press('Enter');
  await expect(entryScore(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'punctum');
  const caret = preview(page).locator('.score__placement-caret');
  await expect(caret).toHaveCount(0);
  await page.keyboard.down('Shift');
  await expect(caret).toBeVisible();
  await expect(page.getByText('End of score', { exact: true })).toBeVisible();
  await page.keyboard.up('Shift');
  await expect(caret).toHaveCount(0);
  await expect(
    page.getByText('Appending to group 1', { exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Shift+Enter');
  await expect(groups(page)).toHaveCount(2);
});

test('the preview names its input and keyboard acceptance uses the keyboard slot', async ({
  page,
}) => {
  await openWithCache(page, fixture(3));
  await noteEntry(page).click();
  const first = groups(page)
    .first()
    .locator('.score__ink > :first-child')
    .first();
  await revealCentered(first);
  const point = await centre(first);
  await page.mouse.move(point.x - 2, point.y);
  await expect(
    page.getByText('Pointer preview', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Before group 1', { exact: true })).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(
    page.getByText('Keyboard preview', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText('End of score', { exact: true })).toBeVisible();
  await page.mouse.move(point.x - 3, point.y);
  await expect(
    page.getByText('Pointer preview', { exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(groups(page).first()).toHaveAttribute('data-neume-id', 'n0');
  await expect(groups(page).last()).toHaveAttribute(
    'data-entry-target',
    'true',
  );
  await expect(
    page.getByText('Keyboard preview', { exact: true }),
  ).toBeVisible();
});

test('the full right-edge append ghost stays inside the staff before the group wraps', async ({
  page,
}) => {
  await openWithCache(page, fixture(11));
  await noteEntry(page).click();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  const id = await target(page).getAttribute('data-neume-id');
  const staff = page.locator('.score__staff-line').first();
  const original = await target(page)
    .locator('.score__ink path')
    .first()
    .getAttribute('d');
  for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown');
  const ghost = preview(page).locator('.score__placement-ghost .score__ink');
  const staffBox = await staff.boundingBox();
  const ghostBox = await ghost.boundingBox();
  if (!staffBox || !ghostBox)
    throw new Error('Expected a visible staff and complete ghost');
  expect(ghostBox.x + ghostBox.width).toBeLessThanOrEqual(
    staffBox.x + staffBox.width,
  );
  await expect(
    target(page).locator('.score__ink path').first(),
  ).toHaveAttribute('d', original ?? '');
  await page.keyboard.press('Enter');
  await expect(target(page)).toHaveAttribute('data-neume-id', id ?? '');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'clivis');
  await expect(preview(page)).toHaveAttribute('data-system-index', '1');
});

// Through CN-5B-7 the second candidate here, the Clivis's lower pitch again,
// was refused ("cannot extend"), so this test crossed a rejected-to-valid
// boundary. Since CN-5B-8 that candidate is a valid unnamed group: the test
// now crosses from one valid candidate to another (decision G-E-5).
test('Porrectus entry keeps the staff still between candidates', async ({
  page,
}) => {
  await openWithCache(page, fixture(0));
  await noteEntry(page).click();
  const controls = page.locator('.note-entry-controls');
  const bottom = page.locator('.score__staff-line').first();
  const point = async (pitch: number, dx = 0) => {
    const first = await bottom.boundingBox();
    const second = await page
      .locator('.score__staff-line')
      .nth(1)
      .boundingBox();
    if (!first || !second) throw new Error('Expected staff lines');
    return {
      x: first.x + first.width / 2 + dx,
      y: first.y - (pitch * (first.y - second.y)) / 2,
    };
  };
  const originalTop = await bottom.evaluate(
    (line) => line.getBoundingClientRect().top + scrollY,
  );
  const first = await point(4);
  await page.mouse.click(first.x, first.y);
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'punctum');
  const second = await point(2);
  await page.mouse.click(second.x, second.y);
  const groupId = await target(page).getAttribute('data-neume-id');
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'clivis');
  // The candidate at the same pitch: a ghost, and no refusal.
  await expect(preview(page).locator('.score__placement-ghost')).toBeVisible();
  await expect(controls.locator('.note-entry-feedback')).toBeEmpty();
  const third = await point(3, 3);
  await page.mouse.move(third.x, third.y);
  await expect(preview(page).locator('.score__placement-ghost')).toBeVisible();
  await expect(controls.locator('.note-entry-feedback')).toBeEmpty();
  await expect
    .poll(() =>
      bottom.evaluate((line) => line.getBoundingClientRect().top + scrollY),
    )
    .toBeCloseTo(originalTop, 0);
  await page.mouse.click(third.x, third.y);
  await expect(target(page)).toHaveAttribute('data-neume-kind', 'porrectus');
  await expect(target(page)).toHaveAttribute('data-neume-id', groupId ?? '');
});

test.describe('Lyrics activation closes note properties', () => {
  const properties = (page: Page) =>
    page.getByRole('group', { name: 'Selected note properties' });
  const selectedNote = (page: Page, id: string) =>
    page.locator(`[data-note-id="${id}"]`);

  test('from an ordinary note selection, without reopening on exit', async ({
    page,
  }) => {
    await openWithCache(page, fixture(2));
    await page
      .locator('[data-note-id="note0"] .score__note-hit-target')
      .click();
    await expect(properties(page)).toBeVisible();
    await page.keyboard.press('l');
    await expect(lyricInput(page)).toBeFocused();
    await expect(properties(page)).toBeHidden();
    await expect(selectedNote(page, 'note0')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(selectedNote(page, 'note0')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(properties(page)).toBeHidden();
    // Activating the note again shows its properties as before.
    await page
      .locator('[data-note-id="note0"] .score__note-hit-target')
      .click();
    await expect(properties(page)).toBeVisible();
    await page.getByRole('button', { name: /^Lyrics/ }).click();
    await expect(lyricInput(page)).toBeFocused();
    await expect(properties(page)).toBeHidden();
    await lyricInput(page).fill('Ky');
    await page.keyboard.press('Enter');
    await expect
      .poll(() => cached(page))
      .toMatchObject({
        document: { syllables: [{ text: 'Ky', startsAtNeumeId: 'n0' }] },
      });
    await expect(properties(page)).toBeHidden();
  });

  test('from the Note entry handoff, without reopening on return', async ({
    page,
  }) => {
    await openWithCache(page, fixture(1));
    await page
      .locator('[data-note-id="note0"] .score__note-hit-target')
      .click();
    await expect(properties(page)).toBeVisible();
    await noteEntry(page).click();
    await page.keyboard.press('Enter');
    const activeId = (await target(page).getAttribute('data-neume-id')) ?? '';
    await page.keyboard.press('l');
    await expect(lyricInput(page)).toBeFocused();
    await expect(properties(page)).toBeHidden();
    await lyricInput(page).fill('Ky');
    await saveAndReturn(page).click();
    await expect(entryScore(page)).toBeFocused();
    await expect(properties(page)).toBeHidden();
    await expect
      .poll(() => cached(page))
      .toMatchObject({
        document: { syllables: [{ text: 'Ky', startsAtNeumeId: activeId }] },
      });
  });
});
