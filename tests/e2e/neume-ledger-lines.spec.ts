import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { clickClef, initialClef } from './helpers/clefs.ts';
import { previewOrigin } from './helpers/origins.ts';
import {
  chevron,
  clickNote,
  distinctIds,
  familyMenu,
  ghost,
  hydrate,
  menus,
  neume,
  note,
  ownerAtCentre,
  primary,
  savedDocument,
  staffPoint,
  tools,
  type SavedDocument,
  type SavedNeume,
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
import { pageIsContained, revealCentered } from './helpers/score.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// M2.14A: the Stage 11A neume ledger-line driver
// (docs/verification/neume-ledger-lines/browser-check.mjs, retired in
// M2.14A), ported to Playwright. Contracts: docs/layout-and-rendering.md "Ledger lines",
// "Neumes (Stage 11A)", "Canvas containment and extreme pitches
// (owner-accepted)" and "System containment (Stage 11B)";
// docs/engraving-metrics.md "Ledger lines (Stage 11A)". The ledger
// arithmetic and per-family derivation are Vitest contracts
// (ledger-lines.test.ts, ledger-modifiers.test.ts); these tests keep what
// needs a browser: painted geometry, paint order, hit testing, real pointer
// placement, selection outlines, clipping and print media. Crosswalk:
// docs/verification/neume-ledger-lines/README.md.
test.use({ baseURL: previewOrigin });

const max = Number.MAX_SAFE_INTEGER;
// Drawing metrics (engraving-metrics.md): 1.5-unit strokes, 24 units apart;
// the staff's bottom line is position 0 and its top line position 6.
const thickness = 1.5;
const spacing = 24;

const fixtures = new URL(
  '../../docs/verification/neume-ledger-lines/',
  import.meta.url,
);
const etJesumText = () =>
  readFile(new URL('et-jesum.chant.json', fixtures), 'utf8');
const ribbonText = () =>
  readFile(new URL('extreme-ribbon-continuation.chant.json', fixtures), 'utf8');

// A native v10 file under C3 with the given neumes.
const chant = (
  title: string,
  neumes: SavedNeume[],
  accidentals: SavedDocument['accidentals'] = [],
) => ({
  format: 'gregorian-chant-editor',
  version: 10,
  document: {
    title,
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes,
    syllables: [],
    divisions: [],
    clefChanges: [],
    accidentals,
  },
});

interface Run {
  neume: string | null;
  ghost: boolean;
  palette: boolean;
  /** The complete derived count (`data-ledger-count`). */
  count: number;
  /** The painted count: smaller only when the run is limited to its band. */
  painted: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The owning system's bottom staff line (null outside a system). */
  bottomStaff: number | null;
  /** Painted before (behind) the body ink of the same neume. */
  behind: boolean;
  /** Decorative: aria-hidden, pointer-events none and never focusable. */
  inert: boolean;
}

// Every rendered neume ledger run, read from the page: the attributes are
// SVG user units, and the system frame comes from the owning system group.
const ledgers = (page: Page): Promise<Run[]> =>
  page.locator('.score__ledger-run').evaluateAll((rects) =>
    rects.map((r) => {
      const n = (name: string) => Number(r.getAttribute(name));
      const system = r.closest<SVGGElement>('[data-system-index]');
      const count = Number(r.getAttribute('data-ledger-count'));
      return {
        neume:
          r.closest<SVGElement>('[data-neume-id]')?.dataset.neumeId ?? null,
        ghost: r.closest('.score__placement-ghost') !== null,
        palette: r.closest('svg.score') === null,
        count,
        painted: Number(r.getAttribute('data-painted-ledger-count') ?? count),
        x: n('x'),
        y: n('y'),
        width: n('width'),
        height: n('height'),
        bottomStaff: system ? Number(system.dataset.bottomStaff) : null,
        behind:
          r
            .closest('.score__ledgers')
            ?.nextElementSibling?.classList.contains('score__ink') ?? false,
        inert:
          getComputedStyle(r).pointerEvents === 'none' &&
          r.closest('[aria-hidden="true"]') !== null &&
          r.closest('[tabindex]') === null,
      };
    }),
  );
const committed = async (page: Page, id: string) =>
  (await ledgers(page)).filter((r) => r.neume === id && !r.ghost);
const ledgerTotal = (runs: Run[]) => runs.reduce((sum, r) => sum + r.count, 0);

// The expected rect of a single run at a level count beyond the staff:
// below it the innermost stroke is at -2 (one space under the bottom line);
// above it at 8 (one space over the top line, 96 units above the bottom).
function expectRunAt(run: Run, side: 'below' | 'above', count: number) {
  expect(run.bottomStaff).not.toBeNull();
  const bottom = run.bottomStaff ?? NaN;
  const top =
    side === 'below'
      ? bottom + spacing
      : bottom - 4 * spacing - spacing * (count - 1);
  expect(run.count).toBe(count);
  expect(run.y).toBe(top - thickness / 2);
  expect(run.height).toBe((count - 1) * spacing + thickness);
}

const pitchOf = async (page: Page, neumeId: string, index = 0) =>
  (await savedDocument(page)).neumes.find((n) => n.id === neumeId)?.notes[
    index
  ];

for (const width of [1440, 320]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('Et Jesum: one decorative ledger at -2 under Je only, 18 units wide, behind its head', async ({
      page,
    }) => {
      await hydrate(page, JSON.parse(await etJesumText()));
      const runs = await ledgers(page);
      expect(runs.map((r) => [r.neume, r.count])).toEqual([['je', 1]]);
      const [run] = runs;
      expectRunAt(run, 'below', 1);
      // An 18-unit ledger: the 12-unit head column plus 3 units each side.
      expect(run.width).toBe(18);
      expect(run.behind, 'painted before the notehead ink').toBe(true);
      expect(run.inert, 'decorative, not a target').toBe(true);
      // Derived ink adds no targets: still one per note.
      await expect(page.locator('[data-note-id]')).toHaveCount(4);
      // Hit testing on the painted stroke (its left overhang, beside the
      // head) never reaches the ledger itself.
      const ledger = page.locator('[data-neume-id="je"] .score__ledger-run');
      await revealCentered(ledger);
      const hit = await ledger.evaluate((r) => {
        const box = r.getBoundingClientRect();
        const target = document.elementFromPoint(box.x + 1, box.y + 0.5);
        return target?.classList.contains('score__ledger-run') ?? null;
      });
      expect(hit, 'the stroke is not a pointer target').toBe(false);
    });

    test('export writes no ledger data; import, a melody-preserving clef change, Undo and Redo re-derive the ledgers', async ({
      page,
    }) => {
      const source = JSON.parse(await etJesumText());
      await hydrate(page, source);
      const original = await ledgers(page);
      const { text } = await exportThroughDownload(page);
      expect(text, 'derived ink is never persisted').not.toMatch(
        /"ledger\w*"\s*:/i,
      );
      expect(comparableDocument(JSON.parse(text))).toEqual(source.document);
      await answerNextConfirm(page, true, () =>
        documentAction(page, 'New').click(),
      );
      await expect(page.locator('.score__ledger-run')).toHaveCount(0);
      await answerNextConfirm(page, true, () =>
        importThroughFileInput(page, text),
      );
      await expect.poll(() => ledgers(page)).toEqual(original);

      // C4 → C3 with the melody kept moves every note down two positions;
      // the ledgers follow the pitches, nothing is stored.
      await clickClef(initialClef(page));
      await page.keyboard.press('ArrowDown');
      await expect
        .poll(async () =>
          (await savedDocument(page)).neumes.map((n) =>
            n.notes.map((x) => x.staffPosition),
          ),
        )
        .toEqual([[-2], [-5], [-3, -2]]);
      expect((await cachedText(page)) ?? '').not.toMatch(/"ledger\w*"\s*:/i);
      await expect
        .poll(async () => (await ledgers(page)).map((r) => [r.neume, r.count]))
        .toEqual([
          ['et', 1],
          ['je', 2],
          ['sum', 1],
        ]);
      // Je's Punctum at -5 has one two-level ledger run.
      expectRunAt((await committed(page, 'je'))[0], 'below', 2);
      await undo(page).click();
      await expect.poll(() => ledgers(page)).toEqual(original);
      await redo(page).click();
      await expect
        .poll(async () => (await ledgers(page)).map((r) => r.count))
        .toEqual([1, 2, 1]);
    });

    test('keyboard transposition below and above the staff keeps the note identity; Undo, Redo and refresh re-derive the ledgers', async ({
      page,
    }) => {
      await hydrate(
        page,
        chant('Ledger transposition', [
          neume('punctum', 'low', [-1]),
          neume('punctum', 'high', [7]),
        ]),
      );
      // Positions -1 and 7 are the adjacent outside spaces: no ledger.
      await expect(page.locator('.score__ledger-run')).toHaveCount(0);
      const walk = async (
        id: string,
        side: 'below' | 'above',
        path: number[],
        expected: Record<number, number>,
      ) => {
        await clickNote(page, `${id}-0`);
        for (const pitch of path) {
          const previous = (await pitchOf(page, id))?.staffPosition ?? NaN;
          await page.keyboard.press(pitch < previous ? 'ArrowDown' : 'ArrowUp');
          await expect
            .poll(async () => await pitchOf(page, id))
            .toEqual({ id: `${id}-0`, staffPosition: pitch });
          await expect(note(page, `${id}-0`)).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          const runs = await committed(page, id);
          expect(ledgerTotal(runs), `ledgers at ${pitch}`).toBe(
            expected[pitch],
          );
          if (expected[pitch]) expectRunAt(runs[0], side, expected[pitch]);
        }
      };
      await walk('low', 'below', [-2, -3, -4, -3, -2, -1], {
        [-1]: 0,
        [-2]: 1,
        [-3]: 1,
        [-4]: 2,
      });
      await walk('high', 'above', [8, 9, 10], { 8: 1, 9: 1, 10: 2 });

      // Undo the last three edits (high 10 → 7), then three more (low back
      // to -4); Redo one (low -3).
      for (let i = 0; i < 6; i++) await undo(page).click();
      await expect
        .poll(async () => (await pitchOf(page, 'low'))?.staffPosition)
        .toBe(-4);
      expect((await pitchOf(page, 'high'))?.staffPosition).toBe(7);
      expectRunAt((await committed(page, 'low'))[0], 'below', 2);
      expect(await committed(page, 'high')).toEqual([]);
      await redo(page).click();
      await expect
        .poll(async () => (await pitchOf(page, 'low'))?.staffPosition)
        .toBe(-3);
      expectRunAt((await committed(page, 'low'))[0], 'below', 1);

      // Refresh restores the score from the cache without writing; the
      // ledgers are derived again from the pitch alone.
      const bytes = await cachedText(page);
      await page.reload();
      await expect(note(page, 'low-0')).toBeVisible();
      expect(await cachedText(page)).toBe(bytes);
      expectRunAt((await committed(page, 'low'))[0], 'below', 1);
    });

    test('compound, repeated, liquescent, ribbon and diamond figures; marks and a flat stay clear of every stroke; the outline encloses the ledgers', async ({
      page,
    }) => {
      await hydrate(
        page,
        chant(
          'Ledger specimen',
          [
            neume('punctum', 'high', [9], { 0: { verticalEpisema: true } }),
            neume('podatus', 'pes', [-4, -2]),
            neume('clivis', 'clivis', [-2, -5], {
              0: { episema: true },
              1: { mora: 1 },
            }),
            neume('porrectus', 'porrectus', [-2, -5, -2]),
            neume('tristropha', 'tri', [-3, -3, -3]),
            { ...neume('clivis', 'ceph', [9, 8]), liquescence: 'diminutive' },
            neume('climacus', 'climacus', [10, 9, 8, 7]),
            neume('punctum', 'flat', [-4]),
            neume('punctum', 'plain', [3]),
          ],
          [{ id: 'b', kind: 'flat', ownerNoteId: 'flat-0' }],
        ),
      );
      const runs = await ledgers(page);
      const of = (id: string) => runs.filter((r) => r.neume === id);
      expect(of('plain'), 'in-staff neume has none').toEqual([]);
      expect(runs.every((r) => r.behind && r.inert && !r.ghost)).toBe(true);
      expect(
        runs.every((r) => r.painted === r.count),
        'nothing near the staff is clipped',
      ).toBe(true);
      // Stacked heads share one run.
      expect(of('pes').map((r) => r.count)).toEqual([2]);
      // A ribbon's endpoints use their own 12-unit cells: never bridged.
      const ribbon = of('porrectus').sort((a, b) => a.x - b.x);
      expect(ribbon.length).toBeGreaterThanOrEqual(2);
      expect(ribbon.at(-1)?.x ?? 0).toBeGreaterThan(
        (ribbon[0]?.x ?? 0) + (ribbon[0]?.width ?? 0),
      );
      // Touching repeated-note overhangs merge into one 54-unit stroke.
      expect(of('tri').map((r) => [r.count, r.width])).toEqual([[1, 54]]);
      expect(of('ceph').length).toBeGreaterThanOrEqual(1);
      // Climacus [10, 9, 8, 7]: the first head alone at level 10; at level
      // 8 its column and the touching diamond overhangs form one stroke.
      const climacus = of('climacus').sort((a, b) => a.y - b.y);
      expect(climacus.map((r) => [r.count, r.x])).toEqual([
        [1, climacus[0].x],
        [1, climacus[0].x],
      ]);
      expect(climacus[0].width).toBe(18);
      expect(climacus[1].width).toBeGreaterThan(18 + 14);
      expect(of('high').map((r) => r.count)).toEqual([1]);

      // Signs (episemata and mora are rects; heads and stems are paths) are
      // never level with any ledger stroke of their neume, checked per
      // stroke rather than against the run's envelope.
      const signs = await page.evaluate(() => {
        let rects = 0;
        const overlaps: string[] = [];
        for (const g of document.querySelectorAll<SVGGElement>(
          'svg.score [data-neume-id]',
        )) {
          const strokes = [...g.querySelectorAll('.score__ledger-run')].flatMap(
            (r) =>
              Array.from(
                { length: Number(r.getAttribute('data-ledger-count')) },
                (_, i) => ({
                  x: Number(r.getAttribute('x')),
                  w: Number(r.getAttribute('width')),
                  y: Number(r.getAttribute('y')) + i * 24,
                }),
              ),
          );
          for (const s of g.querySelectorAll<SVGRectElement>(
            '.score__ink rect',
          )) {
            rects++;
            const b = s.getBBox();
            for (const t of strokes)
              if (
                b.x < t.x + t.w &&
                b.x + b.width > t.x &&
                b.y < t.y + 1.5 &&
                b.y + b.height > t.y
              )
                overlaps.push(g.dataset.neumeId ?? '');
          }
        }
        return { rects, overlaps };
      });
      expect(signs.rects, 'the specimen has its three signs').toBeGreaterThan(
        2,
      );
      expect(signs.overlaps, 'marks never overlap ledger strokes').toEqual([]);

      // The prefix flat ends before its owner's ledger and stays an
      // independently selectable glyph.
      const glyph = page.locator('[data-accidental-id="b"]');
      const flat = await page.evaluate(() => {
        const ink = document.querySelector<SVGGraphicsElement>(
          '[data-accidental-id="b"] .score__accidental-ink',
        );
        const run = document.querySelector(
          '[data-neume-id="flat"] .score__ledger-run',
        );
        if (!ink || !run) return null;
        const b = ink.getBBox();
        return { right: b.x + b.width, ledger: Number(run.getAttribute('x')) };
      });
      expect(flat).not.toBeNull();
      expect(flat?.right ?? Infinity).toBeLessThan(flat?.ledger ?? -Infinity);
      await revealCentered(glyph);
      await glyph.focus();
      await page.keyboard.press('Enter');
      await expect(glyph).toHaveAttribute('aria-pressed', 'true');

      // Whole-neume selection: the outline (from complete bounds) encloses
      // the ledger ink.
      await page.keyboard.press('Escape');
      await note(page, 'pes-0').focus();
      await page.keyboard.press('Shift+Enter');
      const outline = page.locator('.score__neume-selection');
      await expect(outline).toHaveCount(1);
      const encloses = await page.evaluate(() => {
        const o = document.querySelector<SVGGraphicsElement>(
          '.score__neume-selection',
        );
        const r = document.querySelector<SVGGraphicsElement>(
          '[data-neume-id="pes"] .score__ledger-run',
        );
        if (!o || !r) return null;
        const a = o.getBBox();
        const b = r.getBBox();
        return (
          a.x <= b.x &&
          a.x + a.width >= b.x + b.width &&
          a.y <= b.y &&
          a.y + a.height >= b.y + b.height
        );
      });
      expect(encloses, 'selection outline encloses the ledger ink').toBe(true);
    });

    test('a copied ledger neume pastes as a whole with its derived ledgers; Undo removes it', async ({
      page,
    }) => {
      const file = chant('Ledger clipboard', [
        neume('podatus', 'pes', [-4, -2]),
        neume('punctum', 'plain', [3]),
      ]);
      await hydrate(page, file);
      await note(page, 'pes-0').focus();
      await page.keyboard.press('Shift+Enter');
      await page.getByRole('button', { name: 'Copy selected music' }).click();
      await page.getByRole('button', { name: /^Paste / }).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes.length)
        .toBe(3);
      const { neumes } = await savedDocument(page);
      expect(distinctIds(neumes)).toBe(true);
      const copies = neumes.filter((n) => n.kind === 'podatus');
      expect(copies.map((n) => n.notes.map((x) => x.staffPosition))).toEqual([
        [-4, -2],
        [-4, -2],
      ]);
      for (const copy of copies)
        expect((await committed(page, copy.id)).map((r) => r.count)).toEqual([
          2,
        ]);
      await undo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toEqual(file.document.neumes);
      await expect(page.locator('.score__ledger-run')).toHaveCount(1);
    });

    test('deep high and low ledgers are complete inside their system and the canvas, also under print media', async ({
      page,
      browserName,
    }) => {
      await hydrate(
        page,
        chant('Deep ledgers', [
          neume('punctum', 'deep', [-12]),
          neume('punctum', 'top', [15]),
        ]),
      );
      const contained = () =>
        page.evaluate(() => {
          const svg = document.querySelector<SVGSVGElement>('svg.score');
          if (!svg) return null;
          const v = svg.viewBox.baseVal;
          return [...svg.querySelectorAll('.score__ledger-run')].map((r) => {
            const g = r.closest<SVGGElement>('[data-system-index]');
            const y = Number(r.getAttribute('y'));
            const bottom = y + Number(r.getAttribute('height'));
            const box = r.getBoundingClientRect();
            return {
              inCanvas: v.y <= y && bottom <= v.y + v.height,
              inBand:
                Number(g?.dataset.musicTop) <= y &&
                bottom <= Number(g?.dataset.musicBottom),
              display: getComputedStyle(r).display,
              painted: box.width > 0 && box.height > 0,
            };
          });
        });
      const runs = await ledgers(page);
      expect(runs.map((r) => [r.neume, r.count, r.painted])).toEqual([
        ['deep', 6, 6],
        ['top', 4, 4],
      ]);
      expectRunAt(runs[0], 'below', 6);
      expectRunAt(runs[1], 'above', 4);
      const screen = await contained();
      expect(screen).toEqual([
        { inCanvas: true, inBand: true, display: 'inline', painted: true },
        { inCanvas: true, inBand: true, display: 'inline', painted: true },
      ]);

      await page.emulateMedia({ media: 'print' });
      expect(await contained()).toEqual(screen);
      expect(await ledgers(page)).toEqual(runs);
      if (browserName === 'chromium') {
        // Playwright's PDF output is Chromium-only.
        const pdf = await page.pdf({ printBackground: true });
        expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
        expect(pdf.length).toBeGreaterThan(1000);
      }
      await page.emulateMedia({ media: null });
    });

    test('a real-pointer Climacus ghost below the bottom line shows the ledger it commits; near the staff end the clamped ghost keeps its ledger inside the staff', async ({
      page,
    }) => {
      await hydrate(
        page,
        chant('Ledger placement', [neume('punctum', 'a', [3])]),
      );
      await primary(page, 'Climacus').click();
      const systemBottom = () =>
        page
          .locator('[data-system-index="0"]')
          .evaluate((g) => Number((g as SVGGElement).dataset.bottomStaff));
      // Hover at a score x on the bottom line with whole-pixel input (both
      // browsers), and map the actual pointer back to score units.
      const hover = async (x: number) => {
        const exact = await staffPoint(page, 0, { x });
        expect(exact.onScore, 'the score is the pointer target').toBe(true);
        const point = { x: Math.round(exact.x), y: Math.round(exact.y) };
        await page.mouse.move(point.x, point.y);
        await expect(ghost(page).first()).toBeVisible();
        const scoreX = await page.evaluate(({ x, y }) => {
          const svg = document.querySelector<SVGSVGElement>('svg.score');
          const m = svg?.getScreenCTM()?.inverse();
          return m ? new DOMPoint(x, y).matrixTransform(m).x : NaN;
        }, point);
        return { point, scoreX };
      };
      // Each run relative to the first head's ink (x) and the staff (y), for
      // the ghost (neumeId null) or a committed neume.
      const relative = async (neumeId: string | null, bottom: number) => {
        const root =
          neumeId === null
            ? '.score__placement-ghost'
            : `[data-neume-id="${neumeId}"]`;
        const head = await page
          .locator(`${root} .score__ink path`)
          .first()
          .evaluate((p) => (p as SVGGraphicsElement).getBBox().x);
        return (await ledgers(page))
          .filter((r) => (neumeId === null ? r.ghost : r.neume === neumeId))
          .map((r) => ({
            count: r.count,
            dx: r.x - head,
            dy: r.y - bottom,
            width: r.width,
            head,
          }));
      };

      const { scoreX } = await hover(400);
      const bottom = await systemBottom();
      const preview = await relative(null, bottom);
      // The default Climacus [0, -1, -2] shows its -2 ledger, under the
      // lone -2 diamond: a 14-unit column gives a 20-unit ledger.
      expect(preview.map((r) => [r.count, r.dy, r.width])).toEqual([
        [1, spacing - thickness / 2, 20],
      ]);
      // The ghost's first head (12 units wide) stays on the pointer.
      expect(Math.abs((preview[0]?.head ?? NaN) + 6 - scoreX)).toBeLessThan(
        0.05,
      );
      await page.mouse.down();
      await page.mouse.up();
      await expect
        .poll(async () => (await savedDocument(page)).neumes.length)
        .toBe(2);
      const placed = (await savedDocument(page)).neumes.find(
        (n) => n.kind === 'climacus',
      );
      expect(placed?.notes.map((n) => n.staffPosition)).toEqual([0, -1, -2]);
      const commit = await relative(placed?.id ?? '', await systemBottom());
      // The ghost is drawn at the fractional pointer x, so its offset
      // differs from the commit's only in float noise.
      expect(commit).toHaveLength(preview.length);
      commit.forEach((run, i) => {
        const ghostRun = preview[i];
        expect([run.count, run.dy, run.width]).toEqual([
          ghostRun.count,
          ghostRun.dy,
          ghostRun.width,
        ]);
        expect(Math.abs(run.dx - ghostRun.dx)).toBeLessThan(0.01);
      });

      // Near the staff end the measured ghost, ledger included, is clamped
      // inside the staff (3 units before its right end).
      await hover(652);
      const staffRight = await page
        .locator('svg.score .score__staff-line')
        .first()
        .evaluate((l) => Number(l.getAttribute('x2')));
      const edge = (await ledgers(page)).filter((r) => r.ghost);
      expect(edge).toHaveLength(1);
      expect(edge[0].x + edge[0].width).toBeLessThanOrEqual(
        staffRight - 3 + 0.01,
      );
      await page.keyboard.press('Escape');
    });

    test('palette and family-menu icons are staffless: no ledger ink; the page never overflows horizontally', async ({
      page,
    }) => {
      await hydrate(
        page,
        chant('Ledger palette', [neume('punctum', 'low', [-4])]),
      );
      // The icons are rendered silhouettes, and the score has its ledger.
      await expect(tools(page).locator('svg').first()).toBeVisible();
      await expect(page.locator('svg.score .score__ledger-run')).toHaveCount(1);
      // Climacus variants descend beyond the staff from any entry pitch.
      await chevron(page, 'Climacus').click();
      await expect(familyMenu(page, 'Climacus')).toBeVisible();
      await expect(
        familyMenu(page, 'Climacus').locator('svg').first(),
      ).toBeVisible();
      expect((await ledgers(page)).filter((r) => r.palette)).toEqual([]);
      await expect(tools(page).locator('.score__ledger-run')).toHaveCount(0);
      await expect(menus(page).locator('.score__ledger-run')).toHaveCount(0);
      expect(await pageIsContained(page)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(menus(page)).toHaveCount(0);
      expect(await pageIsContained(page)).toBe(true);
    });

    test('extreme valid pitches (±MAX_SAFE_INTEGER): bounded systems and painted ledgers, complete derived counts, usable pointer and keyboard editing, exact Undo', async ({
      page,
    }) => {
      const extremeNeumes: SavedNeume[] = [
        neume('punctum', 'near', [3]),
        // Authored bodies spanning from the staff to a distant pitch.
        neume('podatus', 'span-pes', [3, max]),
        neume('porrectus', 'span-porrectus', [max, 3, 4]),
      ];
      for (let i = 0; i < 24; i++) {
        // MAX_SAFE_INTEGER is a B under C3 (the flat's owner); the low side
        // stays a few steps inside so every effective degree remains safe.
        const at = i % 2 ? max : -max + 8;
        extremeNeumes.push(
          i % 4 === 0
            ? neume('punctum', `far${i}`, [at], {
                0: { mora: 1, episema: true, verticalEpisema: true },
              })
            : i % 4 === 1
              ? neume('punctum', `far${i}`, [at], {
                  0: { form: 'virga', episema: true },
                })
              : i % 4 === 2
                ? {
                    ...neume('podatus', `far${i}`, [at, at + 1], {
                      0: { episema: true },
                    }),
                    liquescence: 'diminutive',
                  }
                : neume('podatus', `far${i}`, [at - 2, at], {
                    0: { form: 'quilisma' },
                    1: { verticalEpisema: true },
                  }),
        );
      }
      const extreme = chant('Extreme ledgers', extremeNeumes, [
        { id: 'far-flat', kind: 'flat', ownerNoteId: 'far1-0' },
      ]);
      await hydrate(page, extreme);

      // Stage 11B containment: each system's band clips its musical ink;
      // nothing painted (neume and custos ledgers, outlines) exceeds its own
      // band by more than one ledger space, while every derived count stays
      // complete.
      const painted = () =>
        page.evaluate(() => {
          const svg = document.querySelector<SVGSVGElement>('svg.score');
          if (!svg) throw Error('No score');
          const v = svg.viewBox.baseVal;
          const frame = (e: Element) => {
            const g = e.closest<SVGGElement>('[data-system-index]');
            return g
              ? {
                  top: Number(g.dataset.musicTop),
                  bottom: Number(g.dataset.musicBottom),
                  staff: Number(g.dataset.bottomStaff),
                }
              : null;
          };
          const rects = [
            ...svg.querySelectorAll<SVGRectElement>(
              '.score__ledger-run, .score__custos-ledgers, .score__neume-selection, .score__range-selection',
            ),
          ]
            .filter((r) => !r.closest('.score__placement-ghost'))
            .map((r) => ({
              cls: r.getAttribute('class') ?? '',
              y: Number(r.getAttribute('y')),
              h: Number(r.getAttribute('height')),
              count: Number(r.dataset.ledgerCount ?? 0),
              painted: Number(
                r.dataset.paintedLedgerCount ?? r.dataset.ledgerCount ?? 0,
              ),
              band: frame(r),
            }));
          const systems = [
            ...svg.querySelectorAll<SVGGElement>('g[data-system-index]'),
          ].map((g) => {
            const clip = g.querySelector(':scope > defs > clipPath > rect');
            const music = g.querySelector(':scope > .score__system-music');
            return {
              top: Number(g.dataset.systemTop),
              height: Number(g.dataset.systemHeight),
              musicTop: Number(g.dataset.musicTop),
              musicBottom: Number(g.dataset.musicBottom),
              clipTop: Number(clip?.getAttribute('y')),
              clipHeight: Number(clip?.getAttribute('height')),
              clipped:
                !!music &&
                music.getAttribute('clip-path') ===
                  `url(#${clip?.parentElement?.id ?? ''})`,
            };
          });
          return {
            view: { top: v.y, bottom: v.y + v.height },
            rects,
            systems,
            scrollHeight: document.documentElement.scrollHeight,
          };
        });
      let state = await painted();
      const last = state.systems.at(-1);
      expect(state.view.top, 'canvas starts at the first system').toBe(0);
      expect(state.view.bottom, 'canvas ends at the last system').toBe(
        (last?.top ?? NaN) + (last?.height ?? NaN),
      );
      state.systems.forEach((system, i) => {
        expect(system.clipped, `system ${i} clips its musical ink`).toBe(true);
        expect(system.clipTop).toBe(system.musicTop);
        expect(system.clipHeight).toBe(system.musicBottom - system.musicTop);
        expect(system.musicTop).toBeGreaterThanOrEqual(system.top);
        expect(system.musicBottom).toBeLessThanOrEqual(
          system.top + system.height,
        );
        // The canonical maximum band: 1,200 units beyond the 220-unit system.
        expect(system.musicBottom - system.musicTop).toBeLessThanOrEqual(
          220 + 2 * 1200,
        );
        expect(system.height, `system ${i} height bounded`).toBeLessThanOrEqual(
          2700,
        );
        if (i)
          expect(system.top, 'systems stack with the 24-unit gap').toBe(
            state.systems[i - 1].top + state.systems[i - 1].height + 24,
          );
      });
      const ledgerRects = state.rects.filter((r) => /ledger/.test(r.cls));
      expect(
        ledgerRects.some((r) => r.cls === 'score__custos-ledgers'),
        'distant custodes are present',
      ).toBe(true);
      for (const r of state.rects) {
        expect(r.band, `${r.cls} belongs to a system`).not.toBeNull();
        if (!r.band) continue;
        expect(r.y).toBeGreaterThanOrEqual(r.band.top - spacing - 0.75);
        expect(r.y + r.h).toBeLessThanOrEqual(r.band.bottom + spacing + 0.75);
      }
      for (const r of ledgerRects) {
        // The complete derived count is reported; only the painted element
        // is limited, and its strokes lie exactly on its staff's grid.
        expect(r.count, 'complete derived distant count').toBeGreaterThan(1000);
        expect(r.painted).toBeLessThan(r.count);
        expect(r.painted).toBeGreaterThan(10);
        expect(r.h).toBe((r.painted - 1) * spacing + thickness);
        expect(Math.abs((r.y + 0.75 - (r.band?.staff ?? NaN)) % spacing)).toBe(
          0,
        );
      }
      expect(state.scrollHeight, 'page height stays usable').toBeLessThan(
        20000,
      );

      // A real pointer press selects the ordinary note beside distant ink;
      // the element at its target's centre is that note.
      expect(await ownerAtCentre(page, 'near-0')).toBe('near-0');
      await clickNote(page, 'near-0');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await pitchOf(page, 'near'))?.staffPosition)
        .toBe(4);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(extreme.document);

      // A distant note (its target is clipped): keyboard selection and
      // transposition toward the staff, exact to the integer.
      await page.keyboard.press('Escape');
      await note(page, 'far0-0').focus();
      await page.keyboard.press('Enter');
      await expect(note(page, 'far0-0')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => (await pitchOf(page, 'far0'))?.staffPosition)
        .toBe(-max + 9);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(extreme.document);

      // The distant neume's whole-neume outline (complete bounds reaching
      // the pitch) is painted, but only inside its band.
      await page.keyboard.press('Escape');
      await note(page, 'far0-0').focus();
      await page.keyboard.press('Shift+Enter');
      await expect(page.locator('.score__neume-selection')).toHaveCount(1);
      state = await painted();
      const outline = state.rects.find((r) =>
        /neume-selection|range-selection/.test(r.cls),
      );
      expect(outline?.band).toBeTruthy();
      if (outline?.band) {
        expect(outline.y).toBeGreaterThanOrEqual(
          outline.band.top - spacing - 0.75,
        );
        expect(outline.y + outline.h).toBeLessThanOrEqual(
          outline.band.bottom + spacing + 0.75,
        );
      }
      expect(await pitchOf(page, 'far1'), 'pitch stays semantic').toEqual({
        id: 'far1-0',
        staffPosition: max,
        form: 'virga',
        episema: true,
      });
    });

    test('an extreme-width Porrectus carrying an outgoing hyphen stays within the canvas safeguard and the score stays usable', async ({
      page,
    }) => {
      const source = JSON.parse(await ribbonText());
      await hydrate(page, source);
      const ribbon = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>('svg.score');
        if (!svg) throw Error('No score');
        const v = svg.viewBox.baseVal;
        return {
          left: v.x,
          right: v.x + v.width,
          outgoing: [
            ...svg.querySelectorAll('.score__hyphens [data-outgoing="true"]'),
          ].map((h) => Number(h.getAttribute('x'))),
          svgWidth: svg.getBoundingClientRect().width,
          lyrics: [...svg.querySelectorAll('text')]
            .map((t) => t.textContent)
            .filter((t) => t === 'Do' || t === 'mi').length,
        };
      });
      expect(ribbon.outgoing.length).toBeGreaterThanOrEqual(1);
      // The hyphen keeps its derived position after the ~7.2 × 10^16 ribbon.
      expect(ribbon.outgoing.some((x) => x > 1e16)).toBe(true);
      // The viewBox is the 720-unit score plus at most the 1,200 margin.
      expect(ribbon.left).toBeGreaterThanOrEqual(-1200);
      expect(ribbon.right).toBeLessThanOrEqual(720 + 1200);
      expect(ribbon.svgWidth, 'the SVG stays a usable size').toBeLessThan(5000);
      expect(ribbon.lyrics, 'both syllables rendered').toBe(2);

      // A note on a later system: real pointer selection, transposition and
      // exact Undo.
      await clickNote(page, 'p31');
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(
          async () =>
            (await savedDocument(page)).neumes[31].notes[0].staffPosition,
        )
        .toBe(4);
      await undo(page).click();
      await expect
        .poll(async () => (await savedDocument(page)).neumes)
        .toEqual(source.document.neumes);
    });
  });
}
