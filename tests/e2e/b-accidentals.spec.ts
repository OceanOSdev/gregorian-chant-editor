import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  authoredClef,
  button,
  clickClef,
  keepPitches,
  keepPositions,
} from './helpers/clefs.ts';
import { previewOrigin } from './helpers/origins.ts';
import {
  announcement,
  hydrate,
  note,
  property,
  saved,
  savedDocument,
  type SavedDocument,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  documentAction,
  exportThroughDownload,
  importThroughFileInput,
  redo,
  undo,
} from './helpers/preview-document.ts';
import { frames, pageIsContained, revealCentered } from './helpers/score.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// M2.13: the Stage 8D B-accidental driver
// (docs/verification/b-accidentals/browser-check.mjs, retired in M2.13),
// ported to Playwright. Contracts: ADR 0021 (written B accidentals,
// canonical ownership and earlier-note placement), ADR 0028 (vertical lyric
// clearance), docs/editor-interactions.md "Contextual B accidentals (Stage
// 8D)" and docs/persistence.md "B accidentals in native v5 (Stage 8D)". The
// driver's optional actual-older-build mode (CHANT_LEGACY_URL) was dropped
// by owner decision; BA9 keeps its current-build half. Crosswalk:
// docs/verification/b-accidentals/README.md.
test.use({ baseURL: previewOrigin });

interface Placement {
  kind: 'above-note';
  noteId: string;
}
interface Accidental {
  id: string;
  kind: 'flat' | 'natural';
  ownerNoteId: string;
  placement?: Placement;
}
type Note = { id: string; staffPosition: number } & Record<string, unknown>;
interface Neume {
  id: string;
  kind: string;
  notes: Note[];
}
interface Syllable {
  id: string;
  text: string;
  startsAtNeumeId: string;
  boundaryBefore: 'word' | 'continuation';
}
interface Chant {
  format: string;
  version: number;
  document: {
    title: string;
    lyricLanguage: string;
    clef: { type: 'c' | 'f'; staffLine: number };
    clefChanges: {
      id: string;
      clef: { type: 'c' | 'f'; staffLine: number };
      beforeNeumeId: string | null;
      beforeDivisionId: string | null;
    }[];
    divisions: { id: string; kind: string; beforeNeumeId: string | null }[];
    accidentals?: Accidental[];
    syllables: Syllable[];
    neumes: Neume[];
  };
}

const p = (id: string, staffPosition: number, extra = {}): Note => ({
  id,
  staffPosition,
  ...extra,
});

// The driver's specimen (C4, where staff position 5 is B): the Beata gens
// "omnis" contour (descending C–A–G, F inclinatum, quilismatic G–A, then the
// first B owner), a repeated-B Torculus and Porrectus, and a lone B. `lower`
// prefixes 22 puncta so the B owner sits on a later system at 1440px.
function fixture(lower = false): Chant {
  const prefix: Neume[] = lower
    ? Array.from({ length: 22 }, (_, i) => ({
        id: `lead${i}`,
        kind: 'punctum',
        notes: [p(`lead-note${i}`, 3)],
      }))
    : [];
  return {
    format: 'gregorian-chant-editor',
    version: 5,
    document: {
      title: 'Stage 8D accidental interaction specimen',
      lyricLanguage: 'la',
      clef: { type: 'c', staffLine: 4 },
      clefChanges: [],
      divisions: [],
      accidentals: [],
      syllables: [
        ...(lower
          ? [
              {
                id: 'lead-text',
                text: 'Proba',
                startsAtNeumeId: 'lead0',
                boundaryBefore: 'word' as const,
              },
            ]
          : []),
        {
          id: 'o',
          text: 'o',
          startsAtNeumeId: 'descending',
          boundaryBefore: 'word',
        },
        {
          id: 'mnis',
          text: 'mnis',
          startsAtNeumeId: 'repeat',
          boundaryBefore: 'continuation',
        },
      ],
      neumes: [
        ...prefix,
        {
          id: 'descending',
          kind: 'climacus',
          notes: [p('c', 6), p('a1', 4), p('g1', 3)],
        },
        {
          id: 'f',
          kind: 'punctum',
          notes: [p('anchorF', 2, { form: 'inclinatum' })],
        },
        {
          id: 'ga',
          kind: 'podatus',
          notes: [p('g', 3, { form: 'quilisma' }), p('a', 4)],
        },
        {
          id: 'b',
          kind: 'climacus',
          notes: [p('ownerB', 5), p('a2', 4), p('g2', 3)],
        },
        {
          id: 'repeat',
          kind: 'torculus',
          notes: [
            p('repeatFirst', 5),
            p('repeatMiddle', 6),
            p('repeatLast', 5),
          ],
        },
        {
          id: 'porrectus',
          kind: 'porrectus',
          notes: [p('porFirst', 5), p('porMiddle', 4), p('porLast', 5)],
        },
        { id: 'cancel', kind: 'punctum', notes: [p('naturalB', 5)] },
      ],
    },
  };
}

// The supported Beata gens "omnis" excerpt: the flat is written above the
// earlier F inclinatum, G–A intervenes, and the first following B owns it.
function beata(): Chant {
  const chant = fixture();
  chant.document.title = 'Beata gens — supported omnis excerpt';
  chant.document.neumes = chant.document.neumes.slice(0, 4);
  chant.document.neumes[0].notes[1].verticalEpisema = true;
  chant.document.neumes[1].notes[0].verticalEpisema = true;
  chant.document.neumes[3].notes[0].episema = true;
  chant.document.neumes.push({
    id: 'mnis-group',
    kind: 'clivis',
    notes: [p('mnis-a', 4), p('mnis-g', 3)],
  });
  chant.document.syllables[1].startsAtNeumeId = 'mnis-group';
  chant.document.accidentals = [
    {
      id: 'historical-flat',
      kind: 'flat',
      ownerNoteId: 'ownerB',
      placement: { kind: 'above-note', noteId: 'anchorF' },
    },
  ];
  return chant;
}

const glyph = (page: Page, id: string) =>
  page.locator(`[data-accidental-id="${id}"]`);
const glyphs = (page: Page) => page.locator('[data-accidental-id]');
const accidentalPanel = (page: Page) =>
  page.getByRole('group', { name: 'Selected accidental properties' });
const targeting = (page: Page) =>
  page.getByRole('group', { name: 'Choose accidental placement' });
// A sized native select: its role is listbox.
const earlierNotes = (page: Page) =>
  page.getByRole('listbox', { name: 'Earlier note' });
const accidentals = async (page: Page) =>
  (
    (await savedDocument(page)) as SavedDocument & {
      accidentals: Accidental[];
    }
  ).accidentals;

// The saved file, parsed: hydration keeps the fixture's own bytes, and the
// first commit rewrites them in the writer's key order at the current version
// (v11, read figure-shaped: helpers/saved-figures.ts).
const savedFile = async (page: Page) => {
  const file = JSON.parse((await cachedText(page)) ?? 'null') as {
    document: unknown;
  } | null;
  return file && { ...file, document: comparableDocument(file) };
};
const asCurrent = (chant: Chant) => ({
  ...structuredClone(chant),
  version: 11,
});

// Native keyboard selection of a note (overlapping compound pointer targets
// make Enter the unambiguous path): centre its target (setup; Firefox's
// scrollIntoView does not scroll an SVG group's viewport), focus, Enter.
async function selectNote(page: Page, id: string) {
  await revealCentered(note(page, id).locator('.score__note-hit-target'));
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// Native keyboard selection of a glyph: Enter on the focused glyph.
async function selectGlyph(page: Page, id: string) {
  await revealCentered(glyph(page, id));
  await glyph(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(glyph(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// A native pointer press on a note during placement targeting. Ineligible
// notes are aria-disabled then, which Playwright's click refuses, and the
// accidental properties panel may cover part of a note beside the glyph. So
// the press goes through page.mouse at the first point of the note's target
// (scanned on a 2px grid) that the note itself owns, as a user would aim.
async function pressNote(page: Page, id: string) {
  const target = note(page, id).locator('.score__note-hit-target');
  await revealCentered(target);
  const point = await target.evaluate((element, id) => {
    const r = element.getBoundingClientRect();
    for (let x = r.left + 1; x < r.right; x += 2)
      for (let y = r.top + 1; y < r.bottom; y += 2)
        if (
          document
            .elementFromPoint(x, y)
            ?.closest<HTMLElement>('[data-note-id]')?.dataset.noteId === id
        )
          return { x, y };
    return null;
  }, id);
  expect(point, `part of ${id} is exposed`).not.toBeNull();
  if (point) await page.mouse.click(point.x, point.y);
}

// Open the selected glyph's properties with Tab and start targeting.
async function startTargeting(page: Page, id: string) {
  await selectGlyph(page, id);
  await page.keyboard.press('Tab');
  await expect(property(page, 'Accidental kind')).toBeFocused();
  await accidentalPanel(page)
    .getByRole('button', { name: 'Place above earlier note' })
    .click();
  await expect(targeting(page)).toBeVisible();
}

// Edit a clef change through its contextual tools with the given policy,
// moving it to staff line 3, and apply.
async function editClef(
  page: Page,
  id: string,
  policy: 'melody' | 'noteheads',
) {
  await clickClef(authoredClef(page, id));
  await (policy === 'melody' ? keepPitches(page) : keepPositions(page)).check();
  await button(page, 'Edit clef change').click();
  await property(page, 'Draft clef staff line').selectOption('3');
  await button(page, 'Apply clef change').click();
}

test.describe('authoring and canonical ownership', () => {
  test('a B is signed from the keyboard; repeated Bs edit one canonical sign; the glyph is independently selectable and editable', async ({
    page,
  }) => {
    await hydrate(page, fixture(true));
    await selectNote(page, 'ownerB');
    await page.keyboard.press('Tab');
    await expect(property(page, 'Written accidental')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(property(page, 'Written accidental')).toHaveValue('flat');
    await expect.poll(async () => (await saved(page)).version).toBe(11);
    const [sign] = await accidentals(page);
    expect(sign).toMatchObject({ kind: 'flat', ownerNoteId: 'ownerB' });
    expect(sign.placement).toBeUndefined();
    await expect(glyph(page, sign.id)).toHaveCount(1);

    // A sign written from the last of a repeated B is owned by the first.
    await selectNote(page, 'repeatLast');
    await property(page, 'Written accidental').selectOption('flat');
    await expect
      .poll(async () => (await accidentals(page)).map((a) => a.ownerNoteId))
      .toContain('repeatFirst');
    await selectNote(page, 'repeatFirst');
    await expect(property(page, 'Written accidental')).toHaveValue('flat');
    await selectNote(page, 'porLast');
    await property(page, 'Written accidental').selectOption('natural');
    await expect
      .poll(async () =>
        (await accidentals(page)).find((a) => a.ownerNoteId === 'porFirst'),
      )
      .toMatchObject({ kind: 'natural' });
    await selectNote(page, 'naturalB');
    await property(page, 'Written accidental').selectOption('natural');
    await expect.poll(async () => (await accidentals(page)).length).toBe(4);
    // One glyph per repeated-B neume, never one per B constituent.
    for (const id of ['repeat', 'porrectus'])
      await expect(
        page.locator(`[data-neume-id="${id}"] [data-accidental-id]`),
      ).toHaveCount(1);
    await expect(glyphs(page)).toHaveCount(4);

    // The glyph itself: Enter selects, Tab opens its properties, and a
    // native keyboard change edits only its kind, never its owner.
    await selectGlyph(page, sign.id);
    await page.keyboard.press('Tab');
    await expect(property(page, 'Accidental kind')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect
      .poll(async () => (await accidentals(page)).find((a) => a.id === sign.id))
      .toEqual({ ...sign, kind: 'natural' });
    await property(page, 'Accidental kind').selectOption('flat');
    await expect
      .poll(async () => (await accidentals(page)).find((a) => a.id === sign.id))
      .toEqual(sign);
  });
});

test.describe('earlier-note placement', () => {
  // The B owner and its signed flat, with nothing else written.
  const signed = () => {
    const chant = fixture(true);
    chant.document.accidentals = [
      { id: 'flat', kind: 'flat', ownerNoteId: 'ownerB' },
    ];
    return chant;
  };

  test('targeting guards competing actions, rejects an ineligible note, ignores a composing Escape and cancels on Escape without an edit', async ({
    page,
  }) => {
    const before = await hydrate(page, signed());
    await startTargeting(page, 'flat');
    for (const name of ['Delete accidental', 'Place above earlier note'])
      await expect(
        accidentalPanel(page).getByRole('button', { name }),
      ).toBeDisabled();

    await pressNote(page, 'ownerB');
    await expect(announcement(page)).toContainText(/not an eligible/);
    expect(await cachedText(page)).toBe(before);
    await expect(targeting(page)).toBeVisible();

    // Synthetic: no headless browser composes an IME here without CDP. An
    // Escape that ends a composition must not cancel targeting.
    await earlierNotes(page).dispatchEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      isComposing: true,
    });
    await frames(page);
    await expect(targeting(page)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(targeting(page)).toHaveCount(0);
    await expect(announcement(page)).toContainText(/canceled/);
    expect(await cachedText(page)).toBe(before);
    await expect(undo(page)).toBeDisabled();
    await expect(glyph(page, 'flat')).toBeFocused();
  });

  test('a pointer press on an earlier note commits one placement; the current anchor is a no-op; Restore default and Undo/Redo are exact', async ({
    page,
  }) => {
    const chant = signed();
    const before = asCurrent(chant);
    await hydrate(page, chant);
    await startTargeting(page, 'flat');
    await pressNote(page, 'anchorF');
    await expect
      .poll(async () => (await accidentals(page))[0].placement)
      .toEqual({ kind: 'above-note', noteId: 'anchorF' });
    await expect(targeting(page)).toHaveCount(0);
    const placed = await cachedText(page);

    // Retargeting the current anchor changes nothing and adds no history.
    await startTargeting(page, 'flat');
    await targeting(page)
      .getByRole('button', { name: 'Use highlighted note' })
      .click();
    await expect(announcement(page)).toContainText(/unchanged/);
    expect(await cachedText(page)).toBe(placed);
    await undo(page).click();
    await expect.poll(() => savedFile(page)).toEqual(before);
    await expect(undo(page), 'one history entry').toBeDisabled();
    await redo(page).click();
    await expect.poll(() => cachedText(page)).toBe(placed);

    await selectGlyph(page, 'flat');
    await page.keyboard.press('Tab');
    await accidentalPanel(page)
      .getByRole('button', { name: 'Restore default placement' })
      .click();
    await expect.poll(() => savedFile(page)).toEqual(before);
    await undo(page).click();
    await expect.poll(() => cachedText(page)).toBe(placed);
  });

  test('deleting the anchor restores default placement; deleting the selected or merely focused glyph keeps its owner and focuses it; refresh is exact', async ({
    page,
  }) => {
    const chant = signed();
    chant.document.accidentals = [
      {
        id: 'flat',
        kind: 'flat',
        ownerNoteId: 'ownerB',
        placement: { kind: 'above-note', noteId: 'anchorF' },
      },
    ];
    await hydrate(page, chant);
    const placed = asCurrent(chant);

    await selectNote(page, 'anchorF');
    await page.keyboard.press('Delete');
    await expect
      .poll(async () => (await accidentals(page))[0])
      .toEqual({ id: 'flat', kind: 'flat', ownerNoteId: 'ownerB' });
    await undo(page).click();
    await expect.poll(() => savedFile(page)).toEqual(placed);

    await selectGlyph(page, 'flat');
    await page.keyboard.press('Delete');
    await expect.poll(async () => (await accidentals(page)).length).toBe(0);
    expect(
      (await savedDocument(page)).neumes.some((n) =>
        n.notes.some((x) => x.id === 'ownerB'),
      ),
    ).toBe(true);
    await expect(note(page, 'ownerB')).toBeFocused();
    await undo(page).click();
    await expect.poll(() => savedFile(page)).toEqual(placed);

    // Focused, not selected: Delete still removes only the sign.
    await selectNote(page, 'anchorF');
    await glyph(page, 'flat').focus();
    await expect(glyph(page, 'flat')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('Delete');
    await expect(note(page, 'ownerB')).toBeFocused();
    await expect.poll(async () => (await accidentals(page)).length).toBe(0);
    await undo(page).click();
    await expect.poll(() => savedFile(page)).toEqual(placed);

    const bytes = await cachedText(page);
    await page.reload();
    await expect(glyph(page, 'flat')).toHaveCount(1);
    expect(await cachedText(page), 'refresh restores and writes nothing').toBe(
      bytes,
    );
  });

  test('an inserted division or a new word boundary between anchor and owner restores default placement in one undoable edit', async ({
    page,
  }) => {
    const reference = beata();
    await hydrate(page, reference);
    await page
      .getByRole('toolbar', { name: 'Notation tools' })
      .locator('button[data-tool="minima"]')
      .click();
    // Setup read: the gap between the G–A and B groups' painted ink, as a
    // client point, after scrolling it to mid-window.
    const point = await page.evaluate(() => {
      const svg = document.querySelector<SVGSVGElement>('svg.score');
      const ink = (id: string) =>
        document
          .querySelector<SVGGraphicsElement>(
            `[data-neume-id="${id}"] .score__ink`,
          )
          ?.getBBox();
      const previous = ink('ga');
      const next = ink('b');
      if (!svg || !previous || !next) throw Error('No groups');
      const at = () =>
        new DOMPoint(
          (previous.x + previous.width + next.x) / 2,
          (previous.y + next.y + next.height) / 2,
        ).matrixTransform(svg.getScreenCTM() ?? new DOMMatrix());
      window.scrollBy(0, at().y - window.innerHeight / 2);
      return at().toJSON() as { x: number; y: number };
    });
    await page.mouse.click(point.x, point.y);
    await expect
      .poll(async () => (await savedDocument(page)).divisions)
      .toEqual([expect.objectContaining({ beforeNeumeId: 'b' })]);
    expect((await accidentals(page))[0].placement).toBeUndefined();
    await undo(page).click();
    await expect
      .poll(async () => await savedDocument(page))
      .toEqual(reference.document);
    await page
      .getByRole('toolbar', { name: 'Notation tools' })
      .getByRole('button', { name: 'Select', exact: true })
      .click();

    // A continuation syllable on the owner becomes a new word.
    const word = beata();
    word.document.syllables.splice(1, 0, {
      id: 'owner-text',
      text: 'ni',
      startsAtNeumeId: 'b',
      boundaryBefore: 'continuation',
    });
    const before = await hydrate(page, word);
    await page.getByRole('button', { name: 'Syllable 2: ni' }).click();
    await property(page, 'Word boundary').selectOption('word');
    expect(await cachedText(page), 'a lyric draft does not save').toBe(before);
    await page.getByRole('button', { name: 'Save syllable' }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();
    await expect
      .poll(async () => (await accidentals(page))[0].placement)
      .toBeUndefined();
    await expect(announcement(page)).toContainText(/restored|Lyrics/);
    await undo(page).click();
    await expect
      .poll(async () => await savedDocument(page))
      .toEqual(word.document);
  });
});

test.describe('clef transactions', () => {
  // Two signs governed by an editable clef before the first neume.
  const governed = () => {
    const chant = fixture();
    chant.document.clefChanges = [
      {
        id: 'edit-clef',
        clef: { type: 'c', staffLine: 4 },
        beforeNeumeId: 'descending',
        beforeDivisionId: null,
      },
    ];
    chant.document.accidentals = [
      { id: 'flat-owner', kind: 'flat', ownerNoteId: 'ownerB' },
      { id: 'natural-owner', kind: 'natural', ownerNoteId: 'repeatFirst' },
    ];
    return chant;
  };

  test('Keep note positions counts both signs it would remove; Cancel is exact; confirming removes both in one undoable edit', async ({
    page,
  }) => {
    const chant = governed();
    const before = await hydrate(page, chant);
    const dialog = page.getByRole('dialog', {
      name: 'Confirm accidental removal',
    });
    await editClef(page, 'edit-clef', 'noteheads');
    await expect(dialog).toContainText(/remove 2 written accidentals/);
    expect(await cachedText(page)).toBe(before);
    await dialog.getByRole('button', { name: 'Cancel clef change' }).click();
    await expect(dialog).toHaveCount(0);
    expect(await cachedText(page)).toBe(before);

    await button(page, 'Edit clef change').click();
    await property(page, 'Draft clef staff line').selectOption('3');
    await button(page, 'Apply clef change').click();
    await dialog
      .getByRole('button', { name: 'Remove written accidentals and apply' })
      .click();
    await expect.poll(async () => (await accidentals(page)).length).toBe(0);
    await undo(page).click();
    await expect.poll(() => savedFile(page)).toEqual({ ...chant, version: 11 });
  });

  test('Keep pitches preserves every sign identity and moves all notes by the clef shift', async ({
    page,
  }) => {
    const chant = governed();
    await hydrate(page, chant);
    await editClef(page, 'edit-clef', 'melody');
    await expect
      .poll(async () => (await savedDocument(page)).clefChanges)
      .toEqual([expect.objectContaining({ id: 'edit-clef' })]);
    const shifted = await savedDocument(page);
    expect(shifted.accidentals).toEqual(chant.document.accidentals);
    const original = new Map(
      chant.document.neumes.flatMap((n) =>
        n.notes.map((x) => [x.id, x.staffPosition]),
      ),
    );
    for (const x of shifted.neumes.flatMap((n) => n.notes))
      expect(x.staffPosition + 2, x.id).toBe(original.get(x.id));
  });

  test('Keep pitches across a clef between anchor and owner keeps the exact placement and glyph height', async ({
    page,
  }) => {
    const crossing = beata();
    crossing.document.clefChanges = [
      {
        id: 'between',
        clef: { type: 'c', staffLine: 4 },
        beforeNeumeId: 'b',
        beforeDivisionId: null,
      },
    ];
    await hydrate(page, crossing);
    // Read state: the glyph's canonical vertical position (getBBox).
    const height = () =>
      page
        .locator('.score__accidental-ink')
        .evaluate((e) => (e as SVGGraphicsElement).getBBox().y);
    const before = await height();
    await editClef(page, 'between', 'melody');
    await expect
      .poll(async () => (await savedDocument(page)).clefChanges[0])
      .toMatchObject({ clef: { type: 'c', staffLine: 3 } });
    expect(await accidentals(page)).toEqual(crossing.document.accidentals);
    expect(await height()).toBe(before);
  });
});

test.describe('persistence', () => {
  test('a v4 cache loads without writing and the first sign upgrades it, keeping existing semantics', async ({
    page,
  }) => {
    const v4 = fixture();
    v4.version = 4;
    delete v4.document.accidentals;
    v4.document.neumes[3].notes[0].verticalEpisema = true;
    await hydrate(page, v4);
    await selectNote(page, 'ownerB');
    await property(page, 'Written accidental').selectOption('flat');
    await expect.poll(async () => (await saved(page)).version).toBe(11);
    const upgraded = await savedDocument(page);
    expect(upgraded.neumes).toEqual(v4.document.neumes);
    expect(upgraded.accidentals).toEqual([
      expect.objectContaining({ kind: 'flat', ownerNoteId: 'ownerB' }),
    ]);
  });

  test('a downloaded export imports back to the same anchored document', async ({
    page,
  }) => {
    const cross = fixture();
    cross.document.accidentals = beata().document.accidentals;
    await hydrate(page, cross);
    const { text } = await exportThroughDownload(page);
    const exported = JSON.parse(text) as Chant;
    expect(exported.version).toBe(11);
    expect(comparableDocument(exported)).toEqual(cross.document);
    await answerNextConfirm(page, true, () =>
      documentAction(page, 'New').click(),
    );
    await expect(glyphs(page)).toHaveCount(0);
    await answerNextConfirm(page, true, () =>
      importThroughFileInput(page, text),
    );
    await expect
      .poll(async () => (await savedDocument(page)).accidentals)
      .toEqual(cross.document.accidentals);
    expect(await savedDocument(page)).toEqual(cross.document);
  });
});

test.describe('engraving', () => {
  test('an earlier anchor on another system keeps its sign there, apart from the owner', async ({
    page,
  }) => {
    const cross = fixture();
    cross.document.neumes.splice(
      3,
      0,
      ...Array.from({ length: 24 }, (_, i) => ({
        id: `span${i}`,
        kind: 'punctum',
        notes: [p(`spann${i}`, 3)],
      })),
    );
    cross.document.accidentals = beata().document.accidentals;
    await hydrate(page, cross);
    const system = (selector: string) =>
      page
        .locator(selector)
        .evaluate((e) =>
          e.closest('[data-system-index]')?.getAttribute('data-system-index'),
        );
    const anchor = await system('[data-note-id="anchorF"]');
    expect(anchor).not.toBe(await system('[data-note-id="ownerB"]'));
    expect(await system('[data-accidental-id="historical-flat"]')).toBe(anchor);
  });

  for (const width of [1440, 320])
    test(`at ${width}px the Beata gens flat is one selectable glyph above the earlier F`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await hydrate(page, beata());
      await selectGlyph(page, 'historical-flat');
      await expect(glyph(page, 'historical-flat')).toHaveCount(1);
      expect(await pageIsContained(page)).toBe(true);
      // Read state: the painted sign is horizontally over the F inclinatum
      // and above it, and lies before the G–A group and the B owner.
      const geometry = await page.evaluate(() => {
        const box = (selector: string) => {
          const b = document
            .querySelector<SVGGraphicsElement>(selector)
            ?.getBBox();
          if (!b) throw Error(selector);
          return { x: b.x, y: b.y, right: b.x + b.width };
        };
        return {
          sign: box(
            '[data-accidental-id="historical-flat"] .score__accidental-ink',
          ),
          anchor: box('[data-neume-id="f"] .score__ink'),
          next: box('[data-neume-id="ga"] .score__ink'),
        };
      });
      expect(geometry.sign.x).toBeLessThan(geometry.anchor.right);
      expect(geometry.sign.right).toBeGreaterThan(geometry.anchor.x);
      expect(geometry.sign.y).toBeLessThan(geometry.anchor.y);
      expect(geometry.sign.right).toBeLessThanOrEqual(geometry.next.x);
    });

  test('the retained historical specimens load unchanged with one glyph per sign, each before its owner', async ({
    page,
  }) => {
    for (const name of [
      'laetatus-torculus',
      'ecce-porrectus',
      'benedicta-mater',
      'beata-natural',
    ]) {
      const source = await readFile(
        new URL(
          `../../docs/verification/b-accidentals/${name}.chant.json`,
          import.meta.url,
        ),
        'utf8',
      );
      const chant = JSON.parse(source) as Chant;
      await hydrate(page, chant);
      const signs = chant.document.accidentals ?? [];
      await expect(glyphs(page), name).toHaveCount(signs.length);
      for (const sign of signs) {
        // Read state: sign ink ends before its owning note's ink begins.
        const order = await page.evaluate(
          ({ id, owner }) => {
            const sign = document
              .querySelector<SVGGraphicsElement>(
                `[data-accidental-id="${id}"] .score__accidental-ink`,
              )
              ?.getBoundingClientRect();
            const note = document
              .querySelector(`[data-note-id="${owner}"]`)
              ?.closest('[data-neume-id]')
              ?.querySelector('.score__ink')
              ?.getBoundingClientRect();
            return sign && note ? note.x + note.width - sign.right : null;
          },
          { id: sign.id, owner: sign.ownerNoteId },
        );
        expect(order, `${name}: ${sign.id} precedes its owner`).not.toBeNull();
        expect(order ?? -1).toBeGreaterThan(0);
      }
    }
  });

  test('print media keeps the selected sign path and its visible ink', async ({
    page,
  }) => {
    await hydrate(page, beata());
    const path = () => page.locator('.score__accidental-ink').getAttribute('d');
    const before = await path();
    await selectGlyph(page, 'historical-flat');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.score__accidental-ink')).toBeVisible();
    expect(await path()).toBe(before);
    await page.emulateMedia({ media: null });
  });

  for (const kind of ['flat', 'natural'] as const)
    for (const explicit of [false, true])
      test(`a high ${kind} (${explicit ? 'anchored' : 'default'}) adds room above the staff inside its own system`, async ({
        page,
      }) => {
        const high = fixture();
        high.document.title = `High ${kind} ${explicit}`;
        high.document.clef = { type: 'f', staffLine: 4 };
        high.document.neumes = [
          { id: 'a', kind: 'punctum', notes: [p('anchor', 8)] },
          { id: 'b', kind: 'punctum', notes: [p('owner', 9)] },
        ];
        high.document.syllables = [];
        high.document.accidentals = [
          {
            id: 'high',
            kind,
            ownerNoteId: 'owner',
            ...(explicit
              ? { placement: { kind: 'above-note', noteId: 'anchor' } }
              : {}),
          },
        ];
        await hydrate(page, high);
        // ADR 0028: the system grows above the staff instead of the canvas
        // origin becoming negative; staff and sign move down together.
        const box = await page.locator('svg.score').evaluate((svg) => {
          const s = svg as SVGSVGElement;
          const v = s.viewBox.baseVal;
          const ink = s
            .querySelector<SVGGraphicsElement>('.score__accidental-ink')
            ?.getBBox();
          const g = s.querySelector<SVGGElement>('[data-system-index="0"]');
          if (!ink || !g) throw Error('No sign or system');
          const top = Number(g.dataset.systemTop);
          return {
            top: v.y,
            bottom: v.y + v.height,
            inkTop: ink.y,
            inkBottom: ink.y + ink.height,
            systemTop: top,
            systemBottom: top + Number(g.dataset.systemHeight),
            staff: Math.max(
              ...[...g.querySelectorAll('.score__staff-line')].map((l) =>
                Number(l.getAttribute('y1')),
              ),
            ),
          };
        });
        expect(box.top).toBe(0);
        expect(box.staff).toBeGreaterThan(124);
        expect(box.inkTop).toBeGreaterThanOrEqual(box.systemTop + 12);
        expect(box.inkBottom).toBeLessThanOrEqual(box.systemBottom);
        expect(box.inkTop).toBeGreaterThanOrEqual(box.top);
        expect(box.inkBottom).toBeLessThanOrEqual(box.bottom);
      });
});

// Native-font lyric and hyphen clearance (ADR 0028): the sign keeps its
// music-only column and the lyric row clears it vertically. These use the
// browsers' own text measurement, which the unit tests replace with fixed
// widths.
test.describe('lyric clearance with native fonts', () => {
  const boxes = (page: Page) =>
    page.locator('svg.score').evaluate((svg) => {
      const box = (e: Element) => {
        const b = (e as SVGGraphicsElement).getBBox();
        return { x: b.x, y: b.y, width: b.width, height: b.height };
      };
      return {
        signs: [...svg.querySelectorAll('.score__accidental-ink')].map(box),
        hyphens: [...svg.querySelectorAll('.score__hyphens text')].map(box),
        lyrics: [...svg.querySelectorAll('.score__lyric')].map(box),
      };
    });
  type Box = { x: number; y: number; width: number; height: number };
  const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
  const punctumScore = (
    title: string,
    staffLine: number,
    positions: number[],
  ) => {
    const chant = fixture();
    chant.document.title = title;
    chant.document.clef = { type: 'c', staffLine };
    chant.document.lyricLanguage = 'und';
    chant.document.neumes = positions.map((staffPosition, i) => ({
      id: `g${i}`,
      kind: 'punctum',
      notes: [p(`n${i}`, staffPosition)],
    }));
    return chant;
  };

  for (const continuation of [false, true])
    test(`a later lyric (${continuation ? 'continuation' : 'new word'}) never overlaps an earlier low natural`, async ({
      page,
    }) => {
      const low = punctumScore(
        `Lyric collision ${continuation}`,
        4,
        continuation ? [4, -2, 4] : [-2, 4],
      );
      const ids = low.document.neumes.map((n) => n.id);
      low.document.syllables = [
        ...(continuation
          ? [
              {
                id: 'first-text',
                text: 'A',
                startsAtNeumeId: ids[0],
                boundaryBefore: 'word' as const,
              },
            ]
          : []),
        {
          id: 'last-text',
          text: 'Benedictus',
          startsAtNeumeId: ids[ids.length - 1],
          boundaryBefore: continuation ? 'continuation' : 'word',
        },
      ];
      low.document.accidentals = [
        {
          id: 'low-sign',
          kind: 'natural',
          ownerNoteId: `n${ids.length - 2}`,
        },
      ];
      await hydrate(page, low);
      const { signs, hyphens, lyrics } = await boxes(page);
      expect(signs).toHaveLength(1);
      for (const text of [...lyrics, ...hyphens])
        expect(overlaps(signs[0], text), JSON.stringify(text)).toBe(false);
    });

  for (const explicit of [true, false])
    test(`a current-group ${explicit ? 'anchored' : 'prefix'} natural leaves the incoming continuation clear`, async ({
      page,
    }) => {
      const edge = punctumScore(
        `Current group hyphen ${explicit ? 'anchored' : 'prefix'}`,
        3,
        [4, 4, -4],
      );
      edge.document.syllables = [
        { id: 'a', text: 'A', startsAtNeumeId: 'g0', boundaryBefore: 'word' },
        {
          id: 'men',
          text: 'men',
          startsAtNeumeId: explicit ? 'g1' : 'g2',
          boundaryBefore: 'continuation',
        },
      ];
      edge.document.accidentals = [
        {
          id: 'current-natural',
          kind: 'natural',
          ownerNoteId: 'n2',
          ...(explicit
            ? { placement: { kind: 'above-note', noteId: 'n1' } }
            : {}),
        },
      ];
      await hydrate(page, edge);
      const metrics = await boxes(page);
      // ADR 0028: the anchored case keeps the compact A-men join; the
      // prefix case centres its hyphen in the text gap. Nothing overlaps.
      expect(metrics.hyphens).toHaveLength(explicit ? 0 : 1);
      expect(metrics.signs).toHaveLength(1);
      for (const h of metrics.hyphens)
        for (const other of [...metrics.signs, ...metrics.lyrics])
          expect(overlaps(h, other), JSON.stringify(metrics)).toBe(false);
      expect(await accidentals(page)).toEqual(edge.document.accidentals);
      if (explicit) {
        await page.setViewportSize({ width: 320, height: 900 });
        await expect(glyphs(page)).toHaveCount(1);
        expect(await pageIsContained(page)).toBe(true);
      }
    });

  for (const text of ['i', 'e'])
    test(`an earlier-anchored sign does not force the narrow "${text}"-men join apart`, async ({
      page,
    }) => {
      const gaps: number[] = [];
      for (const signed of [false, true]) {
        const narrow = punctumScore(
          `Narrow join ${text} ${signed ? 'signed' : 'unsigned'}`,
          3,
          [4, 4, 4, -4],
        );
        narrow.document.syllables = [
          { id: 'w', text: 'A', startsAtNeumeId: 'g0', boundaryBefore: 'word' },
          { id: 'x', text, startsAtNeumeId: 'g1', boundaryBefore: 'word' },
          {
            id: 'men',
            text: 'men',
            startsAtNeumeId: 'g2',
            boundaryBefore: 'continuation',
          },
        ];
        narrow.document.accidentals = signed
          ? [
              {
                id: 'anchored-natural',
                kind: 'natural',
                ownerNoteId: 'n3',
                placement: { kind: 'above-note', noteId: 'n1' },
              },
            ]
          : [];
        await hydrate(page, narrow);
        const metrics = await boxes(page);
        expect(metrics.hyphens, JSON.stringify(metrics)).toHaveLength(0);
        expect(metrics.signs).toHaveLength(signed ? 1 : 0);
        if (signed)
          expect(
            metrics.signs[0].y + metrics.signs[0].height + 3,
            'the sign lies above the lyric row',
          ).toBeLessThanOrEqual(Math.min(...metrics.lyrics.map((l) => l.y)));
        const [, before, after] = metrics.lyrics;
        gaps.push(after.x - (before.x + before.width));
      }
      expect(Math.abs(gaps[0] - gaps[1]), JSON.stringify(gaps)).toBeLessThan(
        0.01,
      );
    });
});
