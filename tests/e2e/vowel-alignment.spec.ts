import { expect, test, type Locator, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import {
  clickLyric,
  continuation,
  lyric,
  lyricInput,
  lyricPanel,
  selectedLyricIds,
  word,
  type FixtureSyllable,
} from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import { lyricLanguage, redo, undo } from './helpers/preview-document.ts';
import { pageIsContained } from './helpers/score.ts';

// Stage 4A measured vowel alignment on the development fixture, in Chromium
// and Firefox (M2.10; replaces docs/verification/vowel-alignment/
// browser-check.mjs, which ran in Chromium only). Contracts:
// docs/layout-and-rendering.md, "Stage 4A measured vowel alignment" and
// "Lyrics"; docs/editor-interactions.md, "Stage 4A language and alignment
// controls" and "Focus and selection feedback". Pure segment rules and
// commands: lyric-alignment.test.ts and update-lyric-alignment.test.ts.
//
// Every expected position is measured from the browser's own typography
// (SVG character positions and substring advances) and from the rendered
// musical anchor, never from historical absolute coordinates.
test.use({ baseURL: devOrigin });

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

// The documented Latin examples, each with its automatic nucleus as a UTF-16
// [start, length] in the rendered text: Ky → y, ri → i, e, lé → é, son → o,
// au (one group), qui → i (u after q excluded), æ.
const latin = [
  ['Ky', 1, 1],
  ['ri', 1, 1],
  ['e', 0, 1],
  ['lé', 1, 1],
  ['son', 1, 1],
  ['au', 0, 2],
  ['qui', 2, 1],
  ['æ', 0, 1],
] as const;

// One Latin word on the first eight of 36 punctums at one pitch; the
// remaining music wraps onto later systems.
const latinDocument = (language = 'la', syllables?: FixtureSyllable[]) => ({
  title: 'Playwright — vowel alignment',
  lyricLanguage: language,
  clef: { type: 'c', staffLine: 3 },
  clefChanges: [],
  divisions: [],
  neumes: Array.from({ length: 36 }, (_, i) => ({
    id: `n${i}`,
    kind: 'punctum',
    notes: [{ id: `note${i}`, staffPosition: 2 }],
  })),
  syllables:
    syllables ??
    latin.map(([text], i) =>
      i === 0
        ? word(`s${i}`, text, `n${i}`)
        : continuation(`s${i}`, text, `n${i}`),
    ),
});

const alignment = (page: Page) =>
  page.getByRole('combobox', { name: 'Alignment', exact: true });
const segmentStart = (page: Page) =>
  page.getByRole('combobox', { name: 'Alignment segment start' });
const segmentEnd = (page: Page) =>
  page.getByRole('combobox', { name: 'Alignment segment end' });
const alignmentGroup = (page: Page) =>
  page.getByRole('group', { name: /^Alignment for selected syllable/ });
const resetButton = (page: Page) =>
  page.getByRole('button', { name: 'Reset to automatic' });

// Native keyboard choice on a closed select. Focusing the select is fixture
// setup (the driver did the same); the value changes through the browser's
// own select key handling, not through selectOption.
async function pressOnSelect(select: Locator, key: string, value: string) {
  await select.focus();
  await select.press(key);
  await expect(select).toHaveValue(value);
}

// The rendered x of each lyric (its whole-text midpoint, text-anchor middle).
const lyricXs = (page: Page) =>
  page
    .locator('.score__lyric')
    .evaluateAll((texts) =>
      Object.fromEntries(
        texts.map((t) => [
          t.getAttribute('data-syllable-id'),
          Number(t.getAttribute('x')),
        ]),
      ),
    );

// Musical identity that lyric edits must never change: each neume's kind,
// pitches and ink size, and its ink top relative to its own system's top
// staff line (complete neumes may move horizontally or between systems).
const musicalContours = (page: Page) =>
  page.locator('[data-neume-id]').evaluateAll((neumes) =>
    neumes.map((n) => {
      const ink = n
        .querySelector<SVGGraphicsElement>(':scope > .score__ink')
        ?.getBBox();
      const line = n
        .closest('[data-system-index]')
        ?.querySelector('.score__staff-line');
      return [
        n.getAttribute('data-neume-id'),
        n.getAttribute('data-neume-kind'),
        ink?.width,
        ink?.height,
        (ink?.y ?? NaN) - Number(line?.getAttribute('y1')),
      ];
    }),
  );

// The aligned segment's advance centre, from the browser's typography, and
// the musical anchor of the lyric's punctum (the centre of its sole head's
// painted ink), both in score units.
const segmentAndAnchor = (
  page: Page,
  syllableId: string,
  neumeId: string,
  start: number,
  length: number,
) =>
  page.evaluate(
    ({ syllableId, neumeId, start, length }) => {
      const text = document.querySelector<SVGTextElement>(
        `.score__lyric[data-syllable-id="${syllableId}"]`,
      );
      const ink = document
        .querySelector<SVGGraphicsElement>(
          `[data-neume-id="${neumeId}"] > .score__ink`,
        )
        ?.getBBox();
      if (!text || !ink) throw Error('Missing lyric or neume');
      return {
        segment:
          text.getStartPositionOfChar(start).x +
          text.getSubStringLength(start, length) / 2,
        whole: Number(text.getAttribute('x')),
        anchor: ink.x + ink.width / 2,
      };
    },
    { syllableId, neumeId, start, length },
  );

async function expectAligned(
  page: Page,
  syllableId: string,
  neumeId: string,
  start: number,
  length: number,
) {
  const { segment, anchor } = await segmentAndAnchor(
    page,
    syllableId,
    neumeId,
    start,
    length,
  );
  expect(
    Math.abs(segment - anchor),
    `${syllableId}: segment [${start}, +${length}) centre ${segment} at anchor ${anchor}`,
  ).toBeLessThan(0.05);
}

const systemCount = (page: Page) => page.locator('[data-system-index]').count();

test('Latin is the default; automatic nuclei align with their rendered musical anchors on a multi-system score', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  await expect(lyricLanguage(page)).toHaveValue('la');
  expect(await systemCount(page)).toBeGreaterThan(1);
  for (const [i, [, start, length]] of latin.entries())
    await expectAligned(page, `s${i}`, `n${i}`, start, length);
  // Where the nucleus is not the whole text, the text midpoint is off the
  // anchor: alignment really moved it (Ky, ri, lé, son, qui).
  for (const i of [0, 1, 3, 4, 6]) {
    const { whole, anchor } = await segmentAndAnchor(
      page,
      `s${i}`,
      `n${i}`,
      0,
      1,
    );
    expect(Math.abs(whole - anchor), `s${i} is shifted`).toBeGreaterThan(0.5);
  }
});

test('a keyboard language change centres whole syllables; Undo/Redo restore exact positions and the music never changes', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  const music = await musicalContours(page);
  const automatic = await lyricXs(page);

  // Unspecified: every syllable is centred as a whole on its anchor.
  await pressOnSelect(lyricLanguage(page), 'End', 'und');
  for (const [i, [text]] of latin.entries())
    await expectAligned(page, `s${i}`, `n${i}`, 0, text.length);
  const centred = await lyricXs(page);
  expect(centred.s0).not.toBe(automatic.s0);
  expect(centred.s6).not.toBe(automatic.s6);
  expect(await musicalContours(page)).toEqual(music);

  // One history action each way, with exact derived positions.
  await undo(page).click();
  await expect(lyricLanguage(page)).toHaveValue('la');
  await expect.poll(() => lyricXs(page)).toEqual(automatic);
  expect(await musicalContours(page)).toEqual(music);
  await redo(page).click();
  await expect(lyricLanguage(page)).toHaveValue('und');
  await expect.poll(() => lyricXs(page)).toEqual(centred);
  expect(await musicalContours(page)).toEqual(music);
});

test('manual whole-string and single-grapheme ranges by native keyboard, Reset to automatic, and one history step per choice', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  const automatic = await lyricXs(page);
  await clickLyric(page, 's0');
  await expect(alignmentGroup(page)).toHaveAccessibleName(
    'Alignment for selected syllable: Ky',
  );

  // Manual starts with the whole syllable centred on its anchor.
  await pressOnSelect(alignment(page), 'End', 'manual');
  await expectAligned(page, 's0', 'n0', 0, 2);
  await expect(alignmentGroup(page)).toContainText('Aligned segment: Ky');
  const whole = await lyricXs(page);

  // Start on the second grapheme: y alone, the same as automatic Latin.
  await pressOnSelect(segmentStart(page), 'End', '1');
  await expect(alignmentGroup(page)).toContainText('Aligned segment: y');
  await expect.poll(() => lyricXs(page)).toEqual(automatic);

  // Back to the first grapheme, then end after it: K alone.
  await pressOnSelect(segmentStart(page), 'Home', '0');
  await expect(alignmentGroup(page)).toContainText('Aligned segment: Ky');
  await expect.poll(() => lyricXs(page)).toEqual(whole);
  await pressOnSelect(segmentEnd(page), 'Home', '1');
  await expect(alignmentGroup(page)).toContainText('Aligned segment: K');
  await expectAligned(page, 's0', 'n0', 0, 1);
  const single = await lyricXs(page);

  // Each range choice is exactly one history step.
  await undo(page).click();
  await expect.poll(() => lyricXs(page)).toEqual(whole);
  await undo(page).click();
  await expect.poll(() => lyricXs(page)).toEqual(automatic);
  await expect(segmentStart(page)).toHaveValue('1');
  await redo(page).click();
  await redo(page).click();
  await expect.poll(() => lyricXs(page)).toEqual(single);

  // Native Tab from Segment end reaches Reset; Enter resets to automatic.
  await segmentEnd(page).focus();
  await page.keyboard.press('Tab');
  await expect(resetButton(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(alignment(page)).toHaveValue('automatic');
  await expect.poll(() => lyricXs(page)).toEqual(automatic);
  await undo(page).click();
  await expect(alignment(page)).toHaveValue('manual');
  await expect.poll(() => lyricXs(page)).toEqual(single);
});

test('alignment controls act on the selected lyric, not the lyric with keyboard focus', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  const automatic = await lyricXs(page);
  await clickLyric(page, 's0');
  await expect(lyric(page, 's0')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(lyric(page, 's1')).toBeFocused();
  expect(await selectedLyricIds(page)).toEqual(['s0']);
  await expect(alignmentGroup(page)).toHaveAccessibleName(
    'Alignment for selected syllable: Ky',
  );
  // The lyric panel names both: the selection and the focused target.
  await expect(lyricPanel(page)).toContainText('ri');

  await pressOnSelect(alignment(page), 'End', 'manual');
  const after = await lyricXs(page);
  expect(after.s0, 'the selected Ky moved').not.toBe(automatic.s0);
  await expectAligned(page, 's0', 'n0', 0, 2);
  // The focused ri keeps its automatic i alignment. (Its neume may move:
  // Ky's wider centred extent can need more clearance, Stage 4B.)
  await expectAligned(page, 's1', 'n1', 1, 1);
  expect(await selectedLyricIds(page)).toEqual(['s0']);
});

test('a dirty text draft keeps its text and target across language changes; alignment cannot change during the draft', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  await clickLyric(page, 's0');
  await page.keyboard.press('Enter');
  await expect(lyricInput(page)).toBeFocused();
  await page.keyboard.type('x');
  await expect(lyricInput(page)).toHaveValue('Kyx');
  const target = await lyricInput(page).getAttribute('data-target-neume-id');

  await pressOnSelect(lyricLanguage(page), 'End', 'und');
  await expect(lyricInput(page)).toHaveValue('Kyx');
  await expect(lyricInput(page)).toHaveAttribute(
    'data-target-neume-id',
    target ?? '',
  );
  // Nothing was saved: the engraved lyric keeps its committed text.
  await expect(lyric(page, 's0')).toHaveText('Ky');
  // The alignment fieldset is disabled (or absent) while the draft is open.
  if ((await alignmentGroup(page).count()) > 0)
    await expect(alignment(page)).toBeDisabled();
  await pressOnSelect(lyricLanguage(page), 'Home', 'la');
  await expect(lyricInput(page)).toHaveValue('Kyx');

  await lyricInput(page).focus();
  await page.keyboard.press('Escape');
  await expect(lyricInput(page)).toBeHidden();
  await expect(lyric(page, 's0')).toHaveText('Ky');
});

test('changing the text resets a manual range; one Undo restores the authored range', async ({
  page,
}) => {
  await mountDocument(page, latinDocument());
  await clickLyric(page, 's0');
  await pressOnSelect(alignment(page), 'End', 'manual');
  await pressOnSelect(segmentEnd(page), 'Home', '1');
  const manual = await lyricXs(page);

  await clickLyric(page, 's0');
  await page.keyboard.press('Enter');
  await page.keyboard.type('x');
  await page.keyboard.press('Enter');
  await expect(lyric(page, 's0')).toHaveText('Kyx');
  await expect(alignment(page)).toHaveValue('automatic');
  await expectAligned(page, 's0', 'n0', 1, 1);

  await undo(page).click();
  await expect(lyric(page, 's0')).toHaveText('Ky');
  await expect(alignment(page)).toHaveValue('manual');
  await expect(alignmentGroup(page)).toContainText('Aligned segment: K');
  await expect.poll(() => lyricXs(page)).toEqual(manual);
});

test('polytonic Greek: a combining accent stays in one grapheme for automatic alignment and manual ranges', async ({
  page,
}) => {
  // κ + ἀ + combining acute: three UTF-16 units, two graphemes.
  await mountDocument(page, latinDocument('el', [word('s0', 'κἄ', 'n0')]));
  // Automatic Greek aligns the accented vowel (UTF-16 [1, +2)).
  await expectAligned(page, 's0', 'n0', 1, 2);
  await clickLyric(page, 's0');
  await pressOnSelect(alignment(page), 'End', 'manual');
  await expect(segmentStart(page).locator('option')).toHaveCount(2);
  await pressOnSelect(segmentStart(page), 'End', '1');
  await expect(segmentEnd(page).locator('option')).toHaveCount(1);
  await expect(alignmentGroup(page)).toContainText('Aligned segment: ἄ');
  await expectAligned(page, 's0', 'n0', 1, 2);
});

test('at 320px: language and manual edits keep the music and multi-system layout, and the controls stay on the page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 1100 });
  await mountDocument(page, latinDocument());
  const music = await musicalContours(page);
  expect(await systemCount(page)).toBeGreaterThan(1);

  await pressOnSelect(lyricLanguage(page), 'End', 'und');
  await pressOnSelect(lyricLanguage(page), 'Home', 'la');
  await clickLyric(page, 's0');
  await pressOnSelect(alignment(page), 'End', 'manual');
  await pressOnSelect(segmentStart(page), 'End', '1');
  await expectAligned(page, 's0', 'n0', 1, 1);
  expect(await musicalContours(page)).toEqual(music);
  expect(await pageIsContained(page), 'no horizontal page overflow').toBe(true);
  const controls = await alignmentGroup(page).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { left: r.left, right: r.right, width: window.innerWidth };
  });
  expect(controls.left).toBeGreaterThanOrEqual(0);
  expect(controls.right).toBeLessThanOrEqual(controls.width);

  // Greek with a combining mark at the same width.
  await mountDocument(page, latinDocument('el', [word('s0', 'κἄ', 'n0')]));
  await clickLyric(page, 's0');
  await pressOnSelect(alignment(page), 'End', 'manual');
  await pressOnSelect(segmentStart(page), 'End', '1');
  await expect(segmentEnd(page).locator('option')).toHaveCount(1);
  await expectAligned(page, 's0', 'n0', 1, 2);
  expect(await pageIsContained(page)).toBe(true);
});
