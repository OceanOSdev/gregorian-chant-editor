import { expect, test } from '@playwright/test';
import { devOrigin, previewOrigin } from '../helpers/origins.ts';
import {
  enterUnsupportedContour,
  unsupportedContourMessage,
} from '../helpers/note-entry-probe.ts';
import { group, groupSurfaces } from '../helpers/group-fixture.ts';

// CN-5B-8: open groups are the production domain. Every surface admits an
// unnamed group, checked by behaviour. Through CN-5B-7 these tests asked an
// enabled build's own `validateGroup` (the activation probe), and
// open-groups-isolation.spec.ts checked that the ordinary servers stayed
// disabled; both went with the switch (CN-5B-8 verification record, the
// browser inventory reconciliation).

for (const { name, origin, open, mount } of groupSurfaces)
  test.describe(name, () => {
    test.use({ baseURL: origin });

    test('mounts and draws an unnamed group @smoke', async ({ page }) => {
      await open(page);
      await mount(page, { neumes: [group('g', [2, 2, 3, 5, 4, 4, 6])] });
      await expect(
        page.locator('[data-neume-id="g"] [data-note-id]'),
      ).toHaveCount(7);
    });
  });

for (const [name, origin] of [
  ['production preview', previewOrigin],
  ['ordinary dev server', devOrigin],
] as const)
  test.describe(`${name}, application page`, () => {
    test.use({ baseURL: origin });

    test('does not refuse the contour as unsupported @smoke', async ({
      page,
    }) => {
      // The application bundle itself: an entry the disabled domain refused
      // as an unsupported contour joins the same group (CN-5B-7,
      // owner-authorized assertion change).
      await enterUnsupportedContour(page);
      await expect(page.getByText(unsupportedContourMessage)).toHaveCount(0);
    });
  });
