import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  clefScore,
  clickClef,
  committedScore,
  keepPitchesShift,
  positions,
  savedScore,
  undo,
  undoKey,
  redoKey,
  type ClefChange,
  type ClefScore,
  type ClefType,
  type StaffLine,
} from './helpers/clefs.ts';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import { devOrigin } from './helpers/origins.ts';
import { frames } from './helpers/score.ts';

// The modal clef confirmation (`ClefChangeControls`: deletion's "Choose pitch
// preservation" and its "Confirm accidental removal" variant) paints above
// the sticky editor tools and receives native pointer presses (issue #140).
// Contracts: docs/editor-interactions.md, "Sticky editing tools" and
// "Mid-score clef placement and contextual editing (Stage 6B)". The prompt's
// keyboard outcomes are covered with the mid-score clef suite.
test.use({ baseURL: devOrigin });

const widths = [1440, 320] as const;

const clefChange = (
  id: string,
  type: ClefType,
  staffLine: StaffLine,
  beforeNeumeId: string,
): ClefChange => ({
  id,
  clef: { type, staffLine },
  beforeNeumeId,
  beforeDivisionId: null,
});

// n0 [X: F3] n1 n2 [L: C3] n3, with lyrics on n1 and n3 (the issue #140
// reproduction): removing X re-governs n1 and n2 by C3, so it asks.
const deletion = (): ClefScore => ({
  ...clefScore(4),
  clefChanges: [clefChange('X', 'f', 3, 'n1'), clefChange('L', 'c', 3, 'n3')],
  syllables: [
    { id: 's1', text: 'Ky', startsAtNeumeId: 'n1', boundaryBefore: 'word' },
    { id: 's3', text: 'ri', startsAtNeumeId: 'n3', boundaryBefore: 'word' },
  ],
});

// n0 [A: C4] n1 n2, where n1 (`b1`, position 5) is B under C4 and owns a
// flat. Editing A to C3 with Keep note positions makes it D, so Apply asks
// to remove the written accidental.
const accidental = () => {
  const chant = clefScore(3);
  return {
    ...chant,
    clefChanges: [clefChange('A', 'c', 4, 'n1')],
    neumes: chant.neumes.map((n) =>
      n.id === 'n1' ? { ...n, notes: [{ id: 'b1', staffPosition: 5 }] } : n,
    ),
    accidentals: [{ id: 'flat', kind: 'flat', ownerNoteId: 'b1' }],
  };
};

const authoredClef = (page: Page, id: string) =>
  page.locator(`[data-clef-change-id="${id}"]`);
const pitchDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Choose pitch preservation' });
const lossDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Confirm accidental removal' });
const stickyTools = (page: Page) => page.locator('.editor-sticky-toolbar');

async function mount(page: Page, width: number, chant: unknown) {
  await page.setViewportSize({ width, height: 1100 });
  await mountDocument(page, chant);
}

async function openDeletion(page: Page) {
  await clickClef(authoredClef(page, 'X'));
  await page.keyboard.press('Delete');
  await expect(pitchDialog(page)).toBeVisible();
  await frames(page);
}

async function openAccidentalLoss(page: Page) {
  await clickClef(authoredClef(page, 'A'));
  await page
    .getByRole('radio', { name: 'Keep note positions (change pitches)' })
    .check();
  await page.getByRole('button', { name: 'Edit clef change' }).click();
  await page
    .getByRole('combobox', { name: 'Draft clef staff line' })
    .selectOption('3');
  await page.getByRole('button', { name: 'Apply clef change' }).click();
  await expect(lossDialog(page)).toBeVisible();
  await frames(page);
}

// Each button, in order, is visible and owns the hit test at its centre:
// nothing (notably the sticky tools) paints over it.
async function expectPointerOwnership(dialog: Locator, names: string[]) {
  const owners = await dialog.getByRole('button').evaluateAll((buttons) =>
    buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      );
      return {
        name: b.textContent,
        inView: r.top >= 0 && r.bottom <= innerHeight,
        owned: !!hit && b.contains(hit),
      };
    }),
  );
  expect(owners.map((o) => o.name)).toEqual(names);
  for (const owner of owners) {
    expect(owner.inView, `${owner.name} is in the viewport`).toBe(true);
    expect(owner.owned, `${owner.name} receives the pointer`).toBe(true);
  }
}

// Precondition: the sticky tools occupy part of the prompt's region, so the
// test exercises the stacking relationship rather than passing by layout.
async function expectStickyOverlap(page: Page, dialog: Locator) {
  const [tools, prompt] = await Promise.all([
    stickyTools(page).boundingBox(),
    dialog.boundingBox(),
  ]);
  expect(tools && prompt).toBeTruthy();
  if (!tools || !prompt) return;
  expect(
    tools.y < prompt.y + prompt.height && prompt.y < tools.y + tools.height,
    'the sticky tools overlap the prompt',
  ).toBe(true);
  expect(
    await stickyTools(page).evaluate((e) => getComputedStyle(e).position),
  ).toBe('sticky');
}

const deletionButtons = [
  'Preserve melody',
  'Preserve noteheads',
  'Cancel clef change',
];
const lossButtons = [
  'Remove written accidentals and apply',
  'Cancel clef change',
];

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

test.describe('deletion prompt', () => {
  for (const width of widths) {
    test(`at ${width}px over the sticky tools every button receives the pointer; a native click on Cancel closes it with no commit`, async ({
      page,
    }) => {
      await mount(page, width, deletion());
      await openDeletion(page);
      await expect(
        pitchDialog(page).getByRole('button', { name: 'Preserve melody' }),
        'the prompt opens with focus on its first button',
      ).toBeFocused();
      await expectStickyOverlap(page, pitchDialog(page));
      await expectPointerOwnership(pitchDialog(page), deletionButtons);
      await pitchDialog(page)
        .getByRole('button', { name: 'Cancel clef change' })
        .click({ timeout: 2_000 });
      await expect(pitchDialog(page)).toHaveCount(0);
      await expect(authoredClef(page, 'X')).toHaveCount(1);
      expect(await savedScore(page), 'nothing is committed').toBe(null);
      await expect(undo(page), 'no history entry').toBeDisabled();
    });

    for (const choice of ['Preserve melody', 'Preserve noteheads'] as const)
      test(`at ${width}px a native click on ${choice} removes only the clef in one history entry with exact Undo/Redo`, async ({
        page,
      }) => {
        const chant = deletion();
        await mount(page, width, chant);
        await openDeletion(page);
        await pitchDialog(page)
          .getByRole('button', { name: choice })
          .click({ timeout: 2_000 });
        await expect(pitchDialog(page)).toHaveCount(0);
        await expect(authoredClef(page, 'X')).toHaveCount(0);
        const shift = keepPitchesShift(
          { type: 'f', staffLine: 3 },
          { type: 'c', staffLine: 3 },
        );
        const expected = Object.fromEntries(
          Object.entries(positions(chant)).map(([id, p]) => [
            id,
            choice === 'Preserve melody' && ['note1', 'note2'].includes(id)
              ? p + shift
              : p,
          ]),
        );
        const saved = await committedScore(page);
        expect(saved.clefChanges).toEqual([clefChange('L', 'c', 3, 'n3')]);
        expect(positions(saved)).toEqual(expected);
        expect(saved.syllables).toEqual(chant.syllables);

        await undoKey(page);
        await expect(authoredClef(page, 'X')).toHaveCount(1);
        expect(await committedScore(page)).toEqual({
          ...saved,
          clefChanges: chant.clefChanges,
          neumes: chant.neumes,
        });
        await expect(undo(page), 'one history entry').toBeDisabled();
        await redoKey(page);
        await expect(authoredClef(page, 'X')).toHaveCount(0);
        expect(await committedScore(page)).toEqual(saved);
      });

    test(`at ${width}px the keyboard path is unchanged: Tab wraps both ways and Escape cancels with no commit`, async ({
      page,
    }) => {
      await mount(page, width, deletion());
      await openDeletion(page);
      const first = pitchDialog(page).getByRole('button', {
        name: 'Preserve melody',
      });
      const last = pitchDialog(page).getByRole('button', {
        name: 'Cancel clef change',
      });
      await expect(first).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(last).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(first).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(pitchDialog(page)).toHaveCount(0);
      await expect(authoredClef(page, 'X')).toHaveCount(1);
      expect(await savedScore(page)).toBe(null);
    });
  }
});

test.describe('accidental-removal prompt', () => {
  for (const width of widths)
    test(`at ${width}px over the sticky tools both buttons receive the pointer; Cancel changes nothing and Remove applies once with exact Undo/Redo`, async ({
      page,
    }) => {
      const chant = accidental();
      await mount(page, width, chant);
      await openAccidentalLoss(page);
      await expect(
        lossDialog(page).getByRole('button', { name: lossButtons[0] }),
      ).toBeFocused();
      await expectStickyOverlap(page, lossDialog(page));
      await expectPointerOwnership(lossDialog(page), lossButtons);
      await lossDialog(page)
        .getByRole('button', { name: 'Cancel clef change' })
        .click({ timeout: 2_000 });
      await expect(lossDialog(page)).toHaveCount(0);
      expect(await savedScore(page), 'nothing is committed').toBe(null);

      await openAccidentalLoss(page);
      await lossDialog(page)
        .getByRole('button', { name: lossButtons[0] })
        .click({ timeout: 2_000 });
      await expect(lossDialog(page)).toHaveCount(0);
      const saved = await committedScore(page);
      expect(saved.clefChanges).toEqual([clefChange('A', 'c', 3, 'n1')]);
      expect(positions(saved)).toEqual(positions(chant));
      expect(saved).toMatchObject({ accidentals: [] });

      await undoKey(page);
      expect(await committedScore(page)).toEqual({
        ...saved,
        clefChanges: chant.clefChanges,
        accidentals: chant.accidentals,
      });
      await expect(undo(page), 'one history entry').toBeDisabled();
      await redoKey(page);
      expect(await committedScore(page)).toEqual(saved);
    });
});

// Zoom: CSS zoom on the application (as css-zoom-toolbars) and emulated 150%
// browser zoom of a 480 × 1100 window. The sticky tools may then leave the
// sticky position (too tall), so only the prompt's own actionability is
// required, not an overlap.
test.describe('zoom', () => {
  for (const width of widths)
    test(`at ${width}px and 150% CSS zoom every deletion prompt button receives the pointer and a native Cancel closes it with no commit`, async ({
      page,
    }) => {
      await mount(page, width, deletion());
      await page.evaluate(() => {
        const main = document.querySelector('main');
        if (main) main.style.zoom = '1.5';
      });
      await frames(page);
      await openDeletion(page);
      await expectPointerOwnership(pitchDialog(page), deletionButtons);
      await pitchDialog(page)
        .getByRole('button', { name: 'Cancel clef change' })
        .click({ timeout: 2_000 });
      await expect(pitchDialog(page)).toHaveCount(0);
      expect(await savedScore(page)).toBe(null);
    });

  test.describe('150% page zoom', () => {
    test.use({ viewport: { width: 320, height: 733 }, deviceScaleFactor: 1.5 });
    test('every deletion prompt button receives the pointer and a native Cancel closes it with no commit', async ({
      page,
    }) => {
      await mountDocument(page, deletion());
      await openDeletion(page);
      await expectPointerOwnership(pitchDialog(page), deletionButtons);
      await pitchDialog(page)
        .getByRole('button', { name: 'Cancel clef change' })
        .click({ timeout: 2_000 });
      await expect(pitchDialog(page)).toHaveCount(0);
      expect(await savedScore(page)).toBe(null);
    });
  });
});
