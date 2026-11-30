import { expect, test, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import { devOrigin } from './helpers/origins.ts';
import {
  announcement,
  clickNote,
  expectFocusedNoteVisible,
  expectRange,
  loadKyrieXI,
  note,
  rangeOverlays,
  rangeStatus,
  savedChant,
} from './helpers/passage.ts';
import { cachedText } from './helpers/preview-document.ts';

// Contiguous (range) selection with native pointer and keyboard input.
// Contract: docs/editor-interactions.md, "Active syllable and selection" and
// "Focus and selection feedback"; outline geometry in
// docs/layout-and-rendering.md. Pure membership, reconciliation and overlay
// arithmetic: range-selection.test.ts, range-selection-bounds.test.ts and
// neume-selection-bounds.test.ts.
test.use({ baseURL: devOrigin });

const undo = (page: Page) =>
  page.getByRole('button', { name: 'Undo last edit' });
const redo = (page: Page) =>
  page.getByRole('button', { name: 'Redo last undone edit' });
const wholeNeumeOutlines = (page: Page) =>
  page.locator('.score__neume-selection');
const noteOutlines = (page: Page) => page.locator('.score__note-selection');

// 70 alternating Punctum/Podatus neumes over several systems, with lyrics,
// a Minima before n8, an explicit C3 clef change before n12 and a flat on
// a6. Notes are a<i> (and b<i> for each Podatus top).
const fixture = {
  title: 'Contiguous selection',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  neumes: Array.from({ length: 70 }, (_, i) => ({
    id: `n${i}`,
    kind: i % 2 ? 'podatus' : 'punctum',
    notes:
      i % 2
        ? [
            { id: `a${i}`, staffPosition: 2 },
            { id: `b${i}`, staffPosition: 4 },
          ]
        : [{ id: `a${i}`, staffPosition: i === 6 ? 3 : 2 }],
  })),
  syllables: [
    { id: 's0', text: 'Ky', startsAtNeumeId: 'n0', boundaryBefore: 'word' },
    {
      id: 's1',
      text: 'rie',
      startsAtNeumeId: 'n5',
      boundaryBefore: 'continuation',
    },
  ],
  divisions: [{ id: 'D', kind: 'minima', beforeNeumeId: 'n8' }],
  clefChanges: [
    {
      id: 'C',
      clef: { type: 'c', staffLine: 3 },
      beforeNeumeId: 'n12',
      beforeDivisionId: null,
    },
  ],
  accidentals: [{ id: 'flat', kind: 'flat', ownerNoteId: 'a6' }],
};

async function mount(page: Page, document: unknown = fixture) {
  await openDevFixture(page);
  await mountDocument(page, document);
}

// Native n3..n30 range: a plain click, then Shift-click on another neume.
async function selectN3ToN30(page: Page) {
  await clickNote(page, 'a3');
  await clickNote(page, 'a30', ['Shift']);
  await expectRange(page, 28);
}

// Whole-neume outline geometry, from the rectangle's attributes and the
// rendered CTM: Firefox's client rect includes the stroke and Chromium's
// does not. The stroke scales with the score, so its displayed half-width
// is the user-unit width times the scale. Outer stroke edges must enclose
// the neume's own ink and must not reach any neighbouring ink.
const outlineGeometry = (page: Page) =>
  wholeNeumeOutlines(page).evaluate((element) => {
    const rect = element as SVGRectElement;
    const group = rect.closest<SVGGElement>('[data-neume-id]');
    const system = group?.closest('g[data-system-index]');
    const ink = group?.querySelector(':scope > .score__ink');
    const matrix = rect.getScreenCTM();
    if (!group || !system || !ink || !matrix) throw Error('No outline');
    const half = (Number(rect.getAttribute('stroke-width')) * matrix.a) / 2;
    const x = rect.x.baseVal.value;
    const y = rect.y.baseVal.value;
    const box = {
      left: matrix.a * x + matrix.e,
      right: matrix.a * (x + rect.width.baseVal.value) + matrix.e,
      top: matrix.d * y + matrix.f,
      bottom: matrix.d * (y + rect.height.baseVal.value) + matrix.f,
    };
    const own = ink.getBoundingClientRect();
    const neighbours = [...system.querySelectorAll('[data-neume-id]')]
      .filter((other) => other !== group)
      .map((other) =>
        other.querySelector(':scope > .score__ink')?.getBoundingClientRect(),
      )
      .filter(
        (other): other is DOMRect =>
          other !== undefined &&
          other.bottom > box.top - half &&
          other.top < box.bottom + half,
      );
    return {
      id: group.dataset.neumeId ?? '',
      clipped: rect.hasAttribute('clip-path'),
      nonScaling: getComputedStyle(rect).vectorEffect === 'non-scaling-stroke',
      encloses:
        box.left - half <= own.left + 0.05 &&
        box.right + half >= own.right - 0.05 &&
        box.top - half <= own.top + 0.05 &&
        box.bottom + half >= own.bottom - 0.05,
      overlaps: neighbours.filter(
        (other) =>
          other.left < box.right + half - 0.01 &&
          other.right > box.left - half + 0.01,
      ).length,
      leftPad: own.left - box.left,
      rightPad: box.right - own.right,
      scale: matrix.a,
    };
  });

// Shift+Enter on a focused note selects its whole neume; the outline is
// complete (never clipped), scales with the score, encloses its ink and
// keeps its stroke off neighbouring ink.
async function selectWholeNeume(page: Page, noteId: string) {
  await page.keyboard.press('Escape');
  await note(page, noteId).focus();
  await page.keyboard.press('Shift+Enter');
  await expect(wholeNeumeOutlines(page)).toHaveCount(1);
  const outline = await outlineGeometry(page);
  expect(outline.clipped, `${outline.id} outline is clipped`).toBe(false);
  expect(outline.nonScaling, `${outline.id} stroke must scale`).toBe(false);
  expect(outline.encloses, `${outline.id} outline misses its ink`).toBe(true);
  expect(outline.overlaps, `${outline.id} reaches neighbouring ink`).toBe(0);
  return outline;
}

test.describe('70-neume multi-system fixture', () => {
  test.beforeEach(async ({ page }) => {
    await mount(page);
  });

  test('Shift-click promotes within a neume, then extends across systems with connected inert bands; Undo/Redo keep the range', async ({
    page,
  }) => {
    await clickNote(page, 'a3');
    await expect(note(page, 'a3')).toHaveAttribute('aria-pressed', 'true');
    // A committed edit gives Undo/Redo something to act on.
    await page.keyboard.press('ArrowUp');
    await expect(undo(page)).toBeEnabled();

    // Shift-click in the same neume promotes the note to its whole neume.
    await clickNote(page, 'b3', ['Shift']);
    await expect(wholeNeumeOutlines(page)).toHaveCount(1);
    await expect(announcement(page)).toHaveText('Whole neume selected.');
    await expect(rangeStatus(page)).toHaveCount(0);

    // Shift-click on another neume extends an inclusive passage.
    await clickNote(page, 'a30', ['Shift']);
    await expectRange(page, 28);
    await expect(announcement(page)).toHaveText(
      '28 neumes selected. Escape clears selection.',
    );
    const edited = await cachedText(page);
    expect(edited).not.toBeNull();

    // Undo/Redo change the document, never the range selection.
    await undo(page).click();
    await expectRange(page, 28);
    await expect.poll(() => cachedText(page)).not.toBe(edited);
    await redo(page).click();
    await expectRange(page, 28);
    await expect.poll(() => cachedText(page)).toBe(edited);

    // Shift-click never leaves an accidental native text selection.
    expect(
      await page.evaluate(() => window.getSelection()?.toString() ?? ''),
    ).toBe('');

    // Connected bands on more than one system replace individual
    // selection outlines; members are described, not individually pressed.
    expect(await rangeOverlays(page).count()).toBeGreaterThan(1);
    await expect(noteOutlines(page)).toHaveCount(0);
    await expect(wholeNeumeOutlines(page)).toHaveCount(0);
    for (const id of ['a3', 'b3', 'a17', 'a30']) {
      await expect(note(page, id)).toHaveAccessibleDescription(
        /Member of selected passage\. Individual note editing is unavailable\./,
      );
      await expect(note(page, id)).toHaveAttribute('aria-pressed', 'false');
    }
    await expect(note(page, 'a31')).not.toHaveAccessibleDescription(
      /Member of selected passage/,
    );

    // The bands are hidden from assistive technology and never hit targets:
    // at a band point clear of every note, the band is not the topmost
    // element.
    for (const band of await rangeOverlays(page).all()) {
      await expect(band).toHaveAttribute('aria-hidden', 'true');
      const hit = await band.evaluate((element) => {
        element.scrollIntoView({ block: 'center' });
        const box = element.getBoundingClientRect();
        const x = box.left + box.width / 2;
        for (const y of [box.top + 2, box.bottom - 2]) {
          const top = document.elementFromPoint(x, y);
          if (top && !top.closest('[data-note-id]'))
            return top === element ? 'band' : 'beneath';
        }
        return 'no clear point';
      });
      expect(hit).toBe('beneath');
    }
  });

  test(
    'keyboard contraction, Tab focus browsing and editing guards keep the range and the saved bytes',
    // Hosted CI smoke: the representative range workflow (docs/testing.md).
    { tag: '@smoke' },
    async ({ page }) => {
      await selectN3ToN30(page);
      // Lyrics and Insert need a single target and say why.
      for (const name of [/^Lyrics/, /^Insert/]) {
        const control = page.getByRole('button', { name });
        await expect(control).toBeDisabled();
        await expect(control).toHaveAccessibleDescription(
          /^28 neumes selected · Escape clears\. Select one target for insertion or lyrics\.$/,
        );
      }

      // Shift+Left contracts by one neume and focuses the endpoint's first note.
      await page.keyboard.press('Shift+ArrowLeft');
      await expectRange(page, 27);
      await expect(note(page, 'a29')).toBeFocused();
      await expectFocusedNoteVisible(page, 'a29');

      // Tab and Shift+Tab browse focus without changing membership.
      await page.keyboard.press('Tab');
      await expect(note(page, 'a29')).not.toBeFocused();
      await expectRange(page, 27);
      await page.keyboard.press('Shift+Tab');
      await expect(note(page, 'a29')).toBeFocused();
      await expectRange(page, 27);

      // Membership never enables single-note editing: deletion, pitch arrows
      // and I do nothing. Nothing was saved before, and nothing is now.
      for (const key of ['Delete', 'Backspace', 'ArrowUp', 'ArrowDown', 'i'])
        await page.keyboard.press(key);
      await expectRange(page, 27);
      expect(await cachedText(page)).toBeNull();

      // I on a focused division or clef change is rejected before retargeting,
      // and division contextual controls stay suppressed.
      for (const target of [
        page.locator('[data-division-id="D"]'),
        page.locator('[data-clef-change-id="C"]'),
      ]) {
        await target.focus();
        await page.keyboard.press('i');
        await expectRange(page, 27);
        expect(await cachedText(page)).toBeNull();
        await expect(page.locator('.division-controls')).toHaveCount(0);
      }
    },
  );

  test('Shift+Enter, Shift+Arrows and Shift+Space extend, contract, reverse and survive viewport reflow; Escape clears', async ({
    page,
  }) => {
    await note(page, 'a3').focus();
    await page.keyboard.press('Shift+Enter');
    await expect(wholeNeumeOutlines(page)).toHaveCount(1);
    // Backward from the anchor: n2..n3.
    await page.keyboard.press('Shift+ArrowLeft');
    await expectRange(page, 2);
    await expect(note(page, 'a2')).toBeFocused();
    // Through the anchor (normalizing to its whole neume) and beyond: n3..n4.
    await page.keyboard.press('Shift+ArrowRight');
    await expect(rangeStatus(page)).toHaveCount(0);
    await expect(wholeNeumeOutlines(page)).toHaveCount(1);
    await page.keyboard.press('Shift+ArrowRight');
    await expectRange(page, 2);
    await expect(note(page, 'a4')).toBeFocused();

    // Shift+Space on another focused note moves only the endpoint: n3..n8.
    await note(page, 'a8').focus();
    await page.keyboard.press('Shift+Space');
    await expectRange(page, 6);
    await expect(note(page, 'a8')).toBeFocused();

    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 1100 });
      await expectRange(page, 6);
      await expect(rangeOverlays(page).first()).toBeAttached();
    }

    await page.keyboard.press('Escape');
    await expect(rangeOverlays(page)).toHaveCount(0);
    await expect(rangeStatus(page)).toHaveCount(0);
    await expect(announcement(page)).toHaveText('Passage selection cleared.');
  });

  test('explicit L, explicit selection and placement-tool arming leave the range', async ({
    page,
  }) => {
    await selectN3ToN30(page);
    // Explicit L on a member note enters that single lyric target.
    await note(page, 'a7').focus();
    await page.keyboard.press('l');
    await expect(rangeOverlays(page)).toHaveCount(0);
    // n7 anchors no syllable, so L opens an insertion there.
    await expect(
      page.getByRole('textbox', { name: 'New syllable' }),
    ).toBeFocused();
    await expect(
      page.getByRole('button', { name: 'Lyrics', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');

    // A plain click on a member replaces the range with that note.
    await selectN3ToN30(page);
    await clickNote(page, 'a17');
    await expect(rangeOverlays(page)).toHaveCount(0);
    await expect(note(page, 'a17')).toHaveAttribute('aria-pressed', 'true');
    await expect(announcement(page)).toHaveText('Passage selection cleared.');

    // Arming a placement tool clears the range and says so.
    await selectN3ToN30(page);
    await page
      .getByRole('toolbar', { name: 'Notation tools' })
      .getByRole('button', { name: 'Punctum', exact: true })
      .click();
    await expect(rangeOverlays(page)).toHaveCount(0);
    await expect(announcement(page)).toContainText(
      'Passage selection cleared.',
    );
    expect(await cachedText(page)).toBeNull();
  });
});

test('deleting a wrapping lyric repartitions a selected passage across systems; Undo/Redo restore each layout exactly', async ({
  page,
}) => {
  const wide = 'eleisoneleison';
  await mount(page, {
    title: 'Range repartitioning',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: Array.from({ length: 48 }, (_, i) => ({
      id: `r${i}`,
      kind: 'punctum',
      notes: [{ id: `r${i}-a`, staffPosition: [2, 4, 3, 5][i % 4] }],
    })),
    syllables: [
      { id: 'k', text: 'Ky', startsAtNeumeId: 'r0', boundaryBefore: 'word' },
      ...[2, 5, 8].map((n, i) => ({
        id: `wide${i}`,
        text: wide,
        startsAtNeumeId: `r${n}`,
        boundaryBefore: 'word',
      })),
    ],
    divisions: [],
    clefChanges: [],
    accidentals: [],
  });
  await clickNote(page, 'r1-a');
  await clickNote(page, 'r44-a', ['Shift']);
  await expectRange(page, 44);
  const members = Array.from({ length: 44 }, (_, i) => `r${i + 1}`);

  // Per system: which neume it holds, and which neume centres its single
  // band covers. Membership is semantic, so bands must follow the layout.
  const snapshot = () =>
    page.evaluate(() => {
      const systems = [
        ...document.querySelectorAll<SVGGElement>(
          '.score g[data-system-index]',
        ),
      ];
      const centre = (element: Element) => {
        const box = element.getBoundingClientRect();
        return box.x + box.width / 2;
      };
      return {
        systemOf: Object.fromEntries(
          [
            ...document.querySelectorAll<SVGGElement>('.score [data-neume-id]'),
          ].map((element) => [
            element.dataset.neumeId,
            Number(
              element.closest<SVGGElement>('g[data-system-index]')?.dataset
                .systemIndex,
            ),
          ]),
        ) as Record<string, number>,
        overlays: systems.flatMap((system) => {
          const bands = system.querySelectorAll(
            ':scope > .score__range-selection',
          );
          if (bands.length > 1) throw Error('Multiple bands in one system');
          if (!bands.length) return [];
          const box = bands[0].getBoundingClientRect();
          return [
            {
              system: Number(system.dataset.systemIndex),
              x: bands[0].getAttribute('x'),
              width: bands[0].getAttribute('width'),
              covered: [
                ...system.querySelectorAll<SVGGElement>('[data-neume-id]'),
              ]
                .filter((neume) => {
                  const c = centre(neume);
                  return c >= box.left && c <= box.right;
                })
                .map((neume) => neume.dataset.neumeId ?? ''),
            },
          ];
        }),
      };
    });
  type Snapshot = Awaited<ReturnType<typeof snapshot>>;
  const expectSegmented = (state: Snapshot) => {
    const systems = [...new Set(members.map((id) => state.systemOf[id]))];
    expect(state.overlays.map((band) => band.system)).toEqual(systems);
    for (const band of state.overlays)
      expect(band.covered).toEqual(
        members.filter((id) => state.systemOf[id] === band.system),
      );
  };

  const before = await snapshot();
  expectSegmented(before);
  expect(before.overlays.length).toBeGreaterThan(1);

  // Delete the first wide lyric through its focused engraved control.
  await page.locator('.score__lyric[data-syllable-id="wide0"]').focus();
  await page.keyboard.press('Delete');
  await expect(page.locator('[data-syllable-id="wide0"]')).toHaveCount(0);
  await expectRange(page, 44);
  const deleted = await cachedText(page);
  expect(deleted).not.toBeNull();
  expect(deleted).not.toContain('"wide0"');
  const after = await snapshot();
  expectSegmented(after);
  expect(
    members.filter((id) => after.systemOf[id] < before.systemOf[id]).length,
    'deleting the lyric moved no selected neume',
  ).toBeGreaterThan(0);
  expect(after.overlays.map((band) => band.covered)).not.toEqual(
    before.overlays.map((band) => band.covered),
  );

  await undo(page).click();
  await expectRange(page, 44);
  await expect.poll(() => cachedText(page)).toContain('"wide0"');
  await expect.poll(snapshot).toEqual(before);
  await redo(page).click();
  await expectRange(page, 44);
  await expect.poll(() => cachedText(page)).toBe(deleted);
  await expect
    .poll(async () => (await snapshot()).overlays)
    .toEqual(after.overlays);
});

test('whole-neume outlines in compact melismas are complete and stay inside their ownership', async ({
  page,
}) => {
  await mount(page, {
    title: 'Compact whole-neume outline',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: Array.from({ length: 12 }, (_, i) => ({
      id: `m${i}`,
      kind: i % 3 === 1 ? 'podatus' : 'punctum',
      notes:
        i % 3 === 1
          ? [
              { id: `m${i}-a`, staffPosition: 1 },
              { id: `m${i}-b`, staffPosition: 4 },
            ]
          : [{ id: `m${i}-a`, staffPosition: i % 7 }],
    })),
    syllables: Array.from({ length: 4 }, (_, i) => ({
      id: `e${i}`,
      text: 'e',
      startsAtNeumeId: `m${i * 3}`,
      boundaryBefore: 'word',
    })),
    divisions: [],
    clefChanges: [],
    accidentals: [],
  });
  // First, middle and last melisma members: restricted right, both, left.
  const first = await selectWholeNeume(page, 'm3-a');
  const middle = await selectWholeNeume(page, 'm4-a');
  const last = await selectWholeNeume(page, 'm5-a');
  expect(middle.leftPad).toBeLessThan(5);
  expect(middle.rightPad).toBeLessThan(5);
  expect(first.rightPad).toBeLessThan(5);
  expect(last.leftPad).toBeLessThan(5);
});

test.describe('bundled Kyrie XI', () => {
  test('every whole-neume outline is complete at 1440px and at a genuinely narrow 320px scale; a cross-system range keeps focus visible through resize', async ({
    page,
  }) => {
    const kyrie = await loadKyrieXI(page);
    const ids = kyrie.neumes.map((neume) => neume.notes[0].id);
    expect(ids).toHaveLength(40);

    let tightest = { rightPad: Infinity, noteId: '' };
    for (const id of ids) {
      const outline = await selectWholeNeume(page, id);
      if (outline.rightPad < tightest.rightPad)
        tightest = { rightPad: outline.rightPad, noteId: id };
    }
    expect(tightest.rightPad, 'Kyrie XI has no compact boundary').toBeLessThan(
      5,
    );
    // A neume carrying a flat is outlined like any other.
    const flatted = kyrie.neumes.find((neume) =>
      neume.notes.some((n) =>
        kyrie.accidentals.some((sign) => sign.ownerNoteId === n.id),
      ),
    );
    expect(flatted).toBeTruthy();
    await page.keyboard.press('Escape');

    await clickNote(page, ids[3]);
    await clickNote(page, ids[30], ['Shift']);
    await expectRange(page, 28);
    const saved = await cachedText(page);
    expect(await rangeOverlays(page).count()).toBeGreaterThan(1);
    await page.keyboard.press('Shift+ArrowRight');
    await expectRange(page, 29);
    await expect(note(page, ids[31])).toBeFocused();
    await expectFocusedNoteVisible(page, ids[31]);

    await page.setViewportSize({ width: 320, height: 1100 });
    await expectRange(page, 29);
    expect(await cachedText(page)).toBe(saved);
    expect(await savedChant(page)).toEqual(kyrie);

    // Narrow: below the 0.625 scale at which a 2.5px non-scaling stroke
    // could overrun a two-unit compact gap.
    for (const id of ids) {
      const outline = await selectWholeNeume(page, id);
      expect(outline.scale, `scale ${outline.scale}`).toBeLessThan(0.625);
    }
  });
});

// Compact one-neume syllables (the opening of Kyrie XI under C4): the
// ownership boundary between neighbouring neumes lies closer to the ink than
// the band's 3-unit padding, so the band's left edge must be clamped to its
// first member's ownership interval.
const compactSyllables: [string, number[], string][] = [
  ['podatus', [4, 5], 'Ky'],
  ['clivis', [4, 3], 'ri'],
  ['clivis', [4, 0], 'e'],
  ['scandicus', [2, 3, 4], 'e'],
  ['punctum', [5], 'le'],
  ['punctum', [4], 'i'],
];
for (const width of [1440, 320]) {
  test(`a range after an unselected compact neighbour keeps its band inside the first member's ownership, at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1100 });
    await mount(page, {
      title: 'Compact band ownership',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 4 },
      divisions: [],
      clefChanges: [],
      accidentals: [],
      neumes: compactSyllables.map(([kind, positions], i) => ({
        id: `k${i}`,
        kind,
        notes: positions.map((staffPosition, j) => ({
          id: `k${i}-${j}`,
          staffPosition,
        })),
      })),
      syllables: compactSyllables.map(([, , text], i) => ({
        id: `s${i}`,
        text,
        startsAtNeumeId: `k${i}`,
        boundaryBefore: i === 0 || i === 3 ? 'word' : 'continuation',
      })),
    });
    // Ranges k2–k3 and k4–k5 each begin right after an unselected neume.
    for (const [first, neighbour] of [
      ['k2', 'k1'],
      ['k4', 'k3'],
    ]) {
      await page.keyboard.press('Escape');
      await note(page, `${first}-0`).focus();
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.press('Shift+ArrowRight');
      await expectRange(page, 2);
      await expect(rangeOverlays(page)).toHaveCount(1);
      // Ownership intervals are the neumes' rendered hit clip rectangles, in
      // the same user units as the band.
      const geometry = await page.evaluate(
        ([firstId, neighbourId]) => {
          const neume = (id: string) =>
            document.querySelector<SVGGElement>(
              `.score [data-neume-id="${id}"]`,
            );
          const owned = (id: string) => {
            const rect = neume(id)?.querySelector(
              ':scope > defs clipPath rect',
            );
            if (!rect) throw Error(`No ownership interval for ${id}`);
            const x = Number(rect.getAttribute('x'));
            return { left: x, right: x + Number(rect.getAttribute('width')) };
          };
          const ink = (id: string) => {
            const element = neume(id)?.querySelector<SVGGraphicsElement>(
              ':scope > .score__ink',
            );
            if (!element) throw Error(`No ink for ${id}`);
            return element;
          };
          const band = document.querySelector<SVGRectElement>(
            '.score__range-selection',
          );
          const matrix = band?.getScreenCTM();
          if (!band || !matrix) throw Error('No band');
          const bandLeft = band.x.baseVal.value;
          return {
            bandLeft,
            bandScreenLeft: matrix.a * bandLeft + matrix.e,
            firstOwnedLeft: owned(firstId).left,
            firstInkLeft: ink(firstId).getBBox().x,
            neighbourOwnedRight: owned(neighbourId).right,
            neighbourInkScreenRight:
              ink(neighbourId).getBoundingClientRect().right,
          };
        },
        [first, neighbour] as const,
      );
      // The fixture exercises the boundary: less room than the padding.
      expect(
        geometry.firstInkLeft - geometry.firstOwnedLeft,
        `${first} has room for the full padding`,
      ).toBeLessThan(3);
      // The band starts inside its first member's ownership, never in the
      // unselected neighbour's interval or over its ink.
      expect(geometry.bandLeft).toBeGreaterThanOrEqual(
        geometry.firstOwnedLeft - 0.01,
      );
      expect(geometry.bandLeft).toBeGreaterThanOrEqual(
        geometry.neighbourOwnedRight - 0.01,
      );
      expect(geometry.bandScreenLeft).toBeGreaterThanOrEqual(
        geometry.neighbourInkScreenRight - 0.05,
      );
      expect(geometry.bandLeft).toBeLessThanOrEqual(geometry.firstInkLeft);
    }
  });
}
