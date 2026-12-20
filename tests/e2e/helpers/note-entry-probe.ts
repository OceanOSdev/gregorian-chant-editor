import { expect, type Page } from '@playwright/test';
import { openWithCache } from './preview-document.ts';
import { punctumScore } from './punctum-score.ts';

// CN-5B plan, section 2: the application page's own answer to an
// unsupported contour. Note entry builds a Podatus, then enters its upper
// pitch again (0, 1, 1), a contour no named figure has. The disabled domain
// refuses it as an unsupported contour, with that message; the document
// keeps two notes either way (enabled, Note entry is CN-5B-7's).

const entryTarget = (page: Page) => page.locator('[data-entry-target="true"]');
export const unsupportedContourMessage = /pitch cannot extend this figure/;

export async function enterUnsupportedContour(page: Page): Promise<void> {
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
  await page.keyboard.press('Enter');
  await expect(page.locator('.note-entry-controls')).toContainText(
    /pitch|group|figure/,
  );
  await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(2);
}
