import { expect, test } from '@playwright/test';
import {
  openGroupsBuildOrigin,
  openGroupsDevOrigin,
} from '../helpers/origins.ts';
import {
  enterUnsupportedContour,
  unsupportedContourMessage,
} from '../helpers/note-entry-probe.ts';
import {
  activationProbe,
  openOpenGroupsFixture,
} from '../helpers/open-groups.ts';

// CN-5B plan, section 2: both enabled configurations really load the
// enabled domain. Each is asked through its own `validateGroup`, never by
// the configuration's name.

for (const [name, origin] of [
  ['dev fixture', openGroupsDevOrigin],
  ['optimized build', openGroupsBuildOrigin],
] as const)
  test.describe(name, () => {
    test.use({ baseURL: origin });

    test('loads the enabled domain', async ({ page }) => {
      await openOpenGroupsFixture(page);
      expect(await activationProbe(page)).toBe('enabled');
    });
  });

test.describe('optimized build, application page', () => {
  test.use({ baseURL: openGroupsBuildOrigin });

  test('no longer refuses the contour as unsupported', async ({ page }) => {
    // The application bundle itself, not only the fixture page: the same
    // entry the production preview refuses as an unsupported contour is not
    // refused for its contour here: the third note joins the same group
    // (CN-5B-7, owner-authorized assertion change).
    await enterUnsupportedContour(page, 3);
    await expect(page.getByText(unsupportedContourMessage)).toHaveCount(0);
  });
});
