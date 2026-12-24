import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  hydrate,
  note,
  noteProperties,
  property,
  saved,
  savedDocument,
  type SavedDocument,
  type SavedFile,
} from './helpers/palette.ts';
import {
  answerNextConfirm,
  cachedText,
  exportThroughDownload,
  importAlert,
  importThroughFileInput,
  openWithCache,
  recoveryAction,
  redo,
  saveStatus,
  storageKey,
  undo,
} from './helpers/preview-document.ts';
import {
  expectUnmoved,
  frames,
  pageIsContained,
  revealCentered,
  scorePlacement,
  selectedNoteId,
} from './helpers/score.ts';
import { comparableFile } from './helpers/saved-figures.ts';

// M2.12B: the Stage 8C vertical-episema driver
// (docs/verification/vertical-episemata/browser-check.mjs, retired in
// M2.12B), ported to Playwright. Contracts: ADR 0020 (authored presence, derived placement, the
// narrow screen rasterization qualification to ADR 0007),
// docs/engraving-metrics.md ("Vertical episema (Stage 8C)"),
// docs/editor-interactions.md ("Selected vertical episema (Stage 8C)") and
// docs/persistence.md. Crosswalk: docs/verification/vertical-episemata/README.md.
test.use({ baseURL: previewOrigin });

const read = (path: string) =>
  readFile(new URL(`../../${path}`, import.meta.url), 'utf8');

// One retained native file per historical version that predates the field
// (v1–v3), plus the bundled owner score (v4, which already carries signs).
const historical = [
  ['v1', 'docs/verification/note-modifiers/baseline-events-v1.chant.json'],
  [
    'v2',
    'docs/verification/note-modifiers/conventional/editor-cases.chant.json',
  ],
  ['v3', 'docs/verification/note-shapes/editor-cases-v3.chant.json'],
  ['v4', 'src/editor/examples/pater-noster.chant.json'],
] as const;

// The retained Stage 8C comparison specimen (native v4): 25 neumes across all
// seven kinds, authored Virga, Inclinatum and Quilisma, mora and horizontal
// episema combinations, two divisions, a finalis and a clef change. Labels
// are test names, not notation.
const specimenPath = 'docs/verification/vertical-episemata/cases-v4.chant.json';
type Specimen = SavedFile & { document: SavedDocument & { clef: unknown } };
const specimen = async (): Promise<Specimen> =>
  JSON.parse(await read(specimenPath)) as Specimen;

// The same score with every vertical sign removed; mora, horizontal episema
// and forms are kept.
const unsigned = (file: Specimen): Specimen => {
  const copy = structuredClone(file);
  copy.document.title = 'Vertical episemata — unsigned';
  for (const n of copy.document.neumes)
    for (const x of n.notes) delete x.verticalEpisema;
  return copy;
};

// Every note carries both episemata, and each neume's final one or two notes
// a mora: the densest sign context the engraver must resolve.
const dense = (file: Specimen): Specimen => {
  const copy = structuredClone(file);
  copy.document.title = 'Vertical episemata — dense';
  for (const n of copy.document.neumes)
    n.notes.forEach((x, j) => {
      x.episema = true;
      x.verticalEpisema = true;
      if (j >= n.notes.length - 2) x.mora = 1;
      else delete x.mora;
    });
  return copy;
};

const allNotes = (document: SavedDocument) =>
  document.neumes.flatMap((n) => n.notes);
const findNote = (document: SavedDocument, id: string) => {
  const found = allNotes(document).find((n) => n.id === id);
  if (!found) throw Error(`No note ${id}`);
  return found;
};

// A loaded document as saved by the current version (an empty accidentals
// list is added; nothing else changes).
const asCurrent = (document: SavedDocument) => ({
  ...structuredClone(document),
  accidentals: document.accidentals ?? [],
});

// Native keyboard selection: centre the note's target in the window (setup:
// the panel needs 40px beside it below the sticky tools,
// docs/editor-interactions.md; Firefox's scrollIntoView mis-scrolls for an
// SVG group), focus the note and press Enter. Compound pointer targets overlap their
// neighbours' padding.
async function selectByKeyboard(page: Page, id: string) {
  await revealCentered(note(page, id).locator('.score__note-hit-target'));
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

async function closeProperties(page: Page) {
  if (await noteProperties(page).isVisible())
    await noteProperties(page).click();
  await expect(noteProperties(page)).toBeHidden();
}

// Rendered vertical ticks of one neume (or the whole score).
const ticks = (page: Page, neumeId?: string) =>
  page.locator(
    `${neumeId ? `[data-neume-id="${neumeId}"] ` : ''}.score__ink > rect.score__vertical-episema`,
  );

// Canonical (vector) geometry of every rendered neume's vertical ticks,
// measured with getBBox: the element's own CSS screen translation is not part
// of its bounding box, so this reads the derived engraving, never the
// transient display alignment (ADR 0020). Each tick is paired with its note:
// the engraver appends ticks in constituent order. Read state only; the page
// exposes no user-facing view of the engraving.
const engraving = (page: Page) =>
  page.locator('svg.score').evaluate((svg) => {
    const score = svg as SVGSVGElement;
    const v = score.viewBox.baseVal;
    return [...score.querySelectorAll<SVGGElement>('[data-neume-id]')].flatMap(
      (group) => {
        const ink = group.querySelector<SVGGElement>('.score__ink');
        const system = group.closest('[data-system-index]');
        if (!ink || !system) return [];
        const marks = [
          ...ink.querySelectorAll<SVGRectElement>(
            ':scope > rect.score__vertical-episema',
          ),
        ];
        // Notes in constituent order that announce a vertical episema.
        const authored = [
          ...group.querySelectorAll<SVGGElement>('[data-note-id]'),
        ].filter((n) =>
          /Vertical episema/.test(n.getAttribute('aria-label') ?? ''),
        );
        const lines = [
          ...system.querySelectorAll<SVGLineElement>('.score__staff-line'),
        ];
        const staffYs = lines.map((l) => Number(l.getAttribute('y1')));
        const staffX1 = Math.min(
          ...lines.map((l) => Number(l.getAttribute('x1'))),
        );
        const staffX2 = Math.max(
          ...lines.map((l) => Number(l.getAttribute('x2'))),
        );
        // Every other painted shape on this system: neume bodies, other
        // signs, clefs, custodes and division strokes.
        const others = [
          ...system.querySelectorAll<SVGGeometryElement>(
            '.score__ink > path, .score__ink > rect, .score__clef-ink, .score__custos, .score__division-ink > line',
          ),
        ].filter((e) => !e.classList.contains('score__vertical-episema'));
        const lyrics = [...system.querySelectorAll<SVGTextElement>('text')].map(
          (t) => t.getBBox(),
        );
        const box = (e: SVGGraphicsElement) => {
          const b = e.getBBox();
          return { x: b.x, y: b.y, width: b.width, height: b.height };
        };
        const total = box(ink);
        return [
          {
            neume: group.dataset.neumeId ?? '',
            notes: authored.map((n) => n.dataset.noteId ?? ''),
            bottomStaffY: Math.max(...staffYs),
            staffYs,
            staffX1,
            staffX2,
            contained:
              total.x >= v.x - 0.02 &&
              total.y >= v.y - 0.02 &&
              total.x + total.width <= v.x + v.width + 0.02 &&
              total.y + total.height <= v.y + v.height + 0.02,
            ticks: marks.map((tick, index) => {
              const b = tick.getBBox();
              // Sample the tick's interior on a 0.3-unit grid: no point may
              // lie in another shape's fill (or a division's stroke), nor in
              // an earlier tick.
              const collisions: string[] = [];
              for (let x = b.x + 0.15; x < b.x + b.width; x += 0.3)
                for (let y = b.y + 0.15; y < b.y + b.height; y += 0.3) {
                  const point = new DOMPoint(x, y);
                  for (const other of [...others, ...marks.slice(0, index)])
                    if (
                      other.tagName === 'line'
                        ? other.isPointInStroke(point)
                        : other.isPointInFill(point)
                    )
                      collisions.push(other.outerHTML.slice(0, 80));
                }
              const lyricOverlap = lyrics.some(
                (l) =>
                  b.x < l.x + l.width &&
                  b.x + b.width > l.x &&
                  b.y < l.y + l.height &&
                  b.y + b.height > l.y,
              );
              return {
                ...box(tick),
                transformAttribute: tick.getAttribute('transform'),
                collisions: [...new Set(collisions)],
                lyricOverlap,
              };
            }),
          },
        ];
      },
    );
  });

// docs/engraving-metrics.md, "Vertical episema (Stage 8C)": a 1.5 × 7 rule
// whose near edge lies 10, 14, 18, 22, 26 or 30 units below or above its
// note's pitch; never within a staff line's ±4-unit band; clear of other
// heads, shafts and signs; complete ink inside the canvas and the system.
async function expectEngraved(page: Page, file: Specimen, label: string) {
  const measured = await engraving(page);
  const document = (await saved(page)).document;
  const marked = allNotes(document).filter((n) => n.verticalEpisema);
  expect(
    measured.flatMap((m) => m.ticks),
    `${label}: one tick per authored sign`,
  ).toHaveLength(marked.length);
  const distances = new Set([10, 14, 18, 22, 26, 30]);
  for (const m of measured) {
    const where = `${label} ${m.neume}`;
    expect(m.contained, `${where}: ink inside the viewBox`).toBe(true);
    expect(
      m.notes,
      `${where}: ticks are the announced signs, in order`,
    ).toEqual(
      file.document.neumes
        .find((n) => n.id === m.neume)
        ?.notes.filter((n) => findNote(document, n.id).verticalEpisema)
        .map((n) => n.id) ?? [],
    );
    expect(m.ticks).toHaveLength(m.notes.length);
    m.ticks.forEach((tick, i) => {
      const at = `${where} tick ${i}`;
      expect({ width: tick.width, height: tick.height }, at).toEqual({
        width: 1.5,
        height: 7,
      });
      expect(tick.transformAttribute, `${at}: no vector transform`).toBeNull();
      const pitchY =
        m.bottomStaffY - findNote(document, m.notes[i]).staffPosition * 12;
      const below = tick.y - pitchY;
      const above = pitchY - (tick.y + tick.height);
      expect(
        distances.has(Math.round(below * 1000) / 1000) ||
          distances.has(Math.round(above * 1000) / 1000),
        `${at}: near edge ${below} below / ${above} above its pitch`,
      ).toBe(true);
      for (const lineY of m.staffYs)
        expect(
          tick.y >= lineY + 4 - 1e-6 ||
            tick.y + tick.height <= lineY - 4 + 1e-6,
          `${at}: clear of the staff line at ${lineY} by 4 units`,
        ).toBe(true);
      expect(tick.collisions, `${at}: painted collisions`).toEqual([]);
      expect(tick.lyricOverlap, `${at}: clear of lyrics`).toBe(false);
      expect(
        tick.x >= m.staffX1 && tick.x + tick.width <= m.staffX2,
        `${at}: inside its system`,
      ).toBe(true);
    });
  }
}

test.describe('historical documents', () => {
  for (const [version, path] of historical)
    test(`${version}: loading writes nothing; a native On writes the current version with only that note signed; refresh, Export and importing the download keep it`, async ({
      page,
    }) => {
      const source = await read(path);
      const original = JSON.parse(source) as SavedFile;
      await openWithCache(page, source);
      await expect(page.locator('svg.score > title')).toHaveText(
        original.document.title,
      );
      expect(await cachedText(page), 'loading writes nothing').toBe(source);

      // The first note without a sign (the bundled score already has five).
      const target = allNotes(original.document).find(
        (n) => !n.verticalEpisema,
      );
      if (!target) throw Error('No unsigned note');
      const signsBefore = await ticks(page).count();
      await selectByKeyboard(page, target.id);
      await expect(property(page, 'Vertical episema')).toHaveValue('off');
      await property(page, 'Vertical episema').selectOption('on');
      const expected = asCurrent(original.document);
      findNote(expected, target.id).verticalEpisema = true;
      await expect
        .poll(() => saved(page))
        .toEqual({ format: original.format, version: 11, document: expected });
      await expect(ticks(page)).toHaveCount(signsBefore + 1);
      await expect(note(page, target.id)).toHaveAttribute(
        'aria-label',
        /Vertical episema/,
      );
      const written = await saved(page);

      await page.reload();
      await expect(note(page, target.id)).toHaveAttribute(
        'aria-label',
        /Vertical episema/,
      );
      expect(await saved(page), 'refresh restores').toEqual(written);

      const exported = await exportThroughDownload(page);
      expect(comparableFile(JSON.parse(exported.text))).toEqual(written);
      await answerNextConfirm(page, true, () =>
        importThroughFileInput(page, exported.text),
      );
      await expect.poll(() => savedDocument(page)).toEqual(expected);
      await page.reload();
      expect(await saved(page)).toEqual(written);
      await expect(ticks(page)).toHaveCount(signsBefore + 1);
    });
});

test('every constituent of the comparison matrix toggles its own sign On and Off, independently of mora, horizontal episema and Form', async ({
  page,
}) => {
  test.slow(); // about fifty notes, each switched on and off
  const file = unsigned(await specimen());
  await hydrate(page, file);
  await expect(ticks(page)).toHaveCount(0);
  for (const n of file.document.neumes)
    for (const x of n.notes) {
      const before = asCurrent(await savedDocument(page));
      await selectByKeyboard(page, x.id);
      await property(page, 'Vertical episema').selectOption('on');
      const expected = structuredClone(before);
      findNote(expected, x.id).verticalEpisema = true;
      await expect
        .poll(() => savedDocument(page), `${x.id} on`)
        .toEqual(expected);
      await expect(ticks(page, n.id), `${x.id} paints one tick`).toHaveCount(1);
      await property(page, 'Vertical episema').selectOption('off');
      // Off removes the field: the exact prior document.
      await expect
        .poll(() => savedDocument(page), `${x.id} off`)
        .toEqual(before);
      await expect(ticks(page, n.id)).toHaveCount(0);
    }
});

for (const width of [1440, 320])
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1100 } });

    test('selection and the sign never move the score; a no-op On saves nothing; Undo/Redo are exact; the other signs, pitch movement and Tab order are independent', async ({
      page,
    }) => {
      const file = unsigned(await specimen());
      await hydrate(page, file);
      const id = file.document.neumes[0].notes[0].id;
      const before = await scorePlacement(page);
      await selectByKeyboard(page, id);
      expectUnmoved(await scorePlacement(page), before, 'selection');

      const unsignedDocument = asCurrent(await savedDocument(page));
      await property(page, 'Vertical episema').selectOption('on');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .toMatchObject({ verticalEpisema: true });
      expectUnmoved(await scorePlacement(page), before, 'adding the sign');
      const signed = await cachedText(page);

      // Choosing On again is a no-op: no write and no history entry.
      await property(page, 'Vertical episema').selectOption('on');
      await frames(page);
      expect(await cachedText(page), 'no-op On').toBe(signed);
      await closeProperties(page);
      await undo(page).click();
      await expect.poll(() => savedDocument(page)).toEqual(unsignedDocument);
      await redo(page).click();
      await expect.poll(() => cachedText(page)).toBe(signed);

      // Horizontal episema and mora are separate fields on the same note.
      await selectByKeyboard(page, id);
      await property(page, 'Horizontal episema').selectOption('on');
      await property(page, 'Mora scope').selectOption('sole');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .toMatchObject({ verticalEpisema: true, episema: true, mora: 1 });

      // A native pitch arrow moves the note and keeps its sign.
      await note(page, id).focus();
      await page.keyboard.press('ArrowUp');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .toEqual({
          id,
          staffPosition: file.document.neumes[0].notes[0].staffPosition + 1,
          verticalEpisema: true,
          episema: true,
          mora: 1,
        });

      // Off removes only the vertical sign.
      await selectByKeyboard(page, id);
      await property(page, 'Vertical episema').selectOption('off');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .not.toHaveProperty('verticalEpisema');
      expect(findNote(await savedDocument(page), id)).toMatchObject({
        episema: true,
        mora: 1,
      });

      // Native Tab reaches Vertical episema after Horizontal episema.
      await property(page, 'Horizontal episema').focus();
      await page.keyboard.press('Tab');
      await expect(property(page, 'Vertical episema')).toBeFocused();
      expect(await pageIsContained(page)).toBe(true);
    });

    for (const variant of ['signed', 'dense'] as const)
      test(`the ${variant} specimen engraves every authored tick at its documented size and distance, clear of the staff, other ink and lyrics, inside its system and the canvas`, async ({
        page,
      }) => {
        const retained = await specimen();
        const file = variant === 'signed' ? retained : dense(retained);
        await hydrate(page, file);
        expect(
          await page.locator('[data-system-index]').count(),
          'several systems',
        ).toBeGreaterThan(width === 320 ? 2 : 1);
        await expectEngraved(page, file, variant);
        expect(await pageIsContained(page)).toBe(true);

        // Selecting a signed note announces the sign; deselecting removes
        // the panel and leaves the page contained.
        const id = allNotes(file.document).find((n) => n.verticalEpisema)?.id;
        if (!id) throw Error('No signed note');
        await selectByKeyboard(page, id);
        await expect(note(page, id)).toHaveAttribute(
          'aria-label',
          /Vertical episema/,
        );
        await expect(property(page, 'Vertical episema')).toHaveValue('on');
        await page.keyboard.press('Escape');
        await expect.poll(() => selectedNoteId(page)).toBeNull();
        await expect(property(page, 'Vertical episema')).toHaveCount(0);
        expect(await pageIsContained(page)).toBe(true);
      });
  });

// ADR 0020, "Narrow screen rasterization qualification to ADR 0007": only
// tagged ticks may receive a transient screen-only horizontal translation of
// at most half a physical device pixel (and at most 1.5 layout units),
// aligning their painted left edge to the device-pixel grid. Their vector
// attributes, all other ink and print stay exact. These checks compare the
// painted edge with the device grid; they are not pixel goldens. They run
// without CSS zoom: vertical-episema-css-zoom.spec.ts (issue #146) protects
// the same contract under CSS zoom and is not repeated here.
const raster = (page: Page) =>
  page.locator('svg.score').evaluate((svg) => {
    const visual = window.visualViewport;
    const scale = window.devicePixelRatio * (visual?.scale ?? 1);
    const offset = visual?.offsetLeft ?? 0;
    const viewport = svg.closest('.score-viewport');
    const clip = viewport?.getBoundingClientRect();
    const clipLeft = Math.max(
      svg.getBoundingClientRect().left,
      (clip?.left ?? -Infinity) + (viewport?.clientLeft ?? 0),
    );
    const clipRight = Math.min(
      svg.getBoundingClientRect().right,
      (clip?.left ?? 0) +
        (viewport?.clientLeft ?? 0) +
        (viewport?.clientWidth ?? Infinity),
    );
    const ticks = [
      ...svg.querySelectorAll<SVGRectElement>('rect.score__vertical-episema'),
    ].map((tick) => {
      const style = getComputedStyle(tick);
      const shift = parseFloat(
        style.getPropertyValue('--vertical-episema-shift') || '0',
      );
      const parent = tick.parentElement as unknown as SVGGraphicsElement;
      const unitsToCss = parent.getScreenCTM()?.a ?? NaN;
      const painted = tick.getBoundingClientRect();
      const physicalLeft = (painted.left - offset) * scale;
      return {
        shift,
        transform: style.transform,
        physicalShift: Math.abs(shift * unitsToCss * scale),
        phase: Math.abs(physicalLeft - Math.round(physicalLeft)),
        // Clear of the canvas and score-viewport clip edges by a pixel, where
        // the adapter may decline a shift and keep canonical ink.
        interior: painted.left > clipLeft + 1 && painted.right < clipRight - 1,
        width: tick.width.baseVal.value,
        height: tick.height.baseVal.value,
      };
    });
    const others = [
      ...svg.querySelectorAll<SVGElement>(
        '.score__ink > *:not(.score__vertical-episema)',
      ),
    ].filter(
      (e) =>
        getComputedStyle(e).transform !== 'none' ||
        getComputedStyle(e).getPropertyValue('--vertical-episema-shift') !== '',
    ).length;
    return { ticks, others };
  });

async function expectAligned(page: Page, label: string) {
  // The adapter aligns after React commits and in the next frame after
  // scroll or resize.
  await frames(page);
  const { ticks: measured, others } = await raster(page);
  expect(measured.length, label).toBeGreaterThan(0);
  expect(others, `${label}: no other ink is translated`).toBe(0);
  for (const [i, t] of measured.entries()) {
    const at = `${label} tick ${i}`;
    expect({ width: t.width, height: t.height }, at).toEqual({
      width: 1.5,
      height: 7,
    });
    expect(Math.abs(t.shift), `${at}: at most 1.5 units`).toBeLessThanOrEqual(
      1.5,
    );
    expect(
      t.physicalShift,
      `${at}: at most half a physical pixel`,
    ).toBeLessThanOrEqual(0.5 + 1e-3);
    // Firefox reports client rects in 1/60 px app units.
    if (t.interior)
      expect(t.phase, `${at}: left edge on the device grid`).toBeLessThan(0.05);
  }
}

test.describe('screen rasterization', () => {
  for (const [name, viewport, deviceScaleFactor] of [
    ['1440px', { width: 1440, height: 1100 }, 1],
    ['320px', { width: 320, height: 1100 }, 1],
    ['1024px at device pixel ratio 2', { width: 1024, height: 900 }, 2],
  ] as const)
    test.describe(name, () => {
      test.use({ viewport, deviceScaleFactor });

      test('only ticks are translated, within half a device pixel, onto the pixel grid; scrolling realigns; print and the document keep exact vector ink', async ({
        page,
      }) => {
        const file = dense(await specimen());
        const text = await hydrate(page, file);
        const canonical = await engraving(page);
        await expectAligned(page, 'loaded');

        // Window and score-viewport scrolling change the phase; the adapter
        // realigns in the next frame.
        await page.mouse.wheel(0, 137);
        await expectAligned(page, 'after window scroll');
        const viewport = page.locator('.score-viewport');
        const scrolls = await viewport.evaluate(
          (v) => v.scrollWidth > v.clientWidth,
        );
        if (scrolls) {
          const box = await viewport.boundingBox();
          if (!box) throw Error('No score viewport');
          await page.mouse.move(box.x + box.width / 2, box.y + 40);
          await page.mouse.wheel(53, 0);
          await expectAligned(page, 'after score-viewport scroll');
        }

        // Print media: no translation at all, the CSS rule is screen-only and
        // the adapter clears its properties.
        await page.emulateMedia({ media: 'print' });
        await expect
          .poll(async () =>
            (await raster(page)).ticks.every(
              (t) => t.transform === 'none' && t.shift === 0,
            ),
          )
          .toBe(true);
        await page.emulateMedia({ media: 'screen' });
        await expectAligned(page, 'back on screen');

        // The canonical engraving and the saved document never change.
        expect(await engraving(page)).toEqual(canonical);
        expect(await cachedText(page)).toBe(text);
      });
    });
});

test.describe('incompatible and invalid sources', () => {
  // Each version's own retained file: it loads as a valid score, and the
  // same file with the sign added (a field only version 4 introduced) is
  // refused, its bytes kept for recovery.
  for (const [version, path] of historical.slice(0, 3))
    test(`the retained ${version} file loads, and the same file carrying the sign is refused and kept, reporting Not saved`, async ({
      page,
    }) => {
      const source = await read(path);
      const original = JSON.parse(source) as SavedFile;
      expect(`v${original.version}`).toBe(version);

      await openWithCache(page, source);
      await expect(page.locator('svg.score > title')).toHaveText(
        original.document.title,
      );
      await expect(saveStatus(page)).not.toContainText('Not saved');
      expect(await cachedText(page), 'the valid file loads unwritten').toBe(
        source,
      );

      const invalid = structuredClone(original);
      invalid.document.neumes[0].notes[0].verticalEpisema = true;
      const text = JSON.stringify(invalid);
      // (The retained v1 file shares its title and first note ID with the
      // fallback score, so refusal is shown by the status and recovery.)
      await openWithCache(page, text);
      await expect(saveStatus(page)).toContainText('Not saved');
      await expect(
        recoveryAction(page, 'Download original cached source'),
      ).toBeVisible();
      expect(await cachedText(page), 'the refused bytes are kept').toBe(text);
    });

  test('an import whose sign is not exactly true is rejected and announced, and the cache is kept', async ({
    page,
  }) => {
    const text = await hydrate(page, await specimen());
    for (const value of [false, 0, null, 'true', {}, []]) {
      const invalid = JSON.parse(text) as {
        document: { neumes: { notes: Record<string, unknown>[] }[] };
      };
      invalid.document.neumes[0].notes[0].verticalEpisema = value;
      await importThroughFileInput(page, JSON.stringify(invalid));
      await expect(importAlert(page), JSON.stringify(value)).toContainText(
        'Import failed',
      );
      expect(await cachedText(page), JSON.stringify(value)).toBe(text);
    }
  });

  test('a sign edit after another tab replaced the cache is not written over it', async ({
    page,
  }) => {
    const file = await specimen();
    await hydrate(page, file);
    const id = file.document.neumes[0].notes[0].id;
    await selectByKeyboard(page, id);
    const other = JSON.stringify({
      ...file,
      document: { ...file.document, title: 'Other tab' },
    });
    // Controlled setup: another tab's committed write to the same key.
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
      storageKey,
      other,
    ] as const);
    await property(page, 'Vertical episema').selectOption('off');
    await expect(saveStatus(page)).toContainText('another tab');
    expect(await cachedText(page)).toBe(other);
  });
});
