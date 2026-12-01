import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import {
  clickLyric,
  lyricSystems,
  renderedNeumeIds,
  type RenderedLyric,
} from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import {
  noteProperties,
  primary,
  saved,
  staffPoint,
  type SavedFile,
} from './helpers/palette.ts';
import { cachedText } from './helpers/preview-document.ts';
import { frames, pageIsContained } from './helpers/score.ts';

// Stage 4C word composition and Stage 9C intra-syllable spacing on the
// development fixture, in Chromium and Firefox (M2.10; replaces
// docs/verification/word-composition/browser-check.mjs and the shared
// intra-syllable-grouping/browser-review.mjs it ran). Contracts:
// docs/layout-and-rendering.md, "Stage 4C word composition" and "Stage 9C
// intra-syllable spacing"; docs/editor-interactions.md, "Stage 4C compact
// pointer ownership"; ADR 0011 and ADR 0026. Pure composition and spacing:
// word-composition.test.ts, word-corpus.test.ts, intra-syllable-spacing.test.ts
// and neume-selection-bounds.test.ts.
//
// Issue #123 (M2.4): selection and interaction cues on compact neighbours.
// Contract: docs/layout-and-rendering.md, "Compact neighbors receive derived
// horizontal hitClip ownership intervals …". Placement-context and lyric-move
// rectangles are clipped to the ownership interval; the whole-neume selection
// outline is fitted inside it and never clipped (since 4a363ce, PR #87). The
// legacy driver still required a clip on the outline; see
// docs/verification/issue-123/README.md. M2.10 completes the migration below.
test.use({ baseURL: devOrigin });

const kinds = [
  ['punctum', [2]],
  ['podatus', [2, 4]],
  ['clivis', [4, 2]],
  ['scandicus', [1, 2, 4]],
  ['torculus', [2, 4, 3]],
  ['climacus', [4, 3, 2]],
  ['porrectus', [4, 2, 3]],
] as const;

// Two neumes of one kind on the compact melisma "le-lu".
const compactPair = (kind: string, contour: readonly number[]) => ({
  title: 'Issue 123 — compact neighbours',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  clefChanges: [],
  divisions: [],
  neumes: [0, 1].map((i) => ({
    id: `n${i}`,
    kind,
    notes: contour.map((p, j) => ({ id: `note${i}-${j}`, staffPosition: p })),
  })),
  syllables: [
    { id: 's0', text: 'le', startsAtNeumeId: 'n0', boundaryBefore: 'word' },
    {
      id: 's1',
      text: 'lu',
      startsAtNeumeId: 'n1',
      boundaryBefore: 'continuation',
    },
  ],
});

// Client point for a note: the centre of its hit target, clamped into its
// neume's ownership interval (the clip rectangle), as the legacy driver did
// with the layout's hitClip.
const notePoint = (page: Page, noteId: string) =>
  page.locator(`[data-note-id="${noteId}"]`).evaluate((note) => {
    const target = note.querySelector<SVGGraphicsElement>(
      '.score__note-hit-target',
    );
    const owner = note.closest('[data-neume-id]');
    const svg = note.closest('svg');
    if (!target || !owner || !svg) throw Error('Missing note geometry');
    const box = target.getBBox();
    let x = box.x + box.width / 2;
    const clip = owner.querySelector(':scope > defs clipPath rect');
    if (clip) {
      const left = Number(clip.getAttribute('x'));
      const right = left + Number(clip.getAttribute('width'));
      x = Math.max(left, Math.min(right, x));
    }
    const matrix = svg.getScreenCTM();
    if (!matrix) throw Error('No screen CTM');
    const p = new DOMPoint(x, box.y + box.height / 2).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  });

async function revealScore(page: Page) {
  await page
    .locator('svg.score')
    .evaluate((svg) => svg.scrollIntoView({ block: 'center' }));
}

// Geometry of a cue rectangle relative to its neume's ink, its ownership
// interval and its neighbour's ink, in SVG user units.
const cueGeometry = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((cue) => {
      const owner = cue.closest('[data-neume-id]');
      if (!owner || !(cue instanceof SVGRectElement)) throw Error('No cue');
      const ink = owner
        .querySelector<SVGGraphicsElement>(':scope > .score__ink')
        ?.getBBox();
      const neighbours = [
        owner.previousElementSibling,
        owner.nextElementSibling,
      ].flatMap((n) => {
        const box = n
          ?.querySelector<SVGGraphicsElement>(':scope > .score__ink')
          ?.getBBox();
        return box ? [box] : [];
      });
      const clipRect = owner.querySelector(':scope > defs clipPath rect');
      const half = Number(cue.getAttribute('stroke-width') ?? 0) / 2;
      const left = cue.x.baseVal.value;
      const right = left + cue.width.baseVal.value;
      if (!ink) throw Error('No ink');
      return {
        // Ownership clipping: the cue's own clip or one on an element between
        // it and its neume group. (Every system's music group also carries a
        // vertical band clip since Stage 11B; that is not ownership clipping.)
        clipPath: (() => {
          for (let e: Element | null = cue; e; e = e.parentElement) {
            const clip = e.getAttribute('clip-path');
            if (clip) return clip;
            if (e === owner) return null;
          }
          return null;
        })(),
        ownClipId: clipRect?.parentElement?.id ?? null,
        ownership: clipRect
          ? {
              left: Number(clipRect.getAttribute('x')),
              right:
                Number(clipRect.getAttribute('x')) +
                Number(clipRect.getAttribute('width')),
            }
          : null,
        outerLeft: left - half,
        outerRight: right + half,
        inkLeft: ink.x,
        inkRight: ink.x + ink.width,
        neighbours: neighbours.map((b) => ({
          left: b.x,
          right: b.x + b.width,
        })),
      };
    });

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

for (const width of [1440, 320]) {
  for (const [kind, contour] of kinds) {
    test(`${kind}: compact selection, placement and lyric-move cues follow the ownership contract at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, compactPair(kind, contour));
      await revealScore(page);

      // Every constituent is selectable by native pointer input.
      const noteIds = [0, 1].flatMap((i) =>
        contour.map((_, j) => `note${i}-${j}`),
      );
      for (const id of noteIds) {
        const closePanel = page.getByRole('button', {
          name: 'Close note properties',
        });
        if (await closePanel.isVisible()) await closePanel.click();
        const point = await notePoint(page, id);
        await page.mouse.click(point.x, point.y);
        await expect(
          page.locator(`[data-note-id="${id}"]`),
          id,
        ).toHaveAttribute('aria-pressed', 'true');
      }

      // Shift-click selects the whole following neume.
      const closePanel = page.getByRole('button', {
        name: 'Close note properties',
      });
      if (await closePanel.isVisible()) await closePanel.click();
      const last = await notePoint(page, noteIds[noteIds.length - 1]);
      await page.keyboard.down('Shift');
      await page.mouse.click(last.x, last.y);
      await page.keyboard.up('Shift');
      await expect(page.locator('.score__neume-selection')).toHaveCount(1);

      // Whole-neume outline: fitted, never clipped; its outer stroke edges
      // enclose its own ink, stay inside its ownership interval and never
      // reach the neighbouring ink.
      const outline = await cueGeometry(page, '.score__neume-selection');
      expect(outline.clipPath, 'outline is not clipped').toBeNull();
      expect(outline.outerLeft).toBeLessThanOrEqual(outline.inkLeft + 0.05);
      expect(outline.outerRight).toBeGreaterThanOrEqual(
        outline.inkRight - 0.05,
      );
      if (outline.ownership) {
        expect(outline.outerLeft).toBeGreaterThanOrEqual(
          outline.ownership.left - 0.01,
        );
        expect(outline.outerRight).toBeLessThanOrEqual(
          outline.ownership.right + 0.01,
        );
      }
      for (const n of outline.neighbours)
        expect(
          n.left >= outline.outerRight - 0.01 ||
            n.right <= outline.outerLeft + 0.01,
          'outline does not reach neighbouring ink',
        ).toBe(true);

      // Placement context around the selected neume: clipped to ownership.
      await page
        .getByRole('toolbar', { name: 'Notation tools' })
        .getByRole('button', { name: 'Punctum', exact: true })
        .click();
      const context = await cueGeometry(page, '.score__placement-context');
      expect(
        context.ownership,
        'compact neighbours have ownership',
      ).not.toBeNull();
      expect(context.clipPath).toBe(`url(#${context.ownClipId})`);

      // Lyric-move targets: clipped to ownership.
      await page.keyboard.press('Escape');
      // The selected neume's properties panel can cover the lyric; close it
      // natively first (the legacy driver dispatched its lyric click instead).
      if (await closePanel.isVisible()) await closePanel.click();
      await page.locator('.score__lyric[data-syllable-id="s0"]').click();
      await page.getByRole('button', { name: /^Move syllable:/ }).click();
      await expect(page.locator('.score__move-target').first()).toBeAttached();
      const move = await cueGeometry(page, '.score__move-target');
      expect(move.clipPath).toBe(`url(#${move.ownClipId})`);
    });
  }
}

// Issue #123 (M2.4), the second failure hidden behind the outline check: the
// driver's shared intra-syllable review clicked a Kyrie XI flat at its current
// client position without scrolling, so since the sticky tools (7062268) the
// click landed on the palette. Contract: docs/editor-interactions.md,
// "Contextual B accidentals (Stage 8D)" (a click selects an accidental).
test.describe('Kyrie XI melisma flat', () => {
  const kyrieUrl = new URL(
    '../../src/editor/examples/Kyrie-XI.chant.json',
    import.meta.url,
  );

  for (const width of [1440, 320]) {
    test(
      `a native click selects the first melisma flat, then the adjacent note, at ${width}px`,
      {
        // Hosted CI smoke: accidental and compact-note selection through the
        // sticky tools at 1440px (docs/testing.md).
        tag: width === 1440 ? ['@smoke'] : [],
      },
      async ({ page }) => {
        const { document } = JSON.parse(await readFile(kyrieUrl, 'utf8')) as {
          document: {
            neumes: { id: string; notes: { id: string }[] }[];
            accidentals: { id: string; placement: { noteId: string } }[];
          };
        };
        const flat = document.accidentals[0];
        const at = document.neumes.findIndex((n) =>
          n.notes.some((note) => note.id === flat.placement.noteId),
        );
        const adjacent = document.neumes[at + 1].notes[0].id;

        await page.setViewportSize({ width, height: 1100 });
        await mountDocument(page, document);
        const accidental = page.locator(`[data-accidental-id="${flat.id}"]`);
        // Playwright scrolls the target clear of the sticky tools before it
        // presses, and fails if anything else would receive the click.
        await accidental.locator('.score__accidental-target').click();
        await expect(accidental).toHaveAttribute('aria-pressed', 'true');

        const closePanel = page.getByRole('button', {
          name: 'Close note properties',
        });
        if (await closePanel.isVisible()) await closePanel.click();
        const note = page.locator(`[data-note-id="${adjacent}"]`);
        await note.locator('.score__note-hit-target').click();
        await expect(note).toHaveAttribute('aria-pressed', 'true');
        await expect(accidental).toHaveAttribute('aria-pressed', 'false');
      },
    );
  }
});

// ---------------------------------------------------------------------------
// Stage 4C: joined and hyphenated syllables (M2.10)
// ---------------------------------------------------------------------------

type Boundary = 'word' | 'continuation';
interface Syllable {
  id: string;
  text: string;
  startsAtNeumeId: string;
  boundaryBefore: Boundary;
}
const punctums = (count: number, position = 2) =>
  Array.from({ length: count }, (_, i) => ({
    id: `n${i}`,
    kind: 'punctum',
    notes: [{ id: `note${i}`, staffPosition: position }],
  }));
const syllables = (
  texts: string[],
  anchors: number[],
  words: number[],
): Syllable[] =>
  texts.map((text, i) => ({
    id: `s${i}`,
    text,
    startsAtNeumeId: `n${anchors[i]}`,
    boundaryBefore: words.includes(i) ? 'word' : 'continuation',
  }));
const composition = (
  title: string,
  neumes: unknown[],
  lyricSyllables: Syllable[],
) => ({
  title,
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  clefChanges: [],
  divisions: [],
  neumes,
  syllables: lyricSyllables,
});

// Al ... le lu ia ah: two unanchored neumes after Al (the legacy fixture).
const alleluiaSyllables = syllables(
  ['Al', 'le', 'lu', 'ia', 'ah'],
  [0, 3, 4, 5, 6],
  [0, 4],
);
const alleluia = composition(
  'Stage 4C — Al ... leluia ah',
  punctums(8),
  alleluiaSyllables,
);

// Each rendered hyphen, by system, with its painted bounds.
const hyphens = (page: Page) =>
  page.locator('.score__hyphens text').evaluateAll((marks) =>
    marks.map((mark) => {
      const b = (mark as SVGTextElement).getBBox();
      return {
        system: Number(
          mark
            .closest('[data-system-index]')
            ?.getAttribute('data-system-index'),
        ),
        outgoing: mark.getAttribute('data-outgoing') === 'true',
        left: b.x,
        right: b.x + b.width,
      };
    }),
  );

// Occupied lyric edges as the layout guide defines them: the union of the
// typographic advance and the painted glyph bounds enclosed by the
// half-unit measurement guard.
const occupiedLeft = (l: RenderedLyric) =>
  Math.min(l.advanceLeft, l.inkLeft - 0.5);
const occupiedRight = (l: RenderedLyric) =>
  Math.max(l.advanceRight, l.inkRight + 0.5);

// The Stage 4C invariants, recomputed from rendered typography for every
// neighbouring pair on a system:
// - distinct words keep the quarter-em (5-unit) minimum;
// - same-word syllables keep the 1-unit precision clearance;
// - a same-word gap of at most 0.1 em (2 units) is joined, with no mark;
//   a larger one has exactly one hyphen between them, clear of both glyphs;
// - no hyphen touches any lyric's painted glyphs.
async function expectComposition(page: Page, doc: { syllables: Syllable[] }) {
  const systems = await lyricSystems(page);
  const marks = await hyphens(page);
  const boundary = new Map(doc.syllables.map((s) => [s.id, s.boundaryBefore]));
  const pairs = [];
  for (const system of systems)
    for (let i = 1; i < system.lyrics.length; i++) {
      const [a, b] = [system.lyrics[i - 1], system.lyrics[i]];
      const gap = occupiedLeft(b) - occupiedRight(a);
      const between = marks.filter(
        (m) =>
          m.system === system.index &&
          m.left >= a.inkRight - 0.05 &&
          m.right <= b.inkLeft + 0.05,
      );
      const sameWord = boundary.get(b.id) === 'continuation';
      const label = `${a.id}/${b.id} occupied gap ${gap}`;
      if (!sameWord) {
        expect(gap, label).toBeGreaterThanOrEqual(5 - 0.05);
        expect(between, `${label}: no mark between words`).toEqual([]);
      } else {
        expect(gap, label).toBeGreaterThanOrEqual(1 - 0.05);
        expect(between.length, `${label}: marks`).toBe(gap > 2 + 0.05 ? 1 : 0);
        for (const m of between) {
          expect(
            m.left - a.inkRight,
            `${label}: mark clears ${a.id}`,
          ).toBeGreaterThan(0.5);
          expect(
            b.inkLeft - m.right,
            `${label}: mark clears ${b.id}`,
          ).toBeGreaterThan(0.5);
        }
      }
      pairs.push({ a: a.id, b: b.id, gap, marks: between.length });
    }
  for (const system of systems)
    for (const m of marks.filter((m) => m.system === system.index))
      for (const l of system.lyrics)
        expect(
          m.right <= l.inkLeft + 0.05 || m.left >= l.inkRight - 0.05,
          `hyphen on system ${system.index} clears ${l.id}`,
        ).toBe(true);
  return pairs;
}

const staffRight = (page: Page, system: number) =>
  page
    .locator(`[data-system-index="${system}"] .score__staff-line`)
    .first()
    .evaluate((line) => Number(line.getAttribute('x2')));

test.describe('joined and hyphenated syllables', () => {
  for (const width of [1440, 320])
    test(`Al … le lu ia ah: one hyphen after Al, leluia joined, ah keeps word spacing at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, alleluia);
      const pairs = await expectComposition(page, alleluia);
      expect(pairs.map((p) => [p.a, p.b, p.marks])).toEqual([
        ['s0', 's1', 1],
        ['s1', 's2', 0],
        ['s2', 's3', 0],
        ['s3', 's4', 0],
      ]);
      // The one mark is on Al's system, after Al and before le.
      const [mark] = await hyphens(page);
      expect(mark.outgoing).toBe(false);
      expect(await pageIsContained(page)).toBe(true);
    });

  test('Kyrie eleison: measured clearance, no outgoing or between-word marks', async ({
    page,
  }) => {
    const kyrie = composition(
      'Kyrie eleison',
      punctums(8),
      syllables(
        ['Ky', 'ri', 'e', 'e', 'lei', 'son'],
        [0, 1, 2, 3, 4, 5],
        [0, 3],
      ),
    );
    await mountDocument(page, kyrie);
    await expectComposition(page, kyrie);
    expect((await hyphens(page)).every((m) => !m.outgoing)).toBe(true);
  });

  test('a wide Porrectus prevents joining le/lu, giving a second conditional hyphen', async ({
    page,
  }) => {
    const wide = composition(
      'Wide music — conditional continuation',
      punctums(8).map((n, i) =>
        i === 3
          ? {
              id: n.id,
              kind: 'porrectus',
              notes: [4, 0, 3].map((p, j) => ({
                id: `note${i}-${j}`,
                staffPosition: p,
              })),
            }
          : n,
      ),
      alleluiaSyllables,
    );
    await mountDocument(page, wide);
    const pairs = await expectComposition(page, wide);
    expect(pairs.find((p) => p.a === 's1')?.marks, 'le - lu').toBe(1);
    expect(await hyphens(page)).toHaveLength(2);
  });

  test('hyphens are inert decorations: aria-hidden, no pointer events, not focusable', async ({
    page,
  }) => {
    await mountDocument(page, alleluia);
    const layer = page.locator('.score__hyphens');
    await expect(layer).toHaveAttribute('aria-hidden', 'true');
    const marks = await page.locator('.score__hyphens text').evaluateAll((t) =>
      t.map((mark) => ({
        pointer: getComputedStyle(mark).pointerEvents,
        tabIndex: (mark as SVGTextElement).tabIndex,
      })),
    );
    expect(marks).toEqual([{ pointer: 'none', tabIndex: -1 }]);
    // The accessible lyric names never contain a generated mark.
    await expect(
      page.getByRole('button', { name: /^Syllable: le\./ }),
    ).toHaveCount(1);
  });
});

test.describe('marks across systems', () => {
  test('a word across systems has one outgoing mark on the source system, within the staff, and no incoming mark', async ({
    page,
  }) => {
    const outgoing = composition(
      'Word across systems',
      punctums(40),
      syllables(['Al', 'le', 'lu', 'ia', 'ah'], [0, 35, 36, 37, 38], [0, 4]),
    );
    await mountDocument(page, outgoing);
    const marks = await hyphens(page);
    expect(marks).toHaveLength(1);
    expect(marks[0].outgoing).toBe(true);
    const source = (await lyricSystems(page)).find((s) =>
      s.lyrics.some((l) => l.id === 's0'),
    );
    expect(marks[0].system).toBe(source?.index);
    expect(marks[0].right).toBeLessThanOrEqual(
      (await staffRight(page, marks[0].system)) + 0.05,
    );
    // The continuation starts its own system without a mark.
    const target = (await lyricSystems(page)).find((s) =>
      s.lyrics.some((l) => l.id === 's1'),
    );
    expect(target?.index).toBeGreaterThan(source?.index ?? 0);
    expect(marks.filter((m) => m.system === target?.index)).toEqual([]);
    await expectComposition(page, outgoing);
  });

  test('a long melisma across four or more systems: one source-system mark, no repetition on music-only systems', async ({
    page,
  }) => {
    await mountDocument(page, longBoundaries);
    expect(
      await page.locator('[data-system-index]').count(),
    ).toBeGreaterThanOrEqual(4);
    const marks = await hyphens(page);
    expect(marks.map((m) => [m.system, m.outgoing])).toEqual([[0, true]]);
    // One lyric per anchor: Ký and ri only.
    await expect(page.locator('.score__lyric')).toHaveText(['Ký', 'ri']);
  });

  test('a first source lyric near the system end reserves its outgoing mark within the staff on the normal canvas', async ({
    page,
  }) => {
    // Fill the region while leaving room for the mark and custos.
    await mountDocument(
      page,
      composition('First source lyric and outgoing reservation', punctums(2), [
        ...syllables(['a' + 'b'.repeat(46)], [0], [0]),
        {
          id: 's1',
          text: 'lelelele',
          startsAtNeumeId: 'n1',
          boundaryBefore: 'continuation',
        },
      ]),
    );
    expect(await page.locator('[data-system-index]').count()).toBe(2);
    const [mark] = await hyphens(page);
    expect(mark?.system).toBe(0);
    expect(mark?.outgoing).toBe(true);
    expect(mark.right).toBeLessThanOrEqual((await staffRight(page, 0)) + 0.05);
    const box = await page
      .locator('svg.score')
      .evaluate((svg) => (svg as SVGSVGElement).viewBox.baseVal.width);
    expect(box).toBe(720);
  });

  test('an oversized source lyric is isolated with its complete outgoing mark, reachable by local scrolling at 320px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 1100 });
    const doc = composition('Oversized source with continuation', punctums(6), [
      ...syllables(['b'.repeat(120)], [0], [0]),
      {
        id: 's1',
        text: 'lu',
        startsAtNeumeId: 'n1',
        boundaryBefore: 'continuation',
      },
    ]);
    await mountDocument(page, doc);
    const [first] = await lyricSystems(page);
    expect(first.noteIds, 'isolated').toEqual(['note0']);
    const [mark] = await hyphens(page);
    expect(mark?.outgoing).toBe(true);
    expect(mark?.system).toBe(0);
    // The canvas contains the mark, and the page itself does not overflow.
    const canvas = await page.locator('svg.score').evaluate((svg) => {
      const b = (svg as SVGSVGElement).viewBox.baseVal;
      return { left: b.x, right: b.x + b.width };
    });
    expect(canvas.right - canvas.left).toBeGreaterThan(720);
    expect(mark.right).toBeLessThanOrEqual(canvas.right);
    expect(await pageIsContained(page)).toBe(true);
    // Scroll the named region to its right edge with the keyboard: the
    // mark is then inside the visible viewport.
    const region = page.getByRole('region', { name: 'Scrollable score' });
    await region.focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 80; i++) {
      const done = await region.evaluate(
        (e) => e.scrollLeft >= e.scrollWidth - e.clientWidth - 2,
      );
      if (done) break;
      await page.keyboard.press('ArrowRight');
    }
    const visible = await page.evaluate(() => {
      const mark = document.querySelector('.score__hyphens text');
      const view = document.querySelector('.score-viewport');
      if (!mark || !view) return false;
      const m = mark.getBoundingClientRect();
      const v = view.getBoundingClientRect();
      return m.left >= v.left && m.right <= v.right;
    });
    expect(visible, 'the outgoing mark is scrolled into view').toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Stage 9C intra-syllable spacing (the shared browser-review.mjs scenarios)
// ---------------------------------------------------------------------------

// A long Ký melisma: 85 punctums with an internal division (before n30), an
// explicit clef (before n50), an earlier-written flat (above n10, owned by
// n12) and modifiers on n60, then the genuine next syllable ri at n85.
const longBoundaries = {
  title:
    'Long melisma — divisions, clef, earlier flat, modifiers and next syllable',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 4 },
  neumes: Array.from({ length: 90 }, (_, i) => ({
    id: `n${i}`,
    kind: 'punctum',
    notes: [
      {
        id: `n${i}-note`,
        staffPosition: i === 12 || i === 13 ? 5 : 3,
        ...(i === 60 ? { mora: 1, episema: true, verticalEpisema: true } : {}),
      },
    ],
  })),
  syllables: [
    {
      id: 'ky-text',
      text: 'Ký',
      startsAtNeumeId: 'n0',
      boundaryBefore: 'word',
    },
    {
      id: 'ri-text',
      text: 'ri',
      startsAtNeumeId: 'n85',
      boundaryBefore: 'continuation',
    },
  ],
  divisions: [{ id: 'division', kind: 'minima', beforeNeumeId: 'n30' }],
  clefChanges: [
    {
      id: 'clef',
      clef: { type: 'c', staffLine: 4 },
      beforeNeumeId: 'n50',
      beforeDivisionId: null,
    },
  ],
  accidentals: [
    {
      id: 'flat',
      kind: 'flat',
      ownerNoteId: 'n12-note',
      placement: { kind: 'above-note', noteId: 'n10-note' },
    },
  ],
};

// One syllable over all fourteen independent kinds, including modifiers.
let serial = 0;
const q = (p: number) => ({ id: `q${serial++}`, staffPosition: p });
const allFourteen = {
  title: 'All fourteen kinds — independent neumes on one syllable',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 4 },
  neumes: [
    {
      id: 'punctum',
      kind: 'punctum',
      notes: [
        {
          id: 'punctum-note',
          staffPosition: 3,
          mora: 1,
          episema: true,
          verticalEpisema: true,
        },
      ],
    },
    { id: 'bistropha', kind: 'bistropha', notes: [q(3), q(3)] },
    { id: 'tristropha', kind: 'tristropha', notes: [q(3), q(3), q(3)] },
    { id: 'podatus', kind: 'podatus', notes: [q(2), q(3)] },
    { id: 'clivis', kind: 'clivis', notes: [q(3), q(2)] },
    { id: 'scandicus', kind: 'scandicus', notes: [q(1), q(2), q(3)] },
    { id: 'torculus', kind: 'torculus', notes: [q(2), q(4), q(3)] },
    { id: 'climacus', kind: 'climacus', notes: [q(4), q(3), q(2)] },
    { id: 'porrectus', kind: 'porrectus', notes: [q(4), q(2), q(3)] },
    {
      id: 'pes-subpunctis',
      kind: 'pes-subpunctis',
      notes: [q(2), q(4), q(3), { ...q(2), verticalEpisema: true }, q(1)],
    },
    {
      id: 'torculus-resupinus',
      kind: 'torculus-resupinus',
      notes: [q(2), q(4), q(1), q(3)],
    },
    {
      id: 'porrectus-flexus',
      kind: 'porrectus-flexus',
      notes: [q(4), q(2), q(3), q(1)],
    },
    {
      id: 'scandicus-flexus',
      kind: 'scandicus-flexus',
      notes: [
        { id: 'sf0', staffPosition: 0, episema: true },
        { id: 'sf1', staffPosition: 1, episema: true, verticalEpisema: true },
        { id: 'sf2', staffPosition: 2, episema: true },
        { id: 'sf3', staffPosition: 1, episema: true },
      ],
    },
    {
      id: 'climacus-resupinus',
      kind: 'climacus-resupinus',
      notes: [q(4), q(3), q(1), q(2)],
    },
  ],
  syllables: [
    {
      id: 'one-syllable',
      text: 'a',
      startsAtNeumeId: 'punctum',
      boundaryBefore: 'word',
    },
  ],
  divisions: [],
  clefChanges: [],
  accidentals: [],
};

// Rendered complete-ink gaps between neighbouring neumes on each system,
// including written accidental ink, in score units.
const inkGaps = (page: Page) =>
  page.locator('[data-system-index]').evaluateAll((systems) =>
    systems.flatMap((system) => {
      const boxes = [
        ...system.querySelectorAll<SVGGElement>('[data-neume-id]'),
      ].map((n) => {
        const parts = [
          ...n.querySelectorAll<SVGGraphicsElement>(
            '.score__ink, .score__accidental-ink',
          ),
        ].map((e) => e.getBBox());
        return {
          id: n.getAttribute('data-neume-id') ?? '',
          left: Math.min(...parts.map((b) => b.x)),
          right: Math.max(...parts.map((b) => b.x + b.width)),
        };
      });
      return boxes.slice(1).map((b, i) => ({
        before: boxes[i].id,
        after: b.id,
        gap: b.left - boxes[i].right,
      }));
    }),
  );

// A client point inside a note's pointer target where hit-testing reaches
// that note (the legacy review searched a 5 × 5 grid the same way).
const ownedPoint = (page: Page, noteId: string) =>
  page.locator(`[data-note-id="${noteId}"]`).evaluate((note, id) => {
    const target = note.querySelector('.score__note-hit-target');
    if (!target) throw Error(`No target for ${id}`);
    const b = target.getBoundingClientRect();
    for (const fy of [0.5, 0.3, 0.7, 0.1, 0.9])
      for (const fx of [0.5, 0.3, 0.7, 0.1, 0.9]) {
        const x = b.x + b.width * fx;
        const y = b.y + b.height * fy;
        if (document.elementFromPoint(x, y)?.closest('[data-note-id]') === note)
          return { x, y };
      }
    return null;
  }, noteId);

// Centre a note in the window and the score viewport (setup), close any
// properties panel natively, and select it with a native click on a point
// it owns.
async function selectOwnedNote(page: Page, noteId: string, shift = false) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
  await page.locator(`[data-note-id="${noteId}"]`).evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'center' });
    const viewport = element.closest('.score-viewport');
    if (!viewport) return;
    const box = element.getBoundingClientRect();
    const frame = viewport.getBoundingClientRect();
    viewport.scrollLeft += box.x + box.width / 2 - (frame.x + frame.width / 2);
  });
  const point = await ownedPoint(page, noteId);
  expect(point, `${noteId} has a painted pointer region`).not.toBeNull();
  if (!point) return;
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.click(point.x, point.y);
  if (shift) await page.keyboard.up('Shift');
}

test.describe('intra-syllable spacing and ownership', () => {
  for (const width of [1440, 320]) {
    test(`the long melisma keeps 6-unit complete-ink gaps inside a syllable, with the division and clef as barriers, at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, longBoundaries);
      const gaps = await inkGaps(page);
      // The division before n30 and the clef before n50 block compaction;
      // n84 → n85 is the transition to the genuine next syllable, which keeps
      // the ordinary musical minimum.
      const ordinary = new Set(['n30', 'n50', 'n85']);
      for (const g of gaps.filter((g) => !ordinary.has(g.after)))
        expect(
          Math.abs(g.gap - 6),
          `${g.before}/${g.after} gap ${g.gap}`,
        ).toBeLessThan(0.1);
      for (const g of gaps.filter((g) => ordinary.has(g.after)))
        expect(g.gap, `${g.before}/${g.after} barrier`).toBeGreaterThan(6 + 1);
    });

    test(`all fourteen kinds on one syllable: native selection of every constituent, an unclipped fitted outline and clipped placement/move cues at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, allFourteen);
      // Painted getBBox ink of the compound shapes can differ from the layout
      // bounds by up to the half-unit SVG precision allowance; the exact
      // 6-unit arithmetic is pure (intra-syllable-spacing.test.ts).
      for (const g of await inkGaps(page))
        expect(
          Math.abs(g.gap - 6),
          `${g.before}/${g.after} gap ${g.gap}`,
        ).toBeLessThanOrEqual(0.5);
      for (const n of allFourteen.neumes)
        for (const { id } of n.notes) {
          await selectOwnedNote(page, id);
          await expect(
            page.locator(`[data-note-id="${id}"]`),
            id,
          ).toHaveAttribute('aria-pressed', 'true');
          await expect(page.locator(`[data-note-id="${id}"]`)).toBeFocused();
        }
      // Shift+click on the selected bistropha note selects the whole neume.
      await selectOwnedNote(page, allFourteen.neumes[1].notes[0].id);
      await selectOwnedNote(page, allFourteen.neumes[1].notes[0].id, true);
      await expect(
        page.locator('[data-selected-neume-id="bistropha"]'),
      ).toHaveCount(1);
      const outline = await cueGeometry(page, '.score__neume-selection');
      expect(outline.clipPath, 'outline is not clipped').toBeNull();
      expect(outline.outerLeft).toBeLessThanOrEqual(outline.inkLeft + 0.05);
      expect(outline.outerRight).toBeGreaterThanOrEqual(
        outline.inkRight - 0.05,
      );
      for (const n of outline.neighbours)
        expect(
          n.left >= outline.outerRight - 0.01 ||
            n.right <= outline.outerLeft + 0.01,
        ).toBe(true);
      // Placement context, then lyric-move targets, use ownership clips.
      await primary(page, 'Punctum').click();
      const context = await cueGeometry(page, '.score__placement-context');
      expect(context.clipPath).toBe(`url(#${context.ownClipId})`);
      await page.keyboard.press('Escape');
      await clickLyric(page, 'one-syllable');
      await page.getByRole('button', { name: /^Move syllable:/ }).click();
      await expect(page.locator('.score__move-target').first()).toBeAttached();
      const clipped = await page
        .locator('.score__move-target')
        .evaluateAll((targets) =>
          targets
            .filter((t) =>
              t.closest('[data-neume-id]')?.querySelector('clipPath'),
            )
            .map((t) => t.getAttribute('clip-path')),
        );
      expect(clipped.length).toBeGreaterThan(0);
      expect(clipped.every((c) => c?.startsWith('url(#'))).toBe(true);
      await page.keyboard.press('Escape');
    });
  }

  test('the bundled Kyrie XI: its four eleison melismas are compacted without changing the document', async ({
    page,
  }) => {
    const kyrieUrl = new URL(
      '../../src/editor/examples/Kyrie-XI.chant.json',
      import.meta.url,
    );
    const { document } = JSON.parse(await readFile(kyrieUrl, 'utf8')) as {
      document: {
        neumes: { id: string; kind: string }[];
        syllables: { text: string; startsAtNeumeId: string }[];
      };
    };
    await mountDocument(page, document);
    const gaps = await inkGaps(page);
    const index = (id: string) => document.neumes.findIndex((n) => n.id === id);
    const spans = document.syllables.flatMap((s, i) => {
      if (s.text !== 'e') return [];
      const start = index(s.startsAtNeumeId);
      const next = document.syllables[i + 1];
      const end = next ? index(next.startsAtNeumeId) : document.neumes.length;
      const neumes = document.neumes.slice(start, end);
      return neumes.length === 3 && neumes[0].kind === 'scandicus'
        ? [neumes]
        : [];
    });
    expect(spans, 'four bundled eleison melismas').toHaveLength(4);
    for (const neumes of spans)
      for (let i = 1; i < neumes.length; i++) {
        const g = gaps.find(
          (g) => g.before === neumes[i - 1].id && g.after === neumes[i].id,
        );
        expect(g, `${neumes[i].id} on the same system`).toBeDefined();
        expect(Math.abs((g?.gap ?? 0) - 6)).toBeLessThan(0.1);
      }
    // Displaying it changes nothing: loading writes no cache.
    expect(await cachedText(page)).toBeNull();
  });
});

test.describe('dense reflow, history and placement', () => {
  const focusedSystem = (page: Page) =>
    page.evaluate(
      () =>
        document.activeElement
          ?.closest('[data-system-index]')
          ?.getAttribute('data-system-index') ?? null,
    );
  // The last note on the first system: provisional music-only spacing (no
  // compaction) moves it to a later system.
  const lastOnFirstSystem = (page: Page) =>
    page
      .locator('[data-system-index="0"] [data-note-id]')
      .last()
      .getAttribute('data-note-id');

  test('font invalidation reparents the focused note to a later system and back without losing focus; editor focus is never stolen', async ({
    page,
  }) => {
    await mountDocument(page, longBoundaries);
    const moving = (await lastOnFirstSystem(page)) ?? '';
    await selectOwnedNote(page, moving);
    await noteProperties(page).click();
    await expect(page.locator(`[data-note-id="${moving}"]`)).toBeFocused();
    const measured = Number(await focusedSystem(page));

    // Controlled setup: the FontFaceSet events drive the measurement adapter.
    await page.evaluate(() =>
      document.fonts.dispatchEvent(new Event('loading')),
    );
    await expect
      .poll(async () => Number(await focusedSystem(page)))
      .toBeGreaterThan(measured);
    await expect(page.locator(`[data-note-id="${moving}"]`)).toBeFocused();
    await page.evaluate(() =>
      document.fonts.dispatchEvent(new Event('loadingdone')),
    );
    await expect
      .poll(async () => Number(await focusedSystem(page)))
      .toBe(measured);
    await expect(page.locator(`[data-note-id="${moving}"]`)).toBeFocused();

    // Deliberate focus on an editor control during reflow wins.
    await page.evaluate(() =>
      document.fonts.dispatchEvent(new Event('loading')),
    );
    const language = page.getByRole('combobox', { name: 'Lyric language' });
    await language.focus();
    await page.evaluate(() =>
      document.fonts.dispatchEvent(new Event('loadingdone')),
    );
    await frames(page);
    await frames(page);
    await expect(language).toBeFocused();
  });

  test('a native pitch edit, Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z restore the exact saved document in one consistent native version', async ({
    page,
  }) => {
    await mountDocument(page, longBoundaries);
    const moving = (await lastOnFirstSystem(page)) ?? '';
    await selectOwnedNote(page, moving);
    await noteProperties(page).click();
    await page.keyboard.press('ArrowUp');
    // The first edit writes the cache.
    await expect.poll(() => cachedText(page)).not.toBeNull();
    const edited = await saved(page);
    const pitch = (document: { neumes: SavedFile['document']['neumes'] }) =>
      document.neumes.flatMap((n) => n.notes).find((n) => n.id === moving)
        ?.staffPosition;
    expect(pitch(edited.document)).toBe((pitch(longBoundaries) ?? 0) + 1);
    await page.keyboard.press('ControlOrMeta+z');
    await expect
      .poll(async () => (await saved(page)).document)
      .toEqual(longBoundaries);
    // Not a hard-coded version: the app keeps writing its one native format.
    expect((await saved(page)).version).toBe(edited.version);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect
      .poll(async () => (await saved(page)).document)
      .toEqual(edited.document);
    expect((await saved(page)).version).toBe(edited.version);
  });

  test('placement at the division slot on the second system: hover shows an inert caret and ghost without reflow; the click inserts there with anchors unchanged', async ({
    page,
  }) => {
    await mountDocument(page, longBoundaries);
    await primary(page, 'Punctum').click();
    // Hover the slot between n29's ink and the division's ink, on the staff
    // of the division's system.
    const slot = await page
      .locator('[data-division-id="division"]')
      .evaluate((division) => {
        const bar = division
          .querySelector<SVGGraphicsElement>('.score__division-ink')
          ?.getBBox();
        const before = document
          .querySelector<SVGGraphicsElement>(
            '[data-neume-id="n29"] .score__ink',
          )
          ?.getBBox();
        const system = division
          .closest('[data-system-index]')
          ?.getAttribute('data-system-index');
        if (!bar || !before || !system) throw Error('Missing slot');
        return {
          x: (before.x + before.width + bar.x) / 2,
          system: Number(system),
        };
      });
    expect(slot.system, 'the division is on a later system').toBeGreaterThan(0);
    const point = await staffPoint(page, 3, slot);
    expect(point.onScore, 'the score is the pointer target').toBe(true);
    const stationary = () =>
      page.evaluate(
        () =>
          (document.querySelector('svg.score')?.getAttribute('viewBox') ?? '') +
          [...document.querySelectorAll('[data-note-id]')]
            .map((e) =>
              e
                .closest('[data-system-index]')
                ?.getAttribute('data-system-index'),
            )
            .join(','),
      );
    const before = await stationary();
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('.score__placement-ghost')).toHaveCount(1);
    const preview = await page.evaluate(() => {
      const caret = document.querySelector('.score__placement-caret line');
      const ghost = document.querySelector('.score__placement-ghost');
      return {
        caret: Number(caret?.getAttribute('x1')),
        ink: ghost?.querySelectorAll('path, rect').length ?? 0,
        hidden: ghost?.parentElement?.getAttribute('aria-hidden'),
        pointer: ghost?.parentElement
          ? getComputedStyle(ghost.parentElement).pointerEvents
          : null,
      };
    });
    expect(preview.ink).toBeGreaterThan(0);
    expect(preview.hidden).toBe('true');
    expect(preview.pointer).toBe('none');
    expect(await stationary(), 'hover does not reflow').toBe(before);

    const ids = await renderedNeumeIds(page);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(() => cachedText(page)).not.toBeNull();
    const inserted = await saved(page);
    expect(inserted.document.neumes).toHaveLength(
      longBoundaries.neumes.length + 1,
    );
    const added = inserted.document.neumes.find((n) => !ids.includes(n.id));
    // Inserted at the caret: immediately before n30, after the division's
    // preceding neume.
    const at = inserted.document.neumes.findIndex((n) => n.id === added?.id);
    expect(inserted.document.neumes[at + 1]?.id).toBe('n30');
    expect(inserted.document.syllables, 'anchors unchanged').toEqual(
      longBoundaries.syllables,
    );
    await expect(page.locator('svg.score')).toBeFocused();
    await page.keyboard.press('Escape');
    if (await noteProperties(page).isVisible())
      await noteProperties(page).click();
    await page.keyboard.press('ControlOrMeta+z');
    await expect
      .poll(async () => (await saved(page)).document)
      .toEqual(longBoundaries);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect
      .poll(async () => (await saved(page)).document)
      .toEqual(inserted.document);
    expect((await saved(page)).version).toBe(inserted.version);
  });
});
