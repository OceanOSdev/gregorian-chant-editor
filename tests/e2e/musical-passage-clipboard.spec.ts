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
  rangeStatus,
  savedChant,
  withoutIds,
  type SavedChant,
} from './helpers/passage.ts';
import {
  answerNextConfirm,
  cachedText,
  documentAction,
  importThroughFileInput,
  titleButton,
  titleInput,
} from './helpers/preview-document.ts';

// Copy and Paste of musical passages with native keys and the action
// buttons. Contract: docs/editor-interactions.md, "Musical passage
// clipboard"; command boundary: docs/commands-and-history.md. This is the
// editor's own in-app clipboard: it never reads or writes the operating
// system clipboard, and native text targets keep the browser's clipboard.
// Pure copy/paste validation: musical-passage-clipboard.test.ts; session
// atomicity, guards and the shortcut predicate: passage-clipboard.test.ts
// and editor-shortcuts.test.ts.
test.use({ baseURL: devOrigin });

const copyButton = (page: Page) =>
  page.getByRole('button', { name: 'Copy selected music' });
const pasteButton = (page: Page) =>
  page.getByRole('button', { name: /^Paste / });
const undo = (page: Page) =>
  page.getByRole('button', { name: 'Undo last edit' });
const redo = (page: Page) =>
  page.getByRole('button', { name: 'Redo last undone edit' });
const feedback = (page: Page) => page.locator('#clipboard-feedback');
const pasteLabel = (count: number) =>
  `Paste ${count} copied neume${count === 1 ? '' : 's'}`;

const copyKey = (page: Page) => page.keyboard.press('Control+c');
const pasteKey = (page: Page) => page.keyboard.press('Control+v');

async function chant(page: Page): Promise<SavedChant> {
  const saved = await savedChant(page);
  if (!saved) throw Error('Nothing saved');
  return saved;
}
const neumeCount = async (page: Page) =>
  (await savedChant(page))?.neumes.length ?? 0;

// Observation seam: records, at the window after every editor listener,
// whether each keydown had its browser default prevented. The page offers
// no other way to tell a claimed shortcut from native text handling.
async function watchKeys(page: Page) {
  await page.evaluate(() => {
    const target = window as typeof window & {
      keyLog?: { key: string; prevented: boolean; repeat: boolean }[];
    };
    if (!target.keyLog)
      window.addEventListener('keydown', (event) =>
        target.keyLog?.push({
          key: event.key,
          prevented: event.defaultPrevented,
          repeat: event.repeat,
        }),
      );
    target.keyLog = [];
  });
}
const keyLog = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as typeof window & {
          keyLog?: { key: string; prevented: boolean; repeat: boolean }[];
        }
      ).keyLog ?? [],
  );
const lastKey = async (page: Page) => (await keyLog(page)).at(-1);

// The failure line is rendered for sighted users: inside the window,
// unclipped, opaque and topmost at its centre. It is not itself a live
// region (the editor announcer speaks the same text once).
async function expectVisibleFeedback(page: Page, text: RegExp) {
  await expect(feedback(page)).toHaveText(text);
  await expect(feedback(page)).toBeInViewport({ ratio: 1 });
  expect(
    await feedback(page).evaluate((element) => {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const top = document.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      return {
        sized: box.width > 20 && box.height > 8,
        painted:
          style.visibility === 'visible' &&
          style.clipPath === 'none' &&
          Number(style.opacity) > 0.9,
        topmost: top !== null && element.contains(top),
        live: element.closest('[aria-live]') !== null,
      };
    }),
  ).toEqual({ sized: true, painted: true, topmost: true, live: false });
  await expect(announcement(page)).toHaveText(text);
}

// A plain click on empty score surface (left margin, just above the score's
// lower edge), which clears selection in Select mode.
async function clickScoreBackground(page: Page) {
  const point = await page.evaluate(() => {
    const score =
      document.querySelector('svg.score') ?? document.querySelector('.score');
    const frame = document.querySelector('.score-viewport');
    if (!score || !frame) throw Error('No score');
    score.scrollIntoView({ block: 'center' });
    frame.scrollLeft = 0;
    const box = score.getBoundingClientRect();
    const view = frame.getBoundingClientRect();
    return {
      x: Math.max(box.left, view.left) + 4,
      y: Math.min(box.bottom, window.innerHeight) - 4,
    };
  });
  await page.mouse.click(point.x, point.y);
}

// 28 lyric-bearing Clivis/Podatus/Torculus/Punctum neumes over several
// systems, with a mora on n2's last note, an episema on n1's first and a
// Minima before n4. Note IDs are n<i>-<j>.
const kinds: [string, number[]][] = [
  ['clivis', [6, 4]],
  ['podatus', [2, 4]],
  ['torculus', [2, 5, 3]],
  ['punctum', [5]],
];
const neumes = Array.from({ length: 28 }, (_, i) => {
  const [kind, positions] = kinds[i % kinds.length];
  return {
    id: `n${i}`,
    kind,
    notes: positions.map((staffPosition, j) => ({
      id: `n${i}-${j}`,
      staffPosition,
      ...(i === 2 && j === 2 ? { mora: 1 } : {}),
      ...(i === 1 && j === 0 ? { episema: true } : {}),
    })),
  };
});
const structural = {
  title: 'Clipboard driver',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  divisions: [{ id: 'bar', kind: 'minima', beforeNeumeId: 'n4' }],
  clefChanges: [],
  syllables: neumes.map((n, i) => ({
    id: `s${i}`,
    text: ['lau', 'da', 'te', 'Do'][i % 4] + 'mi',
    startsAtNeumeId: n.id,
    boundaryBefore: i % 4 ? 'continuation' : 'word',
  })),
  neumes,
};
const sourceIds = new Set(
  neumes.flatMap((n) => [n.id, ...n.notes.map((x) => x.id)]),
);

async function mount(page: Page, document: unknown, width = 1440) {
  await page.setViewportSize({ width, height: 1100 });
  await openDevFixture(page);
  await mountDocument(page, document);
  await watchKeys(page);
}

// Keyboard passage n1..n3, entirely before the Minima at n4, copied by key.
async function copyN1ToN3(page: Page) {
  await note(page, 'n1-0').focus();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await expectRange(page, 3);
  await copyKey(page);
  await expect(announcement(page)).toHaveText('Copied 3 neumes.');
}

for (const width of [1440, 390]) {
  test(
    `copy rejects a partial neume; keyboard paste after a note repeats with fresh IDs, ignores key repeat and undoes exactly, at ${width}px`,
    // Hosted CI smoke: the representative clipboard workflow at 1440px.
    { tag: width === 1440 ? ['@smoke'] : [] },
    async ({ page }) => {
      await mount(page, structural, width);
      expect(
        await page
          .locator('[data-system-index]')
          .evaluateAll(
            (systems) =>
              new Set(systems.map((s) => s.getAttribute('data-system-index')))
                .size,
          ),
      ).toBeGreaterThan(1);
      await expect(pasteButton(page)).toHaveAccessibleName(
        'Paste (clipboard empty)',
      );
      await expect(pasteButton(page)).toBeDisabled();
      await expect(copyButton(page)).toBeDisabled();

      // A note selection cannot copy part of a neume: claimed, explained,
      // and the clipboard stays empty.
      await clickNote(page, 'n1-0');
      await copyKey(page);
      expect(await lastKey(page)).toMatchObject({ key: 'c', prevented: true });
      await expectVisibleFeedback(page, /^Nothing copied/);
      await expect(pasteButton(page)).toBeDisabled();

      await copyN1ToN3(page);
      await expect(feedback(page)).toHaveCount(0);
      expect(await cachedText(page), 'copy saved the document').toBeNull();
      await expect(pasteButton(page)).toBeEnabled();
      await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(3));

      // Ctrl+V after a selected note pastes after its neume (n5).
      await clickNote(page, 'n5-0');
      await pasteKey(page);
      expect(await lastKey(page)).toMatchObject({ key: 'v', prevented: true });
      await expect.poll(() => neumeCount(page)).toBe(31);
      let doc = await chant(page);
      let ids = doc.neumes.map((n) => n.id);
      expect(ids.slice(0, 6)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5']);
      expect(ids[9]).toBe('n6');
      expect(doc.neumes.slice(6, 9).map(withoutIds)).toEqual(
        neumes.slice(1, 4).map(withoutIds),
      );
      for (const pasted of doc.neumes.slice(6, 9))
        for (const id of [pasted.id, ...pasted.notes.map((n) => n.id)])
          expect(sourceIds.has(id), `reused ID ${id}`).toBe(false);
      expect(doc.syllables).toEqual(structural.syllables);
      await expect(announcement(page)).toHaveText('Pasted 3 neumes.');
      await expectRange(page, 3);
      await expectFocusedNoteVisible(page, doc.neumes[8].notes[0].id);

      // A held Ctrl+V pastes once after the new passage; its repeated keydown
      // is claimed but never pastes again.
      await page.keyboard.down('Control');
      await page.keyboard.down('v');
      await expect.poll(() => neumeCount(page)).toBe(34);
      await page.keyboard.down('v');
      await page.keyboard.up('v');
      await page.keyboard.up('Control');
      expect(await lastKey(page)).toEqual({
        key: 'v',
        prevented: true,
        repeat: true,
      });
      doc = await chant(page);
      ids = doc.neumes.map((n) => n.id);
      expect(ids).toHaveLength(34);
      expect(ids[12]).toBe('n6');
      expect(new Set(ids).size).toBe(34);
      await expectFocusedNoteVisible(page, doc.neumes[11].notes[0].id);
      const afterTwo = await cachedText(page);

      // Undo by key and by button removes whole insertions and the range;
      // Redo restores the exact bytes without resurrecting selection.
      await page.keyboard.press('Control+z');
      await expect.poll(() => neumeCount(page)).toBe(31);
      await expect(rangeStatus(page)).toHaveCount(0);
      await undo(page).click();
      await expect
        .poll(async () => (await chant(page)).neumes.map((n) => n.id))
        .toEqual(neumes.map((n) => n.id));
      await redo(page).click();
      await redo(page).click();
      await expect.poll(() => cachedText(page)).toBe(afterTwo);
      await expect(rangeStatus(page)).toHaveCount(0);
      await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(3));
    },
  );

  test(`with no selection, Ctrl+V and the Paste button append at the end with visible focus, at ${width}px`, async ({
    page,
  }) => {
    await mount(page, structural, width);
    await copyN1ToN3(page);

    // After a score-background click nothing is selected. Chromium focuses
    // <body>; Firefox keeps focus on the previously focused note, so focus
    // is released explicitly to cover "nothing focused" in both.
    await clickScoreBackground(page);
    await expect(rangeStatus(page)).toHaveCount(0);
    await page.evaluate(() =>
      (document.activeElement as HTMLElement | null)?.blur(),
    );
    expect(
      await page.evaluate(() => document.activeElement === document.body),
    ).toBe(true);
    await pasteKey(page);
    expect(await lastKey(page)).toMatchObject({ key: 'v', prevented: true });
    await expect.poll(() => neumeCount(page)).toBe(31);
    let doc = await chant(page);
    expect(doc.neumes.at(-4)?.id).toBe('n27');
    await expectFocusedNoteVisible(page, doc.neumes.at(-1)?.notes[0].id);

    // Escape clears the pasted passage; focus stays on a note; Ctrl+V
    // appends again.
    await page.keyboard.press('Escape');
    await expect(rangeStatus(page)).toHaveCount(0);
    await pasteKey(page);
    await expect.poll(() => neumeCount(page)).toBe(34);
    expect((await chant(page)).neumes.at(-7)?.id).toBe('n27');

    // The button path with no selection also appends at the true end.
    await page.keyboard.press('Escape');
    await pasteButton(page).click();
    await expect.poll(() => neumeCount(page)).toBe(37);
    doc = await chant(page);
    expect(doc.neumes.at(-10)?.id).toBe('n27');
    await expectFocusedNoteVisible(page, doc.neumes.at(-1)?.notes[0].id);
  });
}

test('button Copy and Paste after a whole neume, and a non-musical selection that cannot paste', async ({
  page,
}) => {
  await mount(page, structural);
  await note(page, 'n0-0').focus();
  await page.keyboard.press('Shift+Enter');
  await copyButton(page).click();
  await expect(announcement(page)).toHaveText('Copied 1 neume.');
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));

  // A selected division is not a paste destination: Paste is disabled and
  // Ctrl+V is explained without any change.
  const division = page.locator('[data-division-id="bar"]');
  await division.focus();
  await page.keyboard.press('Enter');
  await expect(division).toHaveAttribute('aria-pressed', 'true');
  await expect(pasteButton(page)).toBeDisabled();
  await pasteKey(page);
  await expectVisibleFeedback(page, /^Cannot paste here\./);
  expect(await cachedText(page)).toBeNull();
  await expect(undo(page)).toBeDisabled();

  // Pasting after a whole neume (n2) selects the single pasted neume.
  await page.keyboard.press('Escape');
  await note(page, 'n2-0').focus();
  await page.keyboard.press('Shift+Enter');
  await expect(feedback(page)).toHaveCount(0);
  await pasteButton(page).click();
  await expect.poll(() => neumeCount(page)).toBe(29);
  const doc = await chant(page);
  expect(doc.neumes[3].id).not.toBe('n3');
  expect(withoutIds(doc.neumes[3])).toEqual(withoutIds(neumes[0]));
  expect(doc.neumes[4].id).toBe('n3');
  await expect(page.locator('.score__neume-selection')).toHaveCount(1);
  await expectFocusedNoteVisible(page, doc.neumes[3].notes[0].id);
});

test('pasting under a different clef keeps the melody: degrees, not staff positions', async ({
  page,
}) => {
  // C3 until n3, then C4: do moves from position 4 to 6, so the same
  // degrees sit two positions higher.
  await mount(page, {
    title: 'Clipboard clefs',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    divisions: [],
    syllables: [],
    accidentals: [],
    clefChanges: [
      {
        id: 'c4',
        clef: { type: 'c', staffLine: 4 },
        beforeNeumeId: 'n3',
        beforeDivisionId: null,
      },
    ],
    neumes: [
      ['podatus', [2, 4]],
      ['clivis', [5, 3]],
      ['punctum', [4]],
      ['punctum', [6]],
      ['punctum', [6]],
    ].map(([kind, positions], i) => ({
      id: `n${i}`,
      kind,
      notes: (positions as number[]).map((staffPosition, j) => ({
        id: `n${i}-${j}`,
        staffPosition,
      })),
    })),
  });
  await note(page, 'n0-0').focus();
  await page.keyboard.press('Shift+Enter');
  await page.keyboard.press('Shift+ArrowRight');
  await expectRange(page, 2);
  await copyKey(page);
  await clickNote(page, 'n3-0');
  await pasteKey(page);
  await expect.poll(() => neumeCount(page)).toBe(7);
  const doc = await chant(page);
  expect(doc.neumes.slice(4, 6).map(withoutIds)).toEqual([
    { kind: 'podatus', notes: [{ staffPosition: 4 }, { staffPosition: 6 }] },
    { kind: 'clivis', notes: [{ staffPosition: 7 }, { staffPosition: 5 }] },
  ]);
});

test('native text targets keep the browser clipboard; the musical clipboard is unchanged', async ({
  page,
}) => {
  await mount(page, structural);
  await note(page, 'n0-0').focus();
  await page.keyboard.press('Shift+Enter');
  await copyKey(page);
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));
  const before = await announcement(page).textContent();

  // Title input: Ctrl+A/C/V are native text editing, never musical copy.
  await titleButton(page).click();
  await expect(titleInput(page)).toBeFocused();
  for (const key of ['Control+a', 'Control+c']) {
    await page.keyboard.press(key);
    expect(await lastKey(page), key).toMatchObject({ prevented: false });
  }
  await page.keyboard.press('End');
  await page.keyboard.press('Control+v');
  expect(await lastKey(page)).toMatchObject({ key: 'v', prevented: false });
  // The browser's own clipboard round-trips the text (not the music).
  await expect(titleInput(page)).toHaveValue(
    'Clipboard driverClipboard driver',
  );
  await expect(announcement(page)).toHaveText(before ?? '');
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));
  await page.keyboard.press('Escape');
  await expect(titleInput(page)).toHaveCount(0);

  // Lyric input: the same native behaviour inside an open lyric draft,
  // opened by Enter on an engraved syllable.
  await page.keyboard.press('Escape');
  await page.locator('.score__lyric[data-syllable-id="s2"]').focus();
  await page.keyboard.press('Enter');
  const lyric = page.getByRole('textbox', { name: /syllable/i });
  await expect(lyric).toBeFocused();
  const drafting = await announcement(page).textContent();
  for (const key of ['Control+a', 'Control+c', 'Control+v']) {
    await page.keyboard.press(key);
    expect(await lastKey(page), key).toMatchObject({ prevented: false });
  }
  await expect(announcement(page)).toHaveText(drafting ?? '');
  await page.keyboard.press('Escape');
  await expect(lyric).toHaveCount(0);
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));

  // A real document text selection keeps native copy, even with a focused
  // note in the editor. Selecting the text is controlled setup.
  await note(page, 'n2-0').focus();
  await page.evaluate(() => {
    const paragraph = document.querySelector('.chant-editor p');
    if (paragraph) window.getSelection()?.selectAllChildren(paragraph);
  });
  await copyKey(page);
  expect(await lastKey(page)).toMatchObject({ key: 'c', prevented: false });
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));
  expect(await cachedText(page)).toBeNull();
});

test('an accidental conflict rejects the paste with a visible reason and changes no bytes, history or selection', async ({
  page,
}) => {
  // C3: position 3 is B. p3 owns a flat; p1 is an unsigned B-natural.
  await mount(page, {
    title: 'Clipboard conflict',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    divisions: [],
    clefChanges: [],
    syllables: [],
    accidentals: [{ id: 'flat', kind: 'flat', ownerNoteId: 'p3-0' }],
    neumes: [4, 3, 5, 3].map((staffPosition, i) => ({
      id: `p${i}`,
      kind: 'punctum',
      notes: [{ id: `p${i}-0`, staffPosition }],
    })),
  });
  await note(page, 'p3-0').focus();
  await page.keyboard.press('Shift+Enter');
  await copyKey(page);
  await expect(announcement(page)).toHaveText('Copied 1 neume.');
  // Compatible: appended at the end, the pasted B carries its own flat.
  await page.keyboard.press('Escape');
  await pasteButton(page).click();
  await expect
    .poll(async () => (await savedChant(page))?.accidentals.length)
    .toBe(2);
  const good = await cachedText(page);

  // Conflict: after p0 the copied flat would alter the existing p1.
  await clickNote(page, 'p0-0');
  await expect(undo(page)).toBeEnabled();
  await expect(redo(page)).toBeDisabled();
  await pasteKey(page);
  const conflict =
    /^Cannot paste: the copied music would change existing note 1 after the insertion point from B-natural to B-flat\.$/;
  await expectVisibleFeedback(page, conflict);
  await expect(pasteButton(page)).toHaveAccessibleDescription(conflict);
  await expectFocusedNoteVisible(page, 'p0-0');
  expect(await cachedText(page)).toBe(good);
  await expect(undo(page)).toBeEnabled();
  await expect(redo(page)).toBeDisabled();
  await expect(note(page, 'p0-0')).toHaveAttribute('aria-pressed', 'true');
  await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));

  // One paste, one Undo; the explanation clears with the document change.
  await page.keyboard.press('Control+z');
  await expect.poll(() => neumeCount(page)).toBe(4);
  await expect(feedback(page)).toHaveCount(0);
  await expect(pasteButton(page)).not.toHaveAccessibleDescription(conflict);
});

test.describe('bundled Kyrie XI', () => {
  test('an eleison passage with an internal flat anchor duplicates after the Christe, repeats and undoes exactly; the clipboard survives New and example loading', async ({
    page,
  }) => {
    const kyrie = await loadKyrieXI(page);
    const k = kyrie.neumes.map((n) => n.id);
    await watchKeys(page);

    // Neumes 3–8, the first "e-le-i-son", whose flat is anchored above the
    // copied Scandicus.
    await note(page, kyrie.neumes[3].notes[0].id).focus();
    await page.keyboard.press('Shift+Enter');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowRight');
    await expectRange(page, 6);
    await copyKey(page);
    await expect(announcement(page)).toHaveText('Copied 6 neumes.');

    // After the Christe "son." (neume 18), before the following division.
    await clickNote(page, kyrie.neumes[18].notes[0].id);
    await pasteKey(page);
    await expect.poll(() => neumeCount(page)).toBe(46);
    let pasted = await chant(page);
    expect(pasted.neumes.slice(0, 19).map((n) => n.id)).toEqual(k.slice(0, 19));
    expect(pasted.neumes[25].id).toBe(k[19]);
    expect(pasted.neumes.slice(19, 25).map(withoutIds)).toEqual(
      kyrie.neumes.slice(3, 9).map(withoutIds),
    );
    const pastedNotes = new Set(
      pasted.neumes.slice(19, 25).flatMap((n) => n.notes.map((x) => x.id)),
    );
    const signs = pasted.accidentals.filter((a) =>
      pastedNotes.has(a.ownerNoteId),
    );
    expect(signs).toHaveLength(1);
    expect(signs[0].placement?.noteId).toBe(pasted.neumes[19].notes[0].id);
    expect(kyrie.accidentals.some((a) => a.id === signs[0].id)).toBe(false);
    expect(pasted.syllables).toEqual(kyrie.syllables);
    expect(pasted.divisions.map((d) => d.id)).toEqual(
      kyrie.divisions.map((d) => d.id),
    );
    await expectRange(page, 6);
    await expectFocusedNoteVisible(page, pasted.neumes[24].notes[0].id);

    await pasteKey(page);
    await expect.poll(() => neumeCount(page)).toBe(52);
    pasted = await chant(page);
    expect(pasted.neumes[31].id).toBe(k[19]);
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await expect.poll(() => savedChant(page)).toEqual(kyrie);

    // New keeps the clipboard (it is never saved). Focus stays on New,
    // outside the score, and Ctrl+V pastes into the blank chant.
    await answerNextConfirm(page, true, () =>
      documentAction(page, 'New').click(),
    );
    await expect.poll(() => neumeCount(page)).toBe(0);
    await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(6));
    expect(await cachedText(page)).not.toContain('clipboard');
    await expect(documentAction(page, 'New')).toBeFocused();
    await pasteKey(page);
    await expect.poll(() => neumeCount(page)).toBe(6);
    expect((await chant(page)).accidentals).toHaveLength(1);

    // Loading an example replaces the document, not the clipboard.
    await loadKyrieXI(page);
    await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(6));

    // Narrow long score: the pasted passage's final note stays visible.
    await page.setViewportSize({ width: 390, height: 1100 });
    await clickNote(page, kyrie.neumes[38].notes[0].id);
    await pasteKey(page);
    await expect.poll(() => neumeCount(page)).toBe(46);
    await expectFocusedNoteVisible(page);
  });

  test('the clipboard survives Import but not a page refresh', async ({
    page,
  }) => {
    const kyrie = await loadKyrieXI(page);
    await note(page, kyrie.neumes[0].notes[0].id).focus();
    await page.keyboard.press('Shift+Enter');
    await copyButton(page).click();
    await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));

    const file = JSON.stringify({
      format: 'gregorian-chant-editor',
      version: 10,
      document: { ...kyrie, title: 'Imported' },
    });
    await answerNextConfirm(page, true, () =>
      importThroughFileInput(page, file),
    );
    await expect
      .poll(async () => (await savedChant(page)) as unknown)
      .toMatchObject({ title: 'Imported' });
    await expect(pasteButton(page)).toHaveAccessibleName(pasteLabel(1));

    await page.reload();
    await expect(pasteButton(page)).toHaveAccessibleName(
      'Paste (clipboard empty)',
    );
    await expect(pasteButton(page)).toBeDisabled();
  });
});
