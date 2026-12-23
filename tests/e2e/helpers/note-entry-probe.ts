import { expect, type Page } from '@playwright/test';
import { openWithCache } from './preview-document.ts';
import { punctumScore } from './punctum-score.ts';

// CN-5B plan, section 2: the application page's own answer to an
// unsupported contour. Note entry builds a Podatus, then enters its upper
// pitch again (0, 1, 1), a contour no named figure has. The disabled domain
// refuses it as an unsupported contour, with that message, and the document
// keeps two notes. The enabled domain appends the third note to the same
// group (CN-5B-7, continuous note entry). The expected count is the
// owner-authorized assertion change of the CN-5B-7 review: two notes in the
// production preview, three in one group in the enabled build.

const entryTarget = (page: Page) => page.locator('[data-entry-target="true"]');
export const unsupportedContourMessage = /pitch cannot extend this figure/;

export async function enterUnsupportedContour(
  page: Page,
  expectedNotes: 2 | 3,
): Promise<void> {
  await openWithCache(
    page,
    JSON.stringify({
      format: 'gregorian-chant-editor',
      version: 10,
      document: {
        ...punctumScore(0),
        divisions: [],
        syllables: [],
        accidentals: [],
      },
    }),
  );
  await page.getByRole('button', { name: 'Note entry', exact: true }).click();
  await expect(
    page.getByRole('group', { name: 'Note entry score' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(entryTarget(page)).toHaveAttribute('data-neume-kind', 'podatus');
  const groupId = await entryTarget(page).getAttribute('data-neume-id');
  expect(groupId).not.toBeNull();
  await page.keyboard.press('Enter');
  await expect(page.locator('.note-entry-controls')).toContainText(
    /pitch|group|figure/,
  );
  await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(
    expectedNotes,
  );
  // The same group, and no other: the note was appended, not started anew.
  await expect(entryTarget(page)).toHaveAttribute(
    'data-neume-id',
    groupId ?? '',
  );
  await expect(page.locator('[data-neume-id]')).toHaveCount(1);
}
