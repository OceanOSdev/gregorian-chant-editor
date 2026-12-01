import { expect, type Locator, type Page } from '@playwright/test';
import { cachedText } from './preview-document.ts';
import { revealCentered } from './score.ts';

// Clef fixtures, the autosaved document, rendered pitches and the initial
// clef control on the development fixture (M2.11A). Contracts:
// docs/editor-interactions.md, "Initial clef controls (Stage 6A)"; Accepted
// ADR 0014 as qualified by ADR 0015; docs/engraving-metrics.md, "Clefs
// (Stage 6A)".

export type ClefType = 'c' | 'f';
export type StaffLine = 1 | 2 | 3 | 4;
export const staffLines = [1, 2, 3, 4] as const;
export interface Clef {
  type: ClefType;
  staffLine: StaffLine;
}
export interface ClefChange {
  id: string;
  clef: Clef;
  beforeNeumeId: string | null;
  beforeDivisionId: string | null;
}
export interface ClefNeume {
  id: string;
  kind: string;
  notes: { id: string; staffPosition: number }[];
}
export interface ClefScore {
  title: string;
  clef: Clef;
  lyricLanguage: string;
  neumes: ClefNeume[];
  clefChanges: ClefChange[];
  divisions: { id: string; kind: string; beforeNeumeId: string | null }[];
  syllables: {
    id: string;
    text: string;
    startsAtNeumeId: string;
    boundaryBefore: 'word' | 'continuation';
  }[];
}

// `count` punctums `n0…` (notes `note0…`) at staff positions 2, 3, 4, 2, …
// under C3, as in the legacy clef drivers.
export const clefScore = (count = 3): ClefScore => ({
  title: 'Playwright — clefs',
  clef: { type: 'c', staffLine: 3 },
  lyricLanguage: 'la',
  clefChanges: [],
  divisions: [],
  syllables: [],
  neumes: Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    kind: 'punctum',
    notes: [{ id: `note${i}`, staffPosition: 2 + (i % 3) }],
  })),
});

// ADR 0014/0015: offset(clef) = base(type) - 2 (staffLine - 1), base C 0,
// F 3. Preserving the melody maps old + oldOffset - newOffset. Written here
// from the ADR, independently of the production transform.
export const clefOffset = ({ type, staffLine }: Clef) =>
  (type === 'c' ? 0 : 3) - 2 * (staffLine - 1);
export const keepPitchesShift = (from: Clef, to: Clef) =>
  clefOffset(from) - clefOffset(to);

// The editor persists every committed edit; mounting clears the cache, so
// null means nothing was committed. Reading it is how these tests observe
// the saved document and history results; there is no user-facing view.
export async function savedScore(page: Page): Promise<ClefScore | null> {
  const text = await cachedText(page);
  return text === null
    ? null
    : (JSON.parse(text) as { document: ClefScore }).document;
}
export async function committedScore(page: Page): Promise<ClefScore> {
  const score = await savedScore(page);
  expect(score, 'a committed document is saved').not.toBeNull();
  if (!score) throw Error('Nothing is saved');
  return score;
}
export const positions = (score: ClefScore) =>
  Object.fromEntries(
    score.neumes.flatMap((n) => n.notes.map((x) => [x.id, x.staffPosition])),
  );

// Each rendered note's height in staff steps above its own system's bottom
// staff line, from its pointer target's centre (score units, so scrolling
// and the vertical position of the system do not count).
export const renderedSteps = (page: Page) =>
  page.locator('[data-note-id]').evaluateAll((notes) =>
    Object.fromEntries(
      notes.map((note) => {
        const target = note.querySelector<SVGGraphicsElement>(
          '.score__note-hit-target',
        );
        const bottom = Number(
          note
            .closest('[data-system-index]')
            ?.getAttribute('data-bottom-staff'),
        );
        if (!target) return [note.getAttribute('data-note-id'), NaN];
        const box = target.getBBox();
        return [
          note.getAttribute('data-note-id'),
          (bottom - (box.y + box.height / 2)) / 12,
        ];
      }),
    ),
  );

export const tools = (page: Page) =>
  page.getByRole('toolbar', { name: 'Notation tools' });
export const initialClef = (page: Page) => page.locator('[data-initial-clef]');
export const undo = (page: Page) =>
  page.getByRole('button', { name: 'Undo last edit' });
export const redo = (page: Page) =>
  page.getByRole('button', { name: 'Redo last undone edit' });

// Native keyboard history shortcuts.
export const undoKey = (page: Page) => page.keyboard.press('Control+z');
export const redoKey = (page: Page) => page.keyboard.press('Control+Shift+z');

// Select a clef with a native click on its target.
export async function clickClef(clef: Locator) {
  await revealCentered(clef);
  await clef.locator('.score__clef-target').click();
}
