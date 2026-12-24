import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { previewOrigin } from './helpers/origins.ts';
import {
  hydrate,
  nativeFile,
  neume,
  note,
  noteProperties,
  primary,
  property,
  saved,
  savedDocument,
  type SavedDocument,
  type SavedFile,
} from './helpers/palette.ts';
import { cachedText, undo } from './helpers/preview-document.ts';
import {
  expectUnmoved,
  frames,
  revealCentered,
  scorePlacement,
} from './helpers/score.ts';

// M2.12B: the Stage 8C contextual note-properties driver
// (docs/verification/vertical-episemata/context-browser-check.mjs, retired
// in M2.12B), ported to Playwright. Contract: docs/editor-interactions.md, "Consolidated nearby
// note properties (Stage 8C owner feedback)" and "Selected vertical episema
// (Stage 8C)"; ADR 0020. The seven-kind Mora scope and Form menus, the
// disabled-Form and liquescent explanations, and CSS/page zoom placement are
// protected by note-modifiers, note-shapes, liquescent-notation and
// css-zoom-toolbars specs, not repeated here. Crosswalk:
// docs/verification/vertical-episemata/README.md.
test.use({ baseURL: previewOrigin });

const paterUrl = new URL(
  '../../src/editor/examples/pater-noster.chant.json',
  import.meta.url,
);
const pater = async () =>
  JSON.parse(await readFile(paterUrl, 'utf8')) as SavedFile;

const panel = (page: Page) =>
  page.getByRole('group', { name: 'Selected note properties' });
const fields = ['Form', 'Mora scope', 'Horizontal episema', 'Vertical episema'];
// The Group row's controls for a one-note group with a previous group
// (structural editing controls PR 1 and PR 2), between the fields and Close.
const mergeButton = (page: Page) =>
  panel(page).getByRole('button', { name: 'Merge with previous group' });
const insertButton = (page: Page, placement: 'before' | 'after') =>
  panel(page).getByRole('button', { name: `Insert note ${placement}` });

const findNote = (document: SavedDocument, id: string) => {
  const found = document.neumes
    .flatMap((n) => n.notes)
    .find((n) => n.id === id);
  if (!found) throw Error(`No note ${id}`);
  return found;
};

// A plain Punctum note (no sign in its accessible name) on a lower system of
// the rendered owner score, well below where the page opens. Reads rendered
// stable IDs; the page has no other view of system membership.
const lowerPunctum = (page: Page) =>
  page.evaluate(() => {
    const systems = [...document.querySelectorAll('[data-system-index]')];
    const system = systems[Math.max(3, systems.length - 3)];
    const id = [
      ...system.querySelectorAll<SVGElement>(
        '[data-neume-kind="punctum"] [data-note-id]',
      ),
    ].find((n) => !/episema|mora/i.test(n.getAttribute('aria-label') ?? ''))
      ?.dataset.noteId;
    if (!id) throw Error('No plain Punctum');
    return {
      id,
      system: Number((system as HTMLElement).dataset.systemIndex),
      systems: systems.length,
    };
  });

// The panel's rendered placement against its note and the visual viewport,
// in client pixels (the app's own measurement). Read-only.
const placement = (page: Page, id: string) =>
  page.evaluate((id) => {
    const n = document.querySelector(`[data-note-id="${id}"]`);
    const p = [
      ...document.querySelectorAll<HTMLElement>('[role="group"]'),
    ].find((e) => e.getAttribute('aria-label') === 'Selected note properties');
    if (!n || !p) return { exists: !!p };
    const rect = (e: Element) => {
      const b = e.getBoundingClientRect();
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    };
    const panel = rect(p);
    const target = rect(n);
    const v = window.visualViewport;
    const view = {
      left: v?.offsetLeft ?? 0,
      top: v?.offsetTop ?? 0,
      right: (v?.offsetLeft ?? 0) + (v?.width ?? innerWidth),
      bottom: (v?.offsetTop ?? 0) + (v?.height ?? innerHeight),
    };
    const style = getComputedStyle(p);
    return {
      exists: true,
      visible: style.visibility === 'visible',
      fixed: style.position === 'fixed',
      // Portaled outside the SVG and the score scroller.
      portaled: p.parentElement === document.body,
      controlsFit: p.scrollWidth <= p.clientWidth + 1,
      inViewport:
        panel.left >= view.left - 1 &&
        panel.right <= view.right + 1 &&
        panel.top >= view.top - 1 &&
        panel.bottom <= view.bottom + 1,
      clearOfNote:
        panel.right <= target.left ||
        panel.left >= target.right ||
        panel.bottom <= target.top ||
        panel.top >= target.bottom,
      pageContained: document.documentElement.scrollWidth <= innerWidth,
      selected: n.getAttribute('aria-pressed'),
      panel,
      target,
    };
  }, id);

async function expectPlaced(page: Page, id: string, label: string) {
  await expect
    .poll(() => placement(page, id), { message: label })
    .toMatchObject({
      exists: true,
      visible: true,
      fixed: true,
      portaled: true,
      controlsFit: true,
      inViewport: true,
      clearOfNote: true,
      pageContained: true,
      selected: 'true',
    });
}

const focusInScore = (page: Page) =>
  page.evaluate(() => !!document.activeElement?.closest('svg.score'));

// Native pointer selection on the note's own target, centred in the window
// and score viewport first.
async function clickToSelect(page: Page, id: string) {
  const target = note(page, id).locator('.score__note-hit-target');
  await revealCentered(target);
  await target.click();
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// Native keyboard selection of a revealed note. The note's own target is
// centred: Firefox's scrollIntoView mis-scrolls for an SVG group.
async function selectByKeyboard(page: Page, id: string) {
  await revealCentered(note(page, id).locator('.score__note-hit-target'));
  await note(page, id).focus();
  await page.keyboard.press('Enter');
  await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');
}

// Open the owner score and select the lower-system note by pointer.
async function openLower(page: Page) {
  const file = await pater();
  const text = await hydrate(page, file);
  const target = await lowerPunctum(page);
  expect(target.system, JSON.stringify(target)).toBeGreaterThanOrEqual(3);
  await clickToSelect(page, target.id);
  await expectPlaced(page, target.id, 'opened by pointer');
  return { file, text, id: target.id };
}

for (const width of [1440, 320])
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 1000 } });

    test('a native click on a lower-system note opens one four-field panel beside it, fixed and portaled, without moving the score, the page or focus', async ({
      page,
    }) => {
      const file = await pater();
      const text = await hydrate(page, file);
      const target = await lowerPunctum(page);
      expect(target.system).toBeGreaterThanOrEqual(3);
      const hit = note(page, target.id).locator('.score__note-hit-target');
      await revealCentered(hit);
      const before = await scorePlacement(page);
      const scrollY = await page.evaluate(() => window.scrollY);

      await hit.click();
      await expect(note(page, target.id)).toBeFocused();
      await expectPlaced(page, target.id, 'opened');
      expectUnmoved(await scorePlacement(page), before, 'opening');
      expect(
        Math.abs((await page.evaluate(() => window.scrollY)) - scrollY),
      ).toBeLessThan(1);

      // The single property editor: four fields in order, then Close; no
      // second (inspector) Form anywhere on the page. One assertion per
      // field: in Playwright's Firefox 1.65.1 an evaluateAll on this scoped
      // role locator, then another role query in the group, crashes the
      // content process (see the crosswalk).
      const comboboxes = panel(page).getByRole('combobox');
      await expect(comboboxes).toHaveCount(fields.length);
      for (const [i, name] of fields.entries())
        await expect(comboboxes.nth(i)).toHaveAccessibleName(name);
      await expect(
        panel(page).getByRole('button', { name: 'Close note properties' }),
      ).toBeVisible();
      await expect(page.getByRole('combobox', { name: 'Form' })).toHaveCount(1);
      await expect(
        page.getByRole('group', { name: 'Selected note form and modifiers' }),
      ).toHaveCount(0);
      expect(await cachedText(page), 'selection saves nothing').toBe(text);
      await expect(undo(page)).toBeDisabled();
    });

    test('Tab, Shift+Tab, Escape, Close and reselection move focus as documented; panel keys cannot edit the notation; an offscreen note reopens by Tab', async ({
      page,
    }) => {
      const { text, id } = await openLower(page);

      // Tab opens the first enabled field; Shift+Tab from it returns.
      await page.keyboard.press('Tab');
      await expect(property(page, 'Form')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(note(page, id)).toBeFocused();

      // Tab walks every field, the Group row (structural editing controls:
      // this Punctum has a previous group, so Merge with previous group,
      // then Insert note before and after), then Close, then leaves for the
      // next score control.
      await page.keyboard.press('Tab');
      for (const name of fields) {
        await expect(property(page, name), name).toBeFocused();
        await page.keyboard.press('Tab');
      }
      await expect(mergeButton(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(insertButton(page, 'before')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(insertButton(page, 'after')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(noteProperties(page)).toBeFocused();
      await page.keyboard.press('Tab');
      expect(await focusInScore(page), 'Tab from Close').toBe(true);
      await expect(note(page, id)).not.toBeFocused();

      // Escape from the panel closes it and returns focus to the note.
      await selectByKeyboard(page, id);
      await page.keyboard.press('Tab');
      await expect(property(page, 'Form')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(panel(page)).toHaveCount(0);
      await expect(note(page, id)).toBeFocused();
      await expect(note(page, id)).toHaveAttribute('aria-pressed', 'true');

      // Reselecting by pointer reopens it, keeping focus on the note.
      await clickToSelect(page, id);
      await expectPlaced(page, id, 'reselected');
      await expect(note(page, id)).toBeFocused();

      // Insertion, transposition, deletion and pitch keys stay in the panel.
      await page.keyboard.press('Tab');
      await noteProperties(page).focus();
      for (const key of ['i', 't', 'Delete', 'ArrowUp'])
        await page.keyboard.press(key);
      await frames(page);
      expect(await cachedText(page), 'panel keys edit nothing').toBe(text);

      // Pointer Close returns focus to the note.
      await noteProperties(page).click();
      await expect(panel(page)).toHaveCount(0);
      await expect(note(page, id)).toBeFocused();

      // With the note scrolled off screen, Tab reveals it and reopens the
      // panel at its first field.
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.keyboard.press('Tab');
      await expect(property(page, 'Form')).toBeFocused();
      await expectPlaced(page, id, 'offscreen reopen');
      expect(await cachedText(page), 'nothing was written').toBe(text);
      await expect(undo(page)).toBeDisabled();
    });

    test('each property saves exactly; no-ops write nothing and add no history; Ctrl+Z and Ctrl+Shift+Z in the panel are exact; native select arrows edit only their field; removing all signs restores the owner document; refresh restores', async ({
      page,
    }) => {
      const { file, id } = await openLower(page);
      const scrollY = await page.evaluate(() => window.scrollY);
      const original = structuredClone(file.document);
      original.accidentals ??= [];
      const expected = structuredClone(original);
      const expectSaved = (label: string) =>
        expect
          .poll(() => saved(page), { message: label })
          .toEqual({ format: file.format, version: 10, document: expected });
      const history = async (key: string, document: SavedDocument) => {
        await page.keyboard.press(key);
        await expect
          .poll(() => savedDocument(page), { message: key })
          .toEqual(document);
      };

      await page.keyboard.press('Tab');
      await property(page, 'Mora scope').selectOption('sole');
      findNote(expected, id).mora = 1;
      await expectSaved('Mora scope');
      await property(page, 'Horizontal episema').selectOption('on');
      findNote(expected, id).episema = true;
      await expectSaved('Horizontal episema');
      const beforeVertical = structuredClone(expected);
      await property(page, 'Vertical episema').focus();
      await property(page, 'Vertical episema').selectOption('on');
      findNote(expected, id).verticalEpisema = true;
      await expectSaved('Vertical episema');

      // A no-op neither writes nor adds a history entry: one Undo returns to
      // the state before the sign.
      const committed = await cachedText(page);
      await property(page, 'Vertical episema').selectOption('on');
      await frames(page);
      expect(await cachedText(page)).toBe(committed);
      await history('Control+z', beforeVertical);
      await history('Control+Shift+z', expected);

      for (const form of ['virga', 'inclinatum', 'default'] as const) {
        const prior = structuredClone(expected);
        if (form === 'default') delete findNote(expected, id).form;
        else findNote(expected, id).form = form;
        await property(page, 'Form').focus();
        await property(page, 'Form').selectOption(form);
        await expectSaved(`Form ${form}`);
        const bytes = await cachedText(page);
        await property(page, 'Form').selectOption(form);
        await frames(page);
        expect(await cachedText(page), `no-op ${form}`).toBe(bytes);
        await history('Control+z', prior);
        await history('Control+Shift+z', expected);
      }

      // A native arrow on the closed Form select changes only the form.
      await property(page, 'Form').focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Tab');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .toEqual({ ...findNote(expected, id), form: 'virga' });
      await property(page, 'Form').selectOption('default');
      await expectSaved('Form default again');
      await expect(property(page, 'Vertical episema')).toHaveValue('on');
      await expectPlaced(page, id, 'after edits');
      expect(
        Math.abs((await page.evaluate(() => window.scrollY)) - scrollY),
        'editing stays local',
      ).toBeLessThan(1);

      // Removing all three signs restores the owner's exact document.
      await property(page, 'Vertical episema').selectOption('off');
      await property(page, 'Horizontal episema').selectOption('off');
      await property(page, 'Mora scope').selectOption('none');
      await expect.poll(() => savedDocument(page)).toEqual(original);

      // A native arrow on Vertical episema commits the sign, not a pitch.
      await property(page, 'Vertical episema').focus();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Tab');
      await expect
        .poll(async () => findNote(await savedDocument(page), id))
        .toEqual({ ...findNote(original, id), verticalEpisema: true });

      const bytes = await cachedText(page);
      await page.reload();
      await expect(note(page, id)).toHaveAttribute(
        'aria-label',
        /Vertical episema/,
      );
      expect(await cachedText(page), 'refresh writes nothing').toBe(bytes);
    });

    test('the panel follows window scrolling, flips below a note at the top of the viewport, and in a short window scrolls internally with Tab revealing its lower controls', async ({
      page,
    }) => {
      const { text, id } = await openLower(page);
      // Scroll up, so the note stays below the sticky tools (a note under
      // them counts as off screen and hides the panel).
      await page.mouse.wheel(0, -70);
      await expectPlaced(page, id, 'after scrolling');

      // A note just below the sticky tools leaves no room above.
      if (width === 320) await page.setViewportSize({ width, height: 600 });
      await note(page, id).evaluate((n) => {
        const sticky = document.querySelector('.editor-sticky-toolbar');
        const stuck =
          sticky && getComputedStyle(sticky).position === 'sticky'
            ? sticky.getBoundingClientRect().height
            : 0;
        window.scrollTo(
          0,
          n.getBoundingClientRect().top + window.scrollY - stuck - 24,
        );
      });
      await expectPlaced(page, id, 'at the top');
      const flipped = await placement(page, id);
      if (!('panel' in flipped) || !flipped.panel || !flipped.target)
        throw Error('No panel');
      expect(flipped.panel.top, 'flipped below').toBeGreaterThanOrEqual(
        flipped.target.bottom,
      );

      // A 260px window. At 320px the wrapped fields are taller than the room
      // beside the note, so the panel scrolls internally; at 1440px they fit.
      await page.setViewportSize({ width, height: 260 });
      await selectByKeyboard(page, id);
      await expectPlaced(page, id, 'short window');
      if (width === 320)
        expect(
          await panel(page).evaluate((p) => p.scrollHeight > p.clientHeight),
          'the short panel scrolls',
        ).toBe(true);
      await page.keyboard.press('Tab');
      for (const name of fields.slice(0, 3)) {
        await expect(property(page, name)).toBeFocused();
        await page.keyboard.press('Tab');
      }
      await expect(property(page, 'Vertical episema')).toBeFocused();
      expect(
        await property(page, 'Vertical episema').evaluate((e) => {
          const r = e.getBoundingClientRect();
          const p = e.closest('[role="group"]')?.getBoundingClientRect();
          return !!p && r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5;
        }),
        'Tab reveals the lower field inside the panel',
      ).toBe(true);
      await page.keyboard.press('Tab');
      await expect(mergeButton(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(insertButton(page, 'before')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(insertButton(page, 'after')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(noteProperties(page)).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(note(page, id)).toBeFocused();

      await page.setViewportSize({ width, height: 1000 });
      await selectByKeyboard(page, id);
      await expectPlaced(page, id, 'restored window');
      expect(await cachedText(page)).toBe(text);
    });

    test('arming a placement tool removes the panel, so property edits cannot happen during placement', async ({
      page,
    }) => {
      const { text, id } = await openLower(page);
      await primary(page, 'Punctum').click();
      await expect(panel(page)).toHaveCount(0);
      await expect(property(page, 'Vertical episema')).toHaveCount(0);
      expect(await cachedText(page)).toBe(text);

      // Back in Select mode nothing was edited; the note's panel is usable.
      await primary(page, 'Select').click();
      expect(await cachedText(page)).toBe(text);
      await clickToSelect(page, id);
      await expectPlaced(page, id, 'reselected after placement');
      expect(await cachedText(page)).toBe(text);
    });
  });

// Each kind's first note offers exactly its authorable forms (ADR 0019);
// an unavailable Form is disabled, explained and skipped: Tab opens the first
// enabled field, which on a B is Written accidental (Stage 8D), before Mora
// scope. The Mora scope menus are note-modifiers (NM6) coverage.
test('Form offers each kind its authorable forms; a disabled Form is explained and skipped by Tab, which opens Written accidental on a B and Mora scope otherwise', async ({
  page,
}) => {
  // C clef on line 4: position 5 is B. Only the Clivis starts on a B.
  const first: [string, number[], string[]][] = [
    ['punctum', [2], ['Default form', 'Virga', 'Punctum inclinatum']],
    ['podatus', [2, 3], ['Default form', 'Quilisma']],
    ['clivis', [5, 4], ['Default form']],
    ['scandicus', [1, 2, 3], ['Default form']],
    ['torculus', [1, 3, 2], ['Default form']],
    ['climacus', [3, 2, 1], ['Default form']],
    ['porrectus', [3, 1, 2], ['Default form']],
  ];
  const file = nativeFile(10, 'Form availability', {
    neumes: first.map(([kind, pitches], i) => neume(kind, `k${i}`, pitches)),
  });
  const text = await hydrate(page, file);
  for (const [i, [kind, , options]] of first.entries()) {
    const id = `k${i}-0`;
    await selectByKeyboard(page, id);
    const form = property(page, 'Form');
    await expect(form.locator('option'), kind).toHaveText(options);
    await page.keyboard.press('Tab');
    if (options.length > 1) {
      await expect(form, kind).toBeEnabled();
      await expect(form, kind).toBeFocused();
    } else {
      await expect(form, kind).toBeDisabled();
      await expect(form, kind).toHaveAccessibleDescription(
        'No alternate form for this note.',
      );
      await expect(
        property(page, kind === 'clivis' ? 'Written accidental' : 'Mora scope'),
        kind,
      ).toBeFocused();
    }
    await page.keyboard.press('Shift+Tab');
    await expect(note(page, id), kind).toBeFocused();
  }
  expect(await cachedText(page)).toBe(text);
});

test.describe('narrow score scrolling and pinch zoom', () => {
  test.use({ viewport: { width: 320, height: 1000 } });

  test('an oversized lyric scrolls the score horizontally and the panel follows its note', async ({
    page,
  }) => {
    const file = nativeFile(10, 'Oversized lyric', {
      neumes: [neume('punctum', 'n0', [2]), neume('podatus', 'n1', [2, 3])],
      syllables: [
        {
          id: 'wide-lyric',
          text: 'a'.repeat(180),
          startsAtNeumeId: 'n0',
          boundaryBefore: 'word',
        },
      ],
    });
    await hydrate(page, file);
    await selectByKeyboard(page, 'n0-0');
    await expectPlaced(page, 'n0-0', 'opened');
    const viewport = page.locator('.score-viewport');
    expect(await viewport.evaluate((v) => v.scrollWidth > v.clientWidth)).toBe(
      true,
    );
    const left = async () => {
      const p = await placement(page, 'n0-0');
      return 'target' in p && p.target ? p.target.left : NaN;
    };
    const before = await left();
    // Controlled setup: scroll the score viewport itself (a horizontal wheel
    // over the fixed panel would scroll the panel, not the score).
    await viewport.evaluate((v) => (v.scrollLeft += 16));
    await expect.poll(left).toBeLessThan(before);
    await expectPlaced(page, 'n0-0', 'after horizontal scrolling');
  });

  // Pinch zoom shrinks the visual viewport, not the layout viewport.
  // Chromium's CDP page-scale emulation is the only way to set it; the legacy
  // driver ran this step in Chromium only. Firefox has no equivalent.
  test('under 1.5× pinch zoom the panel stays inside the visual viewport (Chromium)', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'pinch zoom is emulated through Chromium CDP only',
    );
    await page.setViewportSize({ width: 320, height: 600 });
    const { id } = await openLower(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.5 });
    await expect
      .poll(() => page.evaluate(() => window.visualViewport?.scale ?? 1))
      .toBeGreaterThan(1.4);
    await selectByKeyboard(page, id);
    await expectPlaced(page, id, 'pinch zoom');
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
  });
});
