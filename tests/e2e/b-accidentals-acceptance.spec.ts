import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { lyric, lyricInput, panelButton } from './helpers/lyrics.ts';
import { previewOrigin } from './helpers/origins.ts';
import { hydrate, note, property, savedDocument } from './helpers/palette.ts';
import { comparableDocument } from './helpers/saved-figures.ts';
import { cachedText, redo, undo } from './helpers/preview-document.ts';
import { frames, revealCentered } from './helpers/score.ts';

// M2.13: the Stage 8D acceptance driver
// (docs/verification/b-accidentals/acceptance-browser-check.mjs, retired in
// M2.13), ported to Playwright. It closes the gaps the acceptance audit found in the main
// driver: rendered pitch provenance, a new placement committed from the
// keyboard, owner deletion, and the lyric-draft and toolbar focus
// regressions. Contracts: ADR 0021, docs/editor-interactions.md
// "Contextual B accidentals (Stage 8D)" and the acceptance audit
// (docs/verification/b-accidentals/acceptance.md). Crosswalk:
// docs/verification/b-accidentals/README.md.
test.use({ baseURL: previewOrigin });

interface Accidental {
  id: string;
  kind: 'flat' | 'natural';
  ownerNoteId: string;
  placement?: { kind: 'above-note'; noteId: string };
}

// A C4 score (position 5 is B, −2 the B an octave lower) of single puncta.
const envelope = (document: Record<string, unknown>) => ({
  format: 'gregorian-chant-editor',
  version: 10,
  document: {
    title: 'Acceptance pitch indications',
    lyricLanguage: 'und',
    clef: { type: 'c', staffLine: 4 },
    clefChanges: [],
    divisions: [],
    syllables: [],
    accidentals: [] as Accidental[],
    neumes: [],
    ...document,
  },
});
const puncta = (positions: number[]) =>
  positions.map((staffPosition, i) => ({
    id: `g${i}`,
    kind: 'punctum',
    notes: [{ id: `n${i}`, staffPosition }],
  }));
// F, G, three Bs and a lower B, with one word on the first note.
const indications = () =>
  envelope({
    neumes: puncta([2, 3, 5, 5, 5, -2]),
    syllables: [
      {
        id: 'word',
        text: 'Proba',
        startsAtNeumeId: 'g0',
        boundaryBefore: 'word',
      },
    ],
  });

const glyph = (page: Page, id: string) =>
  page.locator(`[data-accidental-id="${id}"]`);
const noteDetails = (page: Page) =>
  page.getByRole('group', { name: 'Selected note properties' });
const accidentalPanel = (page: Page) =>
  page.getByRole('group', { name: 'Selected accidental properties' });
const historyPrompt = (page: Page) =>
  page.getByRole('dialog', { name: 'Resolve lyric draft before history' });
const lyricControls = (page: Page) =>
  page.getByRole('region', { name: 'Lyric syllables' });
const accidentals = async (page: Page) =>
  ((await savedDocument(page)) as unknown as { accidentals: Accidental[] })
    .accidentals;
const focused = (page: Page, key: 'noteId' | 'accidentalId') =>
  page.evaluate(
    (key) => (document.activeElement as HTMLElement | null)?.dataset[key],
    key,
  );

async function selectNote(page: Page, id: string) {
  await revealCentered(note(page, id).locator('.score__note-hit-target'));
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}
async function selectGlyph(page: Page, id: string) {
  await revealCentered(glyph(page, id));
  await glyph(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(glyph(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// The selected B's rendered effective pitch and provenance, and the native
// Written accidental field's value.
async function expectIndication(
  page: Page,
  id: string,
  text: string,
  written: 'none' | 'flat' | 'natural',
) {
  await selectNote(page, id);
  await expect(noteDetails(page)).toContainText(text);
  await expect(property(page, 'Written accidental')).toHaveValue(written);
}

// Open the lyric input on the engraved "Proba" with a native double click.
async function openLyric(page: Page) {
  await revealCentered(lyric(page, 'word'));
  await lyric(page, 'word').dblclick();
  await expect(lyricInput(page)).toBeFocused();
}

test('the properties show default, written and inherited pitch; a natural cancels the flat for later Bs of its register only', async ({
  page,
}) => {
  await hydrate(page, indications());
  await expectIndication(page, 'n2', 'Effective B-natural (default)', 'none');
  await property(page, 'Written accidental').selectOption('flat');
  await expectIndication(page, 'n2', 'Effective B-flat (written)', 'flat');
  await expectIndication(page, 'n3', 'Effective B-flat (inherited)', 'none');
  await property(page, 'Written accidental').selectOption('natural');
  await expectIndication(
    page,
    'n3',
    'Effective B-natural (written)',
    'natural',
  );
  await expectIndication(page, 'n4', 'Effective B-natural (inherited)', 'none');
  await expectIndication(page, 'n5', 'Effective B-natural (default)', 'none');
});

test.describe('signed indications score', () => {
  const signed = () => {
    const file = indications();
    file.document.accidentals = [
      { id: 'flat', kind: 'flat', ownerNoteId: 'n2' },
      { id: 'natural', kind: 'natural', ownerNoteId: 'n3' },
    ];
    return file;
  };

  test('a new placement is chosen and committed entirely from the keyboard, with no lyric prompt, one history entry and focus on the glyph', async ({
    page,
  }) => {
    await hydrate(page, signed());
    const before = await cachedText(page);
    await selectGlyph(page, 'flat');
    await page.keyboard.press('Tab');
    await expect(property(page, 'Accidental kind')).toBeFocused();
    await page.keyboard.press('Tab');
    const start = accidentalPanel(page).getByRole('button', {
      name: 'Place above earlier note',
    });
    await expect(start).toBeFocused();
    // Native Space activation of the HTML button, in both browsers.
    await page.keyboard.press('Space');
    await expect(historyPrompt(page)).toHaveCount(0);
    expect(
      await lyricControls(page).evaluate((e) => (e as HTMLElement).inert),
    ).toBe(true);
    await expect(note(page, 'n0')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(note(page, 'n1')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect
      .poll(async () => (await accidentals(page))[0])
      .toEqual({
        id: 'flat',
        kind: 'flat',
        ownerNoteId: 'n2',
        placement: { kind: 'above-note', noteId: 'n1' },
      });
    await expect(glyph(page, 'flat')).toBeFocused();
    const placed = await cachedText(page);
    await undo(page).click();
    await expect
      .poll(async () =>
        comparableDocument(JSON.parse((await cachedText(page)) ?? 'null')),
      )
      .toEqual(comparableDocument(JSON.parse(before ?? 'null')));
    await expect(undo(page), 'one history entry').toBeDisabled();
    await redo(page).click();
    await expect.poll(() => cachedText(page)).toBe(placed);
  });

  test('deleting the owner removes its sign while later Bs and the natural survive, and Undo is exact', async ({
    page,
  }) => {
    const file = signed();
    await hydrate(page, file);
    await selectNote(page, 'n2');
    await page.keyboard.press('Delete');
    await expect
      .poll(async () => await accidentals(page))
      .toEqual([{ id: 'natural', kind: 'natural', ownerNoteId: 'n3' }]);
    const neumes = (await savedDocument(page)).neumes.map((n) => n.id);
    expect(neumes).toEqual(['g0', 'g1', 'g3', 'g4', 'g5']);
    await undo(page).click();
    await expect
      .poll(async () => await savedDocument(page))
      .toEqual(file.document);
  });

  test('a genuine dirty-lyric history request still prompts, with Save draft focused, and Cancel keeps the draft and the cache', async ({
    page,
  }) => {
    await hydrate(page, signed());
    // A committed edit to give Undo something to undo.
    await selectGlyph(page, 'flat');
    await page.keyboard.press('Delete');
    await expect.poll(async () => (await accidentals(page)).length).toBe(1);
    const committed = await cachedText(page);
    await openLyric(page);
    await lyricInput(page).fill('Draft');
    await undo(page).click();
    await expect(historyPrompt(page)).toHaveCount(1);
    await expect(
      historyPrompt(page).getByRole('button', { name: 'Save draft' }),
    ).toBeFocused();
    expect(await cachedText(page)).toBe(committed);
    await historyPrompt(page)
      .getByRole('button', { name: 'Cancel history' })
      .click();
    await expect(lyricInput(page)).toHaveValue('Draft');
    await panelButton(page, 'Cancel draft and exit').click();
    expect(await cachedText(page)).toBe(committed);
  });

  test('during clean then dirty lyric entry, glyph Delete removes only the sign, keeps the draft and focuses the owner; native Tab is not swallowed', async ({
    page,
  }) => {
    const file = signed();
    await hydrate(page, file);
    await openLyric(page);
    await expect(lyricInput(page)).toHaveValue('Proba');

    // A selected glyph offers no properties during lyric entry, so Tab
    // moves focus on natively.
    await glyph(page, 'flat').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    expect(await focused(page, 'accidentalId')).not.toBe('flat');
    await expect(lyricInput(page)).toHaveValue('Proba');

    // Clean entry.
    expect(await glyph(page, 'natural').getAttribute('tabindex')).toBe('0');
    await glyph(page, 'natural').focus();
    await page.keyboard.press('Delete');
    await expect
      .poll(async () => await accidentals(page))
      .toEqual([file.document.accidentals[0]]);
    await expect(lyricInput(page)).toHaveValue('Proba');
    await expect(historyPrompt(page)).toHaveCount(0);
    await expect(note(page, 'n3')).toBeFocused();

    // Dirty entry.
    await lyricInput(page).fill('Draft');
    await glyph(page, 'flat').focus();
    await page.keyboard.press('Delete');
    await expect.poll(async () => await accidentals(page)).toEqual([]);
    await expect(lyricInput(page)).toHaveValue('Draft');
    await expect(historyPrompt(page)).toHaveCount(0);
    await expect(note(page, 'n2')).toBeFocused();

    await panelButton(page, 'Cancel draft and exit').click();
    await undo(page).click();
    await undo(page).click();
    await expect
      .poll(async () => await savedDocument(page))
      .toEqual(file.document);
    await expect(undo(page), 'two one-step deletions').toBeDisabled();
  });

  // Pinch zoom shrinks the visual viewport; only Chromium's CDP page-scale
  // emulation sets it (as in vertical-episemata-context.spec.ts). Firefox
  // has no equivalent; the corrected logic is engine-independent.
  test('a properties request that cannot position the toolbar leaves no deferred focus (Chromium pinch zoom)', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'pinch zoom is emulated through Chromium CDP only',
    );
    await hydrate(page, signed());
    await selectGlyph(page, 'flat');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 6 });
    await expect
      .poll(() =>
        glyph(page, 'flat').evaluate((g) => {
          const b = g.getBoundingClientRect();
          const v = window.visualViewport;
          if (!v) return false;
          return (
            b.right < v.offsetLeft ||
            b.left > v.offsetLeft + v.width ||
            b.bottom < v.offsetTop ||
            b.top > v.offsetTop + v.height
          );
        }),
      )
      .toBe(true);
    // Setup: focus without scrolling, so the glyph stays outside the
    // visual viewport when Tab requests its properties.
    await glyph(page, 'flat').evaluate((g) =>
      (g as SVGGElement).focus({ preventScroll: true }),
    );
    await page.keyboard.press('Tab');
    await note(page, 'n0').evaluate((n) =>
      (n as SVGGElement).focus({ preventScroll: true }),
    );
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await frames(page);
    await expect(accidentalPanel(page)).toBeVisible();
    await frames(page);
    await expect(note(page, 'n0'), 'no stale deferred focus').toBeFocused();
  });
});

test('the representative signed sheet engraves one glyph per sign and one per repeated-B neume', async ({
  page,
}) => {
  const note = (id: string, staffPosition: number) => ({ id, staffPosition });
  const groups = [
    { id: 'ordinary-flat', kind: 'punctum', notes: [note('flat-note', 5)] },
    {
      id: 'ordinary-natural',
      kind: 'punctum',
      notes: [note('natural-note', 5)],
    },
    {
      id: 'torculus',
      kind: 'torculus',
      notes: [note('tor-first', 5), note('tor-middle', 6), note('tor-last', 5)],
    },
    {
      id: 'porrectus',
      kind: 'porrectus',
      notes: [note('por-first', 5), note('por-middle', 4), note('por-last', 5)],
    },
    {
      id: 'pes',
      kind: 'podatus',
      notes: [note('pes-first', 4), note('pes-last', 5)],
    },
    {
      id: 'clivis',
      kind: 'clivis',
      notes: [note('clivis-first', 6), note('clivis-last', 5)],
    },
  ];
  const owners = [
    'flat-note',
    'natural-note',
    'tor-first',
    'por-first',
    'pes-last',
    'clivis-last',
  ];
  await hydrate(
    page,
    envelope({
      title: 'Stage 8D — representative signed chant (synthetic)',
      lyricLanguage: 'la',
      neumes: groups,
      accidentals: owners.map((ownerNoteId, i) => ({
        id: `sign-${i}`,
        kind: i % 2 === 0 ? 'flat' : 'natural',
        ownerNoteId,
      })),
      syllables: ['Be', 'á', 'tus', 'qui', 'ti', 'met'].map((text, i) => ({
        id: `text-${i}`,
        text,
        startsAtNeumeId: groups[i].id,
        boundaryBefore: [0, 3, 4].includes(i) ? 'word' : 'continuation',
      })),
    }),
  );
  await expect(page.locator('[data-accidental-id]')).toHaveCount(6);
  for (const id of ['torculus', 'porrectus', 'pes', 'clivis'])
    await expect(
      page.locator(`[data-neume-id="${id}"] [data-accidental-id]`),
    ).toHaveCount(1);
  // The written natural's own note shows it in the native properties.
  await selectNote(page, 'natural-note');
  await expect(noteDetails(page)).toContainText(
    'Effective B-natural (written)',
  );
  await expect(property(page, 'Written accidental')).toHaveValue('natural');
});

test('on Beata gens the anchored flat opens its own properties and an Escape-cancelled targeting returns focus to it unchanged', async ({
  page,
}) => {
  const source = await readFile(
    new URL(
      '../../docs/verification/b-accidentals/beata-editor.chant.json',
      import.meta.url,
    ),
    'utf8',
  );
  await hydrate(page, JSON.parse(source) as { document: { title: string } });
  const before = await cachedText(page);
  await selectGlyph(page, 'historical-flat');
  await page.keyboard.press('Tab');
  await expect(property(page, 'Accidental kind')).toBeFocused();
  await expect(accidentalPanel(page)).toContainText('Above earlier note');
  await accidentalPanel(page)
    .getByRole('button', { name: 'Place above earlier note' })
    .click();
  await expect(
    page.getByRole('listbox', { name: 'Earlier note' }).getByRole('option'),
  ).not.toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('group', { name: 'Choose accidental placement' }),
  ).toHaveCount(0);
  expect(await cachedText(page)).toBe(before);
  await expect(glyph(page, 'historical-flat')).toBeFocused();
});
