import { expect, type Locator, type Page } from '@playwright/test';
import { mountDocument } from './dev-fixture.ts';
import { noteProperties } from './palette.ts';
import { punctumScore } from './punctum-score.ts';
import { revealCentered } from './score.ts';

// Engraved lyrics, the Lyrics workflow and lyric-anchor movement on the
// development fixture (M2.9). Contracts: docs/editor-interactions.md,
// "Continuous lyric entry", "Focus and selection feedback", "Keyboard command
// scope" and "Lyric anchor correction".

export interface FixtureSyllable {
  id: string;
  text: string;
  startsAtNeumeId: string;
  boundaryBefore: 'word' | 'continuation';
}

export const word = (
  id: string,
  text: string,
  startsAtNeumeId: string,
): FixtureSyllable => ({ id, text, startsAtNeumeId, boundaryBefore: 'word' });
export const continuation = (
  id: string,
  text: string,
  startsAtNeumeId: string,
): FixtureSyllable => ({
  id,
  text,
  startsAtNeumeId,
  boundaryBefore: 'continuation',
});

// `count` punctums `n0…` (notes `note0…`) at one pitch, no divisions, with the
// given syllables.
export async function mountLyrics(
  page: Page,
  count: number,
  syllables: FixtureSyllable[],
): Promise<void> {
  await mountDocument(page, {
    ...punctumScore(count),
    title: 'Playwright — lyrics',
    divisions: [],
    syllables,
  });
}

export const lyric = (page: Page, id: string) =>
  page.locator(`.score__lyric[data-syllable-id="${id}"]`);
export const engravedLyrics = (page: Page) => page.locator('.score__lyric');
export const scoreNote = (page: Page, id: string) =>
  page.locator(`[data-note-id="${id}"]`);
// The one native lyric input, named "New syllable" or "Edit syllable".
export const lyricInput = (page: Page) => page.locator('#lyric-input');
export const lyricsButton = (page: Page) =>
  page.getByRole('button', { name: 'Lyrics', exact: true });
export const lyricPanel = (page: Page) =>
  page.getByRole('region', { name: 'Lyric syllables' });
export const lyricActions = (page: Page) => page.locator('.lyric-actions');
export const keyboardTarget = (page: Page) =>
  page.locator('[data-lyric-keyboard-target]');
export const panelButton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
export const selectedLyricIds = (page: Page) =>
  page
    .locator('.score__lyric[aria-pressed="true"]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-syllable-id')),
    );
export const renderedNeumeIds = (page: Page) =>
  page
    .locator('[data-neume-id]')
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('data-neume-id')),
    );

// Select a lyric with a native click. A note's floating properties panel can
// cover the lyric row (Maintenance D), so it is closed with its own Close
// button first; Playwright's actionability check then refuses a click that
// anything else would intercept.
export async function clickLyric(page: Page, id: string) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
  await revealCentered(lyric(page, id));
  await lyric(page, id).click();
}

// A native click on a note's pointer target while Lyrics is active, where
// the click selects the owning neume (or retargets the draft) rather than
// the note. Note properties are closed first, as for clickLyric.
export async function clickNoteTarget(page: Page, noteId: string) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
  const target = scoreNote(page, noteId).locator('.score__note-hit-target');
  await revealCentered(target);
  await target.click();
}

// Native Tab (or Shift+Tab) traversal until `target` has focus.
export async function tabTo(
  page: Page,
  target: Locator,
  key: 'Tab' | 'Shift+Tab' = 'Tab',
) {
  for (let step = 0; step < 80; step++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

// Native Tab traversal from the current focus to the first engraved lyric.
export async function tabToFirstLyric(page: Page) {
  for (let step = 0; step < 80; step++) {
    await page.keyboard.press('Tab');
    if (
      await page.evaluate(
        () => document.activeElement?.matches('.score__lyric') ?? false,
      )
    )
      return;
  }
  throw Error('Tab did not reach an engraved syllable');
}

// A collapsed caret at the end of the text: a normal cursor, nothing selected.
export const caret = (input: Locator) =>
  input.evaluate((element: HTMLInputElement) => ({
    start: element.selectionStart,
    end: element.selectionEnd,
    length: element.value.length,
  }));
export async function expectCaretAtEnd(input: Locator) {
  const { start, end, length } = await caret(input);
  expect({ start, end }, 'a collapsed caret at the end').toEqual({
    start: length,
    end: length,
  });
}

// The page itself never scrolls horizontally, and the input stays within it.
export async function expectInputContained(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    'no horizontal page overflow',
  ).toBe(true);
  const box = await lyricInput(page).evaluate((element) => {
    const r = element.getBoundingClientRect();
    return { left: r.left, right: r.right, width: window.innerWidth };
  });
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(box.width);
}

// Rendered lyric geometry by system, in score units (M2.10). For each lyric:
// its typographic advance (the text-anchor-middle x ± half the computed text
// length) and its painted glyph bounds (getBBox). Stage 4B distinguishes the
// two: vowel alignment uses advances, clearance uses their union with ink.
export interface RenderedLyric {
  id: string;
  x: number;
  y: number;
  advanceLeft: number;
  advanceRight: number;
  inkLeft: number;
  inkRight: number;
}
export interface RenderedSystem {
  index: number;
  noteIds: string[];
  lyrics: RenderedLyric[];
}
export const lyricSystems = (page: Page): Promise<RenderedSystem[]> =>
  page.locator('[data-system-index]').evaluateAll((systems) =>
    systems.map((system) => ({
      index: Number(system.getAttribute('data-system-index')),
      noteIds: [...system.querySelectorAll('[data-note-id]')].map(
        (n) => n.getAttribute('data-note-id') ?? '',
      ),
      lyrics: [...system.querySelectorAll<SVGTextElement>('.score__lyric')].map(
        (text) => {
          const x = Number(text.getAttribute('x'));
          const advance = text.getComputedTextLength();
          const ink = text.getBBox();
          return {
            id: text.getAttribute('data-syllable-id') ?? '',
            x,
            y: Number(text.getAttribute('y')),
            advanceLeft: x - advance / 2,
            advanceRight: x + advance / 2,
            inkLeft: ink.x,
            inkRight: ink.x + ink.width,
          };
        },
      ),
    })),
  );

// Each pair of neighbouring lyrics on one system, with the gap between
// their advances and between their painted glyphs.
export const lyricGaps = (systems: RenderedSystem[]) =>
  systems.flatMap((system) =>
    system.lyrics.slice(1).map((after, i) => {
      const before = system.lyrics[i];
      return {
        system: system.index,
        before: before.id,
        after: after.id,
        advance: after.advanceLeft - before.advanceRight,
        ink: after.inkLeft - before.inkRight,
      };
    }),
  );

// Stage 4B clearance: no two lyrics on a system overlap, by advance or by
// painted glyphs (0.05 units of SVG rounding).
export async function expectLyricsClear(page: Page, label = '') {
  for (const gap of lyricGaps(await lyricSystems(page))) {
    expect(
      gap.advance,
      `${label} advance overlap ${gap.before}/${gap.after}`,
    ).toBeGreaterThanOrEqual(-0.05);
    expect(
      gap.ink,
      `${label} painted overlap ${gap.before}/${gap.after}`,
    ).toBeGreaterThanOrEqual(-0.05);
  }
}
