import { expect, test, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import {
  caret,
  clickLyric,
  clickNoteTarget,
  continuation,
  engravedLyrics,
  expectCaretAtEnd,
  expectInputContained,
  keyboardTarget,
  lyric,
  lyricActions,
  lyricInput,
  lyricsButton,
  mountLyrics,
  panelButton,
  renderedNeumeIds,
  scoreNote,
  selectedLyricIds,
  tabTo,
  tabToFirstLyric,
  word,
} from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import {
  clickNote,
  noteProperties,
  savedDocument,
  type SavedDocument,
} from './helpers/palette.ts';
import {
  redo,
  titleButton,
  titleInput,
  undo,
} from './helpers/preview-document.ts';
import { pageIsContained } from './helpers/score.ts';

// Continuous lyric entry, focus versus selection, keyboard command scope and
// anchored deletion on the development fixture, in Chromium and Firefox
// (M2.9; replaces docs/verification/continuous-lyrics/browser-check.mjs).
// Contracts: docs/editor-interactions.md, "Continuous lyric entry", "Focus
// and selection feedback", "Keyboard command scope" and "Movement and
// deletion"; history: docs/commands-and-history.md, "Continuous-entry
// transactions". Pure transitions: syllable-workflow.test.ts,
// lyric-entry-keyboard.test.ts and lyric-anchors.test.ts.
test.use({ baseURL: devOrigin });

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

const neumeIds = (count: number) =>
  Array.from({ length: count }, (_, i) => `n${i}`);
const wordBoundary = (page: Page) =>
  page.getByRole('combobox', { name: 'Word boundary' });
const targetNeume = (page: Page) =>
  lyricInput(page).getAttribute('data-target-neume-id');

test.describe('sequential entry', () => {
  test(
    'L on a focused note starts entry; minus, underscore and Space advance; occupied anchors pause; Greek text, click commit, Tab and invalid navigation',
    // Hosted CI smoke: the representative lyric-entry workflow at 1440px
    // (docs/testing.md).
    { tag: '@smoke' },
    async ({ page }) => {
      await mountLyrics(page, 14, [word('existing', 'old', 'n4')]);
      await clickNote(page, 'note0');
      await expect(scoreNote(page, 'note0')).toBeFocused();
      await page.keyboard.press('l');
      await expect(lyricInput(page)).toHaveValue('');
      await expect(lyricInput(page)).toBeFocused();
      await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'true');

      // Minus commits Al and continues; underscore on the empty draft skips n1;
      // Space commits le and starts a word; minus at the occupied n4 pauses.
      await page.keyboard.type('Al');
      await page.keyboard.press('-');
      await expect.poll(() => targetNeume(page)).toBe('n1');
      await page.keyboard.press('_');
      await expect.poll(() => targetNeume(page)).toBe('n2');
      await page.keyboard.type('le');
      await page.keyboard.press(' ');
      await expect.poll(() => targetNeume(page)).toBe('n3');
      await page.keyboard.type('lu');
      await page.keyboard.press('-');
      await expect(
        lyricInput(page),
        'n4 is occupied: entry pauses',
      ).toHaveCount(0);
      await expect(engravedLyrics(page)).toHaveText(['Al', 'le', 'lu', 'old']);
      await expect(lyricActions(page)).toContainText('Already anchored: old');

      // Typing never replaces paused lyrics.
      await page.keyboard.press('x');
      await expect(engravedLyrics(page)).toHaveText(['Al', 'le', 'lu', 'old']);
      // Underscore at the occupied target skips it; insertion starts a word.
      await page.keyboard.press('_');
      await expect(lyricInput(page)).toHaveValue('');
      await expect.poll(() => targetNeume(page)).toBe('n5');
      await expect(wordBoundary(page)).toHaveValue('word');

      // Greek text is ordinary syllable text; clicking another neume commits it
      // without leaving Lyrics mode.
      await page.keyboard.type('Κύ');
      await expect(lyricInput(page)).toHaveValue('Κύ');
      await clickNoteTarget(page, 'note7');
      await expect(engravedLyrics(page)).toHaveText([
        'Al',
        'le',
        'lu',
        'old',
        'Κύ',
      ]);
      await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => targetNeume(page)).toBe('n7');

      // Native Tab leaves the input with its draft retained; Lyrics resumes it.
      await lyricInput(page).click();
      await page.keyboard.type('draft');
      await page.keyboard.press('Tab');
      await expect(lyricInput(page)).toHaveValue('draft');
      await expect(lyricInput(page)).not.toBeFocused();
      await lyricsButton(page).click();
      await expect(lyricInput(page)).toBeFocused();
      await expect(lyricInput(page)).toHaveValue('draft');

      // Nonempty invalid text blocks score navigation without trapping focus.
      // Text containing a space cannot be typed (Space is the word delimiter)
      // or pasted; insertText delivers it as IME or autocorrect text would.
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.insertText('two words');
      await clickNoteTarget(page, 'note8');
      await expect(lyricInput(page)).toHaveValue('two words');
      await expect.poll(() => targetNeume(page)).toBe('n7');
      await expect(lyricInput(page)).toBeFocused();

      // Escape cancels the draft and exits; earlier commits remain.
      await page.keyboard.press('Escape');
      await expect(lyricInput(page)).toHaveCount(0);
      await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'false');
      await expect(engravedLyrics(page)).toHaveText([
        'Al',
        'le',
        'lu',
        'old',
        'Κύ',
      ]);
      const saved = await savedDocument(page);
      expect(
        saved.syllables.map((s) => [s.text, s.startsAtNeumeId]),
        'exact anchors',
      ).toEqual([
        ['Al', 'n0'],
        ['le', 'n2'],
        ['lu', 'n3'],
        ['old', 'n4'],
        ['Κύ', 'n5'],
      ]);
      expect(saved.neumes.map((n) => n.id)).toEqual(neumeIds(14));
    },
  );

  test('Enter edits a selected lyric with a normal caret; deliberate replacement; the committed syllable stays selected; minus pauses at an occupied anchor', async ({
    page,
  }) => {
    await mountLyrics(page, 14, [
      word('existing', 'old', 'n4'),
      word('next', 'Κύ', 'n5'),
    ]);
    await clickLyric(page, 'existing');
    await expect(lyric(page, 'existing')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(lyricInput(page), 'a click selects, not edits').toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(lyricInput(page)).toHaveValue('old');
    await expectCaretAtEnd(lyricInput(page));
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('ri');
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveText(['ri', 'Κύ']);
    // After Enter the committed syllable is selected and focused.
    await expect(lyric(page, 'existing')).toBeFocused();
    await expect(lyric(page, 'existing')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Typing on the selected syllable starts replacement, not appending.
    await page.keyboard.type('san');
    await expect(lyricInput(page)).toHaveValue('san');
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveText(['san', 'Κύ']);
    // Minus continues the selected word; n5 is occupied, so entry pauses.
    await page.keyboard.press('-');
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(lyricActions(page)).toContainText('Already anchored: Κύ');
    await panelButton(page, 'Done').click();
    await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(engravedLyrics(page)).toHaveText(['san', 'Κύ']);
  });

  test('replacement typing keeps its first character even when it equals the old text', async ({
    page,
  }) => {
    await mountLyrics(page, 2, [word('single', 's', 'n0')]);
    await clickLyric(page, 'single');
    await page.keyboard.type('san');
    await expect(lyricInput(page)).toHaveValue('san');
    await expectCaretAtEnd(lyricInput(page));
  });

  test('Ctrl/Cmd+Z inside the lyric input stays native: no semantic history prompt or Undo', async ({
    page,
  }) => {
    await mountLyrics(page, 4, []);
    await clickNote(page, 'note0');
    await lyricsButton(page).click();
    await page.keyboard.type('Ky');
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveText(['Ky']);
    await expect(undo(page)).toBeEnabled();
    // A dirty draft on the next neume: semantic Undo would ask to resolve it.
    await clickNoteTarget(page, 'note1');
    await lyricInput(page).click();
    await page.keyboard.type('ri');
    await page.keyboard.press('ControlOrMeta+z');
    await expect(
      page.getByRole('dialog', { name: 'Resolve lyric draft before history' }),
    ).toHaveCount(0);
    await expect(lyricInput(page)).toBeFocused();
    await expect(engravedLyrics(page)).toHaveText(['Ky']);
    await expect(undo(page)).toBeEnabled();
  });

  test('end-of-music entry resumes after contextual insertion; a dirty draft resolves Undo through Cancel, Discard and Save', async ({
    page,
  }) => {
    await mountLyrics(page, 1, []);
    await clickNote(page, 'note0');
    await lyricsButton(page).click();
    await expect(lyricInput(page)).toBeFocused();
    await page.keyboard.type('Al');
    await page.keyboard.press('-');
    await expect(lyricActions(page)).toContainText('End of music');
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'true');

    await panelButton(page, 'Insert Punctum').click();
    await expect(lyricInput(page)).toHaveValue('');
    await expect(lyricInput(page)).toBeFocused();
    await expect(wordBoundary(page)).toHaveValue('continuation');
    await page.keyboard.type('le');
    await page.keyboard.press('Tab');

    const choice = page.getByRole('dialog', {
      name: 'Resolve lyric draft before history',
    });
    await undo(page).click();
    await expect(choice).toBeVisible();
    await choice.getByRole('button', { name: 'Cancel history' }).click();
    await expect(choice).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('le');
    await expect(engravedLyrics(page)).toHaveText(['Al']);

    // Escape dismisses the prompt without losing text.
    await undo(page).click();
    await expect(choice).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(choice).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('le');

    // Save commits le, then Undo removes it; Redo restores it.
    await undo(page).click();
    await choice.getByRole('button', { name: 'Save draft' }).click();
    await expect(engravedLyrics(page)).toHaveText(['Al']);
    await redo(page).click();
    await expect(engravedLyrics(page)).toHaveText(['Al', 'le']);
    const engravedIds = (await savedDocument(page)).syllables.map((s) => s.id);

    // Discard drops a dirty edit of Al, then Undo removes le.
    await page.keyboard.press('Escape');
    await clickLyric(page, engravedIds[0]);
    await page.keyboard.press('Enter');
    await expect(lyricInput(page)).toHaveValue('Al');
    await page.keyboard.type('xx');
    await undo(page).click();
    await choice.getByRole('button', { name: 'Discard draft' }).click();
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(engravedLyrics(page)).toHaveText(['Al']);
  });
});

test.describe('input guards and recovery', () => {
  // Handler guard only, in both browsers: dispatched keydowns marked
  // isComposing must not commit or advance. This does not establish real IME
  // behaviour; see the Chromium IME test below.
  test('Enter and underscore marked isComposing neither commit nor advance (synthetic guard check)', async ({
    page,
  }) => {
    await mountLyrics(page, 14, []);
    await clickNote(page, 'note10');
    await lyricsButton(page).click();
    await page.keyboard.type('Κύ');
    for (const key of ['Enter', '_'])
      await lyricInput(page).dispatchEvent('keydown', {
        key,
        isComposing: true,
        bubbles: true,
        cancelable: true,
      });
    await expect(engravedLyrics(page)).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('Κύ');
    await expect.poll(() => targetNeume(page)).toBe('n10');
  });

  // Genuine composition through Chromium's input-method pipeline (CDP
  // Input.imeSetComposition), as in document-title.spec.ts. Playwright offers
  // no composition API for Firefox.
  test('Chromium IME: Enter while composing neither commits nor advances; Enter after composition saves', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'CDP input-method composition is Chromium-only; see the synthetic guard test.',
    );
    await mountLyrics(page, 4, []);
    await clickNote(page, 'note1');
    await lyricsButton(page).click();
    await expect(lyricInput(page)).toBeFocused();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.imeSetComposition', {
      text: 'Κύ',
      selectionStart: 2,
      selectionEnd: 2,
    });
    await expect(lyricInput(page)).toHaveValue('Κύ');
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('Κύ');
    await cdp.send('Input.insertText', { text: 'Κύ' });
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveText(['Κύ']);
    expect((await savedDocument(page)).syllables).toMatchObject([
      { text: 'Κύ', startsAtNeumeId: 'n1' },
    ]);
  });

  test('a native paste of two words is rejected, one syllable is accepted; a held underscore advances once', async ({
    page,
  }) => {
    await mountLyrics(page, 14, []);
    // Put text on the browser clipboard natively, through the title input.
    const copy = async (text: string) => {
      await titleButton(page).click();
      await titleInput(page).fill(text);
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.press('ControlOrMeta+c');
      await page.keyboard.press('Escape');
      await expect(titleInput(page)).toHaveCount(0);
    };
    await copy('two words');
    await clickNote(page, 'note10');
    await lyricsButton(page).click();
    await page.keyboard.type('Κύ');
    await page.keyboard.press('ControlOrMeta+v');
    await expect(lyricInput(page)).toHaveValue('Κύ');
    await expect(page.getByText('Paste one syllable without')).toBeVisible();

    // Document controls are blocked during a draft (Stage 7A), so copy a
    // valid syllable natively from the lyric input itself.
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+c');
    await page.keyboard.press('End');
    await page.keyboard.press('ControlOrMeta+v');
    await expect(lyricInput(page)).toHaveValue('ΚύΚύ');

    // A held key: the first keydown advances, the autorepeats do not.
    await page.keyboard.down('_');
    await page.keyboard.down('_');
    await page.keyboard.down('_');
    await page.keyboard.up('_');
    await expect(engravedLyrics(page)).toHaveText(['ΚύΚύ']);
    await expect.poll(() => targetNeume(page), 'skipped n11 once').toBe('n12');
  });

  test('deleting a dirty draft’s target preserves its text for Retry at a free neume; the input keeps its DOM identity; 320px containment', async ({
    page,
  }) => {
    await mountLyrics(page, 14, []);
    await clickNote(page, 'note10');
    await lyricsButton(page).click();
    await page.keyboard.type('Κύ');
    await expect.poll(() => targetNeume(page)).toBe('n10');

    // Delete the selected target neume (focus returned to it by Shift+Tab).
    await tabTo(page, scoreNote(page, 'note10'), 'Shift+Tab');
    await expect(page.locator('[data-selected-neume-id]')).toHaveAttribute(
      'data-selected-neume-id',
      'n10',
    );
    await page.keyboard.press('Delete');
    await expect(scoreNote(page, 'note10')).toHaveCount(0);
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(lyricActions(page)).toContainText(
      'Draft target changed. Your text is preserved: Κύ',
    );
    await expect(engravedLyrics(page)).toHaveCount(0);

    await clickNoteTarget(page, 'note11');
    await panelButton(page, 'Retry at selected neume').click();
    await expect(lyricInput(page)).toHaveValue('Κύ');
    await expect.poll(() => targetNeume(page)).toBe('n11');

    // Keyboard target navigation commits the text and keeps the same input.
    const retried = await lyricInput(page).elementHandle();
    await tabTo(page, scoreNote(page, 'note0'), 'Shift+Tab');
    await page.keyboard.press('Enter');
    await expect.poll(() => targetNeume(page)).toBe('n0');
    await expect(engravedLyrics(page)).toHaveText(['Κύ']);
    expect(
      await retried?.evaluate(
        (element) => element === document.querySelector('#lyric-input'),
      ),
      'the same native input node across target changes',
    ).toBe(true);
    await expect(lyricInput(page)).toBeFocused();
    await page.keyboard.type('Al');

    await page.setViewportSize({ width: 320, height: 800 });
    await expect(lyricInput(page)).toHaveValue('Al');
    await expectInputContained(page);
    expect(
      await retried?.evaluate(
        (element) => element === document.querySelector('#lyric-input'),
      ),
      'and across reflow',
    ).toBe(true);
  });
});

test.describe('keyboard focus versus selection', () => {
  for (const key of ['Delete', 'Backspace'] as const) {
    test(`Tab reaches an engraved lyric and ${key} deletes it without selection, keeping every neume`, async ({
      page,
    }) => {
      await mountLyrics(page, 6, [word('keyboard', 'Ky', 'n2')]);
      await tabToFirstLyric(page);
      await expect(lyric(page, 'keyboard')).toBeFocused();
      await expect(lyric(page, 'keyboard')).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      await expect(lyricInput(page)).toHaveCount(0);
      await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'false');
      await page.keyboard.press(key);
      await expect(engravedLyrics(page)).toHaveCount(0);
      expect(await renderedNeumeIds(page)).toEqual(neumeIds(6));
      await expect(scoreNote(page, 'note2')).toBeFocused();
      await expect(lyricInput(page)).toHaveCount(0);
    });

    test(`${key} deletes the focused lyric, not a different selected one`, async ({
      page,
    }) => {
      await mountLyrics(page, 6, [
        word('selected', 'Ky', 'n1'),
        continuation('focused', 'ri', 'n4'),
      ]);
      await tabToFirstLyric(page);
      await page.keyboard.press(' ');
      await expect(lyric(page, 'selected')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await tabTo(page, lyric(page, 'focused'));
      await expect(lyric(page, 'focused')).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      await page.keyboard.press(key);
      await expect(engravedLyrics(page)).toHaveText(['Ky']);
      await expect(scoreNote(page, 'note4')).toBeFocused();
      await expect(lyricInput(page)).toHaveCount(0);
      expect(await renderedNeumeIds(page)).toEqual(neumeIds(6));
    });
  }

  for (const selected of [null, 'al', 'le'] as const) {
    test(`L edits the focused lyric with ${selected ?? 'no'} selection, preserving selection, history and anchors`, async ({
      page,
    }) => {
      await mountLyrics(page, 6, [
        word('al', 'Al', 'n1'),
        continuation('le', 'le', 'n4'),
      ]);
      if (selected) await clickLyric(page, selected);
      else await tabToFirstLyric(page);
      await tabTo(page, lyric(page, 'le'));
      const selection = await selectedLyricIds(page);
      expect(selection).toEqual(selected ? [selected] : []);
      await page.keyboard.press('l');
      await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'true');
      await expect(lyricInput(page)).toHaveValue('le');
      await expect(lyricInput(page)).toBeFocused();
      await expectCaretAtEnd(lyricInput(page));
      expect(await selectedLyricIds(page)).toEqual(selection);
      await expect(engravedLyrics(page)).toHaveText(['Al', 'le']);
      expect(await renderedNeumeIds(page)).toEqual(neumeIds(6));
      await expect(undo(page)).toBeDisabled();
      // Native text input continues at the caret without committing.
      await page.keyboard.press('x');
      await expect(lyricInput(page)).toHaveValue('lex');
      await expect(engravedLyrics(page)).toHaveText(['Al', 'le']);
    });
  }

  test('L on an anchored note opens its existing text with a caret; in the input, l is ordinary text', async ({
    page,
  }) => {
    await mountLyrics(page, 3, [word('existing', 'Al', 'n1')]);
    await tabTo(page, scoreNote(page, 'note1'));
    await page.keyboard.press('l');
    await expect(lyricInput(page)).toHaveValue('Al');
    await expectCaretAtEnd(lyricInput(page));
    await expect(scoreNote(page, 'note1')).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await page.keyboard.press('Escape');
    await tabTo(page, scoreNote(page, 'note2'));
    await page.keyboard.press('l');
    await expect.poll(() => targetNeume(page)).toBe('n2');
    await expect(lyricInput(page)).toHaveValue('');
    await page.keyboard.type('la');
    await expect(lyricInput(page)).toHaveValue('la');
  });

  test('minus on a selected lyric outside Lyrics starts continuation entry; an occupied next anchor pauses without replacement', async ({
    page,
  }) => {
    await mountLyrics(page, 6, [word('keyboard', 'Ky', 'n2')]);
    await tabToFirstLyric(page);
    await page.keyboard.press(' ');
    await page.keyboard.press('-');
    await expect(lyricInput(page)).toHaveValue('');
    await expect.poll(() => targetNeume(page)).toBe('n3');
    await expect(wordBoundary(page)).toHaveValue('continuation');
    await expect(engravedLyrics(page)).toHaveText(['Ky']);
    await page.keyboard.type('ri');
    await page.keyboard.press('Enter');
    await expect(engravedLyrics(page)).toHaveText(['Ky', 'ri']);

    await mountLyrics(page, 6, [
      word('keyboard', 'Ky', 'n2'),
      word('next', 'old', 'n3'),
    ]);
    await tabToFirstLyric(page);
    await page.keyboard.press(' ');
    await page.keyboard.press('-');
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(engravedLyrics(page)).toHaveText(['Ky', 'old']);
    await expect(lyricActions(page)).toContainText('Already anchored: old');
    await expect(undo(page)).toBeDisabled();
  });

  test('selection keeps the lyric ink, with a purple highlight and a separate labelled blue focus cue', async ({
    page,
  }) => {
    await mountLyrics(page, 4, [word('visual', 'Kyrie', 'n0')]);
    await tabToFirstLyric(page);
    const text = lyric(page, 'visual');
    const ink = await text.evaluate((t) => getComputedStyle(t).fill);
    await page.keyboard.press(' ');
    await expect(text).toHaveAttribute('aria-pressed', 'true');
    const style = await text.evaluate((t) => {
      const group = t.parentElement as Element;
      const control = t.closest('.score__lyric-control') as Element;
      const cue = control.querySelector('.score__lyric-focus-cue') as Element;
      const selection = group.querySelector('.score__lyric-selection');
      return {
        ink: getComputedStyle(t).fill,
        decoration: getComputedStyle(t).textDecorationLine,
        textOutline: getComputedStyle(t).outlineStyle,
        groupOutline: getComputedStyle(group).outlineStyle,
        selectionColor: selection ? getComputedStyle(selection).fill : null,
        focusColor: getComputedStyle(cue).fill,
        cueDisplay: getComputedStyle(cue).display,
        cueLabel: cue.textContent?.trim(),
        focusVisible: t.matches(':focus-visible'),
      };
    });
    expect(style).toMatchObject({
      ink,
      decoration: 'none',
      textOutline: 'none',
      groupOutline: 'none',
      cueDisplay: 'block',
      cueLabel: 'Keyboard focus',
      focusVisible: true,
    });
    expect(style.selectionColor).not.toBeNull();
    expect(style.selectionColor).not.toBe(style.focusColor);

    // Tab away: selection remains, the focus cue does not.
    await page.keyboard.press('Tab');
    await expect(page.locator('.score__lyric-group--selected')).toHaveCount(1);
    await expect(page.locator('.score__lyric-focus-cue')).toBeHidden();
  });

  for (const lyricsActive of [false, true]) {
    for (const key of ['Delete', 'Backspace'] as const) {
      test(`Tab browsing from a clicked selection names both targets; ${key} acts on focus (Lyrics ${lyricsActive ? 'active' : 'inactive'})`, async ({
        page,
      }) => {
        // At wide layouts the floating input sits at the start of the lyric
        // row and covers the first syllables, so anchor them further right.
        await mountLyrics(page, 14, [
          word('selected', 'Al', 'n8'),
          continuation('focused', 'le', 'n11'),
        ]);
        if (lyricsActive) {
          await clickNote(page, 'note0');
          await lyricsButton(page).click();
        }
        await clickLyric(page, 'selected');
        await page.keyboard.press('Tab');
        await expect(lyric(page, 'focused')).toBeFocused();
        await expect(lyric(page, 'selected')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await expect(lyric(page, 'focused')).toHaveAttribute(
          'aria-pressed',
          'false',
        );
        await expect(lyricInput(page)).toHaveCount(0);
        await expect(lyricsButton(page)).toHaveAttribute(
          'aria-pressed',
          String(lyricsActive),
        );
        await expect(undo(page)).toBeDisabled();
        await expect(keyboardTarget(page)).toContainText('Keyboard focus: le.');
        await expect(lyricActions(page)).toContainText(
          'Selection (purple cue): Al',
        );
        expect(
          await page
            .locator('.score__lyric-control:focus-within .score__lyric')
            .evaluateAll((nodes) =>
              nodes.map((n) => n.getAttribute('data-syllable-id')),
            ),
          'only the focused lyric shows the focus cue',
        ).toEqual(['focused']);

        await page.keyboard.press('Shift+Tab');
        await expect(lyric(page, 'selected')).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(lyric(page, 'focused')).toBeFocused();
        await page.keyboard.press(key);
        await expect(engravedLyrics(page)).toHaveText(['Al']);
        await expect(scoreNote(page, 'note11')).toBeFocused();
        await expect(keyboardTarget(page)).toHaveCount(0);
        expect(await renderedNeumeIds(page)).toEqual(neumeIds(14));
        await undo(page).click();
        await expect(engravedLyrics(page)).toHaveText(['Al', 'le']);
      });
    }
  }

  test('focus leaving engraved lyrics clears the focus summary; Delete selected syllable acts on the selection', async ({
    page,
  }) => {
    await mountLyrics(page, 6, [
      word('selected', 'Al', 'n1'),
      continuation('focused', 'le', 'n4'),
    ]);
    await clickLyric(page, 'selected');
    await page.keyboard.press('Tab');
    await expect(keyboardTarget(page)).toContainText('Keyboard focus: le.');
    await page.keyboard.press('Tab');
    await expect(keyboardTarget(page)).toHaveCount(0);
    await panelButton(page, 'Delete selected syllable').click();
    await expect(engravedLyrics(page)).toHaveText(['le']);
  });
});

test.describe('deletion and editing', () => {
  for (const lyricsActive of [false, true]) {
    for (const path of ['Delete', 'Backspace', 'button'] as const) {
      test(`a clicked lyric is deleted by ${path} (Lyrics ${lyricsActive ? 'active' : 'inactive'}): music kept, anchor selected and focused, held key safe, atomic Undo/Redo`, async ({
        page,
      }) => {
        await mountLyrics(page, 14, [word('deletable', 'Kyrie', 'n11')]);
        if (lyricsActive) {
          await clickNote(page, 'note0');
          await lyricsButton(page).click();
        }
        await clickLyric(page, 'deletable');
        await expect(lyricInput(page)).toHaveCount(0);
        await expect(lyric(page, 'deletable')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        await expect(lyric(page, 'deletable')).toBeFocused();
        const before = await savedDocument(page).catch(() => null);

        if (path === 'button')
          await panelButton(page, 'Delete selected syllable').click();
        // Hold the key: one keydown, then autorepeats after focus has moved
        // to the selected anchor note. Repeats must not delete music.
        else for (let i = 0; i < 3; i++) await page.keyboard.down(path);
        await expect(engravedLyrics(page)).toHaveCount(0);
        if (path !== 'button') await page.keyboard.up(path);

        await expect(lyricInput(page)).toHaveCount(0);
        expect(await renderedNeumeIds(page)).toEqual(neumeIds(14));
        await expect(scoreNote(page, 'note11')).toBeFocused();
        await expect(page.locator('[data-selected-neume-id]')).toHaveAttribute(
          'data-selected-neume-id',
          'n11',
        );
        await expect(lyricsButton(page)).toHaveAttribute(
          'aria-pressed',
          String(lyricsActive),
        );
        const after = await savedDocument(page);
        expect(after.syllables).toEqual([]);
        expect(after.neumes.map((n) => n.id)).toEqual(neumeIds(14));
        if (before) expect(after.neumes).toEqual(before.neumes);

        await undo(page).click();
        await expect(engravedLyrics(page)).toHaveText(['Kyrie']);
        expect((await savedDocument(page)).syllables).toMatchObject([
          { id: 'deletable', text: 'Kyrie', startsAtNeumeId: 'n11' },
        ]);
        await redo(page).click();
        await expect(engravedLyrics(page)).toHaveCount(0);
        await expect(redo(page)).toBeDisabled();
      });
    }
  }

  test('Enter and a real double-click open a collapsed caret; native Backspace/Delete edit characters, never the syllable', async ({
    page,
  }) => {
    await mountLyrics(page, 2, [word('normal', 'Kyrie', 'n0')]);
    await clickLyric(page, 'normal');
    await page.keyboard.press('Enter');
    await expect(lyricInput(page)).toHaveValue('Kyrie');
    await expectCaretAtEnd(lyricInput(page));
    await page.keyboard.press('Backspace');
    await expect(lyricInput(page)).toHaveValue('Kyri');
    await expect(engravedLyrics(page)).toHaveText(['Kyrie']);
    await page.keyboard.press('Home');
    await page.keyboard.press('Shift+ArrowRight');
    expect(await caret(lyricInput(page))).toMatchObject({ start: 0, end: 1 });
    await page.keyboard.press('Delete');
    await expect(lyricInput(page)).toHaveValue('yri');
    await expect(engravedLyrics(page)).toHaveText(['Kyrie']);
    await page.keyboard.press('Escape');
    await expect(lyricInput(page)).toHaveCount(0);
    await expect(engravedLyrics(page)).toHaveText(['Kyrie']);
    await expect(undo(page)).toBeDisabled();

    await lyric(page, 'normal').dblclick();
    await expect(lyricInput(page)).toHaveValue('Kyrie');
    await expect(lyricInput(page)).toBeFocused();
    await expectCaretAtEnd(lyricInput(page));
  });

  test('an open lyric input fits at 1440px and 320px without horizontal overflow', async ({
    page,
  }) => {
    await mountLyrics(page, 10, [
      word('al', 'Al', 'n0'),
      continuation('le', 'le', 'n3'),
    ]);
    await clickNote(page, 'note6');
    await lyricsButton(page).click();
    await page.keyboard.type('lu');
    await expectInputContained(page);
    await page.setViewportSize({ width: 320, height: 1000 });
    await expect(lyricInput(page)).toHaveValue('lu');
    await expect(lyricInput(page)).toBeFocused();
    await expectInputContained(page);
  });
});

// Ported Stage 1 scenario (Maintenance A): deleting anchored music removes its
// syllable in the same history entry, with exact IDs restored by Undo.
test('deleting an anchored note removes its syllable atomically; Undo/Redo restore exact IDs, text and anchors with separate history boundaries', async ({
  page,
}) => {
  await mountDocument(page, {
    title: 'Stage 1 port',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: [],
    syllables: [],
    divisions: [],
    clefChanges: [],
  });
  await expect(page.locator('[data-neume-id]')).toHaveCount(0);
  const semantic = async () => {
    const { neumes, syllables } = await savedDocument(page);
    return { neumes, syllables } as Pick<SavedDocument, 'neumes' | 'syllables'>;
  };

  await panelButton(page, 'Insert Punctum').click();
  const afterFirst = await semantic();
  expect(afterFirst.neumes).toHaveLength(1);
  expect(afterFirst.syllables).toEqual([]);
  const anchored = afterFirst.neumes[0];
  const anchoredNote = anchored.notes[0].id;
  await expect(scoreNote(page, anchoredNote)).toBeFocused();

  await page.keyboard.press('l');
  await expect(lyricInput(page)).toHaveValue('');
  await expect.poll(() => targetNeume(page)).toBe(anchored.id);
  await page.keyboard.type('Ky');
  await page.keyboard.press('Enter');
  await expect(lyricInput(page)).toHaveCount(0);
  const afterLyric = await semantic();
  expect(afterLyric.syllables).toMatchObject([
    { text: 'Ky', startsAtNeumeId: anchored.id },
  ]);
  expect(afterLyric.neumes).toEqual(afterFirst.neumes);
  const syllableId = afterLyric.syllables[0].id;
  await expect(engravedLyrics(page)).toHaveText(['Ky']);

  await panelButton(page, 'Done').click();
  await expect(lyricsButton(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await semantic()).toEqual(afterLyric);

  // Ordinary insertion after the anchored note adds a lyricless neume.
  await clickNote(page, anchoredNote);
  await panelButton(page, 'Insert Punctum').click();
  await expect(page.locator('[data-neume-id]')).toHaveCount(2);
  const beforeDeletion = await semantic();
  expect(beforeDeletion.syllables).toEqual(afterLyric.syllables);
  expect(beforeDeletion.neumes).toContainEqual(anchored);
  const survivor = beforeDeletion.neumes.find((n) => n.id !== anchored.id);
  expect(survivor).toBeDefined();
  await expect(lyricInput(page)).toHaveCount(0);

  // A click selects and focuses the anchored note itself, not its lyric.
  await clickNote(page, anchoredNote);
  await expect(scoreNote(page, anchoredNote)).toBeFocused();
  expect(await selectedLyricIds(page)).toEqual([]);
  await expect(noteProperties(page)).toBeVisible();
  await page.keyboard.press('Delete');
  const afterDeletion = await semantic();
  expect(afterDeletion).toEqual({ neumes: [survivor], syllables: [] });
  expect(await renderedNeumeIds(page)).toEqual([survivor?.id]);
  await expect(engravedLyrics(page)).toHaveCount(0);
  await expect(redo(page)).toBeDisabled();

  await undo(page).click();
  await expect.poll(semantic).toEqual(beforeDeletion);
  await expect(lyric(page, syllableId)).toHaveText('Ky');
  await expect(
    page.locator(
      `[data-neume-id="${anchored.id}"] [data-note-id="${anchoredNote}"]`,
    ),
  ).toHaveCount(1);
  await expect(redo(page)).toBeEnabled();
  await redo(page).click();
  await expect.poll(semantic).toEqual(afterDeletion);
  await expect(engravedLyrics(page)).toHaveCount(0);
  await expect(redo(page)).toBeDisabled();

  // History boundaries: deletion, insertion and syllable entry are separate.
  await undo(page).click();
  await expect.poll(semantic).toEqual(beforeDeletion);
  await undo(page).click();
  await expect.poll(semantic).toEqual(afterLyric);
  await undo(page).click();
  await expect.poll(semantic).toEqual(afterFirst);
  for (let i = 0; i < 3; i++) await redo(page).click();
  await expect.poll(semantic).toEqual(afterDeletion);

  await page.setViewportSize({ width: 320, height: 800 });
  expect(await pageIsContained(page)).toBe(true);
});
