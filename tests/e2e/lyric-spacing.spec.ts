import { expect, test, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import {
  clickLyric,
  expectLyricsClear,
  lyric,
  lyricGaps,
  lyricInput,
  lyricSystems,
  renderedNeumeIds,
  selectedLyricIds,
  tabTo,
} from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import {
  clickNote,
  noteProperties,
  primary,
  savedDocument,
  staffPoint,
} from './helpers/palette.ts';
import { redo, undo } from './helpers/preview-document.ts';
import { frames, pageIsContained } from './helpers/score.ts';

// Stage 4B measured lyric clearance, reflow and the oversized canvas, and the
// selected-syllable cue, on the development fixture in Chromium and Firefox
// (M2.10; replaces docs/verification/lyric-spacing/browser-check.mjs, which
// ran in Chromium only, and selection-cue-firefox.mjs, which ran in Firefox
// only). Contracts: docs/layout-and-rendering.md, "Lyric clearances and
// oversized canvas (Stage 4B)" and "Stage 4A measured vowel alignment"
// (advances versus painted glyph bounds); docs/editor-interactions.md,
// "Stage 4B measured reflow and overflow" and "Focus and selection
// feedback". Pure placement: lyric-spacing.test.ts.
test.use({ baseURL: devOrigin });

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

type Boundary = 'word' | 'continuation';
const score = (
  title: string,
  texts: string[],
  boundaries: Boundary[],
  neumeCount = 22,
) => ({
  title,
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 3 },
  clefChanges: [],
  divisions: [],
  neumes: Array.from({ length: neumeCount }, (_, i) => ({
    id: `n${i}`,
    kind: 'punctum',
    notes: [{ id: `note${i}`, staffPosition: 2 }],
  })),
  syllables: texts.map((text, i) => ({
    id: `s${i}`,
    text,
    startsAtNeumeId: `n${i}`,
    boundaryBefore: boundaries[i],
  })),
});

// Kyrie eleison followed by long words (the legacy fixture): words start at
// s0, s3, s7, s8, s9 and s10.
const kyrieTexts = [
  'Ky',
  'ri',
  'e',
  'e',
  'lé',
  'i',
  'son',
  'longissimum',
  'verbum',
  'misericordiam',
  'sempiternam',
];
const kyrie = score(
  'Kyrie eleison — lyric spacing and wrapping',
  kyrieTexts,
  kyrieTexts.map((_, i) =>
    [0, 3, 7, 8, 9, 10].includes(i) ? 'word' : 'continuation',
  ),
);

// The reported same-word painted-overhang pattern (PR #44 review): the final
// f of the long syllable once painted over lu although the advances abutted.
const overhang = 'lealsdkfjaasdfhasdf';
const sameWordTexts = ['Al', overhang, 'lu', 'ia', 'bla'];
const sameWord = (texts = sameWordTexts) =>
  score(
    'Same-word painted-overhang regression',
    texts,
    texts.map((_, i) => (i ? 'continuation' : 'word')),
  );

const viewBox = (page: Page) =>
  page.locator('svg.score').evaluate((svg) => {
    const box = (svg as SVGSVGElement).viewBox.baseVal;
    return { x: box.x, width: box.width };
  });
const systemOf = async (page: Page, syllableId: string) =>
  (await lyricSystems(page)).find((s) =>
    s.lyrics.some((l) => l.id === syllableId),
  )?.index;
const focusedSystem = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement
        ?.closest('[data-system-index]')
        ?.getAttribute('data-system-index') ?? null,
  );

// Replace a lyric's text with native editing: click selects it, Enter opens a
// caret, Ctrl/Cmd+A selects the text and the new text is typed.
async function replaceText(page: Page, id: string, text: string) {
  await clickLyric(page, id);
  await page.keyboard.press('Enter');
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
  await expect(lyric(page, id)).toHaveText(text);
}

// Font measurement events: the measurement adapter listens to the document's
// FontFaceSet. Dispatching them is controlled setup (the driver did the same):
// `loading` invalidates to provisional music-only spacing; `loadingdone`
// remeasures.
const fontEvent = (page: Page, type: 'loading' | 'loadingdone') =>
  page.evaluate((type) => document.fonts.dispatchEvent(new Event(type)), type);

test.describe('measured clearance', () => {
  for (const width of [1440, 320])
    test(`Kyrie eleison and long words wrap with advance and painted clearance; separate words keep the quarter-em gap at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, kyrie);
      const systems = await lyricSystems(page);
      expect(systems.length, 'the long words wrap').toBeGreaterThan(1);
      expect(
        systems.filter((s) => s.lyrics.length).length,
        'lyrics on more than one system',
      ).toBeGreaterThan(1);
      await expectLyricsClear(page);
      // Distinct words: at least the 5-unit deterministic minimum between
      // their advances and their painted glyphs.
      const wordStarts = new Set(['s3', 's7', 's8', 's9', 's10']);
      const wordGaps = lyricGaps(systems).filter((g) =>
        wordStarts.has(g.after),
      );
      expect(wordGaps.length).toBeGreaterThan(2);
      for (const gap of wordGaps) {
        expect(
          gap.advance,
          `${gap.before}/${gap.after}`,
        ).toBeGreaterThanOrEqual(5 - 0.05);
        expect(gap.ink, `${gap.before}/${gap.after}`).toBeGreaterThanOrEqual(
          5 - 0.05,
        );
      }
      expect(await viewBox(page)).toEqual({ x: 0, width: 720 });
      expect(await pageIsContained(page)).toBe(true);
    });

  for (const width of [1440, 320])
    test(`a same-word glyph overhang is cleared by painted bounds without a word space at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1100 });
      await mountDocument(page, sameWord());
      const systems = await lyricSystems(page);
      const gap = lyricGaps(systems).find((g) => g.before === 's1');
      expect(gap?.after, 'lu follows on the same system').toBe('s2');
      if (!gap) return;
      // Painted clearance at the reported f/lu boundary, and no word space:
      // same-word syllables may abut (the 5-unit minimum is for words).
      expect(gap.ink).toBeGreaterThanOrEqual(-0.05);
      expect(gap.ink).toBeLessThan(5);
      await expectLyricsClear(page);
      await expect(page.locator('.score__hyphens text')).toHaveCount(0);
    });

  test('all seven original neume silhouettes keep their lyrics clear', async ({
    page,
  }) => {
    const kinds = [
      ['punctum', [2]],
      ['podatus', [2, 4]],
      ['clivis', [4, 2]],
      ['scandicus', [1, 2, 4]],
      ['torculus', [2, 4, 3]],
      ['climacus', [4, 3, 2]],
      ['porrectus', [4, 2, 3]],
    ] as const;
    await mountDocument(page, {
      ...kyrie,
      neumes: kyrie.neumes.map((n, i) => ({
        id: n.id,
        kind: kinds[i % 7][0],
        notes: kinds[i % 7][1].map((p, j) => ({
          id: `note${i}-${j}`,
          staffPosition: p,
        })),
      })),
    });
    for (const [kind] of kinds)
      await expect(
        page.locator(`[data-neume-kind="${kind}"]`).first(),
      ).toBeAttached();
    await expectLyricsClear(page);
  });
});

test.describe('reflow and history', () => {
  test('growing a same-word syllable wraps it, then isolates an unbreakable one on a wider canvas; Undo/Redo restore exact geometry', async ({
    page,
  }) => {
    await mountDocument(page, sameWord());
    const original = await lyricSystems(page);

    // Longer, but narrower than a system: ordinary wrapping, 720 canvas.
    await replaceText(page, 's1', overhang.repeat(3) + 'mm');
    const wrapped = await lyricSystems(page);
    const s1 = wrapped.flatMap((s) => s.lyrics).find((l) => l.id === 's1');
    expect(s1 && s1.advanceRight - s1.advanceLeft).toBeLessThan(656);
    expect(await systemOf(page, 's1'), 'wrapped after Al').toBeGreaterThan(0);
    expect(await viewBox(page)).toEqual({ x: 0, width: 720 });
    await expectLyricsClear(page);
    await undo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(original);
    await redo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(wrapped);

    // Wider than any system: isolated with its neume, then normal wrapping.
    await replaceText(page, 's1', overhang.repeat(8));
    const isolated = await lyricSystems(page);
    const own = isolated.find((s) => s.lyrics.some((l) => l.id === 's1'));
    const wide = own?.lyrics[0];
    expect(wide && wide.advanceRight - wide.advanceLeft).toBeGreaterThan(720);
    expect(own?.noteIds, 'the oversized unit is alone').toEqual(['note1']);
    const next = isolated[(own?.index ?? 0) + 1];
    expect(next?.lyrics[0]?.id, 'lu starts the next system').toBe('s2');
    expect((await viewBox(page)).width).toBeGreaterThan(720);
    await expectLyricsClear(page);
  });

  test('replacing text reflows, and Undo/Redo restore exact geometry', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    const original = await lyricSystems(page);
    await replaceText(page, 's7', 'a'.repeat(55));
    const edited = await lyricSystems(page);
    expect(edited).not.toEqual(original);
    await expectLyricsClear(page);
    await undo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(original);
    await redo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(edited);
  });

  test('a native word-boundary change reflows an interior boundary, and Undo/Redo restore it', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    const original = await lyricSystems(page);
    // s8 starts a word in the middle of the first system.
    expect(await systemOf(page, 's8')).toBe(await systemOf(page, 's7'));
    // Enter on the selected lyric opens its input with the boundary select.
    await clickLyric(page, 's8');
    await page.keyboard.press('Enter');
    const boundary = page.getByRole('combobox', { name: 'Word boundary' });
    await expect(boundary).toHaveValue('word');
    // Focusing the select is setup; End is the browser's own select key.
    await boundary.focus();
    await boundary.press('End');
    await expect(boundary).toHaveValue('continuation');
    // The boundary belongs to the open draft; Enter in the input commits it.
    await lyricInput(page).click();
    await page.keyboard.press('Enter');
    await expect(lyricInput(page)).toBeHidden();
    await expect.poll(() => lyricSystems(page)).not.toEqual(original);
    const joined = await lyricSystems(page);
    await expectLyricsClear(page);
    await undo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(original);
    await redo(page).click();
    await expect.poll(() => lyricSystems(page)).toEqual(joined);
  });

  test('Tab browsing keeps the clicked selection while focus moves', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    await clickLyric(page, 's0');
    await expect(lyric(page, 's0')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(lyric(page, 's1')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['s0']);
  });

  test('font invalidation moves the focused lyric to another system and back, keeping its focus and the selection', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    await clickLyric(page, 's0');
    await tabTo(page, lyric(page, 's10'));
    const measured = await focusedSystem(page);

    // Provisional music-only spacing fits more on the first system.
    await fontEvent(page, 'loading');
    await expect.poll(() => focusedSystem(page)).not.toBe(measured);
    await expect(lyric(page, 's10')).toBeFocused();

    await fontEvent(page, 'loadingdone');
    await expect.poll(() => focusedSystem(page)).toBe(measured);
    await expect(lyric(page, 's10')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['s0']);
    await expectLyricsClear(page);
  });

  test('a real alternate local font changes the measurements; clearance holds, and removing it restores the original layout', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    const original = await lyricSystems(page);
    // Controlled setup: load an installed local face and apply it to every
    // SVG text, which includes the hidden measurement text. Candidates cover
    // common Linux, macOS and Windows installations. A candidate counts only
    // if its FontFace actually loaded (an unknown local() name rejects) and
    // its advance for sample text differs from the lyric font's by at least
    // 5%, so a face that resolves to (or nearly matches) the original
    // fallback is never accepted. Locally the fallback is Liberation Serif,
    // within 0.7% in both browsers; DejaVu Sans differs by about 23%.
    const font = await page.evaluate(async () => {
      const lyricText = document.querySelector('.score__lyric');
      const svg = document.querySelector('svg.score');
      if (!lyricText || !svg) throw Error('No lyric');
      const original = getComputedStyle(lyricText).fontFamily;
      const advance = (family: string) => {
        const t = document.createElementNS(
          'http://www.w3.org/2000/svg',
          'text',
        );
        t.setAttribute('font-size', '20');
        t.style.fontFamily = family;
        t.textContent = 'Kyrie eleison misericordiam sempiternam';
        svg.append(t);
        const width = t.getComputedTextLength();
        t.remove();
        return width;
      };
      const before = advance(original);
      const candidates = [
        'DejaVu Sans',
        'Liberation Sans',
        'Noto Sans',
        'Arial',
        'Helvetica',
      ];
      for (const [i, name] of candidates.entries()) {
        const family = `PlaywrightAlternate${i}`;
        const face = new FontFace(family, `local("${name}")`);
        try {
          await face.load();
        } catch {
          continue;
        }
        document.fonts.add(face);
        const after = advance(family);
        if (
          face.status !== 'loaded' ||
          Math.abs(after - before) < before * 0.05
        ) {
          document.fonts.delete(face);
          continue;
        }
        const style = document.createElement('style');
        style.id = 'playwright-fallback-font';
        style.textContent = `text { font-family: ${family}, serif !important; }`;
        document.head.append(style);
        document.fonts.dispatchEvent(new Event('loading'));
        document.fonts.dispatchEvent(new Event('loadingdone'));
        return { name, original, before, after };
      }
      return null;
    });
    test.skip(
      font === null,
      'No installed candidate face loads with metrics measurably different from the lyric font',
    );
    if (!font) return;
    test.info().annotations.push({
      type: 'alternate font',
      description: `${font.name}: sample advance ${font.before.toFixed(2)} → ${font.after.toFixed(2)} (lyric font ${font.original})`,
    });
    const family = font.name;
    // The visible lyrics use the alternate face too.
    await expect
      .poll(() =>
        page
          .locator('.score__lyric')
          .first()
          .evaluate((t) => getComputedStyle(t).fontFamily),
      )
      .toMatch(/^PlaywrightAlternate\d/);
    await expect.poll(() => lyricSystems(page)).not.toEqual(original);
    await expectLyricsClear(page, String(family));

    await page.evaluate(() => {
      document.getElementById('playwright-fallback-font')?.remove();
      document.fonts.dispatchEvent(new Event('loadingdone'));
    });
    await expect.poll(() => lyricSystems(page)).toEqual(original);
  });
});

test.describe('placement on a later system', () => {
  // Hover a point on the given system, check the ghost, click, and expect
  // the new neume at the boundary the displayed caret shows. Escape returns
  // to the inserted note, revealed inside the score viewport; Undo/Redo are
  // atomic.
  async function placeOnSystem(page: Page, system: number) {
    await primary(page, 'Punctum').click();
    const point = await staffPoint(page, 2, { x: 300, system });
    expect(point.onScore, 'the score is the pointer target').toBe(true);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('.score__placement-ghost')).toHaveCount(1);
    // The caret's boundary, from rendered geometry: the last neume on that
    // system left of the caret (or the previous system's last neume).
    const expected = await page.evaluate((system) => {
      const caret = document.querySelector('.score__placement-caret line');
      const groups = [...document.querySelectorAll('[data-system-index]')];
      const ids = [...document.querySelectorAll('[data-neume-id]')].map((n) =>
        n.getAttribute('data-neume-id'),
      );
      if (!caret) throw Error('No caret');
      const x = Number(caret.getAttribute('x1'));
      const before = [
        ...groups[system].querySelectorAll<SVGGraphicsElement>(
          '[data-neume-id]',
        ),
      ].filter((n) => {
        const b = n.getBBox();
        return b.x + b.width / 2 < x;
      });
      const last =
        before.at(-1) ??
        [...groups[system - 1].querySelectorAll('[data-neume-id]')].at(-1);
      return ids.indexOf(last?.getAttribute('data-neume-id') ?? '') + 1;
    }, system);
    const before = await renderedNeumeIds(page);
    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await renderedNeumeIds(page)).length)
      .toBe(before.length + 1);
    const after = await renderedNeumeIds(page);
    const added = after.find((id) => !before.includes(id)) ?? '';
    expect(after.indexOf(added), 'inserted at the caret boundary').toBe(
      expected,
    );
    expect((await savedDocument(page)).neumes.map((n) => n.id)).toEqual(after);
    await expect(page.locator('svg.score')).toBeFocused();

    await page.keyboard.press('Escape');
    const insertedNote = page.locator(
      `[data-neume-id="${added}"] [data-note-id]`,
    );
    await expect(insertedNote).toBeFocused();
    const revealed = await insertedNote.evaluate((note) => {
      const n = note.getBoundingClientRect();
      const v = note.closest('.score-viewport')?.getBoundingClientRect();
      return !!v && n.left >= v.left - 1 && n.right <= v.right + 1;
    });
    expect(revealed, 'the inserted note is inside the score viewport').toBe(
      true,
    );
    // Escape opened the note's properties, which can cover Undo.
    if (await noteProperties(page).isVisible())
      await noteProperties(page).click();
    await undo(page).click();
    await expect.poll(() => renderedNeumeIds(page)).toEqual(before);
    await redo(page).click();
    await expect.poll(() => renderedNeumeIds(page)).toEqual(after);
  }

  test('the ghost and insertion use the displayed boundary on the second system', async ({
    page,
  }) => {
    await mountDocument(page, kyrie);
    await placeOnSystem(page, 1);
  });
});

test.describe('oversized canvas', () => {
  // A 300-character lyric aligned at its last grapheme overhangs left; at its
  // first, right; automatic centring overhangs both sides.
  const directions = {
    left: { start: 299, end: 300 },
    right: { start: 0, end: 1 },
    both: undefined,
  } as const;

  for (const [direction, alignment] of Object.entries(directions))
    test(`overhanging ${direction}: a padded scrollable canvas, local keyboard and wheel scrolling at 320px, and later-system placement at 1440px`, async ({
      page,
    }) => {
      const doc = {
        ...kyrie,
        syllables: [
          {
            ...kyrie.syllables[0],
            text: 'b'.repeat(300),
            ...(alignment ? { alignment } : {}),
          },
        ],
      };
      await page.setViewportSize({ width: 320, height: 1100 });
      await mountDocument(page, doc);
      const canvas = await page.locator('svg.score').evaluate((svg) => {
        const box = (svg as SVGSVGElement).viewBox.baseVal;
        const text = svg.querySelector<SVGTextElement>('.score__lyric');
        const viewport = svg.closest('.score-viewport');
        if (!text || !viewport) throw Error('Missing score');
        const x = Number(text.getAttribute('x'));
        const w = text.getComputedTextLength();
        return {
          x: box.x,
          width: box.width,
          left: x - w / 2,
          right: x + w / 2,
          css: svg.getBoundingClientRect().width,
          scroll: viewport.scrollWidth,
          client: viewport.clientWidth,
        };
      });
      expect(canvas.width).toBeGreaterThan(720);
      // 12 units of padding around every measured lyric edge.
      expect(canvas.x).toBeLessThanOrEqual(canvas.left - 11);
      expect(canvas.x + canvas.width).toBeGreaterThanOrEqual(canvas.right + 11);
      if (direction !== 'right')
        expect(canvas.x, 'negative origin').toBeLessThan(0);
      // One CSS pixel per layout unit; the score scrolls locally.
      expect(Math.abs(canvas.css - canvas.width)).toBeLessThan(3);
      expect(canvas.scroll).toBeGreaterThan(canvas.client);
      expect(await pageIsContained(page)).toBe(true);
      // The lyric font is not scaled down; its neume is alone.
      expect((await lyricSystems(page))[0].noteIds).toEqual(['note0']);

      // Native Tab reaches the named region; arrow keys scroll it.
      const region = page.getByRole('region', { name: 'Scrollable score' });
      await tabTo(page, region);
      await page.keyboard.press('ArrowRight');
      await expect
        .poll(() => region.evaluate((e) => e.scrollLeft))
        .toBeGreaterThan(0);
      // A native horizontal wheel reaches the right edge. Centre the region
      // (setup) so the sticky tools do not cover the hover point, which
      // must hit the score.
      await region.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const hover = await region.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const x = r.x + 20;
        const y = r.y + r.height / 2;
        return { x, y, hit: e.contains(document.elementFromPoint(x, y)) };
      });
      expect(hover.hit, 'the score viewport is under the pointer').toBe(true);
      await page.mouse.move(hover.x, hover.y);
      const atRightEdge = () =>
        region.evaluate(
          (e) => e.scrollLeft >= e.scrollWidth - e.clientWidth - 2,
        );
      // Browsers deliver a bounded scroll per wheel event; keep turning it.
      for (let turn = 0; turn < 40 && !(await atRightEdge()); turn++) {
        await page.mouse.wheel(1000, 0);
        await frames(page);
      }
      expect(await atRightEdge(), 'the wheel reaches the right edge').toBe(
        true,
      );
      expect(await pageIsContained(page)).toBe(true);

      // At 1440px, bring the ordinary staff at x = 300 into the scrolled
      // viewport (setup) and place on the second system through the
      // inverse CTM with the canvas origin and scroll offset.
      await page.setViewportSize({ width: 1440, height: 1100 });
      await frames(page);
      await region.evaluate((viewport) => {
        const svg = viewport.querySelector<SVGSVGElement>('svg.score');
        const matrix = svg?.getScreenCTM();
        if (!matrix) throw Error('No CTM');
        const p = new DOMPoint(300, 0).matrixTransform(matrix);
        const frame = viewport.getBoundingClientRect();
        viewport.scrollLeft += p.x - (frame.x + frame.width / 2);
      });
      await placeOnSystemAfterOversize(page);
    });

  async function placeOnSystemAfterOversize(page: Page) {
    await primary(page, 'Punctum').click();
    const point = await staffPoint(page, 2, { x: 300, system: 1 });
    expect(point.onScore, 'the score is the pointer target').toBe(true);
    await page.mouse.move(point.x, point.y);
    await expect(page.locator('.score__placement-ghost')).toHaveCount(1);
    const before = await renderedNeumeIds(page);
    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await renderedNeumeIds(page)).length)
      .toBe(before.length + 1);
    const after = await renderedNeumeIds(page);
    const added = after.find((id) => !before.includes(id)) ?? '';
    const system = await page
      .locator(`[data-neume-id="${added}"]`)
      .evaluate((n) =>
        n.closest('[data-system-index]')?.getAttribute('data-system-index'),
      );
    expect(system, 'inserted on the hovered system').toBe('1');
    await page.keyboard.press('Escape');
    await expect(
      page.locator(`[data-neume-id="${added}"] [data-note-id]`),
    ).toBeFocused();
    if (await noteProperties(page).isVisible())
      await noteProperties(page).click();
    await undo(page).click();
    await expect.poll(() => renderedNeumeIds(page)).toEqual(before);
  }

  test('an ordinary score at 320px keeps the responsive 720 canvas without page overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 1100 });
    await mountDocument(page, kyrie);
    expect(await viewBox(page)).toEqual({ x: 0, width: 720 });
    await expect(
      page.getByRole('region', { name: 'Scrollable score' }),
    ).toHaveCount(0);
    expect(await pageIsContained(page)).toBe(true);
    await expectLyricsClear(page);
  });
});

// The selected-syllable cue (PR #44 review; Maintenance C; issue #112).
// Selection is a pale background painted behind the text, inset inside its
// measured extent, with no stroke or outline; it never moves lyrics or
// music. Keyboard focus is a separate blue cue.
test.describe('selected-syllable cue', () => {
  const modes = [
    { name: 'desktop 1440', width: 1440, zoom: 1 },
    { name: 'narrow 320', width: 320, zoom: 1 },
    { name: '150% CSS zoom', width: 480, zoom: 1.5 },
  ];

  const cue = (page: Page, id: string) =>
    lyric(page, id).evaluate((element) => {
      const text = element as SVGTextElement;
      const group = text.parentElement;
      const rect = group?.querySelector<SVGRectElement>(
        '.score__lyric-selection',
      );
      if (!group || !rect) return null;
      const box = rect.getBBox();
      const style = getComputedStyle(rect);
      const neighbours = [
        ...document.querySelectorAll<SVGTextElement>('.score__lyric'),
      ]
        .filter((t) => t !== text)
        .map((t) => t.getBBox())
        .filter((b) => Math.abs(b.y - text.getBBox().y) < 1);
      return {
        outline: getComputedStyle(group).outlineStyle,
        stroke: style.stroke,
        pointer: style.pointerEvents,
        hidden: rect.getAttribute('aria-hidden'),
        behind: group.firstElementChild === rect,
        // Clearance from every other lyric's painted glyphs on the row.
        clear: neighbours.every(
          (b) =>
            b.x >= box.x + box.width - 0.05 || b.x + b.width <= box.x + 0.05,
        ),
      };
    });
  const positions = (page: Page) =>
    page
      .locator('.score__lyric')
      .evaluateAll((texts) =>
        texts.map((t) => [t.getAttribute('x'), t.getAttribute('y')]),
      );
  const focusCue = (page: Page, id: string) =>
    page.locator(
      `.score__lyric-control:has(.score__lyric[data-syllable-id="${id}"]) .score__lyric-focus-cue`,
    );

  for (const mode of modes)
    test(`${mode.name}: a native click shows a contained background behind the text, focus is a separate cue, and selecting a note removes it`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: mode.width, height: 1100 });
      // Fixture setup: CSS zoom on the root element, as in issue #112.
      await page.evaluate(
        (zoom) => (document.documentElement.style.zoom = String(zoom)),
        mode.zoom,
      );
      await mountDocument(page, sameWord());
      const unselected = await positions(page);
      const systems = await lyricSystems(page);

      await clickLyric(page, 's1');
      await page.mouse.move(1, 1);
      await expect(lyric(page, 's1')).toHaveAttribute('aria-pressed', 'true');
      const selected = await cue(page, 's1');
      expect(selected).toEqual({
        outline: 'none',
        stroke: 'none',
        pointer: 'none',
        hidden: 'true',
        behind: true,
        clear: true,
      });
      await expectLyricsClear(page, mode.name);
      expect(await positions(page), 'selection moves no lyric').toEqual(
        unselected,
      );
      expect(await lyricSystems(page)).toEqual(systems);

      // Pointer selection also focused it; keyboard Tab shows the separate
      // focus cue on the next lyric while the selection cue stays.
      await expect(lyric(page, 's1')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(lyric(page, 's2')).toBeFocused();
      await expect(focusCue(page, 's2')).toBeVisible();
      await expect(focusCue(page, 's1')).toBeHidden();
      expect(await cue(page, 's1')).not.toBeNull();
      expect(await cue(page, 's2')).toBeNull();

      // Selecting a note removes the cue and moves nothing.
      await clickNote(page, 'note0');
      await expect(page.locator('.score__lyric-selection')).toHaveCount(0);
      expect(await positions(page)).toEqual(unselected);
      // Dismiss the note's properties natively while it is on screen; Close
      // must be visible and the hit target at its centre (issue #112).
      const close = noteProperties(page);
      const hit = await close.evaluate((button) => {
        const r = button.getBoundingClientRect();
        const x = r.x + r.width / 2;
        const y = r.y + r.height / 2;
        return (
          y >= 0 &&
          y <= window.innerHeight &&
          document.elementFromPoint(x, y)?.closest('button') === button
        );
      });
      expect(hit, 'Close is on screen and receives the click').toBe(true);
      await close.click();
      await expect(close).toBeHidden();
      await expect(page.locator('[data-note-id="note0"]')).toBeFocused();
    });
});
