import { expect, test, type Page } from '@playwright/test';
import { openGroupsBuildOrigin } from '../helpers/origins.ts';
import { clickNote, note, property } from '../helpers/palette.ts';
import {
  cachedText,
  openWithCache,
  saveStatus,
  undo,
} from '../helpers/preview-document.ts';
import {
  audioLog,
  instrumentAudio,
  playbackGroup,
  pressPlay,
  pressStop,
} from '../helpers/audio.ts';

// CN-5B-7 long-group usability (CN-5B plan, CN-5B-7 "Evaluation"), on the
// enabled optimized build only, at 1440, 390 and 320 CSS pixels wide, for
// groups of 46, 128 and 255 notes, in the real application page (the full
// matrix on request; see `cases` below).
//
// Split, merge and mid-group insertion have no editor control (owner
// decision O7): their editing is verified as commands in
// src/editor/commands/long-group-structural-edits.test.ts. Here the
// documents they produce are rendered, selected, reached and saved; no test
// here claims a user-facing split, merge or insertion.
//
// Playback at the fastest speed takes about 68 s for 255 notes, beyond the
// 30 s test timeout, which is not raised. These tests check the complete
// schedule, and run the last 15 notes to the score's natural end with
// follow-along; uninterrupted play-through of every group is recorded by
// scripts/verification/long-group-usability/ (docs/verification/
// cn-5b-7-long-groups/README.md).

test.use({ baseURL: openGroupsBuildOrigin });

/** No B under the C clef on line 4, so no accidental rule applies. */
const walk = [2, 3, 4, 6, 4, 3, 2, 1, 0, 1, 2, 4, 3, 1, 2, 3];

interface Group {
  id: string;
  notes: { id: string; staffPosition: number }[];
}

const notesOf = (id: string, from: number, to: number) =>
  Array.from({ length: to - from }, (_, offset) => ({
    id: `${id}${from + offset}`,
    staffPosition: walk[(from + offset) % walk.length],
  }));

/** Punctum `a`, the groups, punctum `z`; a syllable on each group. */
function file(groups: Group[]) {
  const neumes = [
    { id: 'a', notes: [{ id: 'a0', staffPosition: 2 }] },
    ...groups,
    { id: 'z', notes: [{ id: 'z0', staffPosition: 2 }] },
  ];
  const texts = ['Al', 'le', 'lu', 'ia', 'a'];
  return JSON.stringify({
    format: 'gregorian-chant-editor',
    version: 11,
    document: {
      accidentals: [],
      title: 'Long group',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 4 },
      neumes,
      syllables: neumes.map((group, index) => ({
        id: `s${index}`,
        text: texts[index % texts.length],
        startsAtNeumeId: group.id,
        boundaryBefore: index === 0 ? 'word' : 'continuation',
      })),
      divisions: [],
      clefChanges: [],
    },
  });
}
const long = (length: number) =>
  file([{ id: 'L', notes: notesOf('L', 0, length) }]);
/** The documents `splitNeume(…, 'L', 'L<at>', 'R')` produces. */
const split = (length: number, at: number) =>
  file([
    { id: 'L', notes: notesOf('L', 0, at) },
    { id: 'R', notes: notesOf('L', at, length) },
  ]);

const groupNotes = (page: Page, id: string) =>
  page.locator(`[data-neume-id="${id}"] [data-note-id]`);
const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));

/**
 * In the page: whether `element` is wholly inside the visible score: the
 * window, the score viewport and below the sticky toolbar.
 */
function inView(element: Element | null): boolean {
  if (!element) return false;
  const box = element.getBoundingClientRect();
  const clip = element.closest('.score-viewport')?.getBoundingClientRect();
  const sticky = document
    .querySelector('.editor-sticky-toolbar')
    ?.getBoundingClientRect().bottom;
  return (
    box.left >= Math.max(0, clip?.left ?? 0) - 1 &&
    box.right <= Math.min(window.innerWidth, clip?.right ?? Infinity) + 1 &&
    box.top >= Math.max(sticky ?? 0, clip?.top ?? 0) - 1 &&
    box.bottom <= Math.min(window.innerHeight, clip?.bottom ?? Infinity) + 1
  );
}

/**
 * Every note of `groupId`: drawn inside the SVG canvas, wholly visible
 * once scrolled to (so no container clips it), and named by its number.
 * Returns the problems found, empty when there are none.
 */
function auditGroup({ groupId, length }: { groupId: string; length: number }) {
  const visible = new Function(`return ${inViewSource}`)() as typeof inView;
  const problems: string[] = [];
  const notes = [
    ...document.querySelectorAll<SVGGraphicsElement>(
      `[data-neume-id="${groupId}"] [data-note-id]`,
    ),
  ];
  if (notes.length !== length)
    problems.push(`${notes.length} notes drawn, not ${length}`);
  const svg = notes[0]?.ownerSVGElement;
  const canvas = svg?.viewBox.baseVal;
  notes.forEach((element, index) => {
    const box = element.getBBox();
    if (
      !canvas ||
      box.x < canvas.x ||
      box.y < canvas.y ||
      box.x + box.width > canvas.x + canvas.width ||
      box.y + box.height > canvas.y + canvas.height
    )
      problems.push(`note ${index + 1} outside the canvas`);
    // Centre the note in the score viewport and in the window below the
    // sticky toolbar explicitly: Firefox's scrollIntoView neither scrolls the
    // score viewport for an SVG group (as revealCentered notes) nor centres
    // it vertically in the window.
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const viewport = element.closest('.score-viewport');
    if (viewport) {
      const box = element.getBoundingClientRect();
      const frame = viewport.getBoundingClientRect();
      viewport.scrollLeft +=
        box.x + box.width / 2 - (frame.x + frame.width / 2);
    }
    for (let pass = 0; pass < 2; pass++) {
      const box = element.getBoundingClientRect();
      const top = Math.max(
        0,
        document
          .querySelector('.editor-sticky-toolbar')
          ?.getBoundingClientRect().bottom ?? 0,
      );
      window.scrollBy(
        0,
        box.top + box.height / 2 - (top + window.innerHeight) / 2,
      );
    }
    if (!visible(element)) problems.push(`note ${index + 1} not reachable`);
    // A one-note part is a Punctum, named as such, not numbered.
    const label = element.getAttribute('aria-label') ?? '';
    if (
      length > 1 &&
      !label.startsWith(`Select note ${index + 1} of ${length}-note group`)
    )
      problems.push(`note ${index + 1} is named "${label}"`);
  });
  return problems;
}
const inViewSource = inView.toString();

async function open(page: Page, text: string) {
  await openWithCache(page, text);
  await expect(page.locator('[data-note-id]').first()).toBeVisible();
}

/** Runs `auditGroup` in the page. */
const auditInPage = (page: Page, groupId: string, length: number) =>
  page.evaluate(
    ([auditSource, viewSource, args]) =>
      new Function(
        'args',
        `const inViewSource = ${JSON.stringify(viewSource)};
         return (${auditSource})(args);`,
      )(args),
    [auditGroup.toString(), inViewSource, { groupId, length }] as const,
  ) as Promise<string[]>;

/** After two frames: the focused note's ID and whether it is in view. */
const focusedAfterReveal = (page: Page) =>
  page.evaluate(
    (viewSource) =>
      new Promise<{ id: string | null; inView: boolean }>((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const visible = new Function(
              `return ${viewSource}`,
            )() as typeof inView;
            const active = document.activeElement;
            resolve({
              id: active?.getAttribute('data-note-id') ?? null,
              inView: visible(active),
            });
          }),
        ),
      ),
    inViewSource,
  );

const viewports = [
  { width: 1440, height: 1100 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
];
const lengths = [46, 128, 255];

// The full matrix (about 13 minutes of test time locally) would exceed the
// hosted E2E job's 20-minute limit, so ordinary runs take its hardest case,
// 255 notes at 320 px; CHANT_LONG_GROUP_MATRIX=full runs every width and
// length (the CN-5B-7 evidence run, docs/verification/cn-5b-7-long-groups/).
const cases =
  process.env.CHANT_LONG_GROUP_MATRIX === 'full'
    ? viewports.flatMap((viewport) =>
        lengths.map((length) => ({ viewport, length })),
      )
    : [{ viewport: viewports[2], length: 255 }];

/** Index pairs covering 0 … length − 1, each at most 64 steps, overlapping. */
function chunks(length: number) {
  const step = 64;
  const pairs: [number, number][] = [];
  for (let from = 0; from < length - 1; from += step)
    pairs.push([from, Math.min(from + step, length - 1)]);
  return pairs;
}

for (const { viewport, length } of cases)
  test.describe(`${length}-note group at ${viewport.width} px`, () => {
    test.use({ viewport });
    const middle = Math.floor(length / 2);
    const positions = [0, middle, length - 1];

    test('draws, reaches and numbers every note', async ({ page }) => {
      await open(page, long(length));
      expect(await auditInPage(page, 'L', length)).toEqual([]);
      // The page itself never scrolls horizontally.
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth,
        ),
      ).toBe(true);
    });

    test('selects by pointer and keyboard; the outline contains the group', async ({
      page,
    }) => {
      await open(page, long(length));
      for (const index of positions) await clickNote(page, `L${index}`);
      await noteButton(page, `L${middle}`).focus();
      await page.keyboard.press('Shift+Enter');
      await expect(noteButton(page, `L${middle}`)).toHaveAccessibleDescription(
        new RegExp(`Whole ${length}-note group selected`),
      );
      // The outline contains the group's ink and every note's centre (a
      // note's hit target is padded and may reach past the outline).
      const contained = await page.evaluate((count) => {
        const outline = document
          .querySelector('[data-neume-id="L"] .score__neume-selection')
          ?.getBoundingClientRect();
        const ink = document
          .querySelector('[data-neume-id="L"] .score__ink')
          ?.getBoundingClientRect();
        const notes = [
          ...document.querySelectorAll('[data-neume-id="L"] [data-note-id]'),
        ].map((element) => element.getBoundingClientRect());
        if (!outline || !ink) return false;
        const inside = (x: number, y: number) =>
          x >= outline.left - 0.5 &&
          x <= outline.right + 0.5 &&
          y >= outline.top - 0.5 &&
          y <= outline.bottom + 0.5;
        return (
          notes.length === count &&
          inside(ink.left, ink.top) &&
          inside(ink.right, ink.bottom) &&
          notes.every((box) =>
            inside(box.x + box.width / 2, box.y + box.height / 2),
          )
        );
      }, length);
      expect(contained).toBe(true);
    });

    test('moves and deletes at both ends and the middle', async ({ page }) => {
      await open(page, long(length));
      for (const index of positions) {
        const id = `L${index}`;
        await clickNote(page, id);
        const saved = async () =>
          JSON.parse((await cachedText(page)) ?? 'null')?.document.neumes[1]
            .notes as { id: string; staffPosition: number }[];
        await noteButton(page, id).press('ArrowUp');
        await expect
          .poll(async () => (await saved())[index].staffPosition)
          .toBe(walk[index % walk.length] + 1);
        await undo(page).click();
        await expect
          .poll(async () => (await saved())[index].staffPosition)
          .toBe(walk[index % walk.length]);

        await clickNote(page, id);
        await noteButton(page, id).press('Delete');
        await expect(groupNotes(page, 'L')).toHaveCount(length - 1);
        const next = index === length - 1 ? index - 1 : index + 1;
        await expect(noteButton(page, `L${next}`)).toHaveAccessibleName(
          new RegExp(
            `^Select note ${index === length - 1 ? index : index + 1} of ${length - 1}-note group`,
          ),
        );
        await undo(page).click();
        await expect(groupNotes(page, 'L')).toHaveCount(length);
      }
      await expect(undo(page)).toBeDisabled();
    });

    test('sets and clears marks at both ends and the middle', async ({
      page,
    }) => {
      await open(page, long(length));
      for (const index of positions) {
        const id = `L${index}`;
        await clickNote(page, id);
        await property(page, 'Horizontal episema').selectOption('on');
        await property(page, 'Vertical episema').selectOption('on');
        await expect(noteButton(page, id)).toHaveAccessibleName(
          `Select note ${index + 1} of ${length}-note group. Horizontal episema. Vertical episema`,
        );
        await property(page, 'Horizontal episema').selectOption('off');
        await property(page, 'Vertical episema').selectOption('off');
        await expect(noteButton(page, id)).toHaveAccessibleName(
          `Select note ${index + 1} of ${length}-note group`,
        );
      }
      // A mora marks the final note only.
      await clickNote(page, `L${length - 1}`);
      await property(page, 'Mora scope').selectOption('final');
      await expect(noteButton(page, `L${length - 1}`)).toHaveAccessibleName(
        `Select note ${length} of ${length}-note group. Punctum mora`,
      );
      await property(page, 'Mora scope').selectOption('none');
      await expect(noteButton(page, `L${length - 1}`)).toHaveAccessibleName(
        `Select note ${length} of ${length}-note group`,
      );
    });

    // Split off the first note, at the middle, and off the last note.
    // Merging the two parts gives back the original group (command
    // evidence), which the first test of this group audits.
    for (const at of [1, middle, length - 1])
      test(`draws, reaches and selects the parts split at ${at}`, async ({
        page,
      }) => {
        await open(page, split(length, at));
        expect(await auditInPage(page, 'L', at)).toEqual([]);
        expect(await auditInPage(page, 'R', length - at)).toEqual([]);
        await clickNote(page, `L${at - 1}`);
        await clickNote(page, `L${at}`);
      });

    test('saves and reloads an equal document', async ({ page }) => {
      await open(page, long(length));
      await clickNote(page, `L${middle}`);
      await noteButton(page, `L${middle}`).press('ArrowDown');
      await expect(saveStatus(page)).toContainText('Saved locally.');
      const before = await cachedText(page);
      expect(JSON.parse(before ?? '{}').version).toBe(11);
      await page.reload();
      await expect(groupNotes(page, 'L')).toHaveCount(length);
      await expect(saveStatus(page)).toContainText('Saved locally.');
      expect(await cachedText(page)).toBe(before);
      await expect(noteButton(page, `L${middle}`)).toHaveAccessibleName(
        `Select note ${middle + 1} of ${length}-note group`,
      );
    });

    // Tab between every pair of neighbouring notes, in chunks of at most
    // 64 steps so that each test stays short on hosted CI; a chunk starts
    // by focusing the note the previous chunk ended on.
    for (const [from, to] of chunks(length)) {
      test(`Tab reaches notes ${from + 1} to ${to + 1} forward, revealing each`, async ({
        page,
      }) => {
        await open(page, long(length));
        await noteButton(page, `L${from}`).focus();
        expect(await focusedAfterReveal(page)).toEqual({
          id: `L${from}`,
          inView: true,
        });
        for (let index = from + 1; index <= to; index++) {
          await page.keyboard.press('Tab');
          expect(await focusedAfterReveal(page), `note ${index + 1}`).toEqual({
            id: `L${index}`,
            inView: true,
          });
        }
      });

      test(`Shift+Tab reaches notes ${to + 1} to ${from + 1} backward, revealing each`, async ({
        page,
      }) => {
        await open(page, long(length));
        await noteButton(page, `L${to}`).focus();
        expect(await focusedAfterReveal(page)).toEqual({
          id: `L${to}`,
          inView: true,
        });
        for (let index = to - 1; index >= from; index--) {
          await page.keyboard.press('Shift+Tab');
          expect(await focusedAfterReveal(page), `note ${index + 1}`).toEqual({
            id: `L${index}`,
            inView: true,
          });
        }
      });
    }

    test('schedules every note and plays the tail to its end, following it', async ({
      page,
    }) => {
      await instrumentAudio(page);
      await open(page, long(length));
      await chooseFastest(page);
      // From the beginning: every note scheduled, in order.
      await pressPlay(page);
      const [whole] = (await audioLog(page)).oscillators;
      expect(whole.frequencies).toHaveLength(length + 2);
      await pressStop(page);
      // From a selection 15 notes before the group's end to the natural
      // end of the score, each sounding note revealed. 16 notes at 1.5×
      // last about 4.3 s: the one explicit wait below, inside the
      // unchanged 30 s test timeout.
      const from = length - 15;
      await clickNote(page, `L${from}`);
      await recordFollow(page);
      await pressPlay(page);
      await expect(playbackGroup(page)).toHaveAttribute(
        'data-playback-status',
        'idle',
        { timeout: 10_000 },
      );
      const { sounded, outOfView } = await followed(page);
      const expected = [
        ...Array.from({ length: length - from }, (_, i) => `L${from + i}`),
        'z0',
      ];
      expect(sounded).toEqual(expected);
      expect(outOfView).toEqual([]);
    });
  });

async function chooseFastest(page: Page) {
  await playbackGroup(page)
    .getByRole('button', { name: /^Playback options, speed/ })
    .click();
  await playbackGroup(page)
    .getByRole('group', { name: 'Playback options' })
    .getByRole('radio', { name: '1.5×', exact: true })
    .check();
  await page.keyboard.press('Escape');
}

/**
 * In the page, every frame: the note carrying the sounding cue, and
 * whether it was in view in any frame while it sounded.
 */
const recordFollow = (page: Page) =>
  page.evaluate((viewSource) => {
    const visible = new Function(`return ${viewSource}`)() as typeof inView;
    const log = { sounded: [] as string[], seen: new Set<string>() };
    (window as unknown as { followLog: typeof log }).followLog = log;
    const tick = () => {
      const cue = document.querySelector('.score__note-sounding');
      const element = cue?.closest('[data-note-id]');
      const id = element?.getAttribute('data-note-id');
      if (id) {
        if (log.sounded.at(-1) !== id) log.sounded.push(id);
        if (visible(element ?? null)) log.seen.add(id);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, inViewSource);
const followed = (page: Page) =>
  page.evaluate(() => {
    const log = (
      window as unknown as {
        followLog: { sounded: string[]; seen: Set<string> };
      }
    ).followLog;
    return {
      sounded: log.sounded,
      outOfView: log.sounded.filter((id) => !log.seen.has(id)),
    };
  });

// The technical limit through the Note entry tool, in the browser.
test.describe('the technical limit through Note entry', () => {
  const message =
    "This group has reached the editor's technical limit of 255 notes.";
  const entryTarget = (page: Page) =>
    page.locator('[data-entry-target="true"]');

  test('accepts the 255th note, then refuses unchanged with no candidate', async ({
    page,
  }) => {
    await open(page, file([]));
    await clickNote(page, 'a0');
    await page.getByRole('button', { name: 'Note entry', exact: true }).click();
    await expect(
      page.getByRole('group', { name: 'Note entry score' }),
    ).toBeFocused();
    // Setup: 254 notes, two pitches alternating, from key events
    // dispatched in the page (Enter, then Arrow Up or Down).
    await page.evaluate(() => {
      const press = (key: string) =>
        document.activeElement?.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true }),
        );
      for (let n = 0; n < 254; n++) {
        press('Enter');
        press(n % 2 ? 'ArrowDown' : 'ArrowUp');
      }
    });
    await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(254);
    const groupId = await entryTarget(page).getAttribute('data-neume-id');

    // The 255th note, from a real key press.
    await page.keyboard.press('Enter');
    await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(255);
    await expect(entryTarget(page)).toHaveAttribute(
      'data-neume-id',
      groupId ?? '',
    );
    await expect(saveStatus(page)).toContainText('Saved locally.');
    const full = await cachedText(page);

    // The preview offers no candidate, and says why.
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.note-entry-feedback')).toHaveText(message);
    await expect(page.locator('.score__placement-ghost')).toHaveCount(0);

    // Enter and a pointer click are refused, the document unchanged.
    await page.keyboard.press('Enter');
    await expect(page.locator('.note-entry-feedback')).toHaveText(message);
    const last = entryTarget(page).locator('[data-note-id]').last();
    await last.scrollIntoViewIfNeeded();
    const box = await last.boundingBox();
    if (!box) throw new Error('The last note has no box');
    await page.mouse.click(box.x + box.width / 2, box.y - 12);
    await expect(page.locator('.note-entry-feedback')).toHaveText(message);
    await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(255);
    expect(await cachedText(page)).toBe(full);

    // Shift+Enter still starts a group at the limit.
    await page.keyboard.press('Shift+Enter');
    await expect(page.locator('[data-neume-id]')).toHaveCount(4);
    await expect(entryTarget(page).locator('[data-note-id]')).toHaveCount(1);
  });
});
