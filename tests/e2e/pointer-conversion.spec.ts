import { expect, test, type Page } from '@playwright/test';
import {
  clefScore,
  committedScore,
  positions,
  redo,
  renderedSteps,
  tools,
  undo,
  type StaffLine,
} from './helpers/clefs.ts';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import { devOrigin } from './helpers/origins.ts';
import { frames } from './helpers/score.ts';

// Graphical placement converts browser client coordinates into score SVG
// coordinates where the score is painted, under CSS zoom, page zoom,
// scrolling and CSS transforms (issue #139). Contract:
// docs/editor-interactions.md, "Pointer conversion and system hit testing".
// The pure conversion is in client-to-svg-point.test.ts.
test.use({ baseURL: devOrigin });

interface Frame {
  name: string;
  width: number;
  // Fixture setup: inline styles on the document root, the application's
  // <main>, the score viewport and the score <svg>.
  html?: string;
  main?: string;
  viewport?: string;
  svg?: string;
  // Whether painted rects are axis-aligned, so the target can also be
  // measured as the issue's getBoundingClientRect() midpoint.
  axisAligned: boolean;
}

const zoomed = (width: number): Frame => ({
  name: '150% CSS zoom',
  width,
  main: 'zoom: 1.5',
  axisAligned: true,
});
const frameModes: Frame[] = [
  zoomed(1440),
  zoomed(320),
  { name: 'no zoom', width: 1440, axisAligned: true },
  { name: 'no zoom', width: 320, axisAligned: true },
  {
    name: '150% CSS zoom with a rotated and skewed ancestor',
    width: 1440,
    main: 'zoom: 1.5; transform: rotate(4deg) skewX(-3deg)',
    axisAligned: false,
  },
  {
    name: 'nested CSS zoom (1.5 × 1.2) with a translated and scaled score',
    width: 1440,
    html: 'zoom: 1.5',
    viewport: 'zoom: 1.2',
    svg: 'transform: translate(11px, 7px) scale(0.9)',
    axisAligned: true,
  },
];

async function setUp(page: Page, width: number, frame?: Frame) {
  await page.setViewportSize({ width, height: 1100 });
  await mountDocument(page, clefScore(3));
  if (frame)
    await page.evaluate((f) => {
      const style = (selector: string, css?: string) => {
        const element = document.querySelector<HTMLElement>(selector);
        if (element && css) element.style.cssText += `;${css}`;
      };
      style('html', f.html);
      style('main', f.main);
      style('.score-viewport', f.viewport);
      style('svg.score', f.svg);
    }, frame);
  await frames(page);
}

// The displayed target: the gap between n0's and n1's painted ink on staff
// line `line` of system 0. Its SVG-local point comes from rendered geometry
// (getBBox and the line's y1; the score has no inner transforms). Its client
// point is where the browser paints that local point: the centre of a
// momentary 0.5-unit marker's client rect, which is exact for any affine
// transform and independent of the getScreenCTM() under test. The target is
// first scrolled to the middle of the window and of the score viewport.
async function paintedTarget(page: Page, line: StaffLine, reveal = true) {
  const measure = () =>
    page.evaluate((line) => {
      const svg = document.querySelector<SVGSVGElement>('svg.score');
      const ink = (id: string) =>
        document.querySelector<SVGGraphicsElement>(
          `[data-neume-id="${id}"] .score__ink`,
        );
      const left = ink('n0');
      const right = ink('n1');
      const staff = [
        ...document.querySelectorAll<SVGLineElement>(
          '[data-system-index="0"] .score__staff-line',
        ),
      ].sort((a, b) => b.y1.baseVal.value - a.y1.baseVal.value)[line - 1];
      if (!svg || !left || !right || !staff) throw Error('Missing geometry');
      const l = left.getBBox();
      const r = right.getBBox();
      const local = { x: (l.x + l.width + r.x) / 2, y: staff.y1.baseVal.value };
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
      const lr = left.getBoundingClientRect();
      const rr = right.getBoundingClientRect();
      const sr = staff.getBoundingClientRect();
      const x = m.x + m.width / 2;
      const y = m.y + m.height / 2;
      return {
        x,
        y,
        local,
        gap: { left: l.x + l.width, right: r.x },
        rectMidpoint: {
          x: (lr.right + rr.left) / 2,
          y: sr.y + sr.height / 2,
        },
        scoreOwnsPoint:
          document.elementFromPoint(x, y)?.closest('svg.score') === svg,
      };
    }, line);
  if (!reveal) return measure();
  const first = await measure();
  // Fixture setup: centre the target in the window and score viewport.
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

type Target = Awaited<ReturnType<typeof paintedTarget>>;

async function hover(page: Page, frame: Frame | undefined, line: StaffLine) {
  const target = await paintedTarget(page, line);
  expect(target.scoreOwnsPoint, 'the score is hit at the target').toBe(true);
  if (frame?.axisAligned ?? true)
    for (const axis of ['x', 'y'] as const)
      expect(
        Math.abs(target[axis] - target.rectMidpoint[axis]),
        `the target is the painted rect midpoint (${axis})`,
      ).toBeLessThan(0.5);
  await page.mouse.move(target.x, target.y);
  return target;
}

// Press where the hover was, only if the target is still painted there: a
// native scroll correction between hover and press (issue #139 finding 2)
// is a separate condition that this conversion test must not observe.
async function press(page: Page, line: StaffLine, at: Target) {
  const now = await paintedTarget(page, line, false);
  expect(
    Math.hypot(now.x - at.x, now.y - at.y),
    'the target has not moved since the hover',
  ).toBeLessThan(0.5);
  await page.mouse.down();
  await page.mouse.up();
}

// The placement caret's x in score units, and (axis-aligned) in client px.
const caret = (page: Page, preview: string) =>
  page.locator(`${preview} .score__placement-caret line`).evaluate((line) => {
    const box = line.getBoundingClientRect();
    return {
      local: (line as SVGLineElement).x1.baseVal.value,
      client: box.x + box.width / 2,
    };
  });

async function expectCaretInGap(
  page: Page,
  preview: string,
  target: Target,
  axisAligned: boolean,
) {
  const at = await caret(page, preview);
  expect(at.local, 'caret after n0').toBeGreaterThanOrEqual(target.gap.left);
  expect(at.local, 'caret before n1').toBeLessThanOrEqual(target.gap.right);
  if (axisAligned) {
    const rects = await page.evaluate(() => {
      const r = (id: string) =>
        document
          .querySelector(`[data-neume-id="${id}"] .score__ink`)
          ?.getBoundingClientRect();
      return { left: r('n0')?.right ?? NaN, right: r('n1')?.left ?? NaN };
    });
    expect(at.client, 'painted caret after n0').toBeGreaterThanOrEqual(
      rects.left - 0.5,
    );
    expect(at.client, 'painted caret before n1').toBeLessThanOrEqual(
      rects.right + 0.5,
    );
  }
}

const clefGhost = (page: Page) =>
  page.locator('.score__clef-placement-preview');

async function placeClefOnLine4(page: Page, frame?: Frame) {
  const original = clefScore(3);
  await tools(page)
    .getByRole('button', { name: 'F clef', exact: true })
    .click();
  await page
    .getByRole('radio', { name: 'Keep note positions (change pitches)' })
    .check();
  const target = await hover(page, frame, 4);
  await expect(clefGhost(page)).toHaveAttribute('data-clef-type', 'f');
  await expect(clefGhost(page), 'ghost on the painted line').toHaveAttribute(
    'data-staff-line',
    '4',
  );
  await expectCaretInGap(
    page,
    '.score__clef-placement-preview',
    target,
    frame?.axisAligned ?? true,
  );
  await press(page, 4, target);
  await expect(page.locator('[data-clef-change-id]')).toHaveCount(1);
  const saved = await committedScore(page);
  expect(saved.clefChanges).toHaveLength(1);
  expect(saved.clefChanges[0]).toMatchObject({
    clef: { type: 'f', staffLine: 4 },
    beforeNeumeId: 'n1',
    beforeDivisionId: null,
  });
  expect(positions(saved), 'Keep note positions').toEqual(positions(original));
  const id = saved.clefChanges[0].id;
  await undo(page).click();
  await expect(page.locator('[data-clef-change-id]')).toHaveCount(0);
  expect((await committedScore(page)).clefChanges).toEqual([]);
  await redo(page).click();
  await expect(page.locator(`[data-clef-change-id="${id}"]`)).toHaveCount(1);
  expect((await committedScore(page)).clefChanges).toEqual(saved.clefChanges);
}

async function placePunctumOnLine4(page: Page, frame?: Frame) {
  await tools(page)
    .getByRole('button', { name: 'Punctum', exact: true })
    .click();
  const target = await hover(page, frame, 4);
  const ghostCentre = () =>
    page.locator('.score__placement-ghost .score__ink').evaluate((ink) => {
      const box = (ink as SVGGraphicsElement).getBBox();
      return box.y + box.height / 2;
    });
  await expect
    .poll(ghostCentre, { message: 'ghost head on the painted line' })
    .toBeCloseTo(target.local.y, 3);
  await expectCaretInGap(
    page,
    '.score__placement-preview',
    target,
    frame?.axisAligned ?? true,
  );
  await press(page, 4, target);
  await expect(page.locator('[data-neume-id]')).toHaveCount(4);
  const saved = await committedScore(page);
  const ids = saved.neumes.map((n) => n.id);
  expect(ids, 'inserted between n0 and n1').toHaveLength(4);
  expect([ids[0], ids[2], ids[3]]).toEqual(['n0', 'n1', 'n2']);
  const added = saved.neumes[1];
  expect(added.kind).toBe('punctum');
  // C3 clef: line 4 is staff position 6.
  expect(added.notes.map((n) => n.staffPosition)).toEqual([6]);
  expect((await renderedSteps(page))[added.notes[0].id]).toBeCloseTo(6, 3);
  await undo(page).click();
  await expect(page.locator('[data-neume-id]')).toHaveCount(3);
  expect((await committedScore(page)).neumes.map((n) => n.id)).toEqual([
    'n0',
    'n1',
    'n2',
  ]);
  await redo(page).click();
  await expect(page.locator(`[data-neume-id="${added.id}"]`)).toHaveCount(1);
  expect((await committedScore(page)).neumes).toEqual(saved.neumes);
}

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

for (const frame of frameModes)
  test.describe(`${frame.name} at ${frame.width}px`, () => {
    test('an F clef placed at the painted line-4 target between n0 and n1 previews and commits F4 before n1, with exact Undo/Redo', async ({
      page,
    }) => {
      await setUp(page, frame.width, frame);
      await placeClefOnLine4(page, frame);
    });

    test('a Punctum placed at the painted line-4 target between n0 and n1 previews and commits pitch 6 before n1, with exact Undo/Redo', async ({
      page,
    }) => {
      await setUp(page, frame.width, frame);
      await placePunctumOnLine4(page, frame);
    });
  });

// Emulated 150% browser zoom of a 480 × 1100 window: a 320 × 733 CSS
// viewport at device pixel ratio 1.5, with no CSS zoom.
test.describe('150% page zoom', () => {
  test.use({ viewport: { width: 320, height: 733 }, deviceScaleFactor: 1.5 });

  test('clef and Punctum placement reach the painted line-4 target between n0 and n1', async ({
    page,
  }) => {
    await mountDocument(page, clefScore(3));
    expect(await page.evaluate(() => window.devicePixelRatio)).toBe(1.5);
    expect(
      await page.evaluate(
        () =>
          (
            document.querySelector('svg.score') as unknown as {
              currentCSSZoom?: number;
            }
          ).currentCSSZoom ?? 1,
      ),
      'page zoom is not CSS zoom',
    ).toBe(1);
    await placeClefOnLine4(page);
    await mountDocument(page, clefScore(3));
    await placePunctumOnLine4(page);
  });
});
