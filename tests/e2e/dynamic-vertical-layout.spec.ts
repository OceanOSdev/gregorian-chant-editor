import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { authoredClef } from './helpers/clefs.ts';
import { clickLyric, lyric, panelButton } from './helpers/lyrics.ts';
import { previewOrigin } from './helpers/origins.ts';
import {
  clickNote,
  ghost,
  hydrate,
  note,
  ownerAtCentre,
  primary,
  savedDocument,
  type SavedFile,
  type SavedNeume,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  documentAction,
  exportThroughDownload,
  importThroughFileInput,
  undo,
} from './helpers/preview-document.ts';
import { frames } from './helpers/score.ts';
import { comparableDocument } from './helpers/saved-figures.ts';

// M2.14B: the Stage 11B dynamic vertical system layout driver
// (docs/verification/dynamic-vertical-layout/browser-check.mjs, retired in
// M2.14B), ported to Playwright. Contracts: ADR 0028; docs/layout-and-rendering.md "Dynamic
// vertical system layout (Stage 11B)" and "System containment (Stage 11B)";
// docs/engraving-metrics.md "Vertical system metrics (Stage 11B)". The
// measurement and stacking arithmetic is Vitest
// (system-vertical-layout.test.ts, lyric-focus-cue.test.ts,
// render-band.test.ts); these tests keep what needs a browser: real lyric
// fonts and text boxes, painted ink, clip paths, hit testing, focus, native
// pointer and keyboard input, reflow, download/import and print media.
// Extreme-pitch ledger containment is neume-ledger-lines.spec.ts NL9 and is
// not repeated. Firefox's getScreenCTM() omits CSS zoom (issue #139), so
// screen points come from painted client rects, never from a screen matrix.
// Crosswalk: docs/verification/dynamic-vertical-layout/README.md.
test.use({ baseURL: previewOrigin });

const max = Number.MAX_SAFE_INTEGER;
// Vertical system metrics (engraving-metrics.md): an ordinary system is
// 220 units high with its baseline 180 below its top and its bottom staff
// line 124 below it; systems stack with a 24-unit gap; a lyric row needs 3
// units below musical ink, 20 of ascent and 5 of descent.
const ordinaryHeight = 220;
const gap = 24;
const staffOffset = 124;
const inkClearance = 3;
const ascent = 20;
const descent = 5;
const step = 12;

const salveText = () =>
  readFile(
    new URL(
      '../../src/editor/examples/Salve-Regina-Dominican.chant.json',
      import.meta.url,
    ),
    'utf8',
  );
// Et Jesum: Je's punctum at -3 (ledger at -2) and the anchored Nobis flat.
const je = '925dd4f8-95c3-4fb2-85d6-b09838c2b6ad';
const nobisFlat = 'babb4067-5114-4591-9068-d295b3a41151';

interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
interface Text extends Box {
  id?: string;
  text?: string;
  y: number;
}
interface SystemState {
  index: number;
  top: number;
  height: number;
  baseline: number;
  bottomStaff: number;
  clip: string | null;
  inkTop: number;
  inkBottom: number;
  lyrics: Text[];
  hyphens: Text[];
  neumes: string[];
}
interface LayoutState {
  view: { x: number; y: number; width: number; height: number };
  systems: SystemState[];
}

// Each system's resolved frame (its data attributes) and the browser's
// actual painted geometry in SVG user units: musical ink (neume ink, ledgers,
// accidentals, custodes, clefs, divisions, staff) and the real lyric and
// hyphen text boxes in the lyric font.
const layoutState = (page: Page): Promise<LayoutState> =>
  page.locator('svg.score').evaluate((svg) => {
    const v = (svg as SVGSVGElement).viewBox.baseVal;
    const box = (e: Element) => {
      const b = (e as SVGGraphicsElement).getBBox();
      return {
        top: b.y,
        bottom: b.y + b.height,
        left: b.x,
        right: b.x + b.width,
      };
    };
    const inkSelector =
      '.score__ink, .score__ledger-run, .score__accidental-ink, .score__custos, .score__custos-ledgers, .score__clef-ink, .score__division-ink, .score__staff-line';
    return {
      view: { x: v.x, y: v.y, width: v.width, height: v.height },
      systems: [
        ...svg.querySelectorAll<SVGGElement>('g[data-system-index]'),
      ].map((g) => {
        const music = g.querySelector(':scope > .score__system-music');
        const ink = [...(music?.querySelectorAll(inkSelector) ?? [])]
          .filter((e) => !e.closest('.score__placement-ghost'))
          .map(box)
          .filter((b) => b.bottom > b.top || b.right > b.left);
        const lines = [...g.querySelectorAll('.score__staff-line')].map((l) =>
          Number(l.getAttribute('y1')),
        );
        return {
          index: Number(g.dataset.systemIndex),
          top: Number(g.dataset.systemTop),
          height: Number(g.dataset.systemHeight),
          baseline: Number(g.dataset.lyricBaseline),
          bottomStaff: Math.max(...lines),
          clip: music?.getAttribute('clip-path') ?? null,
          inkTop: Math.min(...ink.map((b) => b.top)),
          inkBottom: Math.max(...ink.map((b) => b.bottom)),
          lyrics: [
            ...g.querySelectorAll<SVGTextElement>('text.score__lyric'),
          ].map((t) => ({
            id: t.dataset.syllableId,
            text: t.textContent ?? '',
            y: Number(t.getAttribute('y')),
            ...box(t),
          })),
          hyphens: [...g.querySelectorAll('.score__hyphens text')].map((t) => ({
            y: Number(t.getAttribute('y')),
            ...box(t),
          })),
          neumes: [...g.querySelectorAll<SVGElement>('[data-neume-id]')].map(
            (n) => n.dataset.neumeId ?? '',
          ),
        };
      }),
    };
  });

// Stage 11B invariants over the painted score: the canvas is the stacked
// systems; each system clips its music, is at least ordinary height and
// contains its ink; every lyric and hyphen sits on the system's shared
// baseline, its real text box inside the 20/5 band, below all the system's
// musical ink and inside the system and canvas.
function expectLayout({ view, systems }: LayoutState, label: string) {
  expect(systems.length, `${label}: systems`).toBeGreaterThan(1);
  expect(view.y, `${label}: canvas starts at the first system`).toBe(0);
  const last = systems[systems.length - 1];
  expect(view.y + view.height, `${label}: canvas ends at the last`).toBe(
    last.top + last.height,
  );
  systems.forEach((s, i) => {
    const at = `${label} system ${i}`;
    expect(s.clip, `${at}: music clipped`).toMatch(/^url\(#/);
    if (i)
      expect(s.top, `${at}: stacked by measured height`).toBe(
        systems[i - 1].top + systems[i - 1].height + gap,
      );
    expect(s.height, `${at}: minimum height`).toBeGreaterThanOrEqual(
      ordinaryHeight,
    );
    expect(s.inkTop, `${at}: ink below the top`).toBeGreaterThanOrEqual(s.top);
    expect(s.inkBottom, `${at}: ink above the bottom`).toBeLessThanOrEqual(
      s.top + s.height,
    );
    for (const t of [...s.lyrics, ...s.hyphens]) {
      const text = `${at} "${t.text ?? '-'}"`;
      expect(t.y, `${text}: shared baseline`).toBe(s.baseline);
      expect(t.top, `${text}: clears ink`).toBeGreaterThanOrEqual(
        s.inkBottom + inkClearance - 0.01,
      );
      expect(t.top, `${text}: ascent in band`).toBeGreaterThanOrEqual(
        s.baseline - ascent - 0.01,
      );
      expect(t.bottom, `${text}: descent in band`).toBeLessThanOrEqual(
        s.baseline + descent + 0.01,
      );
      expect(t.bottom, `${text}: inside the system`).toBeLessThanOrEqual(
        s.top + s.height,
      );
      expect(t.left, `${text}: inside the canvas`).toBeGreaterThanOrEqual(
        view.x,
      );
      expect(t.right, `${text}: inside the canvas`).toBeLessThanOrEqual(
        view.x + view.width,
      );
    }
  });
}

// Measured layout follows font readiness: wait for the real fonts, then for
// two equal successive reads of the painted layout.
async function settledLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  let previous = await layoutState(page);
  await expect
    .poll(async () => {
      await frames(page);
      const now = await layoutState(page);
      const same = JSON.stringify(now) === JSON.stringify(previous);
      previous = now;
      return same;
    })
    .toBe(true);
  return previous;
}

// The bundled Salve Regina through the real Load example control and its
// native confirmation. Returns the bundled document.
async function loadSalve(page: Page) {
  const bundled = JSON.parse(await salveText()) as SavedFile;
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Document' })).toBeVisible();
  await answerNextConfirm(page, true, async () => {
    await page
      .getByRole('combobox', { name: 'Load example' })
      .selectOption({ label: bundled.document.title });
  });
  await expect(page.locator('svg.score > title')).toHaveText(
    bundled.document.title,
  );
  await expect
    .poll(async () => (await savedDocument(page)).title)
    .toBe(bundled.document.title);
  return bundled;
}

const focusedNoteId = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement?.closest<HTMLElement>('[data-note-id]')?.dataset
        .noteId ?? null,
  );

// The client point where the browser paints a score point: the centre of a
// momentary 0.5-unit marker's client rect, exact under CSS zoom and any
// transform, independent of getScreenCTM(). With `reveal`, the point is
// first centred in the window and the score viewport (fixture setup).
async function paintedPoint(
  page: Page,
  local: { x: number; y: number },
  reveal = true,
) {
  return page.evaluate(
    ({ local, reveal }) => {
      const svg = document.querySelector<SVGSVGElement>('svg.score');
      if (!svg) throw Error('No score');
      const measure = () => {
        const marker = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'rect',
        );
        marker.setAttribute('x', String(local.x - 0.25));
        marker.setAttribute('y', String(local.y - 0.25));
        marker.setAttribute('width', '0.5');
        marker.setAttribute('height', '0.5');
        svg.append(marker);
        const m = marker.getBoundingClientRect();
        marker.remove();
        return { x: m.x + m.width / 2, y: m.y + m.height / 2 };
      };
      if (reveal) {
        const first = measure();
        const viewport = svg.closest('.score-viewport');
        if (viewport) {
          const frame = viewport.getBoundingClientRect();
          viewport.scrollLeft += first.x - (frame.x + frame.width / 2);
        }
        window.scrollBy(0, first.y - window.innerHeight / 2);
      }
      const p = measure();
      return {
        ...p,
        onScore:
          document.elementFromPoint(p.x, p.y)?.closest('svg.score') === svg,
      };
    },
    { local, reveal },
  );
}

interface SystemFrame {
  index: number;
  top: number;
  height: number;
  bottomStaff: number;
}

// Graphical punctum placement at a score point on the given system, with
// native pointer input at the point's painted client location. The point
// is revealed (setup), then hovered only once its painted location is
// stable between frames, and pressed only if it has not moved since the
// hover: a native scroll correction between hover and press (issue #139
// finding 2) is a separate condition this placement must not observe. The
// ghost is on the system at the point's pitch; the committed punctum has
// that pitch, on that system at the ghost's height. Returns the new neume.
async function placePunctum(
  page: Page,
  system: SystemFrame,
  x: number,
  pitch: number,
) {
  const before = new Set((await savedDocument(page)).neumes.map((n) => n.id));
  const local = { x, y: system.bottomStaff - pitch * step };
  await paintedPoint(page, local);
  let point = await paintedPoint(page, local, false);
  await expect
    .poll(
      async () => {
        await frames(page);
        const now = await paintedPoint(page, local, false);
        const still = Math.hypot(now.x - point.x, now.y - point.y) < 0.01;
        point = now;
        return still;
      },
      { message: 'the revealed point is stable' },
    )
    .toBe(true);
  expect(point.onScore, 'the score is the pointer target').toBe(true);
  await page.mouse.move(point.x, point.y);
  await expect(ghost(page).first()).toBeVisible();
  // The ghost is drawn above the systems, in score units.
  const ghostY = await ghost(page)
    .first()
    .evaluate((p) => {
      const b = (p as SVGGraphicsElement).getBBox();
      return b.y + b.height / 2;
    });
  expect(ghostY, 'ghost inside the system').toBeGreaterThan(system.top);
  expect(ghostY).toBeLessThan(system.top + system.height);
  expect(
    Math.abs(ghostY - local.y),
    `ghost on pitch ${pitch} of system ${system.index}`,
  ).toBeLessThanOrEqual(step / 2);
  const now = await paintedPoint(page, local, false);
  expect(
    Math.hypot(now.x - point.x, now.y - point.y),
    'the target has not moved since the hover',
  ).toBeLessThan(0.5);
  await page.mouse.down();
  await page.mouse.up();

  await expect
    .poll(async () => (await savedDocument(page)).neumes.length)
    .toBe(before.size + 1);
  const inserted = (await savedDocument(page)).neumes.find(
    (n) => !before.has(n.id),
  );
  if (!inserted) throw Error('Nothing inserted');
  expect(inserted.notes.map((n) => n.staffPosition)).toEqual([pitch]);
  // The committed head is on the ghost's staff position, on that system.
  const committed = await page
    .locator(`[data-neume-id="${inserted.id}"] .score__ink`)
    .evaluate((ink) => {
      const b = (ink as SVGGraphicsElement).getBBox();
      const g = ink.closest<HTMLElement>('[data-system-index]');
      return {
        y: b.y + b.height / 2 - Number(g?.dataset.bottomStaff),
        system: Number(g?.dataset.systemIndex),
      };
    });
  expect(committed.system, 'committed on the same system').toBe(system.index);
  expect(committed.y).toBeCloseTo(ghostY - system.bottomStaff, 1);
  return inserted;
}

for (const width of [1440, 320]) {
  const other = width === 1440 ? 320 : 1440;
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('the lyric font fits the 20/5 band: accented capitals, descenders and the hyphen, in the face that renders the lyrics', async ({
      page,
    }, testInfo) => {
      await loadSalve(page);
      await settledLayout(page);
      // The computed font of a rendered lyric, not an assumed family list.
      const metrics = await page
        .locator('text.score__lyric')
        .first()
        .evaluate((lyric) => {
          const style = getComputedStyle(lyric);
          const context = document.createElement('canvas').getContext('2d');
          if (!context) throw Error('No canvas');
          context.font = `${style.fontSize} ${style.fontFamily}`;
          const measure = (sample: string) => {
            const r = context.measureText(sample);
            return {
              ascent: r.actualBoundingBoxAscent,
              descent: r.actualBoundingBoxDescent,
            };
          };
          return {
            font: context.font,
            fontSize: style.fontSize,
            samples: {
              accents: measure('ÁÉÍÓÚÝǼǢŒÆÄËÏÖÜÅ'),
              descenders: measure('gjpqyçţ;,Qſ'),
              hyphen: measure('-'),
              mixed: measure('Ǽjé'),
            },
          };
        });
      // Evidence only: which face resolves depends on the host's fonts.
      testInfo.annotations.push({
        type: 'lyric font',
        description: JSON.stringify(metrics),
      });
      expect(metrics.fontSize).toBe('20px');
      for (const [name, m] of Object.entries(metrics.samples)) {
        expect(m.ascent, `${name} ascent`).toBeLessThanOrEqual(ascent);
        expect(m.descent, `${name} descent`).toBeLessThanOrEqual(descent);
      }
    });

    test('the bundled Salve Regina: stacked clipped systems, shared baselines below all ink, every neume and syllable, the anchored Nobis flat and the final melismas; layout is width-independent', async ({
      page,
    }) => {
      const { document: salve } = await loadSalve(page);
      const state = await settledLayout(page);
      expectLayout(state, `salve ${width}`);

      // Every neume in document order and every syllable are rendered; the
      // three "O" acclamations and the final "ia." are on their systems.
      expect(state.systems.flatMap((s) => s.neumes)).toEqual(
        salve.neumes.map((n) => n.id),
      );
      const lyrics = state.systems.flatMap((s) => s.lyrics);
      expect(lyrics.map((l) => l.id)).toEqual(salve.syllables.map((s) => s.id));
      expect(lyrics.filter((l) => l.text === 'O')).toHaveLength(3);
      const last = state.systems[state.systems.length - 1];
      expect(last.lyrics[last.lyrics.length - 1].text).toBe('ia.');
      // The closing Alleluia (Al-le-lu-ia.), with its two-neume melismas on
      // "le" and "lu", ends the score. Where it wraps depends on the measured
      // lyric font; wherever it falls, each melisma neume's own system puts
      // its lyric row below it (checked above for every system).
      const alleluia = salve.syllables.slice(-4);
      expect(alleluia.map((s) => s.text)).toEqual(['Al', 'le', 'lu', 'ia.']);
      const closing = salve.neumes.slice(
        salve.neumes.findIndex((n) => n.id === alleluia[0].startsAtNeumeId),
      );
      expect(closing.map((n) => n.kind)).toEqual([
        'podatus',
        'porrectus-flexus',
        'climacus',
        'clivis',
        'scandicus',
        'clivis',
      ]);
      expect(state.systems.flatMap((s) => s.neumes).slice(-6)).toEqual(
        closing.map((n) => n.id),
      );
      expect(lyrics.slice(-4).map((l) => l.id)).toEqual(
        alleluia.map((s) => s.id),
      );

      // The anchored Nobis flat clears its system's lyric row.
      const nobis = await page
        .locator(`[data-accidental-id="${nobisFlat}"] .score__accidental-ink`)
        .evaluate((ink) => {
          const b = (ink as SVGGraphicsElement).getBBox();
          return {
            bottom: b.y + b.height,
            system: Number(
              ink.closest<HTMLElement>('[data-system-index]')?.dataset
                .systemIndex,
            ),
          };
        });
      const nobisRow = Math.min(
        ...state.systems[nobis.system].lyrics.map((l) => l.top),
      );
      expect(nobis.bottom + inkClearance).toBeLessThanOrEqual(nobisRow);

      // Layout is in score units: the other width scales it only.
      await page.setViewportSize({ width: other, height: 1100 });
      await expect.poll(() => layoutState(page)).toEqual(state);
    });

    test("Et Jesum: only Je's system grows, by 9 units, to its exact 166/189/229 frame; later systems move by that amount; Je's keyboard-focus cue clears its text and every ink box", async ({
      page,
    }) => {
      await loadSalve(page);
      const state = await settledLayout(page);
      const jeIndex = state.systems.findIndex((s) => s.neumes.includes(je));
      expect(jeIndex).toBeGreaterThan(0);
      const jeSystem = state.systems[jeIndex];
      // Exact local measurements of the verification record and
      // engraving-metrics.md: ink bottom 166, baseline 166 + 3 + 20 = 189,
      // height 229; the staff does not move.
      expect(jeSystem.bottomStaff - jeSystem.top, 'staff unchanged').toBe(
        staffOffset,
      );
      expect(jeSystem.height).toBe(229);
      expect(jeSystem.baseline - jeSystem.top).toBe(189);
      const grow = jeSystem.height - ordinaryHeight;
      expect(grow).toBe(9);
      state.systems.forEach((s, i) => {
        if (i !== jeIndex) {
          expect(s.height, `system ${i} ordinary`).toBe(ordinaryHeight);
          expect(s.baseline - s.top, `system ${i} baseline`).toBe(180);
        }
        expect(s.top, `system ${i} top`).toBe(
          i * (ordinaryHeight + gap) + (i > jeIndex ? grow : 0),
        );
      });
      const jeInk = await page
        .locator(`[data-neume-id="${je}"]`)
        .evaluate((g) => {
          const boxes = [
            ...g.querySelectorAll<SVGGraphicsElement>(
              '.score__ink, .score__ledger-run',
            ),
          ].map((e) => e.getBBox());
          return {
            bottom: Math.max(...boxes.map((b) => b.y + b.height)),
            runs: [...g.querySelectorAll<SVGElement>('.score__ledger-run')].map(
              (r) => Number(r.dataset.ledgerCount),
            ),
          };
        });
      expect(jeInk.runs, 'one ledger under Je').toEqual([1]);
      expect(jeInk.bottom - jeSystem.top).toBe(166);
      const jeText = jeSystem.lyrics.find((l) => l.text === 'Je');
      expect(jeText).toBeDefined();
      if (!jeText) return;
      expect(jeText.top, 'Je text clears the low A').toBeGreaterThanOrEqual(
        jeInk.bottom + inkClearance,
      );

      // The keyboard-focus cue on Je, shown by :focus-within below the
      // lyric text, clear of every painted musical ink box and inside the
      // system. (Focus is set directly: native Tab would cross 100+ notes.)
      const jeLyric = page.locator(
        `text.score__lyric[data-syllable-id="${jeText.id}"]`,
      );
      await jeLyric.evaluate((t) =>
        (t as SVGElement).focus({ preventScroll: true }),
      );
      await expect(jeLyric).toBeFocused();
      const cue = jeLyric
        .locator(
          'xpath=ancestor::*[contains(@class,"score__lyric-control")][1]',
        )
        .locator('.score__lyric-focus-cue');
      await expect(cue).toBeVisible();
      const parts = await cue.evaluate((c) => {
        const b = (e: Element | null) => {
          if (!e) throw Error('Missing cue part');
          const r = (e as SVGGraphicsElement).getBBox();
          return {
            top: r.y,
            bottom: r.y + r.height,
            left: r.x,
            right: r.x + r.width,
          };
        };
        return [b(c.querySelector('path')), b(c.querySelector('text'))];
      });
      const ink = await page
        .locator(`g[data-system-index="${jeIndex}"]`)
        .evaluate((g) =>
          [
            ...g.querySelectorAll<SVGGraphicsElement>(
              '.score__ink, .score__ledger-run, .score__accidental-ink, .score__custos, .score__clef-ink, .score__division-ink',
            ),
          ]
            .map((e) => {
              const r = e.getBBox();
              return {
                top: r.y,
                bottom: r.y + r.height,
                left: r.x,
                right: r.x + r.width,
              };
            })
            .filter((r) => r.bottom > r.top),
        );
      expect(ink.length).toBeGreaterThan(10);
      for (const part of parts) {
        expect(part.top, 'cue below the Je lyric text').toBeGreaterThan(
          jeText.bottom,
        );
        expect(part.top, 'cue below the low A').toBeGreaterThan(jeInk.bottom);
        expect(part.bottom, 'cue inside the Je system').toBeLessThanOrEqual(
          jeSystem.top + jeSystem.height,
        );
        for (const r of ink)
          expect(
            part.top >= r.bottom ||
              part.bottom <= r.top ||
              part.left >= r.right ||
              part.right <= r.left,
            `cue clear of ink ${JSON.stringify(r)}`,
          ).toBe(true);
      }
      await jeLyric.evaluate((t) => (t as SVGElement).blur());
      await expect(cue).toBeHidden();
    });

    test('a later system: real-pointer selection, keyboard transposition that expands it and moves only later systems, focus and selection by ID through reflow and resize, exact Undo', async ({
      page,
    }) => {
      const { document: salve } = await loadSalve(page);
      const state = await settledLayout(page);
      const before = await cachedText(page);
      const jeIndex = state.systems.findIndex((s) => s.neumes.includes(je));
      const later = state.systems[jeIndex + 1];
      const laterNeume = salve.neumes.find(
        (n) => later.neumes.slice(1).includes(n.id) && n.kind === 'punctum',
      );
      expect(laterNeume).toBeDefined();
      if (!laterNeume) return;
      const laterNote = laterNeume.notes[0].id;

      await clickNote(page, laterNote);
      await expect.poll(() => focusedNoteId(page)).toBe(laterNote);
      for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown');
      await expect
        .poll(
          async () =>
            (await savedDocument(page)).neumes.find(
              (n) => n.id === laterNeume.id,
            )?.notes[0].staffPosition,
        )
        .toBe(laterNeume.notes[0].staffPosition - 9);
      const lowered = await settledLayout(page);
      expectLayout(lowered, `lowered ${width}`);
      expect(
        lowered.systems[jeIndex + 1].height,
        'the committed low note expands its system',
      ).toBeGreaterThan(ordinaryHeight);
      expect(
        lowered.systems[jeIndex + 2].top,
        'later systems move',
      ).toBeGreaterThan(state.systems[jeIndex + 2].top);
      // Earlier systems are untouched. The added ledger may widen the edited
      // neume, so later membership is not compared (the pure layout tests
      // prove that vertical position never feeds back into x).
      expect(lowered.systems.slice(0, jeIndex + 1)).toEqual(
        state.systems.slice(0, jeIndex + 1),
      );
      expect(await focusedNoteId(page), 'focus keeps the note ID').toBe(
        laterNote,
      );

      // Resizing while selected keeps the selection and focus by ID.
      await page.setViewportSize({ width: other, height: 1100 });
      await frames(page);
      await expect(note(page, laterNote)).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(await focusedNoteId(page)).toBe(laterNote);
      expectLayout(await settledLayout(page), `resized ${width}`);
      await page.setViewportSize({ width, height: 1100 });

      for (let i = 0; i < 9; i++) await undo(page).click();
      await expect.poll(() => cachedText(page)).toBe(before);
      expect(await settledLayout(page), 'Undo restores every frame').toEqual(
        state,
      );
    });

    test('graphical placement on the system after the expanded one: the ghost and the committed punctum share its resolved staff and pitch; Undo removes it', async ({
      page,
    }) => {
      await loadSalve(page);
      const state = await settledLayout(page);
      const before = await cachedText(page);
      const jeIndex = state.systems.findIndex((s) => s.neumes.includes(je));
      const target = state.systems[jeIndex + 1];
      await primary(page, 'Punctum').click();
      // One unit after the third neume of that system, at pitch 4.
      const x = await page
        .locator(`[data-neume-id="${target.neumes[2]}"]`)
        .evaluate((g) => {
          const b = (g as SVGGraphicsElement).getBBox();
          return b.x + b.width + 1;
        });
      await placePunctum(page, target, x, 4);
      expectLayout(await settledLayout(page), `placed ${width}`);

      await primary(page, 'Select').click();
      await undo(page).click();
      await expect.poll(() => cachedText(page)).toBe(before);
    });

    test('export writes the bundled document; New and a real re-import restore identical frames', async ({
      page,
    }) => {
      const { document: salve } = await loadSalve(page);
      const state = await settledLayout(page);
      const { text } = await exportThroughDownload(page);
      expect(comparableDocument(JSON.parse(text))).toEqual(salve);
      await answerNextConfirm(page, true, () =>
        documentAction(page, 'New').click(),
      );
      await expect(page.locator('svg.score > title')).not.toHaveText(
        salve.title,
      );
      await answerNextConfirm(page, true, () =>
        importThroughFileInput(page, text),
      );
      await expect(page.locator('svg.score > title')).toHaveText(salve.title);
      expect(await settledLayout(page), 'import restores the frames').toEqual(
        state,
      );
    });

    test('print media leaves every derived frame unchanged', async ({
      page,
      browserName,
    }) => {
      await loadSalve(page);
      const state = await settledLayout(page);
      await page.emulateMedia({ media: 'print' });
      await expect.poll(() => layoutState(page)).toEqual(state);
      if (browserName === 'chromium') {
        // Playwright produces PDFs in Chromium only.
        const pdf = await page.pdf({ printBackground: true });
        expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
      }
      await page.emulateMedia({ media: 'screen' });
      await expect.poll(() => layoutState(page)).toEqual(state);
    });
  });
}

// A native v10 file under C3 with the given neumes and syllables.
const chant = (
  title: string,
  neumes: SavedNeume[],
  extra: Record<string, unknown> = {},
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
    accidentals: [],
    ...extra,
  },
});
const punctum = (id: string, staffPosition: number): SavedNeume => ({
  id,
  kind: 'punctum',
  notes: [{ id: `${id}-0`, staffPosition }],
});

// A clef change on a later system whose height `far` decides: 60 ordinary
// puncta, then `far` at the given pitch, z1, the clef change and z2.
const zoomFixture = (name: string, farPitch: number) =>
  chant(
    `Zoom ${name}`,
    [
      ...Array.from({ length: 60 }, (_, i) => punctum(`f${i}`, 3)),
      punctum('far', farPitch),
      punctum('z1', 2),
      punctum('z2', 4),
    ],
    {
      clefChanges: [
        {
          id: 'zoom-clef',
          clef: { type: 'c', staffLine: 4 },
          beforeNeumeId: 'z1',
          beforeDivisionId: null,
        },
      ],
    },
  );

// Where the clef control is rendered, in client px: in the window, and
// whether the element hit at its centre belongs to it.
const clefView = (page: Page) =>
  authoredClef(page, 'zoom-clef').evaluate((clef) => {
    const r = clef.getBoundingClientRect();
    const x = r.x + r.width / 2;
    const y = r.y + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return {
      x,
      y,
      inView: r.top >= 0 && r.bottom <= window.innerHeight,
      hitsClef: !!hit && clef.contains(hit),
    };
  });

for (const width of [1440, 320])
  test.describe(`at ${width}px and 150% CSS zoom`, () => {
    test.use({ viewport: { width, height: 1100 } });

    for (const [name, farPitch] of [
      ['ordinary', 3],
      ['high', 16],
      ['safe-integer', max],
    ] as const)
      test(`${name} system: Tab reveals the clef change; a real pointer press at its rendered location selects it; an Arrow draft keeps its focus; a transposition there keeps focus by ID; graphical placement there at the painted pitch; exact Undo`, async ({
        page,
      }) => {
        const fixture = zoomFixture(name, farPitch);
        const text = await hydrate(page, fixture);
        // Fixture setup: CSS zoom on the application, as in the driver,
        // issue #139 and pointer-conversion.spec.ts.
        await page.evaluate(() => {
          const main = document.querySelector('main');
          if (main) main.style.zoom = '1.5';
        });
        await frames(page);
        expect(
          await page
            .locator('svg.score')
            .evaluate((svg) => svg.currentCSSZoom ?? 1),
          'the score is under 150% CSS zoom',
        ).toBeCloseTo(1.5, 5);
        const clef = authoredClef(page, 'zoom-clef');
        const frame = await clef.evaluate((c) => {
          const g = c.closest<HTMLElement>('[data-system-index]');
          return {
            index: Number(g?.dataset.systemIndex),
            height: Number(g?.dataset.systemHeight),
          };
        });
        expect(frame.index, 'the clef is on a later system').toBeGreaterThan(0);
        expect(frame.height > ordinaryHeight, 'expanded as intended').toBe(
          name !== 'ordinary',
        );

        // Native Tab from the preceding note: the application's focus
        // reveal (client rects and scrollBy) brings the clef into view as
        // the topmost target. Setup: focus far-0 without scrolling, then
        // scroll to the top so the clef starts below the fold.
        await note(page, 'far-0').evaluate((n) =>
          (n as SVGElement).focus({ preventScroll: true }),
        );
        await frames(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await frames(page);
        expect((await clefView(page)).inView, 'starts off-screen').toBe(false);
        await page.keyboard.press('Tab');
        await expect(clef).toBeFocused();
        await expect
          .poll(
            async () => {
              const view = await clefView(page);
              return view.inView && view.hitsClef;
            },
            { message: 'the reveal shows the clef as the topmost target' },
          )
          .toBe(true);

        // A real pointer press at the clef's rendered location, made only
        // once that location is stable between hover and press (a native
        // Firefox scroll correction, issue #139 finding 2, must not move it
        // in between; it is not what this test measures).
        await clef.evaluate((c) => (c as SVGElement).blur());
        const at = await clefView(page);
        expect(at.hitsClef).toBe(true);
        await page.mouse.move(at.x, at.y);
        await frames(page);
        const still = await clefView(page);
        expect(
          Math.hypot(still.x - at.x, still.y - at.y),
          'the clef has not moved since the hover',
        ).toBeLessThan(0.5);
        await page.mouse.down();
        await page.mouse.up();
        await expect(clef).toHaveAttribute('aria-pressed', 'true');
        await expect(clef).toBeFocused();

        // An Arrow draft (C4 down to line 3; line 4 is the highest) keeps
        // score focus on the same clef; Escape cancels it.
        await page.keyboard.press('ArrowDown');
        await expect(clef).toHaveAttribute(
          'aria-label',
          /clef, draft staff line 3 from bottom/,
        );
        await expect(clef).toBeFocused();
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await expect(clef).toHaveAttribute(
          'aria-label',
          /clef, staff line 4 from bottom\. Enter/,
        );
        expect(await cachedText(page), 'the draft commits nothing').toBe(text);

        // Transposition on that system reflows it; focus follows the ID.
        await clickNote(page, 'z2-0');
        await page.keyboard.press('ArrowUp');
        await expect
          .poll(
            async () =>
              (await savedDocument(page)).neumes.find((n) => n.id === 'z2')
                ?.notes[0].staffPosition,
          )
          .toBe(5);
        await expect.poll(() => focusedNoteId(page)).toBe('z2-0');
        // Undo restores the document (the hydrated bytes were the
        // fixture's; the application re-saves in its own formatting).
        await undo(page).click();
        await expect.poll(() => savedDocument(page)).toEqual(fixture.document);

        // Graphical placement on that (expanded) system under zoom: the
        // ghost and the committed punctum are at the painted pitch there.
        const system = await clef.evaluate((c) => {
          const g = c.closest<HTMLElement>('[data-system-index]');
          return {
            index: Number(g?.dataset.systemIndex),
            top: Number(g?.dataset.systemTop),
            height: Number(g?.dataset.systemHeight),
            bottomStaff: Number(g?.dataset.bottomStaff),
          };
        });
        const x = await page.locator('[data-neume-id="z1"]').evaluate((g) => {
          const b = (g as SVGGraphicsElement).getBBox();
          return b.x + b.width + 1;
        });
        await page.keyboard.press('Escape');
        await primary(page, 'Punctum').click();
        await placePunctum(page, system, x, 5);
        await primary(page, 'Select').click();
        await undo(page).click();
        await expect.poll(() => savedDocument(page)).toEqual(fixture.document);
      });
  });

// Two adjacent extreme systems: a safe-integer low note on system 0 and a
// safe-integer high note on system 1, with a syllable at each end.
const extremeFixture = (low: number, high: number) =>
  chant(
    'Extreme systems',
    Array.from({ length: 90 }, (_, i) =>
      punctum(`x${i}`, i === low ? -max + 8 : i === high ? max : 3),
    ),
    {
      syllables: [
        { id: 'xa', text: 'Ky', startsAtNeumeId: 'x0', boundaryBefore: 'word' },
        { id: 'xz', text: 'e', startsAtNeumeId: 'x89', boundaryBefore: 'word' },
      ],
    },
  );

// Each system's neume indices.
const membership = (page: Page) =>
  page
    .locator('g[data-system-index]')
    .evaluateAll((systems) =>
      systems.map((g) =>
        [...g.querySelectorAll<SVGElement>('[data-neume-id]')].map((n) =>
          Number(n.dataset.neumeId?.slice(1)),
        ),
      ),
    );

interface Overlay {
  system: number | null;
  neume: string | null;
  /** Inside the system's clipped music group. */
  clipped: boolean;
  top: number;
  bottom: number;
  band: { top: number; bottom: number };
}

// Every element matching the selector: its owning system and neume, whether
// the system's band clips it, and its raw box (SVG user units).
const overlays = (page: Page, selector: string): Promise<Overlay[]> =>
  page.locator(selector).evaluateAll((elements) =>
    elements.map((e) => {
      const g = e.closest<HTMLElement>('[data-system-index]');
      const b = (e as SVGGraphicsElement).getBBox();
      return {
        system: g ? Number(g.dataset.systemIndex) : null,
        neume:
          e.closest<HTMLElement>('[data-neume-id]')?.dataset.neumeId ?? null,
        clipped: !!e.closest('.score__system-music'),
        top: b.y,
        bottom: b.y + b.height,
        band: {
          top: Number(g?.dataset.musicTop),
          bottom: Number(g?.dataset.musicBottom),
        },
      };
    }),
  );

// Each overlay belongs to a system and is confined to its band. A clipped
// overlay paints only inside the band, so it must still paint something
// there; one drawn for ordinary music (any neume but the two extremes) fits
// inside the band uncut, as does any unclipped overlay (the range rectangle
// is clamped to the band).
function expectInBand(kind: string, list: Overlay[], extremes: string[]) {
  expect(list.length, `${kind} rendered`).toBeGreaterThan(0);
  for (const o of list) {
    const at = `${kind} ${JSON.stringify(o)}`;
    expect(o.system, `${at}: in a system`).not.toBeNull();
    if (o.clipped)
      expect(
        Math.min(o.bottom, o.band.bottom) - Math.max(o.top, o.band.top),
        `${at}: paints inside its band`,
      ).toBeGreaterThan(0);
    if (!o.clipped || !extremes.includes(o.neume ?? '')) {
      expect(o.top, `${at}: top inside the band`).toBeGreaterThanOrEqual(
        o.band.top - 0.01,
      );
      expect(o.bottom, `${at}: bottom inside the band`).toBeLessThanOrEqual(
        o.band.bottom + 0.01,
      );
    }
  }
}

// Real hit testing over systems 0–2, at 6-unit steps along the given
// columns: every element hit must belong to the system whose box holds the
// point (a point in a gap belongs to none). Points are mapped to the client
// from two painted markers (exact for this unzoomed, axis-aligned score)
// and each is centred in the window first, so the sticky tools never cover
// it. One synchronous task: nothing can scroll between a scroll and its hit.
const sampleHits = (page: Page, columns: string[]) =>
  page.locator('svg.score').evaluate((svg, columns) => {
    const marker = (x: number, y: number) => {
      const m = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      m.setAttribute('x', String(x - 0.25));
      m.setAttribute('y', String(y - 0.25));
      m.setAttribute('width', '0.5');
      m.setAttribute('height', '0.5');
      svg.append(m);
      const r = m.getBoundingClientRect();
      m.remove();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    const systems = [
      ...svg.querySelectorAll<HTMLElement>('g[data-system-index]'),
    ]
      .slice(0, 3)
      .map((g) => ({
        index: Number(g.dataset.systemIndex),
        top: Number(g.dataset.systemTop),
        bottom: Number(g.dataset.systemTop) + Number(g.dataset.systemHeight),
      }));
    const viewport = svg.closest('.score-viewport');
    const bad: unknown[] = [];
    let hits = 0;
    let samples = 0;
    for (const id of columns) {
      const target = document.querySelector<SVGGraphicsElement>(
        `[data-neume-id="${id}"] .score__note-hit-target`,
      );
      if (!target) throw Error(`No target ${id}`);
      const t = target.getBBox();
      const x = t.x + t.width / 2;
      // Scale from two markers 100 units apart; offset from the score's
      // client rect, read again after every scroll.
      const a = marker(x, systems[0].top);
      const b = marker(x, systems[0].top + 100);
      const scale = (b.y - a.y) / 100;
      const origin = svg.getBoundingClientRect().y;
      const offset = a.y - origin - systems[0].top * scale;
      if (viewport) {
        const frame = viewport.getBoundingClientRect();
        viewport.scrollLeft += a.x - (frame.x + frame.width / 2);
      }
      const cx = marker(x, systems[0].top).x;
      for (let y = systems[0].top + 1; y < systems[2].bottom; y += 6) {
        const clientY = () =>
          svg.getBoundingClientRect().y + offset + y * scale;
        window.scrollBy(0, clientY() - window.innerHeight / 2);
        const hit = document.elementFromPoint(cx, clientY());
        samples++;
        const owner = hit?.closest<HTMLElement>('[data-system-index]');
        if (!owner) continue;
        hits++;
        const box = systems.find((s) => y >= s.top && y <= s.bottom);
        if (!box || Number(owner.dataset.systemIndex) !== box.index)
          bad.push({
            column: id,
            y,
            owner: Number(owner.dataset.systemIndex),
            box: box?.index ?? null,
            element: hit?.getAttribute('class'),
          });
      }
    }
    return { bad: bad.slice(0, 5), badCount: bad.length, hits, samples };
  }, columns);

for (const width of [1440, 320])
  test.describe(`at ${width}px, adjacent extreme systems`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('distinct clipped bands; hit testing never reaches another system, also with lyric-move targets; real pointer presses beside both extremes; outline, range, placement context, move targets and captions inside their band', async ({
      page,
    }) => {
      // The middle neume of systems 0 and 1, so the extremes stay there.
      await hydrate(page, extremeFixture(-1, -1));
      const plain = await membership(page);
      const low = plain[0][Math.floor(plain[0].length / 2)];
      const high = plain[1][Math.floor(plain[1].length / 2)];
      const extreme = extremeFixture(low, high);
      await hydrate(page, extreme);
      const systems = await membership(page);
      expect(systems[0]).toContain(low);
      expect(systems[1]).toContain(high);

      const bands = await page
        .locator('g[data-system-index]')
        .evaluateAll((groups) =>
          groups.map((g) => {
            const music = g.querySelector(':scope > .score__system-music');
            const id = /^url\(#(.+)\)$/.exec(
              music?.getAttribute('clip-path') ?? '',
            )?.[1];
            const rect = id
              ? document.getElementById(id)?.querySelector('rect')
              : null;
            const d = (g as HTMLElement).dataset;
            return {
              top: Number(d.systemTop),
              height: Number(d.systemHeight),
              musicTop: Number(d.musicTop),
              musicBottom: Number(d.musicBottom),
              clipTop: Number(rect?.getAttribute('y')),
              clipBottom:
                Number(rect?.getAttribute('y')) +
                Number(rect?.getAttribute('height')),
            };
          }),
        );
      expect(bands[0].height, 'low extreme system').toBeGreaterThan(1200);
      expect(bands[1].height, 'high extreme system').toBeGreaterThan(1200);
      bands.forEach((b, i) => {
        expect(b.clipTop, `system ${i} clip top is its band`).toBe(b.musicTop);
        expect(b.clipBottom, `system ${i} clip bottom`).toBe(b.musicBottom);
        expect(b.musicTop).toBeGreaterThanOrEqual(b.top);
        expect(b.musicBottom).toBeLessThanOrEqual(b.top + b.height);
        if (i)
          expect(
            b.musicTop - bands[i - 1].musicBottom,
            `bands ${i - 1} and ${i} apart`,
          ).toBeGreaterThanOrEqual(gap);
      });

      const columns = [`x${low}`, `x${high}`, `x${low + 1}`, `x${high + 1}`];
      const ordinary = await sampleHits(page, columns);
      expect(ordinary.badCount, JSON.stringify(ordinary.bad)).toBe(0);
      expect(ordinary.hits, 'real targets were sampled').toBeGreaterThan(0);

      // Real pointer presses beside both extremes select those notes.
      for (const id of [`x${low + 1}-0`, `x${high + 1}-0`, `x${high - 1}-0`]) {
        expect(await ownerAtCentre(page, id)).toBe(id);
        await clickNote(page, id);
      }

      // Whole-neume outline and a range reaching the high extreme (its
      // target is clipped: focus and Enter, the documented path).
      const highNote = note(page, `x${high}-0`);
      await page.keyboard.press('Escape');
      await highNote.focus();
      await page.keyboard.press('Enter');
      await expect(highNote).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Shift+Enter');
      await expect(page.locator('.score__neume-selection')).toHaveCount(1);
      const outline = await overlays(page, '.score__neume-selection');
      await page.keyboard.press('Shift+ArrowRight');
      await expect(page.locator('.score__range-selection')).not.toHaveCount(0);
      const range = await overlays(page, '.score__range-selection');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');

      // Placement context around the selected extreme note: the local
      // outline is shown while the armed score root owns focus (as after a
      // graphical placement; editor-interactions.md "Palette and contextual
      // keyboard insertion"). Setup: focus the root directly.
      await highNote.focus();
      await page.keyboard.press('Enter');
      await expect(highNote).toHaveAttribute('aria-pressed', 'true');
      await primary(page, 'Punctum').click();
      await page.locator('svg.score').focus();
      await expect(page.locator('svg.score')).toBeFocused();
      await expect(page.locator('.score__placement-context')).toBeVisible();
      const placement = await overlays(page, '.score__placement-context');
      await primary(page, 'Select').click();

      // Lyric-move targets and captions on every neume, both extremes
      // included.
      await clickLyric(page, 'xz');
      await expect(lyric(page, 'xz')).toHaveAttribute('aria-pressed', 'true');
      await panelButton(page, /^Move syllable:/).click();
      await expect(page.locator('#lyric-move-help')).toBeVisible();
      const drawn = {
        outline,
        range,
        placement,
        moveTarget: await overlays(page, '.score__move-target'),
        moveHit: await overlays(page, '.score__move-hit-target'),
      };
      // Captions are inside the clip but fit there uncut: the em box their
      // baseline is placed by (render-band.ts moveCaptionBaseline) and the
      // real glyph ink of their text in the rendered font lie inside the
      // band. (A text getBBox is not used: Chromium quantizes its ascent at
      // the rendered size, 10.07 units for this 10-unit font at 320px.)
      const captions = await page
        .locator('.score__move-caption')
        .evaluateAll((elements) =>
          elements.map((e) => {
            const g = e.closest<HTMLElement>('[data-system-index]');
            const style = getComputedStyle(e);
            const context = document.createElement('canvas').getContext('2d');
            if (!context) throw Error('No canvas');
            context.font = `${style.fontSize} ${style.fontFamily}`;
            const ink = context.measureText(e.textContent ?? '');
            const y = Number(e.getAttribute('y'));
            return {
              neume: e.closest<HTMLElement>('[data-neume-id]')?.dataset.neumeId,
              clipped: !!e.closest('.score__system-music'),
              text: e.textContent,
              emTop: y - parseFloat(style.fontSize),
              inkTop: y - ink.actualBoundingBoxAscent,
              inkBottom: y + ink.actualBoundingBoxDescent,
              band: {
                top: Number(g?.dataset.musicTop),
                bottom: Number(g?.dataset.musicBottom),
              },
            };
          }),
        );
      const moving = await sampleHits(page, columns);
      expect(moving.badCount, JSON.stringify(moving.bad)).toBe(0);
      expect(moving.hits).toBeGreaterThan(0);
      const extremes = [`x${low}`, `x${high}`];
      for (const [kind, list] of Object.entries(drawn))
        expectInBand(kind, list, extremes);
      expect(drawn.moveTarget.map((o) => o.system)).toEqual(
        expect.arrayContaining([0, 1]),
      );
      expect(captions.map((c) => c.neume)).toEqual(
        expect.arrayContaining(extremes),
      );
      for (const c of captions) {
        const at = `caption ${JSON.stringify(c)}`;
        expect(c.clipped, at).toBe(true);
        expect(c.emTop, `${at}: em box`).toBeGreaterThanOrEqual(c.band.top);
        expect(c.inkTop, `${at}: ink`).toBeGreaterThanOrEqual(c.band.top);
        expect(c.inkBottom, `${at}: ink`).toBeLessThanOrEqual(c.band.bottom);
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('#lyric-move-help')).toBeHidden();
      expect(await savedDocument(page)).toEqual(extreme.document);
    });
  });
