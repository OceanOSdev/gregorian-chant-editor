import { expect, type Locator, type Page } from '@playwright/test';
import { cachedText } from './preview-document.ts';
import { comparableDocument } from './saved-figures.ts';
import { revealCentered } from './score.ts';

// Initial and authored clefs, clef placement and custodes on the development
// fixture (M2.11). Contracts: docs/editor-interactions.md, "Initial clef
// controls (Stage 6A)" and "Mid-score clef placement and contextual editing
// (Stage 6B)"; Accepted ADR 0014 and ADR 0015; docs/layout-and-rendering.md
// and docs/engraving-metrics.md, "Clefs (Stage 6A)".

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
// under C3, as in both legacy clef drivers.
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

export const clefChange = (
  id: string,
  type: ClefType,
  staffLine: StaffLine,
  beforeNeumeId: string | null,
  beforeDivisionId: string | null = null,
): ClefChange => ({
  id,
  clef: { type, staffLine },
  beforeNeumeId,
  beforeDivisionId,
});

// ADR 0014/0015: offset(clef) = base(type) - 2 (staffLine - 1), base C 0,
// F 3. Preserving the melody maps old + oldOffset - newOffset. Written here
// from the ADR, independently of the production transform.
export const clefOffset = ({ type, staffLine }: Clef) =>
  (type === 'c' ? 0 : 3) - 2 * (staffLine - 1);
export const keepPitchesShift = (from: Clef, to: Clef) =>
  clefOffset(from) - clefOffset(to);

// ADR 0015 derived score order, written independently from the decision
// text: at each neume boundary, every division is preceded by its own clef
// run; the boundary's remaining clef run (no division) follows the
// divisions, then the neume; score end last.
export function semanticOrder(document: {
  neumes: { id: string }[];
  divisions: { id: string; beforeNeumeId: string | null }[];
  clefChanges: ClefChange[];
}): string[] {
  const order: string[] = [];
  for (const neumeId of [...document.neumes.map((n) => n.id), null]) {
    for (const division of document.divisions.filter(
      (d) => d.beforeNeumeId === neumeId,
    )) {
      order.push(
        ...document.clefChanges
          .filter(
            (c) =>
              c.beforeNeumeId === neumeId && c.beforeDivisionId === division.id,
          )
          .map((c) => c.id),
        division.id,
      );
    }
    order.push(
      ...document.clefChanges
        .filter((c) => c.beforeNeumeId === neumeId && !c.beforeDivisionId)
        .map((c) => c.id),
    );
    if (neumeId) order.push(neumeId);
  }
  return order;
}

// The editor persists every committed edit; mounting clears the cache, so
// null means nothing was committed. Reading it is how these tests observe
// the saved document and history results; there is no user-facing view.
// A v11 cache is read figure-shaped (helpers/saved-figures.ts).
export async function savedScore(page: Page): Promise<ClefScore | null> {
  const text = await cachedText(page);
  return text === null
    ? null
    : (comparableDocument(JSON.parse(text)) as ClefScore);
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

// Rendered order of neumes, authored clefs and divisions (stable IDs).
export const renderedOrder = (page: Page) =>
  page
    .locator('[data-neume-id], [data-clef-change-id], [data-division-id]')
    .evaluateAll((elements) =>
      elements.map(
        (e) =>
          e.getAttribute('data-neume-id') ??
          e.getAttribute('data-clef-change-id') ??
          e.getAttribute('data-division-id') ??
          '',
      ),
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
export const clefTool = (page: Page, type: ClefType) =>
  tools(page).getByRole('button', {
    name: `${type.toUpperCase()} clef`,
    exact: true,
  });
export const selectTool = (page: Page) =>
  tools(page).getByRole('button', { name: 'Select', exact: true });
export const pitchHandling = (page: Page) =>
  page.getByRole('group', { name: 'Pitch handling' });
export const keepPitches = (page: Page) =>
  page.getByRole('radio', { name: 'Keep pitches (move existing notes)' });
export const keepPositions = (page: Page) =>
  page.getByRole('radio', { name: 'Keep note positions (change pitches)' });
export const policyRadio = (page: Page, policy: 'melody' | 'noteheads') =>
  policy === 'melody' ? keepPitches(page) : keepPositions(page);
export const initialClef = (page: Page) => page.locator('[data-initial-clef]');
export const authoredClef = (page: Page, id: string) =>
  page.locator(`[data-clef-change-id="${id}"]`);
export const authoredClefs = (page: Page) =>
  page.locator('[data-clef-change-id]');
export const clefGhost = (page: Page) =>
  page.locator('.score__clef-placement-preview');
export const draftPreview = (page: Page) =>
  page.locator('.score__clef-draft-preview');
export const selectedClefGroup = (page: Page) =>
  page.getByRole('group', { name: 'Selected clef' });
export const editClefGroup = (page: Page) =>
  page.getByRole('group', { name: 'Edit selected clef' });
export const pitchDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Choose pitch preservation' });
export const anyDialog = (page: Page) => page.getByRole('dialog');
export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
export const undo = (page: Page) =>
  page.getByRole('button', { name: 'Undo last edit' });
export const redo = (page: Page) =>
  page.getByRole('button', { name: 'Redo last undone edit' });
export const score = (page: Page) => page.locator('svg.score');

// Native keyboard history shortcuts.
export const undoKey = (page: Page) => page.keyboard.press('Control+z');
export const redoKey = (page: Page) => page.keyboard.press('Control+Shift+z');

// Select an authored or initial clef with a native click on its target.
export async function clickClef(clef: Locator) {
  await revealCentered(clef);
  await clef.locator('.score__clef-target').click();
}

// The rendered item whose painted ink bounds a displayed slot.
type Item = { neume: string } | { clef: string } | { division: string };
const itemSelector = (item: Item) =>
  'neume' in item
    ? `[data-neume-id="${item.neume}"] .score__ink`
    : 'clef' in item
      ? `[data-clef-change-id="${item.clef}"] .score__clef-ink`
      : `[data-division-id="${item.division}"] .score__division-ink`;

export interface DisplayedSlot {
  // The painted item left of the slot; null: the system's opening clef
  // (or its staff start when an authored clef leads the system).
  after: Item | null;
  // The painted item right of the slot; null: past the last item.
  before: Item | null;
  line: StaffLine;
  // The system whose staff is targeted, when neither neighbour fixes it.
  system?: number;
}

// A client point at the displayed gap between two painted items, on the
// displayed staff line, measured from painted client rects (what the user
// sees), never from the SVG transform the application converts with. The
// point is scrolled to the middle of the window and of the score viewport
// first. Returns the point and the painted bounds of its neighbours.
export async function displayedSlotPoint(
  page: Page,
  slot: DisplayedSlot,
  { reveal = true }: { reveal?: boolean } = {},
) {
  const selectors = {
    after: slot.after ? itemSelector(slot.after) : null,
    before: slot.before ? itemSelector(slot.before) : null,
  };
  const measure = () =>
    page.evaluate(
      ({ after, before, line, system }) => {
        const find = (selector: string | null) => {
          if (!selector) return null;
          const element = document.querySelector(selector);
          if (!element) throw Error(`Missing ${selector}`);
          return element;
        };
        const left = find(after);
        const right = find(before);
        const host = (left ?? right)?.closest('[data-system-index]');
        const group =
          host ??
          document.querySelector(`[data-system-index="${system ?? 0}"]`);
        if (!group) throw Error('No system');
        const lines = [...group.querySelectorAll('.score__staff-line')]
          .map((l) => l.getBoundingClientRect())
          .sort((a, b) => b.y - a.y);
        const staff = lines[line - 1];
        const opening = group.querySelector(
          '[data-initial-clef] .score__clef-ink, :scope .score__system-music > .score__clef-ink',
        );
        // Without a left item: the opening clef, or the staff start of a
        // system led by an authored clef.
        const l = left?.getBoundingClientRect() ??
          opening?.getBoundingClientRect() ?? {
            right: staff.left,
          };
        const r = right?.getBoundingClientRect();
        const x = r ? (l.right + r.left) / 2 : (l.right + staff.right) / 2;
        return {
          x,
          y: staff.y + staff.height / 2,
          afterRight: l.right,
          beforeLeft: r?.left ?? null,
        };
      },
      { ...selectors, line: slot.line, system: slot.system },
    );
  if (!reveal) return measure();
  // Fixture setup: bring the displayed target to the middle of the window
  // and of the horizontally scrolled score viewport.
  const first = await measure();
  await page.evaluate(({ x, y }) => {
    const viewport = document.querySelector('.score-viewport');
    if (viewport) {
      const frame = viewport.getBoundingClientRect();
      viewport.scrollLeft += x - (frame.x + frame.width / 2);
    }
    window.scrollBy(0, y - window.innerHeight / 2);
  }, first);
  return measure();
}

// The element the browser hit-tests at a client point belongs to the score.
export const scoreOwnsPoint = (page: Page, point: { x: number; y: number }) =>
  page.evaluate(
    ({ x, y }) =>
      document.elementFromPoint(x, y)?.closest('svg.score') ===
      document.querySelector('svg.score'),
    point,
  );

// The clef ghost's caret and painted glyph, in client pixels.
export const ghostGeometry = (page: Page) =>
  clefGhost(page).evaluate((g) => {
    const caret = g
      .querySelector('.score__placement-caret line')
      ?.getBoundingClientRect();
    const glyph = g
      .querySelector('.score__clef-ghost')
      ?.getBoundingClientRect();
    return {
      type: g.getAttribute('data-clef-type'),
      line: Number(g.getAttribute('data-staff-line')),
      caretX: caret ? caret.x + caret.width / 2 : NaN,
      glyph: glyph
        ? { top: glyph.top, bottom: glyph.bottom, left: glyph.left }
        : null,
      pointerEvents: g.getAttribute('pointer-events'),
    };
  });

// Hover a displayed slot with native pointer input: the score receives the
// pointer there, and the ghost shows the armed type on the displayed line,
// with its caret inside the displayed gap.
export async function hoverDisplayedSlot(
  page: Page,
  type: ClefType,
  slot: DisplayedSlot,
) {
  const point = await displayedSlotPoint(page, slot);
  expect(
    await scoreOwnsPoint(page, point),
    'the score receives the pointer at the displayed target',
  ).toBe(true);
  await page.mouse.move(point.x, point.y);
  await expect(clefGhost(page)).toHaveAttribute('data-clef-type', type);
  await expect(clefGhost(page)).toHaveAttribute(
    'data-staff-line',
    String(slot.line),
  );
  const ghost = await ghostGeometry(page);
  expect(ghost.pointerEvents, 'the ghost is never a pointer target').toBe(
    'none',
  );
  expect(
    ghost.caretX,
    'the caret is right of the preceding item',
  ).toBeGreaterThanOrEqual(point.afterRight - 0.5);
  if (point.beforeLeft !== null)
    expect(
      ghost.caretX,
      'the caret is left of the following item',
    ).toBeLessThanOrEqual(point.beforeLeft + 0.5);
  return { point, ghost };
}

// Press where the hover was, but only if the target is still displayed
// there: the page must not have moved under the pointer since the hover, and
// the ghost must still show the slot's line. (The legacy Firefox 150% zoom
// failure was a native scroll correction landing between hover and click.)
export async function pressAtDisplayedSlot(
  page: Page,
  slot: DisplayedSlot,
  point: { x: number; y: number },
) {
  const now = await displayedSlotPoint(page, slot, { reveal: false });
  expect(
    Math.max(Math.abs(now.x - point.x), Math.abs(now.y - point.y)),
    'the displayed target has not moved since the hover',
  ).toBeLessThan(0.5);
  await expect(clefGhost(page)).toHaveAttribute(
    'data-staff-line',
    String(slot.line),
  );
  await page.mouse.down();
  await page.mouse.up();
}

// Hover then press at a displayed slot; exactly one authored clef is added,
// and its ID is returned.
export async function placeClefAt(
  page: Page,
  type: ClefType,
  slot: DisplayedSlot,
): Promise<string> {
  const before = new Set(
    await authoredClefs(page).evaluateAll((e) =>
      e.map((x) => x.getAttribute('data-clef-change-id')),
    ),
  );
  const { point } = await hoverDisplayedSlot(page, type, slot);
  await pressAtDisplayedSlot(page, slot, point);
  await expect(authoredClefs(page)).toHaveCount(before.size + 1);
  const ids = await authoredClefs(page).evaluateAll((e) =>
    e.map((x) => x.getAttribute('data-clef-change-id') ?? ''),
  );
  const added = ids.filter((id) => !before.has(id));
  expect(added).toHaveLength(1);
  return added[0];
}

// The authored document with a new clef inserted into its derived order at
// the given index.
export const orderWith = (order: string[], index: number, id: string) => [
  ...order.slice(0, index),
  id,
  ...order.slice(index),
];
