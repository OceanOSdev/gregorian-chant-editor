import { expect, test, type Page } from '@playwright/test';
import {
  anyDialog,
  authoredClef,
  authoredClefs,
  button,
  clefChange,
  clefGhost,
  clefOffset,
  clefScore,
  clefTool,
  clickClef,
  committedScore,
  draftPreview,
  editClefGroup,
  hoverDisplayedSlot,
  keepPitches,
  keepPitchesShift,
  keepPositions,
  orderWith,
  pitchDialog,
  pitchHandling,
  placeClefAt,
  pressAtDisplayedSlot,
  policyRadio,
  positions,
  redoKey,
  renderedOrder,
  renderedSteps,
  savedScore,
  score,
  selectedClefGroup,
  selectTool,
  semanticOrder,
  staffLines,
  tools,
  undo,
  undoKey,
  type ClefScore,
  type ClefType,
  type DisplayedSlot,
  type StaffLine,
} from './helpers/clefs.ts';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import { lyricInput } from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import { frames, pageIsContained, revealCentered } from './helpers/score.ts';

// Mid-score clefs and custodes (Stage 6B, M2.11 port of the
// `mid-score-clefs` driver) on the development fixture: graphical and
// keyboard insertion, the shared Pitch handling mode, staged authored-clef
// editing, conditional deletion, rejection feedback and derived custodes.
// Contracts: docs/editor-interactions.md, "Mid-score clef placement and
// contextual editing (Stage 6B)"; Accepted ADR 0015 (amended);
// docs/layout-and-rendering.md, "Measured clef events and custodes (Stage
// 6B)" and "Graphical clef preview and edit overlay";
// docs/verification/mid-score-clefs/custos-ledgers.md. Pure slot, transform,
// transaction and custos geometry are in the clef Vitest suites.
test.use({ baseURL: devOrigin });

const widths = [1440, 320] as const;
const policies = ['melody', 'noteheads'] as const;
type Policy = (typeof policies)[number];
const C3 = { type: 'c', staffLine: 3 } as const;
const betweenN0N1 = (line: StaffLine): DisplayedSlot => ({
  after: { neume: 'n0' },
  before: { neume: 'n1' },
  line,
});

async function mount(page: Page, width: number, chant: ClefScore) {
  await page.setViewportSize({ width, height: 1100 });
  await mountDocument(page, chant);
}

// Arm a clef tool with a native click; the shared mode is then shown.
async function arm(page: Page, type: ClefType) {
  await clefTool(page, type).click();
  await expect(clefTool(page, type)).toHaveAttribute('aria-pressed', 'true');
  await expect(pitchHandling(page)).toBeVisible();
}

// Expected saved positions after a clef inserted or edited over the given
// notes, from the ADR formula, for the shared mode.
const transformed = (
  original: Record<string, number>,
  affected: string[],
  shift: number,
  policy: Policy,
) =>
  Object.fromEntries(
    Object.entries(original).map(([id, p]) => [
      id,
      policy === 'melody' && affected.includes(id) ? p + shift : p,
    ]),
  );

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

test.describe('pointer insertion', () => {
  for (const width of widths)
    for (const policy of policies)
      for (const type of ['c', 'f'] as const)
        test(`${type.toUpperCase()} clef on lines 1–4 with ${policy === 'melody' ? 'Keep pitches' : 'Keep note positions'} at ${width}px: ghost at the displayed slot, one-click insertion before n1, exact notes and Undo/Redo`, async ({
          page,
        }) => {
          for (const line of staffLines) {
            const label = `${type}${line} ${policy} ${width}px`;
            const chant = clefScore(3);
            await mount(page, width, chant);
            const original = positions(chant);
            await arm(page, type);
            await expect(
              keepPitches(page),
              'Keep pitches is the default',
            ).toBeChecked();
            await policyRadio(page, policy).check();

            const { point } = await hoverDisplayedSlot(
              page,
              type,
              betweenN0N1(line),
            );
            // Hover never edits.
            expect(await renderedSteps(page), label).toEqual(original);
            expect(await savedScore(page), label).toBe(null);
            await expect(authoredClefs(page)).toHaveCount(0);

            await pressAtDisplayedSlot(page, betweenN0N1(line), point);
            await expect(authoredClefs(page), label).toHaveCount(1);
            await expect(anyDialog(page), 'no insertion prompt').toHaveCount(0);
            const saved = await committedScore(page);
            const [added] = saved.clefChanges;
            expect(added, label).toMatchObject({
              clef: { type, staffLine: line },
              beforeNeumeId: 'n1',
              beforeDivisionId: null,
            });
            expect(semanticOrder(saved)).toEqual(['n0', added.id, 'n1', 'n2']);
            expect(await renderedOrder(page)).toEqual(semanticOrder(saved));
            await expect(authoredClef(page, added.id)).toHaveAccessibleName(
              new RegExp(
                `^Authored ${type.toUpperCase()} .*clef, staff line ${line} from bottom`,
              ),
            );
            const expected = transformed(
              original,
              ['note1', 'note2'],
              keepPitchesShift(C3, { type, staffLine: line }),
              policy,
            );
            expect(positions(saved), label).toEqual(expected);
            expect(await renderedSteps(page), label).toEqual(expected);
            // The tool stays armed; focus returns to the score.
            await expect(clefTool(page, type)).toHaveAttribute(
              'aria-pressed',
              'true',
            );
            await expect(score(page)).toBeFocused();
            await expect(clefGhost(page), 'hover is cleared').toHaveCount(0);
            expect(await pageIsContained(page)).toBe(true);

            // One atomic history entry.
            await undoKey(page);
            await expect(authoredClefs(page)).toHaveCount(0);
            expect(positions(await committedScore(page))).toEqual(original);
            expect(await renderedSteps(page)).toEqual(original);
            await redoKey(page);
            await expect(authoredClefs(page)).toHaveCount(1);
            expect(await committedScore(page)).toEqual(saved);
            expect(await renderedSteps(page)).toEqual(expected);
            await page.keyboard.press('Escape');
            await expect(selectTool(page)).toHaveAttribute(
              'aria-pressed',
              'true',
            );
          }
        });
});

for (const width of widths)
  test(`at ${width}px the shared Pitch handling mode persists across C/F tool switches and consecutive affected insertions`, async ({
    page,
  }) => {
    const chant = clefScore(3);
    await mount(page, width, chant);
    await arm(page, 'c');
    await keepPositions(page).check();
    const ids: string[] = [];
    for (const type of ['c', 'f', 'c'] as const) {
      await arm(page, type);
      await expect(keepPositions(page)).toBeChecked();
      ids.push(
        await placeClefAt(page, type, {
          after: ids.length ? { clef: ids.at(-1) ?? '' } : { neume: 'n0' },
          before: { neume: 'n1' },
          line: 4,
        }),
      );
      await expect(anyDialog(page)).toHaveCount(0);
    }
    const saved = await committedScore(page);
    expect(semanticOrder(saved)).toEqual(['n0', ...ids, 'n1', 'n2']);
    expect(positions(saved), 'Keep note positions leaves noteheads').toEqual(
      positions(chant),
    );
  });

// The authored order n0 C1 D1 D2 C2 n1 n2: a clef run before a division,
// adjacent divisions and a clef run after them at one neume boundary.
const mixed = (): ClefScore => ({
  ...clefScore(3),
  divisions: [
    { id: 'D1', kind: 'minor', beforeNeumeId: 'n1' },
    { id: 'D2', kind: 'finalis', beforeNeumeId: 'n1' },
  ],
  clefChanges: [
    clefChange('C1', 'c', 4, 'n1', 'D1'),
    clefChange('C2', 'f', 2, 'n1'),
  ],
});
const mixedGaps: DisplayedSlot[] = [
  { after: null, before: { neume: 'n0' }, line: 3 },
  { after: { neume: 'n0' }, before: { clef: 'C1' }, line: 3 },
  { after: { clef: 'C1' }, before: { division: 'D1' }, line: 3 },
  { after: { division: 'D1' }, before: { division: 'D2' }, line: 3 },
  { after: { division: 'D2' }, before: { clef: 'C2' }, line: 3 },
  { after: { clef: 'C2' }, before: { neume: 'n1' }, line: 3 },
  { after: { neume: 'n1' }, before: { neume: 'n2' }, line: 3 },
  { after: { neume: 'n2' }, before: null, line: 3 },
];

for (const width of widths)
  test(`at ${width}px every displayed gap around consecutive clefs and adjacent divisions inserts at that semantic position`, async ({
    page,
  }) => {
    const authored = semanticOrder(mixed());
    expect(authored).toEqual(['n0', 'C1', 'D1', 'D2', 'C2', 'n1', 'n2']);
    for (const [index, gap] of mixedGaps.entries()) {
      await mount(page, width, mixed());
      expect(await renderedOrder(page)).toEqual(authored);
      await arm(page, 'f');
      const id = await placeClefAt(page, 'f', gap);
      const expected = orderWith(authored, index, id);
      expect(semanticOrder(await committedScore(page)), `gap ${index}`).toEqual(
        expected,
      );
      expect(await renderedOrder(page), `gap ${index}`).toEqual(expected);
    }
  });

for (const width of widths)
  test(`at ${width}px leading, trailing and consecutive clefs in empty and division-only scores`, async ({
    page,
  }) => {
    await mount(page, width, clefScore(0));
    await arm(page, 'c');
    const first = await placeClefAt(page, 'c', {
      after: null,
      before: null,
      line: 2,
    });
    await arm(page, 'f');
    const second = await placeClefAt(page, 'f', {
      after: { clef: first },
      before: null,
      line: 4,
    });
    const empty = await committedScore(page);
    expect(empty.clefChanges).toMatchObject([
      { id: first, beforeNeumeId: null, beforeDivisionId: null },
      { id: second, beforeNeumeId: null, beforeDivisionId: null },
    ]);
    await expect(anyDialog(page)).toHaveCount(0);

    const divisionOnly: ClefScore = {
      ...clefScore(0),
      divisions: [{ id: 'D', kind: 'finalis', beforeNeumeId: null }],
    };
    for (const [index, gap] of [
      { after: null, before: { division: 'D' }, line: 1 },
      { after: { division: 'D' }, before: null, line: 1 },
    ].entries()) {
      await mount(page, width, divisionOnly);
      await arm(page, 'c');
      const id = await placeClefAt(page, 'c', gap as DisplayedSlot);
      expect(semanticOrder(await committedScore(page))).toEqual(
        orderWith(['D'], index, id),
      );
    }
  });

for (const width of widths)
  test(`at ${width}px keyboard-only insertion: palette arrows and Enter arm C clef, Place clef with keyboard, End and ArrowDown choose line 1 at the score end, Enter inserts once and keeps score focus`, async ({
    page,
  }) => {
    const chant = clefScore(3);
    await mount(page, width, chant);
    await selectTool(page).focus();
    await page.keyboard.press('End');
    for (let i = 0; i < 12; i++) {
      if (
        await clefTool(page, 'c').evaluate((e) => e === document.activeElement)
      )
        break;
      await page.keyboard.press('ArrowLeft');
    }
    await expect(clefTool(page, 'c')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(clefTool(page, 'c')).toHaveAttribute('aria-pressed', 'true');
    const start = button(page, 'Place clef with keyboard');
    for (let i = 0; i < 40; i++) {
      if (await start.evaluate((e) => e === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(start).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(score(page)).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(clefGhost(page)).toHaveAttribute('data-staff-line', '1');
    // The caret shows the score end, after the last neume's ink.
    const caret = await clefGhost(page)
      .locator('.score__placement-caret line')
      .evaluate((e) => e.getBoundingClientRect().x);
    const last = await page
      .locator('[data-neume-id="n2"] .score__ink')
      .evaluate((e) => e.getBoundingClientRect().right);
    expect(caret).toBeGreaterThanOrEqual(last);
    expect(await savedScore(page), 'keyboard targeting never edits').toBe(null);
    await page.keyboard.press('Enter');
    await expect(authoredClefs(page)).toHaveCount(1);
    await expect(anyDialog(page)).toHaveCount(0);
    const saved = await committedScore(page);
    expect(saved.clefChanges).toMatchObject([
      { clef: { type: 'c', staffLine: 1 }, beforeNeumeId: null },
    ]);
    // A trailing clef affects no notes.
    expect(positions(saved)).toEqual(positions(chant));
    await expect(score(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(selectTool(page)).toHaveAttribute('aria-pressed', 'true');
  });

for (const width of widths)
  test(`at ${width}px native radio arrows choose Keep note positions before an affected keyboard insertion, which leaves noteheads unchanged`, async ({
    page,
  }) => {
    const chant = clefScore(3);
    await mount(page, width, chant);
    await arm(page, 'c');
    await keepPitches(page).click();
    await expect(keepPitches(page)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(keepPositions(page)).toBeChecked();
    await button(page, 'Place clef with keyboard').click();
    await expect(score(page)).toBeFocused();
    // Home is the boundary before n0; Right visits the next boundary.
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(authoredClefs(page)).toHaveCount(1);
    await expect(anyDialog(page)).toHaveCount(0);
    const saved = await committedScore(page);
    // Before n1: n1 and n2 are affected notes.
    expect(saved.clefChanges).toMatchObject([
      { clef: { type: 'c', staffLine: 4 }, beforeNeumeId: 'n1' },
    ]);
    expect(positions(saved)).toEqual(positions(chant));
    expect(await renderedSteps(page)).toEqual(positions(chant));
  });

for (const width of widths)
  test(`at ${width}px a native double click and a held Enter each insert exactly one clef`, async ({
    page,
  }) => {
    await mount(page, width, clefScore(3));
    await arm(page, 'f');
    const { point } = await hoverDisplayedSlot(page, 'f', betweenN0N1(4));
    await page.mouse.dblclick(point.x, point.y);
    await expect(authoredClefs(page)).toHaveCount(1);
    await frames(page);
    await expect(authoredClefs(page)).toHaveCount(1);
    await undo(page).click();
    await expect(authoredClefs(page), 'one history entry').toHaveCount(0);

    await button(page, 'Place clef with keyboard').click();
    await page.keyboard.press('End');
    // A second keydown without keyup is a key repeat.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(authoredClefs(page)).toHaveCount(1);
    await frames(page);
    await expect(authoredClefs(page)).toHaveCount(1);
  });

for (const width of widths)
  test(`at ${width}px i inserts the remembered neume, never a clef, while a clef tool is armed`, async ({
    page,
  }) => {
    await mount(page, width, clefScore(3));
    await tools(page)
      .getByRole('button', { name: 'Podatus', exact: true })
      .click();
    await arm(page, 'f');
    await score(page).focus();
    await page.keyboard.press('i');
    await expect
      .poll(async () => (await savedScore(page))?.neumes.length ?? 0)
      .toBe(4);
    const saved = await committedScore(page);
    expect(saved.clefChanges).toEqual([]);
    expect(saved.neumes.map((n) => n.kind)).toContain('podatus');
    await expect(authoredClefs(page)).toHaveCount(0);
    expect(await pageIsContained(page)).toBe(true);
  });

for (const width of widths)
  test(`at ${width}px hover and click outside the staff band are inert, and switching tools removes the ghost`, async ({
    page,
  }) => {
    await mount(page, width, clefScore(3));
    await arm(page, 'c');
    const { point } = await hoverDisplayedSlot(page, 'c', betweenN0N1(3));
    // Four staff spaces above the top line is outside the half-space band.
    const lineGap = await page.evaluate(() => {
      const ys = [...document.querySelectorAll('.score__staff-line')]
        .slice(0, 2)
        .map((l) => l.getBoundingClientRect().y);
      return Math.abs(ys[1] - ys[0]);
    });
    const outside = { x: point.x, y: point.y - 4 * lineGap - lineGap };
    await page.mouse.move(outside.x, outside.y);
    await expect(clefGhost(page)).toHaveCount(0);
    await page.mouse.down();
    await page.mouse.up();
    await frames(page);
    await expect(authoredClefs(page)).toHaveCount(0);
    expect(await savedScore(page)).toBe(null);
    await hoverDisplayedSlot(page, 'c', betweenN0N1(3));
    await tools(page)
      .getByRole('button', { name: 'Punctum', exact: true })
      .click();
    await expect(clefGhost(page)).toHaveCount(0);
  });

for (const width of widths)
  test(`at ${width}px an unsafe Keep pitches insertion is rejected with a visible status, no history and no mode fallback; Keep note positions then inserts once`, async ({
    page,
  }) => {
    const chant = clefScore(1);
    chant.neumes[0].notes[0].staffPosition = Number.MAX_SAFE_INTEGER;
    await mount(page, width, chant);
    await arm(page, 'c');
    await button(page, 'Place clef with keyboard').click();
    // C4 over the note: Keep pitches would raise a safe-integer pitch by 2.
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await expect(pitchHandling(page).getByRole('status')).toContainText(
      /overflow/,
    );
    await expect(anyDialog(page)).toHaveCount(0);
    await expect(authoredClefs(page)).toHaveCount(0);
    expect(await savedScore(page), 'nothing committed').toBe(null);
    await expect(keepPitches(page), 'no silent fallback').toBeChecked();
    await expect(clefTool(page, 'c')).toHaveAttribute('aria-pressed', 'true');

    await keepPositions(page).check();
    await button(page, 'Place clef with keyboard').click();
    await page.keyboard.press('Enter');
    await expect(authoredClefs(page)).toHaveCount(1);
    const saved = await committedScore(page);
    expect(positions(saved)).toEqual(positions(chant));
    await undo(page).click();
    await expect(authoredClefs(page), 'one history entry').toHaveCount(0);
  });

const draftType = (page: Page) =>
  page.getByRole('combobox', { name: 'Draft clef type' });
const draftLine = (page: Page) =>
  page.getByRole('combobox', { name: 'Draft clef staff line' });
// The committed ink of an authored clef: its painted path data.
const committedPath = (page: Page, id: string) =>
  authoredClef(page, id).locator('.score__clef-ink').getAttribute('d');

// Answer the conditional deletion prompt with its native keyboard path:
// it opens with focus on its first button and traps Tab. Its buttons do
// not all receive the pointer (see the prompt pointer test below).
async function answerPrompt(page: Page, name: string) {
  const choice = pitchDialog(page).getByRole('button', { name, exact: true });
  for (let i = 0; i < 4; i++) {
    if (await choice.evaluate((e) => e === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(choice).toBeFocused();
  await page.keyboard.press('Enter');
}

// n0 [E: C3] n1 [L: F3] n2: E governs only n1.
const edited = (): ClefScore => ({
  ...clefScore(3),
  clefChanges: [clefChange('E', 'c', 3, 'n1'), clefChange('L', 'f', 3, 'n2')],
});

for (const width of widths)
  test(`at ${width}px a clicked authored clef shows Selected clef and Pitch handling; Edit stages a draft that other contextual controls neither commit nor discard; Cancel restores focus and changes nothing`, async ({
    page,
  }) => {
    const chant = edited();
    await mount(page, width, chant);
    await clickClef(authoredClef(page, 'E'));
    await expect(authoredClef(page, 'E')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(selectedClefGroup(page)).toBeVisible();
    // No global clef picker or score-boundary dropdown: selecting is not
    // editing, and the group offers only its contextual buttons.
    await expect(selectedClefGroup(page).getByRole('combobox')).toHaveCount(0);
    await expect(pitchHandling(page)).toBeVisible();
    const committed = await committedPath(page, 'E');

    await selectedClefGroup(page)
      .getByRole('button', { name: 'Edit clef change' })
      .click();
    await expect(editClefGroup(page)).toBeVisible();
    await expect(draftType(page), 'the form takes focus').toBeFocused();
    await draftType(page).selectOption('f');
    await draftLine(page).selectOption('3');
    await draftLine(page).selectOption('1');
    await expect(authoredClef(page, 'E')).toHaveAccessibleName(
      /^Authored F .*clef, draft staff line 1/,
    );
    await expect(draftPreview(page)).toHaveCount(1);
    expect(await committedPath(page, 'E')).toBe(committed);
    expect(await renderedSteps(page)).toEqual(positions(chant));
    // Other contextual controls keep the draft pending.
    await keepPositions(page).check();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(editClefGroup(page)).toBeVisible();
    await expect(draftLine(page)).toHaveValue('1');
    expect(await savedScore(page), 'a draft is never committed').toBe(null);

    await button(page, 'Cancel clef change').click();
    await expect(editClefGroup(page)).toHaveCount(0);
    await expect(authoredClef(page, 'E')).toBeFocused();
    await expect(authoredClef(page, 'E')).toHaveAccessibleName(
      /^Authored C .*clef, staff line 3/,
    );
    expect(await committedPath(page, 'E')).toBe(committed);
    expect(await savedScore(page)).toBe(null);
    await expect(keepPositions(page), 'the mode persists').toBeChecked();
  });

for (const width of widths)
  for (const policy of policies)
    for (const method of ['pointer', 'keyboard'] as const)
      test(`at ${width}px with ${policy === 'melody' ? 'Keep pitches' : 'Keep note positions'}, a ${method}-selected authored clef: the first ArrowUp starts and moves the draft, repeated arrows stop at lines 4 and 1 with score focus kept, Left/Right are inert, Apply commits once`, async ({
        page,
      }) => {
        const chant = edited();
        await mount(page, width, chant);
        const original = positions(chant);
        const clef = authoredClef(page, 'E');
        await clickClef(clef);
        await policyRadio(page, policy).check();
        if (method === 'pointer') await clickClef(clef);
        else {
          await clef.focus();
          await page.keyboard.press('Enter');
        }
        await expect(clef).toHaveAttribute('aria-pressed', 'true');
        await expect(clef).toBeFocused();
        const committed = await committedPath(page, 'E');
        const inkTop = await clef
          .locator('.score__clef-ink')
          .evaluate((e) => (e as SVGGraphicsElement).getBBox().y);
        for (const [key, line] of [
          ['ArrowUp', 4],
          ['ArrowUp', 4],
          ['ArrowDown', 3],
          ['ArrowDown', 2],
          ['ArrowDown', 1],
          ['ArrowDown', 1],
        ] as const) {
          await page.keyboard.press(key);
          await expect(clef, `${key} → ${line}`).toBeFocused();
          await expect(editClefGroup(page)).toBeVisible();
          await expect(draftLine(page)).toHaveValue(String(line));
          // The draft glyph moves one staff line (24 units) per line.
          const top = await draftPreview(page).evaluate(
            (e) => (e as SVGGraphicsElement).getBBox().y,
          );
          expect(Math.abs(top - (inkTop - (line - 3) * 24))).toBeLessThan(
            0.001,
          );
          expect(await committedPath(page, 'E')).toBe(committed);
          expect(await renderedSteps(page)).toEqual(original);
        }
        const draft = await draftPreview(page).getAttribute('d');
        await page.keyboard.press('ArrowLeft');
        await page.keyboard.press('ArrowRight');
        await expect(clef).toBeFocused();
        expect(await draftPreview(page).getAttribute('d')).toBe(draft);
        expect(await savedScore(page), 'drafts are not committed').toBe(null);

        await button(page, 'Apply clef change').click();
        await expect(anyDialog(page), 'no preservation popup').toHaveCount(0);
        await expect(editClefGroup(page)).toHaveCount(0);
        await expect(clef).toBeFocused();
        const expected = transformed(
          original,
          ['note1'],
          keepPitchesShift(C3, { type: 'c', staffLine: 1 }),
          policy,
        );
        const saved = await committedScore(page);
        expect(saved.clefChanges[0]).toEqual(clefChange('E', 'c', 1, 'n1'));
        expect(positions(saved), 'L bounds the passage').toEqual(expected);
        expect(await renderedSteps(page)).toEqual(expected);
        await undoKey(page);
        await expect
          .poll(async () => positions(await committedScore(page)))
          .toEqual(original);
        await redoKey(page);
        await expect
          .poll(async () => positions(await committedScore(page)))
          .toEqual(expected);

        // Escape cancels a later arrow draft and keeps focus and history.
        await clef.focus();
        await page.keyboard.press('ArrowUp');
        await page.keyboard.press('ArrowUp');
        await expect(editClefGroup(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(editClefGroup(page)).toHaveCount(0);
        await expect(clef).toBeFocused();
        expect(positions(await committedScore(page))).toEqual(expected);
        await undoKey(page);
        await expect
          .poll(async () => positions(await committedScore(page)))
          .toEqual(original);
      });

for (const width of widths)
  for (const policy of policies)
    test(`at ${width}px Apply with ${policy === 'melody' ? 'Keep pitches' : 'Keep note positions'} changes only the edited passage; a no-op Apply adds no history; the mode persists into placement; deletion still asks and cancels`, async ({
      page,
    }) => {
      const chant: ClefScore = {
        ...clefScore(5),
        clefChanges: [
          clefChange('edit', 'c', 3, 'n1'),
          clefChange('later', 'f', 3, 'n3'),
        ],
      };
      await mount(page, width, chant);
      const original = positions(chant);
      await clickClef(authoredClef(page, 'edit'));
      await policyRadio(page, policy).check();
      await authoredClef(page, 'edit').focus();
      await page.keyboard.press('ArrowDown');
      await draftType(page).selectOption('f');
      await draftLine(page).selectOption('2');
      await expect(policyRadio(page, policy)).toBeEnabled();
      expect(await renderedSteps(page)).toEqual(original);
      await button(page, 'Apply clef change').click();
      await expect(anyDialog(page)).toHaveCount(0);
      const shift = keepPitchesShift(C3, { type: 'f', staffLine: 2 });
      expect(shift).toBe(-5);
      const expected = transformed(original, ['note1', 'note2'], shift, policy);
      expect(positions(await committedScore(page))).toEqual(expected);
      expect(await renderedSteps(page)).toEqual(expected);
      const applied = await committedScore(page);

      // Draft away and back: Apply records nothing.
      await button(page, 'Edit clef change').click();
      await draftType(page).selectOption('c');
      await draftType(page).selectOption('f');
      await button(page, 'Apply clef change').click();
      expect(await committedScore(page)).toEqual(applied);
      await undoKey(page);
      await expect
        .poll(async () => positions(await committedScore(page)))
        .toEqual(original);
      await redoKey(page);
      await expect
        .poll(async () => positions(await committedScore(page)))
        .toEqual(expected);

      await clefTool(page, 'c').click();
      await expect(policyRadio(page, policy)).toBeChecked();
      await page.keyboard.press('Escape');
      await clickClef(authoredClef(page, 'edit'));
      await button(page, 'Delete clef change').click();
      await expect(pitchDialog(page)).toBeVisible();
      await expect(
        keepPitches(page),
        'mode is locked while deciding',
      ).toBeDisabled();
      await answerPrompt(page, 'Cancel clef change');
      await expect(pitchDialog(page)).toHaveCount(0);
      expect(await committedScore(page)).toEqual(applied);
      await expect(authoredClef(page, 'edit')).toHaveCount(1);
      expect(await pageIsContained(page)).toBe(true);
    });

for (const width of widths)
  test(`at ${width}px a line change that alters measured width reflows complete neumes only after Apply and keeps focus on the clef`, async ({
    page,
  }) => {
    const chant: ClefScore = {
      ...clefScore(25),
      clefChanges: [clefChange('reflow', 'c', 3, 'n1')],
      divisions: [{ id: 'D', kind: 'minima', beforeNeumeId: 'n1' }],
    };
    chant.neumes.forEach((n) => (n.notes[0].staffPosition = -2));
    await mount(page, width, chant);
    const systems = () =>
      page
        .locator('[data-neume-id]')
        .evaluateAll((neumes) =>
          neumes.map((n) =>
            n.closest('[data-system-index]')?.getAttribute('data-system-index'),
          ),
        );
    const clef = authoredClef(page, 'reflow');
    await clickClef(clef);
    await keepPositions(page).check();
    await clickClef(clef);
    const before = await systems();
    await page.keyboard.press('ArrowUp');
    await expect(editClefGroup(page)).toBeVisible();
    expect(await systems(), 'a draft never reflows').toEqual(before);
    await expect(clef).toBeFocused();
    await button(page, 'Apply clef change').click();
    await expect.poll(systems).not.toEqual(before);
    await expect(clef).toBeFocused();
    const ids = (await committedScore(page)).neumes.map((n) => n.id);
    expect(ids).toEqual(chant.neumes.map((n) => n.id));
    await undoKey(page);
    await expect.poll(systems).toEqual(before);
  });

for (const width of widths)
  test(`at ${width}px an unsafe Keep pitches Apply keeps the draft with an overflow status and the committed glyph; Keep note positions then applies`, async ({
    page,
  }) => {
    const chant: ClefScore = {
      ...clefScore(2),
      clefChanges: [clefChange('unsafe', 'c', 3, 'n1')],
    };
    chant.neumes[1].notes[0].staffPosition = Number.MAX_SAFE_INTEGER;
    await mount(page, width, chant);
    const clef = authoredClef(page, 'unsafe');
    await clickClef(clef);
    const committed = await committedPath(page, 'unsafe');
    await page.keyboard.press('ArrowUp');
    await button(page, 'Apply clef change').click();
    await expect(anyDialog(page)).toHaveCount(0);
    await expect(editClefGroup(page)).toBeVisible();
    await expect(editClefGroup(page).getByRole('status')).toContainText(
      /overflow/,
    );
    await expect(clef).toHaveAccessibleName(/draft staff line 4/);
    expect(await committedPath(page, 'unsafe')).toBe(committed);
    expect(await savedScore(page)).toBe(null);
    await expect(keepPitches(page), 'no silent fallback').toBeChecked();

    await keepPositions(page).check();
    await button(page, 'Apply clef change').click();
    await expect(editClefGroup(page)).toHaveCount(0);
    await expect(clef).toHaveAccessibleName(/^Authored C .*clef, staff line 4/);
    const saved = await committedScore(page);
    expect(saved.clefChanges).toEqual([clefChange('unsafe', 'c', 4, 'n1')]);
    expect(positions(saved)).toEqual(positions(chant));
  });

// n0 [X: F3] n1 n2 [L: C3] n3, with lyrics on n1 and n3: removing X
// re-governs n1 and n2 by C3.
const deletion = (): ClefScore => ({
  ...clefScore(4),
  clefChanges: [clefChange('X', 'f', 3, 'n1'), clefChange('L', 'c', 3, 'n3')],
  syllables: [
    { id: 's1', text: 'Ky', startsAtNeumeId: 'n1', boundaryBefore: 'word' },
    { id: 's3', text: 'ri', startsAtNeumeId: 'n3', boundaryBefore: 'word' },
  ],
});

for (const width of widths)
  for (const choice of ['Preserve melody', 'Preserve noteheads'] as const)
    test(`at ${width}px deleting an affecting clef asks, and ${choice} removes only it, scoped to its passage, with stable IDs and lyric anchors and one Undo/Redo`, async ({
      page,
    }) => {
      const chant = deletion();
      await mount(page, width, chant);
      const original = positions(chant);
      await clickClef(authoredClef(page, 'X'));
      await page.keyboard.press('Delete');
      await expect(pitchDialog(page)).toBeVisible();
      await answerPrompt(page, choice);
      await expect(pitchDialog(page)).toHaveCount(0);
      await expect(authoredClef(page, 'X')).toHaveCount(0);
      const expected = transformed(
        original,
        ['note1', 'note2'],
        keepPitchesShift({ type: 'f', staffLine: 3 }, C3),
        choice === 'Preserve melody' ? 'melody' : 'noteheads',
      );
      const saved = await committedScore(page);
      expect(semanticOrder(saved)).toEqual(['n0', 'n1', 'n2', 'L', 'n3']);
      expect(saved.clefChanges).toEqual([clefChange('L', 'c', 3, 'n3')]);
      expect(positions(saved)).toEqual(expected);
      expect(await renderedSteps(page)).toEqual(expected);
      expect(saved.syllables).toEqual(chant.syllables);
      await expect(selectTool(page), 'deletion focuses Select').toBeFocused();

      await undoKey(page);
      await expect(authoredClef(page, 'X')).toHaveCount(1);
      expect(await committedScore(page)).toEqual({
        ...saved,
        clefChanges: chant.clefChanges,
        neumes: chant.neumes,
      });
      await redoKey(page);
      await expect(authoredClef(page, 'X')).toHaveCount(0);
      expect(await committedScore(page)).toEqual(saved);
    });

for (const width of widths)
  test(`at ${width}px an unaffecting trailing clef is deleted immediately; Delete during a pending draft removes nothing; an unsafe Preserve melody deletion is rejected in the prompt`, async ({
    page,
  }) => {
    const chant: ClefScore = {
      ...clefScore(2),
      clefChanges: [
        clefChange('X', 'f', 3, 'n1'),
        clefChange('T', 'c', 4, null),
      ],
    };
    chant.neumes[1].notes[0].staffPosition = Number.MAX_SAFE_INTEGER;
    await mount(page, width, chant);
    // A trailing clef governs no notes: no prompt.
    await clickClef(authoredClef(page, 'T'));
    await page.keyboard.press('Backspace');
    await expect(anyDialog(page)).toHaveCount(0);
    await expect(authoredClef(page, 'T')).toHaveCount(0);
    expect(semanticOrder(await committedScore(page))).toEqual([
      'n0',
      'X',
      'n1',
    ]);

    // Delete cannot remove a clef with a pending in-score draft.
    const x = authoredClef(page, 'X');
    await clickClef(x);
    await page.keyboard.press('ArrowDown');
    await expect(editClefGroup(page)).toBeVisible();
    await page.keyboard.press('Delete');
    await expect(x).toHaveCount(1);
    await expect(anyDialog(page)).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(editClefGroup(page)).toHaveCount(0);

    // F3 → C3 raises n1 by three steps under Preserve melody: unsafe.
    const before = await committedScore(page);
    await clickClef(x);
    await page.keyboard.press('Delete');
    await answerPrompt(page, 'Preserve melody');
    await expect(pitchDialog(page)).toBeVisible();
    await expect(pitchDialog(page).getByRole('status')).toContainText(
      /overflow/,
    );
    expect(await committedScore(page)).toEqual(before);
    await answerPrompt(page, 'Preserve noteheads');
    await expect(x).toHaveCount(0);
    expect(positions(await committedScore(page))).toEqual(positions(chant));
  });

for (const width of widths)
  test(`at ${width}px clef arming, insertion and an Escaped edit draft keep a dirty native lyric draft`, async ({
    page,
  }) => {
    await mount(page, width, clefScore(3));
    const note = page.locator('[data-note-id="note1"]');
    await revealCentered(note);
    await note.locator('.score__note-hit-target').click();
    await page.keyboard.press('l');
    await page.keyboard.type('Ky');
    await arm(page, 'c');
    const id = await placeClefAt(page, 'c', betweenN0N1(4));
    await expect(anyDialog(page)).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('Ky');
    await page.keyboard.press('Escape');
    await clickClef(authoredClef(page, id));
    await button(page, 'Edit clef change').click();
    await draftLine(page).selectOption('1');
    // Escape from the lyric field cancels the pending clef edit first.
    await lyricInput(page).focus();
    await page.keyboard.press('Escape');
    await expect(editClefGroup(page)).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('Ky');
    await expect(authoredClefs(page)).toHaveCount(1);
    expect((await committedScore(page)).clefChanges[0].clef.staffLine).toBe(4);
    await arm(page, 'c');
    await page.keyboard.press('Escape');
    await expect(selectTool(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(lyricInput(page)).toHaveValue('Ky');
    expect((await committedScore(page)).syllables).toEqual([]);
  });

// Reproduction of issue #140 (product defect; fix in its own PR): the fixed
// modal prompt (z-index 20) opens under the sticky editor tools (z-index
// 30), which then receive the pointer over its buttons. The keyboard path
// above still works. Temporary test.fail(): remove it once #140 is fixed.
for (const width of widths)
  test(`at ${width}px every button of the conditional deletion prompt receives the pointer`, async ({
    page,
  }) => {
    test.fail(
      true,
      'Issue #140: the deletion prompt opens under the sticky tools',
    );
    await mount(page, width, deletion());
    await clickClef(authoredClef(page, 'X'));
    await page.keyboard.press('Delete');
    await expect(pitchDialog(page)).toBeVisible();
    const owners = await pitchDialog(page)
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((b) => {
          const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          );
          return { name: b.textContent, owned: !!hit && b.contains(hit) };
        }),
      );
    expect(owners.map((o) => o.name)).toEqual([
      'Preserve melody',
      'Preserve noteheads',
      'Cancel clef change',
    ]);
    for (const owner of owners)
      expect(owner.owned, `${owner.name} receives the pointer`).toBe(true);
    // A native click on Cancel closes the prompt and changes nothing.
    await pitchDialog(page)
      .getByRole('button', { name: 'Cancel clef change' })
      .click({ timeout: 2_000 });
    await expect(pitchDialog(page)).toHaveCount(0);
    expect(await savedScore(page)).toBe(null);
  });

test.describe('wrapped scores', () => {
  // n0…n10 | C(C4) n11…n21 | n22…n24: C leads system 1.
  const wrapped = (): ClefScore => ({
    ...clefScore(25),
    clefChanges: [clefChange('C', 'c', 4, 'n11')],
  });

  for (const width of widths)
    test(`at ${width}px both displayed copies of the boundary before a system-leading clef insert before it`, async ({
      page,
    }) => {
      const authored = semanticOrder(wrapped());
      const at = authored.indexOf('C');
      for (const slot of [
        // The outgoing copy, at the end of system 0.
        { after: { neume: 'n10' }, before: null, line: 2 },
        // The continuation copy, before the leading clef on system 1.
        { after: null, before: { clef: 'C' }, line: 2 },
      ] satisfies DisplayedSlot[]) {
        await mount(page, width, wrapped());
        await arm(page, 'c');
        const id = await placeClefAt(page, 'c', slot);
        const saved = await committedScore(page);
        expect(semanticOrder(saved)).toEqual(orderWith(authored, at, id));
        expect(await renderedOrder(page)).toEqual(semanticOrder(saved));
        await expect(score(page)).toBeFocused();
        // Placement reveals the inserted glyph.
        const visible = await authoredClef(page, id).evaluate((e) => {
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.top < window.innerHeight;
        });
        expect(visible, 'the inserted clef is revealed').toBe(true);
      }
    });

  test('a system-leading authored clef replaces the decorative clef, and one outgoing custos anticipates its first note under the outgoing clef', async ({
    page,
  }) => {
    await mount(page, 1440, wrapped());
    const systems = await page
      .locator('[data-system-index]')
      .evaluateAll((groups) =>
        groups.map((g) => ({
          decorative: !!g.querySelector(
            '.score__system-music > .score__clef-ink',
          ),
          first:
            g
              .querySelector('[data-neume-id], [data-clef-change-id]')
              ?.getAttribute('data-neume-id') ??
            g
              .querySelector('[data-clef-change-id]')
              ?.getAttribute('data-clef-change-id'),
          custodes: [...g.querySelectorAll('.score__custos')].map((c) => ({
            position: Number(c.getAttribute('data-custos-position')),
            outgoing: c.getAttribute('data-outgoing') === 'true',
          })),
          clefLeft: (
            g.querySelector(
              '[data-clef-change-id] .score__clef-ink',
            ) as SVGGraphicsElement | null
          )?.getBBox().x,
        })),
      );
    expect(systems).toHaveLength(3);
    expect(systems[1].first).toBe('C');
    expect(systems[1].decorative, 'no decorative clef as well').toBe(false);
    // The leading clef stands at the clef anchor x=100 (C ink −0.48s).
    expect(systems[1].clefLeft).toBeCloseTo(100 - 0.48 * 12, 2);
    expect(systems[2].decorative, 'C4 repeats on system 2').toBe(true);
    // n11 is at 4 under C4; under the outgoing C3 the guide shows
    // 4 + offset(C4) − offset(C3) = 2, once, with no mid-staff duplicate.
    const guide = 4 + clefOffset({ type: 'c', staffLine: 4 }) - clefOffset(C3);
    expect(systems[0].custodes).toEqual([{ position: guide, outgoing: true }]);
    // System 1's ordinary outgoing guide: n22 is at 3 under C4, unchanged.
    expect(systems[1].custodes).toEqual([{ position: 3, outgoing: true }]);
    expect(systems[2].custodes).toEqual([]);
  });
});

test.describe('custodes', () => {
  // docs/verification/mid-score-clefs/custos-ledgers.md: ledgers at 8, 10, …
  // up to the guide above the staff and −2, −4, … down to it below; 1.5-unit
  // rules every 24 units in a 16-unit run.
  const ledgerPositions = (p: number) => {
    const out: number[] = [];
    for (let l = 8; l <= p; l += 2) out.push(l);
    for (let l = -2; l >= p; l -= 2) out.push(l);
    return out;
  };

  for (const width of widths)
    test(`at ${width}px a mid-staff custos shows the next note under the old clef, with documented ledger runs above and below the staff`, async ({
      page,
    }) => {
      for (const position of [
        -8, -5, -4, -3, -2, -1, 0, 3, 6, 7, 8, 9, 10, 11, 14,
      ]) {
        const chant: ClefScore = {
          ...clefScore(2),
          clefChanges: [clefChange('C', 'c', 4, 'n1')],
        };
        // Under C4 the next note at p+2 is p under C3.
        chant.neumes[1].notes[0].staffPosition = position + 2;
        await mount(page, width, chant);
        const label = `guide ${position} at ${width}px`;
        expect(
          position +
            2 +
            clefOffset({ type: 'c', staffLine: 4 }) -
            clefOffset(C3),
        ).toBe(position);
        const g = await page.evaluate(() => {
          const custos = [
            ...document.querySelectorAll<SVGGraphicsElement>('.score__custos'),
          ];
          const guide = custos[0];
          const system = guide.closest('[data-system-index]');
          const box = guide.getBBox();
          const run = guide.parentElement?.querySelector<SVGGraphicsElement>(
            '.score__custos-ledgers',
          );
          const svg = document.querySelector<SVGSVGElement>('svg.score');
          const view = svg?.viewBox.baseVal;
          const n0 = document
            .querySelector<SVGGraphicsElement>(
              '[data-neume-id="n0"] .score__ink',
            )
            ?.getBBox();
          const clef = document
            .querySelector<SVGGraphicsElement>(
              '[data-clef-change-id="C"] .score__clef-ink',
            )
            ?.getBBox();
          return {
            count: custos.length,
            position: Number(guide.getAttribute('data-custos-position')),
            outgoing: guide.getAttribute('data-outgoing'),
            bottom: Number(system?.getAttribute('data-bottom-staff')),
            musicTop: Number(system?.getAttribute('data-music-top')),
            musicBottom: Number(system?.getAttribute('data-music-bottom')),
            ink: { x: box.x, y: box.y, w: box.width, h: box.height },
            inert:
              guide.parentElement?.getAttribute('aria-hidden') === 'true' &&
              guide.parentElement.getAttribute('pointer-events') === 'none',
            run: run
              ? {
                  count: Number(run.getAttribute('data-ledger-count')),
                  x: Number(run.getAttribute('x')),
                  y: Number(run.getAttribute('y')),
                  w: Number(run.getAttribute('width')),
                  h: Number(run.getAttribute('height')),
                }
              : null,
            view: view
              ? { y: view.y, h: view.height, x: view.x, w: view.width }
              : null,
            n0Right: n0 ? n0.x + n0.width : NaN,
            clefLeft: clef?.x ?? NaN,
          };
        });
        expect(g.count, label).toBe(1);
        expect(g.position, label).toBe(position);
        expect(g.outgoing, label).toBe('false');
        expect(g.inert, `${label}: inert`).toBe(true);
        // The guide stands between the preceding note and the new clef.
        expect(g.ink.x, label).toBeGreaterThan(g.n0Right);
        expect(g.ink.x + g.ink.w, label).toBeLessThan(g.clefLeft);
        // Its painted ink reaches its staff position.
        const y = g.bottom - position * 12;
        expect(g.ink.y, label).toBeLessThanOrEqual(y + 0.001);
        expect(g.ink.y + g.ink.h, label).toBeGreaterThanOrEqual(y - 0.001);
        // Its ink lies inside its system's music band and the canvas.
        expect(g.ink.y, label).toBeGreaterThanOrEqual(g.musicTop - 0.001);
        expect(g.ink.y + g.ink.h, label).toBeLessThanOrEqual(
          g.musicBottom + 0.001,
        );
        expect(g.view).not.toBeNull();
        if (g.view) {
          expect(g.ink.y).toBeGreaterThanOrEqual(g.view.y);
          expect(g.ink.y + g.ink.h).toBeLessThanOrEqual(g.view.y + g.view.h);
        }
        const ledgers = ledgerPositions(position);
        if (!ledgers.length) expect(g.run, `${label}: no ledgers`).toBeNull();
        else {
          expect(g.run, `${label}: ledgers`).not.toBeNull();
          if (!g.run) continue;
          expect(g.run.count, label).toBe(ledgers.length);
          const ys = ledgers.map((l) => g.bottom - l * 12);
          expect(g.run.y, label).toBeCloseTo(Math.min(...ys) - 0.75, 3);
          expect(g.run.h, label).toBeCloseTo(
            Math.max(...ys) - Math.min(...ys) + 1.5,
            3,
          );
          expect(g.run.w, label).toBeCloseTo(16, 3);
          // The run overhangs the glyph on both sides.
          expect(g.run.x, label).toBeLessThanOrEqual(g.ink.x + 0.001);
          expect(g.run.x + g.run.w, label).toBeGreaterThanOrEqual(
            g.ink.x + g.ink.w - 0.001,
          );
        }
        expect(await pageIsContained(page)).toBe(true);
      }
    });

  for (const width of widths)
    test(`at ${width}px the C3 → C4 → C3 → F2 excerpt keeps guide pitches 0, 7 and 8 with one ledger`, async ({
      page,
    }) => {
      const excerpt: ClefScore = {
        ...clefScore(8),
        clefChanges: [
          clefChange('C4', 'c', 4, 'n1'),
          clefChange('C3', 'c', 3, 'n4'),
          clefChange('F2', 'f', 2, 'n6'),
        ],
        syllables: [
          {
            id: 'al',
            text: 'Al',
            startsAtNeumeId: 'n0',
            boundaryBefore: 'word',
          },
        ],
      };
      excerpt.neumes.forEach(
        (n, i) => (n.notes[0].staffPosition = [3, 2, 4, 2, 5, 2, 3, 1][i]),
      );
      excerpt.neumes[1] = {
        id: 'n1',
        kind: 'torculus',
        notes: [
          { id: 'note1', staffPosition: 2 },
          { id: 'note1b', staffPosition: 4 },
          { id: 'note1c', staffPosition: 3 },
        ],
      };
      await mount(page, width, excerpt);
      expect(
        await page
          .locator('.score__custos[data-outgoing="false"]')
          .evaluateAll((g) =>
            g.map((e) => Number(e.getAttribute('data-custos-position'))),
          ),
      ).toEqual([0, 7, 8]);
      await expect(page.locator('.score__custos-ledgers')).toHaveCount(1);
      expect(await pageIsContained(page)).toBe(true);
    });
});

for (const width of widths)
  test(`at ${width}px on an oversized system a displayed slot inserts and reveals the clef; the following system keeps its own slots`, async ({
    page,
  }) => {
    // n4 far above the staff expands system 0 (Stage 11B); n11 wraps.
    const chant = clefScore(12);
    chant.neumes[4].notes[0].staffPosition = 30;
    await mount(page, width, chant);
    const height = await page
      .locator('[data-system-index="0"]')
      .getAttribute('data-system-height');
    expect(Number(height), 'system 0 is expanded').toBeGreaterThan(220);
    await arm(page, 'f');
    await keepPositions(page).check();
    const first = await placeClefAt(page, 'f', {
      after: { neume: 'n6' },
      before: { neume: 'n7' },
      line: 4,
    });
    // The insertion reflows the score: target the first neume now displayed
    // on system 1, after its opening clef.
    const leading = await page
      .locator('[data-system-index="1"] [data-neume-id]')
      .first()
      .getAttribute('data-neume-id');
    expect(leading).not.toBeNull();
    const afterFirst = semanticOrder(await committedScore(page));
    expect(afterFirst).toEqual(orderWith(semanticOrder(chant), 7, first));
    const second = await placeClefAt(page, 'f', {
      after: null,
      before: { neume: leading ?? '' },
      line: 1,
      system: 1,
    });
    const saved = await committedScore(page);
    expect(semanticOrder(saved)).toEqual(
      orderWith(afterFirst, afterFirst.indexOf(leading ?? ''), second),
    );
    expect(positions(saved)).toEqual(positions(chant));
    await expect(score(page)).toBeFocused();
  });

for (const width of widths)
  test(`at ${width}px and 150% CSS zoom the displayed slot receives the pointer, shows the ghost and inserts F4 before n1 once`, async ({
    page,
    browserName,
  }) => {
    // Reproduction of issue #139 (product defect; fix in its own PR): in
    // Firefox, SVG getScreenCTM() omits the CSS zoom that painted rects and
    // hit-testing include, so pointer conversion resolves another slot and
    // line than the one displayed. Temporary test.fail(): remove it once
    // #139 is fixed.
    test.fail(
      browserName === 'firefox',
      'Issue #139: Firefox CSS-zoom pointer conversion',
    );
    const chant = clefScore(3);
    await mount(page, width, chant);
    // Fixture setup: CSS zoom on the application, as in the legacy driver
    // and the CSS-zoom record.
    await page.evaluate(() => {
      const main = document.querySelector('main');
      if (main) main.style.zoom = '1.5';
    });
    await frames(page);
    await arm(page, 'f');
    await keepPositions(page).check();
    const { point } = await hoverDisplayedSlot(page, 'f', betweenN0N1(4));
    await pressAtDisplayedSlot(page, betweenN0N1(4), point);
    await expect(authoredClefs(page)).toHaveCount(1);
    const saved = await committedScore(page);
    expect(saved.clefChanges).toMatchObject([
      { clef: { type: 'f', staffLine: 4 }, beforeNeumeId: 'n1' },
    ]);
    expect(await renderedOrder(page)).toEqual(semanticOrder(saved));
    await frames(page);
    await expect(authoredClefs(page), 'inserted exactly once').toHaveCount(1);
    await undo(page).click();
    await expect(authoredClefs(page), 'one history entry').toHaveCount(0);
  });

// Emulated 150% browser zoom of a 480 × 1100 window: the CSS viewport and
// device pixel ratio it produces, with no CSS zoom (as css-zoom-toolbars).
test.describe('150% page zoom', () => {
  test.use({ viewport: { width: 320, height: 733 }, deviceScaleFactor: 1.5 });
  test('the displayed slot receives the pointer, shows the ghost and inserts F4 before n1 once', async ({
    page,
  }) => {
    await mountDocument(page, clefScore(3));
    expect(await page.evaluate(() => window.devicePixelRatio)).toBe(1.5);
    await arm(page, 'f');
    await keepPositions(page).check();
    const id = await placeClefAt(page, 'f', betweenN0N1(4));
    const saved = await committedScore(page);
    expect(saved.clefChanges).toMatchObject([
      { id, clef: { type: 'f', staffLine: 4 }, beforeNeumeId: 'n1' },
    ]);
    await undo(page).click();
    await expect(authoredClefs(page)).toHaveCount(0);
  });
});
