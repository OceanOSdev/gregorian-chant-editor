import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from '../helpers/origins.ts';
import {
  loadGroupsInApplication,
  openGroupFixture,
  type StructuralResult,
} from '../helpers/group-fixture.ts';
import { clickNote, note, property } from '../helpers/palette.ts';
import {
  cachedText,
  openWithCache,
  redo,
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
// production preview (through CN-5B-7 the isolated enabled optimized build,
// CN-5B-8), at 1440, 390 and 320 CSS pixels wide, for
// groups of 46, 128 and 255 notes, in the real application page (see
// `cases` below).
//
// Split and merge are verified twice. The real commands run on the O7
// fixture of src/editor/commands/long-group-structural-edits.test.ts in the
// dev fixture page (a second page of the test's browser context), and the
// documents they produce are checked for equality, then loaded, rendered,
// reached and selected in the production preview (CN-5B-7; through CN-5B-7
// the enabled build's fixture page did both, CN-5B-8).
// Since structural editing controls PR 1, the user interaction itself is
// also exercised in the real application: the Group row's Split and Merge
// buttons and the S and J shortcuts. Mid-group insertion is verified the
// same two ways: its command results, and since PR 2 the Group row's Insert
// note before and after with continuous Note entry insertion, undo and redo
// while inserting, playback, save and reload, and the technical limit.
//
// Playback at the fastest speed takes about 68 s for 255 notes, beyond the
// 30 s test timeout, which is not raised. These tests check the complete
// schedule, and run the last 15 notes to the score's natural end with
// follow-along; uninterrupted play-through of every group is recorded by
// scripts/verification/long-group-usability/ (docs/verification/
// cn-5b-7-long-groups/README.md).

test.use({ baseURL: previewOrigin });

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
interface StructuralNote {
  id: string;
  staffPosition: number;
  episema?: true;
  verticalEpisema?: true;
}
interface StructuralDocument {
  neumes: { id: string; notes: StructuralNote[] }[];
  syllables: unknown[];
  accidentals: unknown[];
  [field: string]: unknown;
}

/**
 * The O7 fixture of long-group-structural-edits.test.ts: `pre | g | owner`
 * under the C clef on line 3, group `g` with authored episemata, a flat
 * owned by the B in `owner` and placed above `pre` (ADR 0021), so its span
 * crosses `g`, and a syllable on each group.
 */
function structural(length: number): StructuralDocument {
  const g = Array.from({ length }, (_, i): StructuralNote => ({
    id: `g${i}`,
    staffPosition: i % 3,
    ...(i % 5 === 0 ? { episema: true as const } : {}),
    ...(i % 7 === 3 ? { verticalEpisema: true as const } : {}),
  }));
  return {
    title: 'Structural results',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: [
      { id: 'pre', notes: [{ id: 'pre0', staffPosition: 1 }] },
      { id: 'g', notes: g },
      { id: 'owner', notes: [{ id: 'owner0', staffPosition: 3 }] },
    ],
    syllables: (
      [
        ['pre', 'Al', 'word'],
        ['g', 'le', 'continuation'],
        ['owner', 'lu', 'continuation'],
      ] as const
    ).map(([startsAtNeumeId, text, boundaryBefore], index) => ({
      id: `s${index}`,
      text,
      startsAtNeumeId,
      boundaryBefore,
    })),
    divisions: [],
    clefChanges: [],
    accidentals: [
      {
        id: 'flat',
        kind: 'flat',
        ownerNoteId: 'owner0',
        placement: { kind: 'above-note', noteId: 'pre0' },
      },
    ],
  };
}

/** The dev fixture page, beside the test's page, for the real commands. */
async function commandPage(page: Page): Promise<Page> {
  const commands = await page.context().newPage();
  await openGroupFixture(commands);
  return commands;
}

/** The source's own commands, in the dev fixture page. */
const splitResult = (page: Page, document: StructuralDocument, at: number) =>
  page.evaluate(
    ([doc, index]) => {
      const commands = window.groupFixtureCommands;
      if (!commands) throw new Error('The fixture exposes no commands.');
      return commands.splitNeumeResult(doc, 'g', `g${index}`, 'h');
    },
    [document, at] as const,
  ) as Promise<StructuralResult<StructuralDocument>>;
const mergeResult = (page: Page, document: StructuralDocument) =>
  page.evaluate((doc) => {
    const commands = window.groupFixtureCommands;
    if (!commands) throw new Error('The fixture exposes no commands.');
    return commands.mergeNeumesResult(doc, 'g', 'h');
  }, document) as Promise<StructuralResult<StructuralDocument>>;
const insertResult = (page: Page, document: StructuralDocument, at: number) =>
  page.evaluate(
    ([doc, index]) => {
      const commands = window.groupFixtureCommands;
      if (!commands) throw new Error('The fixture exposes no commands.');
      return commands.insertNoteInNeumeResult(doc, 'g', `g${index}`, {
        id: 'new',
        staffPosition: 1,
      });
    },
    [document, at] as const,
  ) as Promise<StructuralResult<StructuralDocument>>;

/** The score draws the document's three lyrics, and the flat. */
async function expectAnchorsAndSign(page: Page) {
  await expect(page.locator('.score__lyric[data-syllable-id]')).toHaveCount(3);
  expect(
    await page
      .locator('.score__lyric[data-syllable-id]')
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('data-syllable-id')),
      ),
  ).toEqual(['s0', 's1', 's2']);
  await expect(page.locator('[data-accidental-id="flat"]')).not.toHaveCount(0);
}

const groupNotes = (page: Page, id: string) =>
  page.locator(`[data-neume-id="${id}"] [data-note-id]`);
const noteButton = (page: Page, id: string) =>
  note(page, id).and(page.getByRole('button'));
const idsOf = (page: Page, id: string) =>
  groupNotes(page, id).evaluateAll((notes) =>
    notes.map((element) => element.getAttribute('data-note-id') ?? ''),
  );
const insertButton = (page: Page, placement: 'before' | 'after') =>
  page
    .getByRole('group', { name: 'Selected note properties' })
    .getByRole('button', { name: `Insert note ${placement}` });
const entryScore = (page: Page) =>
  page.getByRole('group', { name: 'Note entry score' });
const entryLocation = (page: Page) =>
  page.locator('.note-entry-location strong');
const limitMessage =
  "This group has reached the editor's technical limit of 255 notes.";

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

// Every run, hosted CI included, takes the full matrix (owner decision 5 at
// G-D). CHANT_LONG_GROUP_MATRIX=reduced, for focused local development
// only, takes its hardest case, 255 notes at 320 px.
const cases =
  process.env.CHANT_LONG_GROUP_MATRIX === 'reduced'
    ? [{ viewport: viewports[2], length: 255 }]
    : viewports.flatMap((viewport) =>
        lengths.map((length) => ({ viewport, length })),
      );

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

    // The documents the real commands produce, on the O7 fixture: split off
    // the first note, at the middle and off the last note; merge the parts
    // back; insert before the first, middle and last notes.
    for (const at of [1, middle, length - 1])
      test(`the split command's result at ${at}: drawn, reached, selected`, async ({
        page,
      }) => {
        const commands = await commandPage(page);
        const before = structural(length);
        const { document, rejection } = await splitResult(commands, before, at);
        expect(rejection).toBeNull();
        // The command's result, exactly: the notes (IDs and marks) divided
        // at the join, the right part unanchored, so belonging to the
        // original syllable, and the placed flat unchanged.
        const [pre, g, owner] = before.neumes;
        expect(document.neumes).toEqual([
          pre,
          { id: 'g', notes: g.notes.slice(0, at) },
          { id: 'h', notes: g.notes.slice(at) },
          owner,
        ]);
        expect(document.syllables).toEqual(before.syllables);
        expect(document.accidentals).toEqual(before.accidentals);
        await loadGroupsInApplication(page, document);
        expect(await auditInPage(page, 'g', at)).toEqual([]);
        expect(await auditInPage(page, 'h', length - at)).toEqual([]);
        await clickNote(page, `g${at - 1}`);
        await clickNote(page, `g${at}`);
        await expectAnchorsAndSign(page);
      });

    test("the merge command's result: the original document, drawn and reached", async ({
      page,
    }) => {
      const commands = await commandPage(page);
      const before = structural(length);
      for (const at of [1, middle, length - 1]) {
        const parts = await splitResult(commands, before, at);
        expect(parts.rejection).toBeNull();
        const merged = await mergeResult(commands, parts.document);
        expect(merged.rejection).toBeNull();
        expect(merged.document).toEqual(before);
      }
      // Every join merges back to the same document: mounted once.
      await loadGroupsInApplication(page, before);
      expect(await auditInPage(page, 'g', length)).toEqual([]);
      await expectAnchorsAndSign(page);
    });

    test("the insertion command's result before the first, middle and last notes", async ({
      page,
    }) => {
      const commands = await commandPage(page);
      const before = structural(length);
      const [pre, g, owner] = before.neumes;
      for (const at of positions) {
        const { document, rejection } = await insertResult(
          commands,
          before,
          at,
        );
        if (length === 255) {
          // Refused unchanged at the technical limit.
          expect(rejection).toBe('technical-limit');
          expect(document).toEqual(before);
          continue;
        }
        expect(rejection).toBeNull();
        expect(document.neumes).toEqual([
          pre,
          {
            id: 'g',
            notes: [
              ...g.notes.slice(0, at),
              { id: 'new', staffPosition: 1 },
              ...g.notes.slice(at),
            ],
          },
          owner,
        ]);
        expect(document.syllables).toEqual(before.syllables);
        expect(document.accidentals).toEqual(before.accidentals);
        await loadGroupsInApplication(page, document);
        expect(await auditInPage(page, 'g', length + 1)).toEqual([]);
        await expect(noteButton(page, 'new')).toHaveAccessibleName(
          `Select note ${at + 1} of ${length + 1}-note group`,
        );
        await expectAnchorsAndSign(page);
      }
    });

    // The user interaction (structural editing controls PR 1): Split and
    // Merge from the Group row and S and J, at the first, middle and last
    // joins, each result drawn, reached, selected and focused.
    test('splits and merges through the Group row and S and J', async ({
      page,
    }) => {
      await open(page, long(length));
      const original = JSON.parse(long(length)).document;
      for (const index of [1, middle, length - 1]) {
        const id = `L${index}`;
        await clickNote(page, id);
        if (index === middle) await noteButton(page, id).press('s');
        else
          await page
            .getByRole('button', {
              name: `Split group before note ${index + 1}`,
            })
            .click();
        await expect(groupNotes(page, 'L')).toHaveCount(index);
        await expect(noteButton(page, id)).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        expect(await focusedAfterReveal(page)).toEqual({ id, inView: true });
        const right = await note(page, id).evaluate(
          (element) =>
            element.closest('[data-neume-id]')?.getAttribute('data-neume-id') ??
            '',
        );
        expect(right).not.toBe('L');
        expect(await auditInPage(page, 'L', index)).toEqual([]);
        expect(await auditInPage(page, right, length - index)).toEqual([]);
        // Merge back from the same, still selected note. The audits scrolled
        // it away, and the panel hides with an offscreen note: focus leaves
        // the note and returns, and the score's focus reveal brings it back.
        await page.evaluate(() =>
          (document.activeElement as HTMLElement | SVGElement | null)?.blur(),
        );
        await noteButton(page, id).focus();
        expect(await focusedAfterReveal(page)).toEqual({ id, inView: true });
        if (index === middle)
          await page
            .getByRole('button', { name: 'Merge with previous group' })
            .click();
        else await noteButton(page, id).press('j');
        await expect(groupNotes(page, 'L')).toHaveCount(length);
        await expect
          .poll(
            async () => JSON.parse((await cachedText(page)) ?? '{}').document,
          )
          .toEqual(original);
      }
    });

    test('a split result saves, reloads and schedules every note', async ({
      page,
    }) => {
      await instrumentAudio(page);
      await open(page, long(length));
      await clickNote(page, `L${middle}`);
      await noteButton(page, `L${middle}`).press('s');
      await expect(groupNotes(page, 'L')).toHaveCount(middle);
      await expect(saveStatus(page)).toContainText('Saved locally.');
      const saved = await cachedText(page);
      await page.reload();
      await expect(groupNotes(page, 'L')).toHaveCount(middle);
      expect(await cachedText(page)).toBe(saved);
      await pressPlay(page);
      const [whole] = (await audioLog(page)).oscillators;
      expect(whole.frequencies).toHaveLength(length + 2);
      await pressStop(page);
    });

    test('merges with the previous group, or explains why not', async ({
      page,
    }) => {
      // The group's own syllable makes the merge a structural boundary.
      await open(page, long(length));
      await clickNote(page, 'L0');
      const merge = page.getByRole('button', {
        name: 'Merge with previous group',
      });
      await expect(merge).toHaveAccessibleDescription(
        'A syllable begins at this group.',
      );
      // Without it, the merge applies, or is refused at the technical limit.
      const unanchored = JSON.parse(long(length));
      unanchored.document.syllables = unanchored.document.syllables.filter(
        (syllable: { startsAtNeumeId: string }) =>
          syllable.startsAtNeumeId !== 'L',
      );
      const text = JSON.stringify(unanchored);
      await open(page, text);
      await clickNote(page, 'L0');
      if (length === 255) {
        const reason =
          "The merged group would exceed the editor's technical limit of 255 notes.";
        await expect(merge).toHaveAttribute('aria-disabled', 'true');
        await expect(merge).toHaveAccessibleDescription(reason);
        await merge.focus();
        await page.keyboard.press('Enter');
        await expect(
          page
            .getByRole('group', { name: 'Selected note properties' })
            .getByRole('alert'),
        ).toHaveText(reason);
        expect(await cachedText(page)).toBe(text);
        return;
      }
      await merge.click();
      await expect(groupNotes(page, 'a')).toHaveCount(length + 1);
      expect(await auditInPage(page, 'a', length + 1)).toEqual([]);
      await undo(page).click();
      await expect(groupNotes(page, 'L')).toHaveCount(length);
    });

    test('inserts before and after through the Group row, continuously, with undo and redo', async ({
      page,
    }) => {
      await open(page, long(length));
      if (length === 255) {
        // At the technical limit both are unavailable and say why.
        await clickNote(page, `L${middle}`);
        for (const placement of ['before', 'after'] as const) {
          await expect(insertButton(page, placement)).toHaveAttribute(
            'aria-disabled',
            'true',
          );
          await expect(
            insertButton(page, placement),
          ).toHaveAccessibleDescription(limitMessage);
        }
        await insertButton(page, 'before').focus();
        await page.keyboard.press('Enter');
        await expect(
          page
            .getByRole('group', { name: 'Selected note properties' })
            .getByRole('alert'),
        ).toHaveText(limitMessage);
        await expect(entryScore(page)).toHaveCount(0);
        expect(await cachedText(page)).toBe(long(length));
        return;
      }
      const original = JSON.parse(long(length)).document;
      const runs = [
        [0, 'before'],
        [middle, 'before'],
        [length - 1, 'after'],
      ] as const;
      for (const [index, placement] of runs) {
        const id = `L${index}`;
        await clickNote(page, id);
        if (index === middle) {
          await insertButton(page, placement).focus();
          await page.keyboard.press('Enter');
        } else await insertButton(page, placement).click();
        await expect(entryScore(page)).toBeFocused();
        // A run of two at one boundary lands in order.
        await page.keyboard.press('Enter');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(groupNotes(page, 'L')).toHaveCount(length + 2);
        const ids = await idsOf(page, 'L');
        const at = placement === 'before' ? index : index + 1;
        const inserted = ids.slice(at, at + 2);
        expect(ids.filter((noteId) => !inserted.includes(noteId))).toEqual(
          original.neumes[1].notes.map((n: { id: string }) => n.id),
        );
        if (placement === 'before') expect(ids[at + 2]).toBe(id);
        else expect(ids[index]).toBe(id);
        // Undo and redo keep the boundary and the Note entry focus.
        await undo(page).click();
        await expect(groupNotes(page, 'L')).toHaveCount(length + 1);
        await expect(entryScore(page)).toBeFocused();
        await expect(entryLocation(page)).toContainText('Inserting into the');
        await redo(page).click();
        await expect(groupNotes(page, 'L')).toHaveCount(length + 2);
        await expect(entryScore(page)).toBeFocused();
        // One Escape: Select, on the last inserted note.
        await page.keyboard.press('Escape');
        await expect(entryScore(page)).toHaveCount(0);
        expect(await focusedAfterReveal(page)).toEqual({
          id: inserted[1],
          inView: true,
        });
        expect(await auditInPage(page, 'L', length + 2)).toEqual([]);
        await undo(page).click();
        await undo(page).click();
        await expect(groupNotes(page, 'L')).toHaveCount(length);
        await expect
          .poll(
            async () => JSON.parse((await cachedText(page)) ?? '{}').document,
          )
          .toEqual(original);
      }
    });

    if (length < 255)
      test('an insertion result saves, reloads and schedules every note', async ({
        page,
      }) => {
        await instrumentAudio(page);
        await open(page, long(length));
        await clickNote(page, `L${middle}`);
        await insertButton(page, 'after').click();
        await expect(entryScore(page)).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(groupNotes(page, 'L')).toHaveCount(length + 1);
        await page.keyboard.press('Escape');
        await expect(saveStatus(page)).toContainText('Saved locally.');
        const saved = await cachedText(page);
        await page.reload();
        await expect(groupNotes(page, 'L')).toHaveCount(length + 1);
        expect(await cachedText(page)).toBe(saved);
        await pressPlay(page);
        const [whole] = (await audioLog(page)).oscillators;
        expect(whole.frequencies).toHaveLength(length + 3);
        await pressStop(page);
      });
    else
      test('insertion accepts the 255th note and refuses the 256th', async ({
        page,
      }) => {
        await open(page, long(length));
        await clickNote(page, `L${middle}`);
        await noteButton(page, `L${middle}`).press('Delete');
        await expect(groupNotes(page, 'L')).toHaveCount(254);
        const id = `L${middle + 1}`;
        await clickNote(page, id);
        await insertButton(page, 'before').click();
        await expect(entryScore(page)).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(groupNotes(page, 'L')).toHaveCount(255);
        await expect(saveStatus(page)).toContainText('Saved locally.');
        const full = await cachedText(page);
        // The next candidate is refused unchanged, with no ghost.
        await page.keyboard.press('ArrowUp');
        await expect(page.locator('.note-entry-feedback')).toHaveText(
          limitMessage,
        );
        await expect(page.locator('.score__placement-ghost')).toHaveCount(0);
        await page.keyboard.press('Enter');
        await expect(groupNotes(page, 'L')).toHaveCount(255);
        expect(await cachedText(page)).toBe(full);
        const ids = await idsOf(page, 'L');
        expect(ids[ids.indexOf(id) - 1]).not.toMatch(/^L/);
        // Insertion continues to the anchor; Escape, then the row says why.
        await page.keyboard.press('Escape');
        await expect(insertButton(page, 'after')).toHaveAttribute(
          'aria-disabled',
          'true',
        );
        await expect(insertButton(page, 'after')).toHaveAccessibleDescription(
          limitMessage,
        );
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
