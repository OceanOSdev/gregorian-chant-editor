import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import { hydrate } from './helpers/palette.ts';
import { cachedText } from './helpers/preview-document.ts';
import { frames } from './helpers/score.ts';

// Issue #146: vertical-episema screen alignment under CSS zoom. Contract:
// ADR 0020, "Narrow screen rasterization qualification to ADR 0007": only
// tagged ticks move, horizontally, by at most half a physical device pixel
// and at most 1.5 layout units, aligning their painted left edge; shifts never
// cross the canvas or score-viewport clip; vector geometry, print and the
// document are unchanged. Firefox's getScreenCTM() omits CSS zoom (issue
// #139), so every expectation here is measured from painted client rects,
// never from a screen matrix.
test.use({ baseURL: previewOrigin });

const specimen = async () =>
  JSON.parse(
    await readFile(
      new URL(
        '../../docs/verification/vertical-episemata/cases-v4.chant.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as { document: { title: string } };

// Painted measurements of every tick, read without a screen matrix: its
// client rect with its shift, and again with the shift set to 0 (restored in
// the same task, before any frame can realign it).
const measure = (page: Page) =>
  page.locator('svg.score').evaluate((svg) => {
    const dpr = window.devicePixelRatio;
    const s = svg.getBoundingClientRect();
    const v = svg.closest('.score-viewport')?.getBoundingClientRect() ?? s;
    const clipLeft = Math.max(s.left, v.left);
    const clipRight = Math.min(s.right, v.right);
    const ticks = [
      ...svg.querySelectorAll<SVGRectElement>('rect.score__vertical-episema'),
    ].map((tick) => {
      const value = tick.style.getPropertyValue('--vertical-episema-shift');
      const painted = tick.getBoundingClientRect();
      tick.style.setProperty('--vertical-episema-shift', '0px');
      const canonical = tick.getBoundingClientRect();
      tick.style.setProperty('--vertical-episema-shift', value);
      const b = tick.getBBox();
      return {
        shift: parseFloat(value || '0'),
        transform: getComputedStyle(tick).transform,
        displacement: Math.abs(painted.left - canonical.left) * dpr,
        phase: Math.abs(painted.left * dpr - Math.round(painted.left * dpr)),
        // Wholly inside the clip, a pixel clear of its edges: the adapter
        // must align these.
        eligible:
          canonical.left > clipLeft + 1 && canonical.right < clipRight - 1,
        withinClip:
          painted.left >= clipLeft - 0.02 && painted.right <= clipRight + 0.02,
        bbox: [b.x, b.y, b.width, b.height],
      };
    });
    const translatedOther = [
      ...svg.querySelectorAll('.score__ink > *:not(.score__vertical-episema)'),
    ].some((e) => getComputedStyle(e).transform !== 'none');
    return { ticks, translatedOther };
  });

const modes = [
  { name: 'no zoom', width: 480, height: 1100, zoom: 1, dpr: 1 },
  { name: '80% CSS zoom', width: 1440, height: 900, zoom: 0.8, dpr: 1 },
  { name: '125% CSS zoom', width: 1024, height: 900, zoom: 1.25, dpr: 1 },
  { name: '150% CSS zoom', width: 480, height: 1100, zoom: 1.5, dpr: 1 },
  {
    name: '150% CSS zoom at 320px',
    width: 320,
    height: 1100,
    zoom: 1.5,
    dpr: 1,
  },
  { name: '150% page zoom', width: 320, height: 733, zoom: 1, dpr: 1.5 },
] as const;

for (const mode of modes)
  test.describe(mode.name, () => {
    test.use({
      viewport: { width: mode.width, height: mode.height },
      deviceScaleFactor: mode.dpr,
    });

    test('each eligible tick is aligned to the device grid by at most half a physical pixel, inside the clip; vector ink, print and the document are unchanged', async ({
      page,
    }) => {
      // Fixture setup: CSS zoom on the root element (as in issue #112 and
      // #139) before the editor mounts.
      // Fixture setup: CSS zoom on the root element (as in issues #112 and
      // #139) before the editor mounts. Chromium runs init scripts before
      // <html> exists; readystatechange ("interactive") precedes the
      // deferred module script.
      await page.addInitScript((zoom) => {
        const apply = () => {
          if (zoom !== 1 && document.documentElement)
            document.documentElement.style.zoom = String(zoom);
        };
        apply();
        document.addEventListener('readystatechange', apply);
      }, mode.zoom);
      const text = await hydrate(page, await specimen());
      expect(await page.evaluate(() => window.devicePixelRatio)).toBe(mode.dpr);
      expect(
        await page
          .locator('svg.score')
          .evaluate((svg) => svg.currentCSSZoom ?? 1),
      ).toBeCloseTo(mode.zoom, 5);

      const check = async (label: string) => {
        await frames(page);
        const { ticks, translatedOther } = await measure(page);
        expect(ticks.length, label).toBe(39);
        expect(translatedOther, `${label}: only ticks move`).toBe(false);
        const eligible = ticks.filter((t) => t.eligible);
        expect(eligible.length, `${label}: eligible ticks`).toBeGreaterThan(
          ticks.length / 2,
        );
        for (const [i, t] of ticks.entries()) {
          const at = `${label} tick ${i}`;
          expect(Math.abs(t.shift), `${at}: 1.5-unit cap`).toBeLessThanOrEqual(
            1.5,
          );
          // Firefox client rects are in 1/60 px app units.
          expect(t.displacement, `${at}: half a physical pixel`).toBeLessThan(
            0.5 + 0.04,
          );
          if (t.shift !== 0)
            expect(t.withinClip, `${at}: shifted inside the clip`).toBe(true);
          if (t.eligible)
            expect(t.phase, `${at}: on the device grid`).toBeLessThan(0.05);
        }
        return ticks;
      };

      const loaded = await check('loaded');
      await page.mouse.wheel(0, 97);
      await check('after scrolling');

      // Print: no tick is translated.
      await page.emulateMedia({ media: 'print' });
      await expect
        .poll(async () =>
          (await measure(page)).ticks.every(
            (t) => t.transform === 'none' && t.displacement === 0,
          ),
        )
        .toBe(true);
      await page.emulateMedia({ media: 'screen' });
      const after = await check('back on screen');

      // Vector geometry and the saved document never change.
      expect(after.map((t) => t.bbox)).toEqual(loaded.map((t) => t.bbox));
      expect(await cachedText(page)).toBe(text);
    });
  });
