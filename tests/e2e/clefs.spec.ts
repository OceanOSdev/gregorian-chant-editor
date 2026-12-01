import { expect, test, type Page } from '@playwright/test';
import {
  clefScore,
  clickClef,
  committedScore,
  initialClef,
  keepPitchesShift,
  positions,
  redo,
  redoKey,
  renderedSteps,
  savedScore,
  staffLines,
  tools,
  undo,
  undoKey,
  type Clef,
  type ClefScore,
} from './helpers/clefs.ts';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import { lyricInput } from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import { pageIsContained, revealCentered } from './helpers/score.ts';

// The required initial clef (Stage 6A, M2.11 port of the `clefs` driver) on
// the development fixture: engraving on every line, the singleton control,
// melody preservation, history, lyric drafts, empty scores and placement.
// Contracts: docs/editor-interactions.md, "Initial clef controls (Stage
// 6A)"; Accepted ADR 0014 as qualified by ADR 0015; docs/engraving-metrics.md
// and docs/layout-and-rendering.md, "Initial clef engraving (Stage 6A)".
// Exhaustive clef-pair arithmetic is in update-clef.test.ts.
test.use({ baseURL: devOrigin });

const widths = [1440, 320] as const;
const typeSelect = (page: Page) =>
  page.getByRole('combobox', { name: 'Initial clef type' });
const lineSelect = (page: Page) =>
  page.getByRole('combobox', { name: 'Initial clef staff line' });

async function mount(page: Page, width: number, chant: ClefScore) {
  await page.setViewportSize({ width, height: 1100 });
  await mountDocument(page, chant);
}

// A multi-system specimen with a word on its first neume, as in the driver.
const specimen = (clef: Clef = { type: 'c', staffLine: 3 }, count = 50) => ({
  ...clefScore(count),
  clef,
  divisions: [{ id: 'D', kind: 'minor', beforeNeumeId: 'n1' }],
  syllables: [
    {
      id: 's',
      text: 'Al',
      startsAtNeumeId: 'n0',
      boundaryBefore: 'word' as const,
    },
  ],
});

// docs/engraving-metrics.md, "Clefs (Stage 6A)", staff step s = 12: ink
// relative to the anchor x=100 and to the reference line, and the ordinary
// leading ink gap to the first neume.
const metrics = {
  c: { left: -0.48 * 12, right: 0.45 * 12, gap: 38.6 },
  f: { left: -1.3 * 12, right: 0.65 * 12, gap: 36.2 },
} as const;
const halfHeight = 1.62 * 12;

// Every rendered system's opening clef: its painted ink (getBBox, score
// units), its reference staff line, its system's first neume ink and whether
// it is the interactive control.
const openingClefs = (page: Page, line: number) =>
  page.locator('[data-system-index]').evaluateAll(
    (systems, line) =>
      systems.map((system) => {
        const ink = system.querySelector<SVGGraphicsElement>(
          '.score__system-music > .score__clef-ink, [data-initial-clef] .score__clef-ink',
        );
        const ys = [...system.querySelectorAll('.score__staff-line')]
          .map((l) => Number(l.getAttribute('y1')))
          .sort((a, b) => b - a);
        const neume = system.querySelector<SVGGraphicsElement>(
          '[data-neume-id] .score__ink',
        );
        const box = ink?.getBBox();
        const target = ink
          ?.closest('[data-initial-clef]')
          ?.querySelector<SVGGraphicsElement>('.score__clef-target')
          ?.getBBox();
        return {
          ink: box
            ? { x: box.x, y: box.y, width: box.width, height: box.height }
            : null,
          reference: ys[line - 1],
          neumeLeft: neume ? neume.getBBox().x : null,
          interactive: !!ink?.closest('[data-initial-clef]'),
          inert:
            ink?.getAttribute('aria-hidden') === 'true' &&
            ink.getAttribute('pointer-events') === 'none',
          target: target
            ? { x: target.x, y: target.y, w: target.width, h: target.height }
            : null,
        };
      }),
    line,
  );

for (const width of widths)
  for (const type of ['c', 'f'] as const)
    test(`${type.toUpperCase()} clefs on lines 1–4 at ${width}px: one interactive initial clef, decorative repeats on the reference line, documented ink and leading clearance`, async ({
      page,
    }) => {
      await openDevFixture(page);
      for (const staffLine of staffLines) {
        const label = `${type}${staffLine} at ${width}px`;
        await mount(page, width, specimen({ type, staffLine }));
        const clefs = await openingClefs(page, staffLine);
        expect(clefs.length, `${label}: several systems`).toBeGreaterThan(1);
        await expect(initialClef(page)).toHaveCount(1);
        await expect(initialClef(page)).toHaveAttribute('tabindex', '0');
        await expect(initialClef(page)).toHaveAccessibleName(
          new RegExp(
            `^Initial ${type.toUpperCase()} .*clef, staff line ${staffLine} from bottom`,
          ),
        );
        await expect(page.locator('#score-description')).toHaveText(
          new RegExp(`Initial ${type.toUpperCase()} .*staff line ${staffLine}`),
        );
        const m = metrics[type];
        clefs.forEach((clef, system) => {
          const at = `${label}, system ${system}`;
          expect(clef.ink, `${at}: opening clef ink`).not.toBeNull();
          if (!clef.ink) return;
          // Only the first system's clef is the control; repeats are inert.
          expect(clef.interactive, at).toBe(system === 0);
          if (system > 0) expect(clef.inert, `${at}: decorative`).toBe(true);
          // Painted ink matches the documented extents: anchored at x=100,
          // centred on its reference staff line.
          expect(clef.ink.x, `${at}: left`).toBeCloseTo(100 + m.left, 2);
          expect(clef.ink.x + clef.ink.width, `${at}: right`).toBeCloseTo(
            100 + m.right,
            2,
          );
          expect(clef.ink.y, `${at}: top`).toBeCloseTo(
            clef.reference - halfHeight,
            2,
          );
          expect(clef.ink.y + clef.ink.height, `${at}: bottom`).toBeCloseTo(
            clef.reference + halfHeight,
            2,
          );
          // Leading clearance: never less than the ordinary gap.
          if (clef.neumeLeft !== null)
            expect(
              clef.neumeLeft - (clef.ink.x + clef.ink.width),
              `${at}: leading gap`,
            ).toBeGreaterThanOrEqual(m.gap - 0.05);
        });
        // The control's target is the ink padded by s/2 on every side.
        const target = clefs[0].target;
        const ink = clefs[0].ink;
        expect(target && ink).toBeTruthy();
        if (target && ink) {
          expect(target.x).toBeCloseTo(ink.x - 6, 2);
          expect(target.y).toBeCloseTo(ink.y - 6, 2);
          expect(target.w).toBeCloseTo(ink.width + 12, 2);
          expect(target.h).toBeCloseTo(ink.height + 12, 2);
        }
        expect(await pageIsContained(page), `${label}: contained`).toBe(true);
        expect(await savedScore(page), `${label}: mounting saves nothing`).toBe(
          null,
        );
      }
    });

for (const width of widths) {
  test(`at ${width}px a native click selects the initial clef; ArrowUp moves C3 to C4 two steps up, edges are no-ops and keyboard and toolbar Undo/Redo are exact`, async ({
    page,
  }) => {
    await openDevFixture(page);
    const chant = specimen();
    await mount(page, width, chant);
    const original = positions(chant as ClefScore);
    const rendered = await renderedSteps(page);
    // Each note is drawn at its staff position before any edit.
    expect(rendered).toEqual(original);

    await clickClef(initialClef(page));
    await expect(initialClef(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(initialClef(page)).toBeFocused();

    await page.keyboard.press('ArrowUp');
    await expect(lineSelect(page)).toHaveValue('4');
    const shift = keepPitchesShift(
      { type: 'c', staffLine: 3 },
      { type: 'c', staffLine: 4 },
    );
    expect(shift, 'C3 → C4 is the meaningful +2-step case').toBe(2);
    const moved = Object.fromEntries(
      Object.entries(original).map(([id, p]) => [id, p + shift]),
    );
    const c4 = await committedScore(page);
    expect(c4.clef).toEqual({ type: 'c', staffLine: 4 });
    expect(positions(c4), 'every note keeps its pitch').toEqual(moved);
    expect(c4.neumes.map((n) => n.id)).toEqual(chant.neumes.map((n) => n.id));
    expect(await renderedSteps(page)).toEqual(moved);
    await expect(initialClef(page)).toBeFocused();
    await expect(initialClef(page)).toHaveAttribute('aria-pressed', 'true');

    await undoKey(page);
    await expect
      .poll(async () => (await committedScore(page)).clef)
      .toEqual(chant.clef);
    expect(positions(await committedScore(page))).toEqual(original);
    expect(await renderedSteps(page)).toEqual(original);
    await redoKey(page);
    await expect
      .poll(async () => (await committedScore(page)).clef)
      .toEqual({
        type: 'c',
        staffLine: 4,
      });
    expect(await renderedSteps(page)).toEqual(moved);
    await expect(initialClef(page)).toBeFocused();

    // Line 4 is the upper edge: ArrowUp records no edit, so one Undo
    // returns to the original.
    await page.keyboard.press('ArrowUp');
    await expect(lineSelect(page)).toHaveValue('4');
    await undo(page).click();
    await expect
      .poll(async () => (await committedScore(page)).clef)
      .toEqual(chant.clef);
    expect(await renderedSteps(page)).toEqual(original);
    await redo(page).click();
    await expect(lineSelect(page)).toHaveValue('4');
    expect(await renderedSteps(page)).toEqual(moved);

    // Line 1 is the lower edge.
    await lineSelect(page).selectOption('1');
    const atOne = await committedScore(page);
    await clickClef(initialClef(page));
    await page.keyboard.press('ArrowDown');
    await expect(lineSelect(page)).toHaveValue('1');
    expect(await committedScore(page)).toEqual(atOne);
    await undo(page).click();
    await expect(lineSelect(page)).toHaveValue('4');
  });

  test(`at ${width}px the type and line selects move C3 to F3 three steps down and keep the clef selected`, async ({
    page,
  }) => {
    await openDevFixture(page);
    const chant = specimen();
    await mount(page, width, chant);
    const original = positions(chant as ClefScore);
    await clickClef(initialClef(page));
    // Native select changes (selectOption; the OS popup is not exercised).
    await typeSelect(page).selectOption('f');
    await expect(lineSelect(page)).toHaveValue('3');
    const shift = keepPitchesShift(
      { type: 'c', staffLine: 3 },
      { type: 'f', staffLine: 3 },
    );
    expect(shift, 'C3 → F3 is the meaningful −3-step case').toBe(-3);
    const f3 = await committedScore(page);
    expect(f3.clef).toEqual({ type: 'f', staffLine: 3 });
    const expected = Object.fromEntries(
      Object.entries(original).map(([id, p]) => [id, p + shift]),
    );
    expect(positions(f3)).toEqual(expected);
    expect(await renderedSteps(page)).toEqual(expected);
    await expect(initialClef(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(initialClef(page)).toHaveAccessibleName(
      /^Initial F .*clef, staff line 3/,
    );
    // One select change is one history entry.
    await undo(page).click();
    await expect(typeSelect(page)).toHaveValue('c');
    expect(await renderedSteps(page)).toEqual(original);
  });
}

for (const width of widths)
  test(`at ${width}px tab focuses the initial clef without selecting it; Space selects, modifier chords and Delete leave it unchanged, Escape clears selection, with a focus cue distinct from selection`, async ({
    page,
  }) => {
    await openDevFixture(page);
    await mount(page, width, specimen());
    const clef = initialClef(page);
    const help = page.getByText('Keyboard help', { exact: true });
    await help.focus();
    // Native Tab browsing reaches the clef before the notation.
    for (let i = 0; i < 20; i++) {
      if (await clef.evaluate((e) => e === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(clef).toBeFocused();
    await expect(clef, 'focus alone does not select').toHaveAttribute(
      'aria-pressed',
      'false',
    );
    const cue = () =>
      clef.locator('.score__clef-target').evaluate((target) => {
        const style = getComputedStyle(target);
        return {
          stroke: style.stroke,
          dash: style.strokeDasharray,
          fill: style.fill,
        };
      });
    const focused = await cue();
    expect(focused.dash, 'dashed keyboard-focus cue').not.toBe('none');
    // Arrows on a focused clef edit it; modified arrows never do.
    for (const chord of [
      'Shift+ArrowUp',
      'Control+ArrowUp',
      'Alt+ArrowUp',
      'Meta+ArrowUp',
    ]) {
      await page.keyboard.press(chord);
      await expect(lineSelect(page), chord).toHaveValue('3');
    }
    expect(await savedScore(page), 'no modified arrow edits').toBe(null);

    await page.keyboard.press('Tab');
    await expect(page.locator('[data-note-id="note0"]')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(clef).toBeFocused();

    await page.keyboard.press('Space');
    await expect(clef).toHaveAttribute('aria-pressed', 'true');
    const selected = await cue();
    expect(selected.fill, 'selection fill is independent of focus').not.toBe(
      focused.fill,
    );
    expect(selected.dash, 'the focus cue stays while selected').toBe(
      focused.dash,
    );

    // The required clef is never deleted.
    const before = await renderedSteps(page);
    for (const key of ['Delete', 'Backspace']) {
      await page.keyboard.press(key);
      await expect(initialClef(page)).toHaveCount(1);
    }
    expect(await renderedSteps(page)).toEqual(before);
    expect(await savedScore(page)).toBe(null);

    await page.keyboard.press('Escape');
    await expect(clef).toHaveAttribute('aria-pressed', 'false');
  });

for (const width of widths)
  test(`at ${width}px an initial clef ArrowUp that would overflow a safe-integer pitch changes nothing`, async ({
    page,
  }) => {
    await openDevFixture(page);
    const chant = clefScore(2);
    chant.neumes[1].notes[0].staffPosition = Number.MAX_SAFE_INTEGER;
    await mount(page, width, chant);
    await clickClef(initialClef(page));
    await page.keyboard.press('ArrowUp');
    await expect(lineSelect(page)).toHaveValue('3');
    await page.keyboard.press('ArrowDown');
    // Down lowers the offset by two: a valid, safe transformation.
    await expect(lineSelect(page)).toHaveValue('2');
    expect(positions(await committedScore(page))).toEqual({
      note0: 0,
      note1: Number.MAX_SAFE_INTEGER - 2,
    });
  });

for (const width of widths)
  test(`at ${width}px an initial clef change keeps a dirty lyric draft and its target`, async ({
    page,
  }) => {
    await openDevFixture(page);
    await mount(page, width, clefScore(2));
    const note = page.locator('[data-note-id="note1"]');
    await revealCentered(note);
    await note.locator('.score__note-hit-target').click();
    await page.keyboard.press('l');
    await expect(lyricInput(page)).toBeFocused();
    await page.keyboard.type('Ky');
    await typeSelect(page).selectOption('f');
    await expect(lyricInput(page)).toHaveValue('Ky');
    await expect(lyricInput(page)).toHaveAttribute(
      'data-target-neume-id',
      'n1',
    );
    const saved = await committedScore(page);
    expect(saved.clef.type).toBe('f');
    expect(saved.syllables, 'the draft is not committed').toEqual([]);
  });

for (const width of widths)
  test(`at ${width}px an empty score keeps one initial clef; a placement tool disables clef targeting, survives an initial clef change, places a Podatus, and Escape restores Select`, async ({
    page,
  }) => {
    await openDevFixture(page);
    await mount(page, width, clefScore(0));
    await typeSelect(page).selectOption('f');
    await lineSelect(page).selectOption('1');
    await expect(page.locator('.score__clef-ink')).toHaveCount(1);
    expect((await committedScore(page)).clef).toEqual({
      type: 'f',
      staffLine: 1,
    });
    expect(await pageIsContained(page)).toBe(true);

    const podatus = tools(page).getByRole('button', {
      name: 'Podatus',
      exact: true,
    });
    await podatus.click();
    await expect(podatus).toHaveAttribute('aria-pressed', 'true');
    // The clef leaves Tab order and pointer ownership to the placing score.
    await expect(initialClef(page)).toHaveAttribute('tabindex', '-1');
    await expect(initialClef(page)).toHaveAttribute('aria-disabled', 'true');
    await revealCentered(initialClef(page));
    const centre = await initialClef(page)
      .locator('.score__clef-target')
      .evaluate((target) => {
        const r = target.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        return {
          clef: !!hit?.closest('[data-initial-clef]'),
          score: !!hit?.closest('svg.score'),
        };
      });
    expect(centre).toEqual({ clef: false, score: true });

    await typeSelect(page).selectOption('c');
    await expect(podatus, 'the tool stays armed').toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Press on the middle of the first staff: a Podatus is placed.
    const point = await page.evaluate(() => {
      const lines = [...document.querySelectorAll('.score__staff-line')]
        .slice(0, 4)
        .map((l) => l.getBoundingClientRect());
      const first = lines[0];
      return {
        x: first.left + first.width / 2,
        y: lines.reduce((sum, l) => sum + l.y + l.height / 2, 0) / 4,
      };
    });
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await committedScore(page)).neumes.map((n) => n.kind))
      .toEqual(['podatus']);
    expect((await committedScore(page)).clef).toEqual({
      type: 'c',
      staffLine: 1,
    });

    await page.keyboard.press('Escape');
    await expect(podatus).toHaveAttribute('aria-pressed', 'false');
    await expect(initialClef(page)).toHaveAttribute('tabindex', '0');
  });
