// Porrectus refinement: manual browser specimens of the production
// engraving (see docs/verification/porrectus-refinement/README.md). Not a
// test. It serves the working tree with the Vite dev server, mounts one
// document through the development-only fixture page, and screenshots the
// real ChantEditor score at normal scale (device scale factor 1) in Chromium
// and Firefox: plain, with note 1 of the (6,3,1) Porrectus selected, and
// with its terminal selected, so the selection contours (each note's `head`)
// can be compared with the ink. Focus is released after selecting, so the
// rectangular focus ring of the pointer target does not cover the contour.
//
//   node scripts/verification/porrectus-refinement/browser/specimens.mjs [--out <dir>]
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, firefox } from '@playwright/test';
import { createServer } from 'vite';

const { values } = parseArgs({
  options: {
    out: {
      type: 'string',
      default: 'docs/verification/porrectus-refinement/browser',
    },
  },
});

// (first position, descent a, ascent b) for each ordinary Porrectus, then the
// compound figures that contain one.
const porrectus = [
  [5, 1, 1],
  [5, 2, 1],
  [5, 1, 2],
  [6, 2, 2],
  [6, 3, 1],
  [7, 4, 2],
  [8, 5, 3],
];
let serial = 0;
const neume = (kind, positions) => {
  const id = `n${++serial}`;
  return {
    id,
    kind,
    notes: positions.map((staffPosition, index) => ({
      id: `${id}-${index}`,
      staffPosition,
    })),
  };
};
const neumes = [
  ...porrectus.map(([p, a, b]) => neume('porrectus', [p, p - a, p - a + b])),
  neume('porrectus-flexus', [5, 3, 5, 4]),
  neume('porrectus-flexus', [6, 2, 4, 2]),
  neume('torculus-resupinus', [2, 4, 3, 4]),
  neume('torculus-resupinus', [1, 4, 2, 5]),
];
const document = {
  title: 'Porrectus refinement specimens',
  lyricLanguage: 'la',
  clef: { type: 'c', staffLine: 4 },
  divisions: [],
  clefChanges: [],
  neumes,
  syllables: neumes.map((n, index) => ({
    id: `s${index}`,
    text: ['por', 're', 'ctus'][index % 3],
    startsAtNeumeId: n.id,
    boundaryBefore: index % 3 === 0 ? 'word' : 'continuation',
  })),
};

const server = await createServer({
  configFile: 'vite.config.ts',
  cacheDir: '.playwright/porrectus-specimens-cache',
  server: { host: '127.0.0.1', port: 5391, strictPort: true },
  logLevel: 'error',
});
await server.listen();
await mkdir(values.out, { recursive: true });
try {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['firefox', firefox],
  ]) {
    const browser = await engine.launch();
    const page = await browser.newPage({
      viewport: { width: 1800, height: 1600 },
      deviceScaleFactor: 1,
    });
    await page.goto(
      'http://127.0.0.1:5391/tests/e2e/fixtures/browser-fixture.html',
    );
    await page.waitForFunction(
      () => typeof window.mountChantFixture === 'function',
    );
    await page.evaluate((doc) => window.mountChantFixture(doc), document);
    const score = page.locator('svg.score');
    await score.waitFor();
    const shot = async (suffix, locator = score, margin = 0) => {
      const box = await locator.boundingBox();
      if (!box) throw new Error(`Nothing to capture for ${suffix}`);
      await page.screenshot({
        path: join(values.out, `${name}-${suffix}.png`),
        fullPage: true,
        clip: {
          x: box.x - margin,
          y: box.y - margin,
          width: box.width + 2 * margin,
          height: box.height + 2 * margin,
        },
      });
    };
    await shot('plain');
    for (const [suffix, note] of [
      ['note-1-selected', 'n5-0'],
      ['terminal-selected', 'n5-2'],
    ]) {
      const control = page.locator(`[data-note-id="${note}"]`);
      await control.focus();
      await page.keyboard.press('Enter');
      await control.locator('.score__note-selection').waitFor();
      await control.evaluate((element) => element.blur());
      await shot(suffix, page.locator('[data-neume-id="n5"]'), 24);
    }
    await browser.close();
  }
} finally {
  await server.close();
}
