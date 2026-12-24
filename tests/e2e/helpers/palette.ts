import { expect, type Locator, type Page } from '@playwright/test';
import { cachedText, openWithCache } from './preview-document.ts';
import { comparableDocument } from './saved-figures.ts';
import { revealCentered } from './score.ts';

// Neume-palette families, variant menus, graphical placement and contextual
// note editing on the production preview. Shared by the M2.7 neume specs.
// Contracts: docs/editor-interactions.md, "Palette and contextual keyboard
// insertion", the family split-control sections (Stages 9A–9B-3) and
// "Graphical placement and preview".

export interface SavedNote {
  id: string;
  staffPosition: number;
  episema?: boolean;
  verticalEpisema?: boolean;
  mora?: number;
  form?: string;
}
export interface SavedNeume {
  id: string;
  kind: string;
  liquescence?: string;
  notes: SavedNote[];
}
export interface SavedDocument {
  title: string;
  neumes: SavedNeume[];
  syllables: { id: string; text: string; startsAtNeumeId: string }[];
  divisions: { id: string; beforeNeumeId: string | null }[];
  clefChanges: { id: string; beforeNeumeId: string | null }[];
  accidentals: { id: string; kind: string; ownerNoteId: string }[];
}
export interface SavedFile {
  format: string;
  version: number;
  document: SavedDocument;
}

// A native file at the given version with an empty score in C on line 4,
// where staff position 5 is B.
export const nativeFile = (
  version: number,
  title: string,
  document: Record<string, unknown> = {},
) => ({
  format: 'gregorian-chant-editor',
  version,
  document: {
    title,
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 4 },
    neumes: [],
    syllables: [],
    divisions: [],
    clefChanges: [],
    accidentals: [],
    ...document,
  },
});

// A neume whose note IDs are `${id}-0`, `${id}-1`, ... with optional marks
// keyed by note index.
export const neume = (
  kind: string,
  id: string,
  pitches: number[],
  marks: Record<number, Partial<SavedNote>> = {},
): SavedNeume => ({
  id,
  kind,
  notes: pitches.map((staffPosition, i) => ({
    id: `${id}-${i}`,
    staffPosition,
    ...marks[i],
  })),
});

// Reading the cache is how these tests observe the saved score; the page
// offers no user-facing view of the stored document. Since CN-5B-8 the
// application writes v11, whose records store no kind: a v11 cache is read
// figure-shaped, each record checked kind-less and given the kind of its
// notes' figure by the independent oracle of saved-figures.ts. A legacy
// cache (hydrated, not yet rewritten) is read as stored. `version` is the
// file's own.
export async function saved(page: Page): Promise<SavedFile> {
  const text = await cachedText(page);
  if (text === null) throw Error('Nothing is saved');
  const file = JSON.parse(text) as SavedFile;
  return { ...file, document: comparableDocument(file) as SavedDocument };
}
export const savedDocument = async (page: Page) => (await saved(page)).document;
export const contours = (neumes: SavedNeume[]) =>
  neumes.map((n) => n.notes.map((note) => note.staffPosition));

// Controlled setup: restore a native file from the cache. Loading it must
// not write, and the score must show it rather than a fallback.
export async function hydrate(
  page: Page,
  file: { document: { title: string } },
): Promise<string> {
  const text = JSON.stringify(file);
  await openWithCache(page, text);
  await expect(page.locator('svg.score > title')).toHaveText(
    file.document.title,
  );
  expect(await cachedText(page), 'loading writes nothing').toBe(text);
  return text;
}

export const tools = (page: Page) =>
  page.getByRole('toolbar', { name: 'Notation tools' });
export const primary = (page: Page, family: string) =>
  tools(page).getByRole('button', { name: family, exact: true });
export const chevron = (page: Page, family: string) =>
  tools(page).getByRole('button', {
    name: new RegExp(`^${family} family variants`),
  });
export const menus = (page: Page) => page.getByRole('menu');
export const familyMenu = (page: Page, family: string) =>
  page.getByRole('menu', { name: `${family} family` });
export const menuItem = (page: Page, family: string, variant: string) =>
  familyMenu(page, family).getByRole('menuitemradio', {
    name: variant,
    exact: true,
  });
// The pressed palette tools, by accessible name.
export const pressedTools = (page: Page) =>
  tools(page).getByRole('button', { pressed: true });

export async function expectActiveVariant(
  page: Page,
  family: string,
  variant: string | null,
) {
  await expect(chevron(page, family)).toHaveAccessibleName(
    variant
      ? `${family} family variants, active ${variant}`
      : `${family} family variants`,
  );
}

// Choose a variant with native pointer input: open the family menu, click
// the item. The menu closes and focus returns to the chevron.
export async function chooseVariant(
  page: Page,
  family: string,
  variant: string,
) {
  await chevron(page, family).click();
  await menuItem(page, family, variant).click();
  await expect(menus(page)).toHaveCount(0);
  await expectActiveVariant(page, family, variant);
}

// A visible score point on the given system at the given staff position and
// SVG x (in score units), scrolled to the middle of the window so the sticky
// tools never cover it (issue #123: the legacy fixed point did). The score,
// not the tools or a menu, must be the hit target there.
export async function staffPoint(
  page: Page,
  position: number,
  { x = 300, system = 0 }: { x?: number; system?: number } = {},
) {
  const point = await page.evaluate(
    ({ position, x, system }) => {
      const svg = document.querySelector<SVGSVGElement>('svg.score');
      if (!svg) throw Error('No score');
      const lines = [...svg.querySelectorAll('.score__staff-line')].slice(
        system * 4,
        system * 4 + 4,
      );
      const bottom = Math.max(
        ...lines.map((l) => Number(l.getAttribute('y1'))),
      );
      const at = () => {
        const matrix = svg.getScreenCTM();
        if (!matrix) throw Error('No screen CTM');
        return new DOMPoint(x, bottom - position * 12).matrixTransform(matrix);
      };
      window.scrollBy(0, at().y - window.innerHeight / 2);
      const p = at();
      const hit = document.elementFromPoint(p.x, p.y);
      return { x: p.x, y: p.y, onScore: hit?.closest('svg.score') === svg };
    },
    { position, x, system },
  );
  return point;
}

export const ghost = (page: Page) =>
  page.locator('.score__placement-ghost path');

// The union of the ink shapes' fill geometry (getBBox, so stroke styling
// is excluded in every browser) under a root, in score units, with its top
// measured from the given system's top staff line, so that scrolling or
// vertical reflow after a commit does not count as a difference.
const inkBox = (page: Page, root: string, system: number) =>
  page.evaluate(
    ({ selector, system }) => {
      const svg = document.querySelector<SVGSVGElement>('svg.score');
      const line = svg?.querySelectorAll('.score__staff-line')[system * 4];
      const toScore = svg?.getScreenCTM()?.inverse();
      if (!svg || !line || !toScore) return null;
      const corners = [
        ...document.querySelectorAll<SVGGraphicsElement>(
          `${selector} .score__ink > *`,
        ),
      ].flatMap((shape) => {
        const b = shape.getBBox();
        const m = toScore.multiply(shape.getScreenCTM() ?? new DOMMatrix());
        return [
          new DOMPoint(b.x, b.y).matrixTransform(m),
          new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(m),
        ];
      });
      if (!corners.length) return null;
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      return {
        top: Math.min(...ys) - Number(line.getAttribute('y1')),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
      };
    },
    { selector: root, system },
  );

// Hover a staff point with native pointer input and expect a ghost of the
// given number of ink paths, then press there. The committed neume's ink
// must have the ghost's size and vertical position: the preview shows what
// is placed. Returns the new neume.
export async function placeAt(
  page: Page,
  position: number,
  ink: number,
  options?: { x?: number; system?: number },
): Promise<SavedNeume> {
  const before = new Set((await savedNeumeIds(page)) ?? []);
  const point = await staffPoint(page, position, options);
  expect(point.onScore, 'the score is the pointer target').toBe(true);
  await page.mouse.move(point.x, point.y);
  await expect(ghost(page)).toHaveCount(ink);
  const system = options?.system ?? 0;
  const preview = await inkBox(page, '.score__placement-ghost', system);
  await page.mouse.down();
  await page.mouse.up();
  await expect
    .poll(async () =>
      ((await savedNeumeIds(page)) ?? []).filter((id) => !before.has(id)),
    )
    .toHaveLength(1);
  const [added] = (await savedDocument(page)).neumes.filter(
    (n) => !before.has(n.id),
  );
  const committed = await inkBox(page, `[data-neume-id="${added.id}"]`, system);
  expect(preview).not.toBeNull();
  expect(committed).not.toBeNull();
  if (preview && committed)
    for (const key of ['top', 'width', 'height'] as const)
      expect(
        Math.abs(committed[key] - preview[key]),
        `committed ink ${key} matches the ghost`,
      ).toBeLessThan(0.5);
  return added;
}

async function savedNeumeIds(page: Page) {
  const text = await cachedText(page);
  return text === null
    ? null
    : (JSON.parse(text) as SavedFile).document.neumes.map((n) => n.id);
}

// Every ID in the neumes (neume and note IDs) is distinct.
export const distinctIds = (neumes: SavedNeume[]) => {
  const ids = neumes.flatMap((n) => [n.id, ...n.notes.map((x) => x.id)]);
  return new Set(ids).size === ids.length;
};

export const note = (page: Page, id: string) =>
  page.locator(`[data-note-id="${id}"]`);
export const noteProperties = (page: Page) =>
  page.getByRole('button', { name: 'Close note properties' });
export const announcement = (page: Page) =>
  page.locator('.editor-announcement');

// Select a note with a native click on its pointer target. Note properties
// open beside the selected note and can cover a neighbour, so they are
// closed first (with their own Close button). The click is actionable only
// if that note's target receives it at its centre.
export async function clickNote(page: Page, id: string) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
  const target = note(page, id).locator('.score__note-hit-target');
  await revealCentered(target);
  await target.click();
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// The element under the centre of a note's pointer target belongs to that
// note (hit ownership; the overlapping compound strokes are the risk).
export async function ownerAtCentre(page: Page, id: string) {
  const target = note(page, id).locator('.score__note-hit-target');
  await revealCentered(target);
  return target.evaluate((element) => {
    const r = element.getBoundingClientRect();
    return (
      document
        .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        ?.closest<HTMLElement>('[data-note-id]')?.dataset.noteId ?? null
    );
  });
}

export const property = (page: Page, name: string) =>
  page.getByRole('combobox', { name });

// The palette keeps exactly one roving Tab stop.
export const paletteTabStops = (page: Page) =>
  tools(page).locator('[tabindex="0"]');

// The page itself never scrolls horizontally.
export const pageContained = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );

// Whether a control receives a pointer press at its centre. An open family
// menu covers wrapped toolbar buttons beneath it at narrow widths.
export const exposed = (locator: Locator) =>
  locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center' });
    const r = element.getBoundingClientRect();
    return (
      document
        .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        ?.closest('button') === element
    );
  });

// Browse the roving palette with Right Arrow until the target has focus.
export async function arrowTo(page: Page, target: Locator) {
  for (let i = 0; i < 40; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press('ArrowRight');
  }
  await expect(target).toBeFocused();
}

// The open menu lies inside the viewport.
export async function expectMenuInViewport(page: Page) {
  const box = await menus(page).evaluate((menu) => {
    const r = menu.getBoundingClientRect();
    return { left: r.left, right: r.right };
  });
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
}

// Each rendered neume group of a kind: its rendered note count and the size
// of its fill geometry in score units.
export const renderedGroups = (page: Page, kind?: string) =>
  page
    .locator(kind ? `g[data-neume-kind="${kind}"]` : 'g[data-neume-kind]')
    .evaluateAll((groups) =>
      groups.map((group) => {
        const box = (group as SVGGraphicsElement).getBBox();
        return {
          notes: group.querySelectorAll('[data-note-id]').length,
          width: box.width,
          height: box.height,
        };
      }),
    );

// The number of rendered systems (four staff lines each).
export const systemCount = (page: Page) =>
  page
    .locator('svg.score .score__staff-line')
    .evaluateAll(
      (lines) => new Set(lines.map((l) => l.getAttribute('y1'))).size / 4,
    );
