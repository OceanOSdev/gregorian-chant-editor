import { expect, type Page } from '@playwright/test';
import { openWithCache } from './preview-document.ts';
import { punctumScore } from './punctum-score.ts';

// CN-5B plan, section 2: the application page's own answer to a contour no
// named figure has. Note entry builds a Podatus, then enters its upper pitch
// again (0, 1, 1). The note joins the same group (CN-5B-7, continuous note
// entry). Through CN-5B-7 the disabled domain refused it with the message
// below and kept two notes; CN-5B-8 removed that message, and the specs
// check that it never appears.

const entryTarget = (page: Page) => page.locator('[data-entry-target="true"]');
export const unsupportedContourMessage = /pitch cannot extend this figure/;

export async function enterUnsupportedContour(page: Page): Promise<void> {
  await openWithCache(
    page,
    JSON.stringify({
      format: 'gregorian-chant-editor',
      // A legacy v10 cache (punctumScore stores kinds), read unchanged.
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
  await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(3);
  // The same group, and no other: the note was appended, not started anew.
  await expect(entryTarget(page)).toHaveAttribute(
    'data-neume-id',
    groupId ?? '',
  );
  await expect(page.locator('[data-neume-id]')).toHaveCount(1);
}
