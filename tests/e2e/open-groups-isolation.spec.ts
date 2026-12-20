import { expect, test } from '@playwright/test';
import { devOrigin, previewOrigin } from './helpers/origins.ts';
import {
  enterUnsupportedContour,
  unsupportedContourMessage,
} from './helpers/note-entry-probe.ts';
import {
  activationProbe,
  group,
  openOpenGroupsFixture,
} from './helpers/open-groups.ts';

// CN-5B plan, section 2 (owner decision O1), until activation: the ordinary
// servers, which mirror deployment, load the disabled domain. Checked by
// behaviour, not by configuration: the production preview still refuses an
// unsupported contour, and the ordinary dev server's domain answers
// "disabled" and refuses to mount an unnamed group.

test.describe('production preview', () => {
  test.use({ baseURL: previewOrigin });

  test('still refuses an unsupported contour @smoke', async ({ page }) => {
    await enterUnsupportedContour(page, 2);
    await expect(
      page.getByText(unsupportedContourMessage).first(),
    ).toBeVisible();
  });
});

test.describe('ordinary dev server', () => {
  test.use({ baseURL: devOrigin });

  test('loads the disabled domain and mounts no unnamed group @smoke', async ({
    page,
  }) => {
    await openOpenGroupsFixture(page);
    expect(await activationProbe(page)).toBe('disabled');
    const mounted = page.evaluate(
      (neumes) => {
        window.mountOpenGroupsFixture?.({ neumes });
      },
      [group('g', [2, 2, 3, 5, 4, 4, 6])],
    );
    await expect(mounted).rejects.toThrow(/unsupported-contour/);
    await expect(page.locator('[data-note-id]')).toHaveCount(0);
  });
});
