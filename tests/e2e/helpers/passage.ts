import { expect, type Page } from '@playwright/test';
import { previewOrigin } from './origins.ts';
import { cached } from './preview-document.ts';
import { revealCentered } from './score.ts';
import { comparableDocument } from './saved-figures.ts';

// Shared by the contiguous-selection and musical-passage-clipboard specs.
// Contract: docs/editor-interactions.md, "Active syllable and selection" and
// "Musical passage clipboard".

export interface SavedNote {
  id: string;
  staffPosition: number;
  [mark: string]: unknown;
}
export interface SavedNeume {
  id: string;
  kind: string;
  notes: SavedNote[];
}
export interface SavedChant {
  neumes: SavedNeume[];
  syllables: unknown[];
  divisions: { id: string }[];
  accidentals: {
    id: string;
    ownerNoteId: string;
    placement?: { noteId?: string };
  }[];
}

export const note = (page: Page, id: string) =>
  page.locator(`[data-note-id="${id}"]`);

// The compact count/Escape hint beside the action buttons. It exists only
// while a passage (range) is selected.
export const rangeStatus = (page: Page) =>
  page.locator('#range-selection-status');
export const rangeOverlays = (page: Page) =>
  page.locator('.score__range-selection');
// The editor's single polite live region (the Document header has its own
// save status, so the editor's is located by its class).
export const announcement = (page: Page) =>
  page.locator('.editor-announcement');

export async function expectRange(page: Page, count: number) {
  await expect(rangeStatus(page)).toHaveText(
    new RegExp(`^${count} neumes selected`),
  );
}

// Native pointer activation of a note, optionally with modifiers held.
export async function clickNote(
  page: Page,
  id: string,
  modifiers?: ('Shift' | 'Control')[],
) {
  await revealCentered(note(page, id));
  await note(page, id).click({ modifiers });
}

// The saved document. Mounting a fixture or loading a page saves nothing,
// so the first committed edit (or example load) is the first value.
// A v11 cache is read figure-shaped (helpers/saved-figures.ts).
export const savedChant = async (page: Page) =>
  (comparableDocument(await cached(page)) as SavedChant | undefined) ?? null;

// The neume's kind and notes without IDs: contour, forms and marks.
export const withoutIds = (neume: SavedNeume) => ({
  kind: neume.kind,
  notes: neume.notes.map(({ id: _id, ...rest }) => rest),
});

// Loads bundled Kyrie XI through the production preview's Load example
// control, answering its native confirmation. Readiness is the enabled
// control and the saved 40-neume score, never a fixed delay (issue #131).
export async function loadKyrieXI(page: Page): Promise<SavedChant> {
  if (!page.url().startsWith(previewOrigin)) await page.goto(previewOrigin);
  const select = page.getByRole('combobox', { name: 'Load example' });
  await expect(select).toBeEnabled();
  const name = await select
    .locator('option', { hasText: /Kyrie XI/i })
    .textContent();
  expect(name).toBeTruthy();
  const before = JSON.stringify(await savedChant(page));
  const dialog = page.waitForEvent('dialog');
  const chosen = select.selectOption({ label: name ?? '' });
  const shown = await dialog;
  expect(shown.type()).toBe('confirm');
  await shown.accept();
  await chosen;
  await expect
    .poll(async () => {
      const chant = await savedChant(page);
      return chant && JSON.stringify(chant) !== before
        ? chant.neumes.length
        : 0;
    })
    .toBe(40);
  await expect(page.locator('.score [data-neume-id]')).toHaveCount(40);
  const chant = await savedChant(page);
  if (!chant) throw Error('Kyrie XI was not saved');
  return chant;
}

// The focused element is a note that is fully visible: below the sticky
// toolbar (when it is pinned), inside the window and inside the
// horizontally scrolling score viewport.
export const focusedNoteVisibility = (page: Page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    const noteElement = active?.closest<HTMLElement>('[data-note-id]');
    if (!noteElement) return { noteId: null, visible: false };
    const box = noteElement.getBoundingClientRect();
    const tools = document.querySelector('.editor-sticky-toolbar');
    const top =
      tools && getComputedStyle(tools).position === 'sticky'
        ? Math.max(0, tools.getBoundingClientRect().bottom)
        : 0;
    const frame = document
      .querySelector('.score-viewport')
      ?.getBoundingClientRect();
    return {
      noteId: noteElement.dataset.noteId ?? null,
      visible:
        box.top >= top - 1 &&
        box.bottom <= window.innerHeight + 1 &&
        (!frame ||
          (box.left >= frame.left - 1 && box.right <= frame.right + 1)),
    };
  });

export async function expectFocusedNoteVisible(page: Page, noteId?: string) {
  await expect
    .poll(() => focusedNoteVisibility(page))
    .toEqual({ noteId: noteId ?? expect.any(String), visible: true });
}
