import { expect, test, type Page } from '@playwright/test';
import { mountDocument, openDevFixture } from './helpers/dev-fixture.ts';
import {
  clickLyric,
  continuation,
  lyric,
  lyricActions,
  lyricInput,
  lyricsButton,
  mountLyrics,
  panelButton,
  scoreNote,
  selectedLyricIds,
  tabTo,
  word,
} from './helpers/lyrics.ts';
import { devOrigin } from './helpers/origins.ts';
import {
  announcement,
  clickNote,
  neume,
  noteProperties,
} from './helpers/palette.ts';
import { redo, undo } from './helpers/preview-document.ts';
import { frames, pageIsContained, revealCentered } from './helpers/score.ts';

// Lyric anchor correction (Stage 3) on the development fixture, in Chromium
// and Firefox (M2.9; replaces docs/verification/lyric-move/browser-check.mjs).
// Contract: docs/editor-interactions.md, "Lyric anchor correction", with
// "Focus" (pointer-press hold, issue #121) and "Keyboard event precedence";
// pointer ownership: docs/layout-and-rendering.md. Pure seam:
// src/editor/state/lyric-move.test.ts and commands/lyric-anchors.test.ts.
test.use({ baseURL: devOrigin });

test.beforeEach(async ({ page }) => {
  await openDevFixture(page);
});

// Thirty punctums over more than one system at 1440px, with Ky-ri-e on
// n1, n4 and n7.
const syllables = [
  word('first', 'Ky', 'n1'),
  continuation('middle', 'ri', 'n4'),
  continuation('last', 'e', 'n7'),
];
const mountKyrie = (page: Page) => mountLyrics(page, 30, syllables);

const movePanel = (page: Page) =>
  page.getByRole('region', { name: 'Move syllable' });
const destination = (page: Page, neumeId: string) =>
  page.locator(`[data-neume-id="${neumeId}"] .score__move-hit-target`);

// A lyric's engraved position and system.
const position = (page: Page, id: string) =>
  lyric(page, id).evaluate((node) => [
    node.getAttribute('x'),
    node.getAttribute('y'),
    node.closest<HTMLElement>('[data-system-index]')?.dataset.systemIndex,
  ]);

// Every rendered neume's ID and kind, with each note's ID, height above the
// bottom staff line and accessible name: the music must survive a move.
const music = (page: Page) =>
  page.locator('[data-neume-id]').evaluateAll((neumes) =>
    neumes.map((n) => {
      const line = n
        .closest('[data-system-index]')
        ?.querySelector('.score__staff-line:last-of-type');
      return [
        n.getAttribute('data-neume-id'),
        n.getAttribute('data-neume-kind'),
        [...n.querySelectorAll('[data-note-id]')].map((note) => [
          note.getAttribute('data-note-id'),
          Number(
            note.querySelector('.score__note-hit-target')?.getAttribute('y'),
          ) - Number(line?.getAttribute('y1')),
          note.getAttribute('aria-label'),
        ]),
      ];
    }),
  );

// Select the lyric with a native click, then choose Move syllable.
async function startMove(page: Page, id = 'middle') {
  await clickLyric(page, id);
  await expect(lyric(page, id)).toHaveAttribute('aria-pressed', 'true');
  await panelButton(page, /^Move syllable:/).click();
  await expect(movePanel(page)).toBeVisible();
}

// Native click inside a destination's highlighted rectangle.
async function chooseDestination(page: Page, neumeId: string) {
  await revealCentered(destination(page, neumeId));
  await destination(page, neumeId).click();
}

// Every neume's move pointer target and drawn cue (the highlighted
// rectangle) as ownership-clipped bounds in score units, with its system and
// screen CTM. Measurement only: clicks are native. Clip rectangles are read
// from their attributes (clipPathUnits are userSpaceOnUse): Firefox returns a
// 0×0 getBBox() for an unrendered <rect> inside <clipPath>.
const moveTargets = (page: Page) =>
  page.locator('.score__move-hit-target').evaluateAll((rects) => {
    const clipped = (shape: SVGGraphicsElement) => {
      const box = shape.getBBox();
      const id = shape.getAttribute('clip-path')?.match(/#([^)]*)/)?.[1];
      const clipRect = id
        ? document.getElementById(id)?.querySelector('rect')
        : null;
      const clip = clipRect
        ? {
            x: Number(clipRect.getAttribute('x')),
            y: Number(clipRect.getAttribute('y')),
            width: Number(clipRect.getAttribute('width')),
            height: Number(clipRect.getAttribute('height')),
          }
        : box;
      return {
        left: Math.max(box.x, clip.x),
        right: Math.min(box.x + box.width, clip.x + clip.width),
        top: Math.max(box.y, clip.y),
        bottom: Math.min(box.y + box.height, clip.y + clip.height),
      };
    };
    return rects.map((rect) => {
      const neume = rect.closest<HTMLElement>('[data-neume-id]');
      const cue = neume?.querySelector<SVGGraphicsElement>(
        '.score__move-target',
      );
      const ctm = (rect as SVGGraphicsElement).getScreenCTM();
      return {
        neumeId: neume?.dataset.neumeId,
        system: rect.closest<HTMLElement>('[data-system-index]')?.dataset
          .systemIndex,
        hit: clipped(rect as SVGGraphicsElement),
        cue: cue ? clipped(cue) : null,
        ctm: ctm ? [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f] : null,
        cueMatches: ['x', 'y', 'width', 'height', 'rx'].every(
          (a) => cue?.getAttribute(a) === rect.getAttribute(a),
        ),
      };
    });
  });

// A client point 0.5 units inside an edge (or at the centre) of a neume's
// highlighted rectangle as drawn, and the neume owning the element there.
async function clippedPoint(
  page: Page,
  neumeId: string,
  at: 'left' | 'right' | 'top' | 'bottom' | 'centre',
) {
  await revealCentered(destination(page, neumeId));
  const target = (await moveTargets(page)).find((t) => t.neumeId === neumeId);
  if (!target?.ctm || !target.cue)
    throw Error(`No highlighted destination for ${neumeId}`);
  const { left, right, top, bottom } = target.cue;
  expect(right - left, 'a visible clipped width').toBeGreaterThan(1);
  expect(bottom - top, 'a visible clipped height').toBeGreaterThan(1);
  const x =
    at === 'left'
      ? left + 0.5
      : at === 'right'
        ? right - 0.5
        : (left + right) / 2;
  const y =
    at === 'top'
      ? top + 0.5
      : at === 'bottom'
        ? bottom - 0.5
        : (top + bottom) / 2;
  const [a, b, c, d, e, f] = target.ctm;
  const point = { x: a * x + c * y + e, y: b * x + d * y + f };
  const owner = await page.evaluate(
    ({ x: px, y: py }) =>
      document.elementFromPoint(px, py)?.closest<HTMLElement>('[data-neume-id]')
        ?.dataset.neumeId ?? null,
    point,
  );
  return { ...point, owner };
}

test.describe('pointer', () => {
  test('Move syllable through the real panel; occupied, crossing and current-anchor clicks are rejected with an announcement; a legal click commits at once; one Undo/Redo step', async ({
    page,
  }) => {
    await mountKyrie(page);
    const original = await position(page, 'middle');
    const originalFirst = await position(page, 'first');
    const originalLast = await position(page, 'last');
    const originalMusic = await music(page);

    // Ordinary clicks select and never begin moving. Maintenance D: the
    // selected note's properties panel opened over the neighbouring lyric and
    // took the driver's lyric click. That overlap is a fixture condition, not
    // a layout contract, so it is recorded rather than required. Whatever the
    // layout, the panel is closed with its own button, Playwright refuses any
    // click another element would intercept, and the outcome below (the
    // intended lyric selected, the panel still closed) is the protection.
    await clickNote(page, 'note3');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(noteProperties(page)).toBeVisible();
    await revealCentered(lyric(page, 'middle'));
    const covered = await lyric(page, 'middle').evaluate((text) => {
      const r = text.getBoundingClientRect();
      return Boolean(
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest('.note-context-toolbar'),
      );
    });
    test.info().annotations.push({
      type: 'fixture precondition',
      description: covered
        ? 'note properties cover the middle lyric (Maintenance D reproduced)'
        : 'note properties no longer cover the middle lyric at this layout',
    });
    await noteProperties(page).click();
    await expect(noteProperties(page)).toHaveCount(0);
    await expect(scoreNote(page, 'note3')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await startMove(page);
    await expect(
      noteProperties(page),
      'the lyric click opened no panel',
    ).toHaveCount(0);
    await expect(scoreNote(page, 'note4')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['middle']);
    await expect(movePanel(page)).toContainText('Moving ri from neume 5.');

    // The editor's own announcement, not the document status (Maintenance A).
    for (const [neumeId, reason] of [
      ['n1', /already starts/],
      ['n0', /cross/],
      ['n4', /current anchor/],
    ] as const) {
      await chooseDestination(page, neumeId);
      await expect(announcement(page)).toHaveText(reason);
      await expect(movePanel(page), 'the move stays recoverable').toBeVisible();
      expect(await position(page, 'middle')).toEqual(original);
    }
    await expect(undo(page)).toBeDisabled();

    // A legal destination commits immediately, with no confirmation step.
    await chooseDestination(page, 'n3');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(lyric(page, 'middle')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['middle']);
    expect(await music(page)).toEqual(originalMusic);
    const earlier = await position(page, 'middle');
    expect(earlier).not.toEqual(original);
    expect(await position(page, 'first')).toEqual(originalFirst);
    expect(await position(page, 'last')).toEqual(originalLast);

    // n3–n4 now share a syllable: its intra-syllable gap is 6 units (Stage
    // 9C), on one system.
    const gap = await page.evaluate(() => {
      const ink = (id: string) => {
        const group = document.querySelector(`[data-neume-id="${id}"]`);
        const path = group?.querySelector<SVGGraphicsElement>('.score__ink');
        if (!group || !path) throw Error(`No ink for ${id}`);
        return {
          box: path.getBBox(),
          system: group.closest<HTMLElement>('[data-system-index]')?.dataset
            .systemIndex,
        };
      };
      const a = ink('n3');
      const b = ink('n4');
      return {
        gap: b.box.x - a.box.x - a.box.width,
        sameSystem: a.system === b.system,
      };
    });
    expect(gap).toEqual({ gap: 6, sameSystem: true });

    await undo(page).click();
    await expect
      .poll(() => position(page, 'middle'), 'one step undoes the move')
      .toEqual(original);
    await expect(undo(page)).toBeDisabled();
    await redo(page).click();
    await expect.poll(() => position(page, 'middle')).toEqual(earlier);
    await expect(redo(page)).toBeDisabled();
  });

  test('first and last syllables reach the lyricless prefix and a later system’s suffix', async ({
    page,
  }) => {
    await mountKyrie(page);
    const lastBefore = await position(page, 'last');
    await startMove(page, 'first');
    await chooseDestination(page, 'n0');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(announcement(page)).toHaveText(/neume 1\./);

    await startMove(page, 'last');
    await expect(scoreNote(page, 'note7')).toBeFocused();
    for (let i = 0; i < 22; i++) await page.keyboard.press('ArrowRight');
    await expect(scoreNote(page, 'note29')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['last']);
    await page.keyboard.press('Enter');
    await expect(movePanel(page)).toHaveCount(0);
    const lastAfter = await position(page, 'last');
    expect(lastAfter[2], 'moved to a later system').not.toBe(lastBefore[2]);
    await expect(lyric(page, 'last')).toBeFocused();
  });

  // The highlighted rectangle, including its padding and border, owns the
  // pointer, not only the notes; neighbours never take the click.
  for (const edge of ['left', 'right', 'top', 'bottom'] as const) {
    test(`a native click on the ${edge} padding edge of a highlighted destination commits exactly once`, async ({
      page,
    }) => {
      await mountKyrie(page);
      const original = await position(page, 'middle');
      const originalMusic = await music(page);
      await startMove(page);
      const point = await clippedPoint(page, 'n3', edge);
      expect(point.owner, 'n3 owns its padding edge').toBe('n3');
      await page.mouse.click(point.x, point.y);
      await expect(movePanel(page)).toHaveCount(0);
      await expect(announcement(page)).toHaveText(/neume 4\./);
      expect(await music(page)).toEqual(originalMusic);
      await undo(page).click();
      await expect.poll(() => position(page, 'middle')).toEqual(original);
      await expect(undo(page), 'exactly one history entry').toBeDisabled();
    });
  }

  // All seven kinds as destinations: the visible cue and the pointer target
  // share bounds, neighbouring targets are disjoint, and the centre commits.
  const kinds: [string, number[]][] = [
    ['punctum', [2]],
    ['podatus', [2, 3]],
    ['clivis', [4, 3]],
    ['scandicus', [1, 2, 3]],
    ['torculus', [2, 4, 3]],
    ['climacus', [5, 3, 1]],
    ['porrectus', [4, 2, 3]],
  ];
  for (const [index, [kind]] of kinds.entries()) {
    test(`${kind} destination: cue and pointer bounds match, neighbours are disjoint, and its centre commits`, async ({
      page,
    }) => {
      await mountDocument(page, {
        title: 'Mixed targets',
        lyricLanguage: 'la',
        clef: { type: 'c', staffLine: 3 },
        neumes: kinds.map(([k, pitches], i) => neume(k, `mix${i}`, pitches)),
        syllables: [word('source', 'Al', index === 0 ? 'mix1' : 'mix0')],
        divisions: [],
        clefChanges: [],
      });
      await startMove(page, 'source');
      const bounds = await moveTargets(page);
      expect(bounds).toHaveLength(kinds.length);
      for (const [i, b] of bounds.entries()) {
        expect(b.cueMatches, `mix${i} cue and target bounds`).toBe(true);
        const previous = bounds[i - 1];
        if (previous?.system === b.system)
          expect(previous.hit.right).toBeLessThanOrEqual(b.hit.left + 0.001);
      }
      const point = await clippedPoint(page, `mix${index}`, 'centre');
      expect(point.owner).toBe(`mix${index}`);
      await page.mouse.click(point.x, point.y);
      await expect(movePanel(page)).toHaveCount(0);
      await expect(announcement(page)).toHaveText(
        new RegExp(`neume ${index + 1}\\.$`),
      );
    });
  }
});

test.describe('keyboard', () => {
  test('Left/Right and Previous/Next preview without selecting; Enter commits; Tab is native; Escape cancels with no Undo entry; engraved-lyric focus is restored', async ({
    page,
  }) => {
    await mountKyrie(page);
    const original = await position(page, 'middle');
    await startMove(page);
    await expect(scoreNote(page, 'note4')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(scoreNote(page, 'note5')).toBeFocused();
    await expect(movePanel(page)).toContainText(
      'Preview: neume 6 (legal destination)',
    );
    expect(await selectedLyricIds(page)).toEqual(['middle']);
    expect(await position(page, 'middle')).toEqual(original);
    await page.keyboard.press('Enter');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(lyric(page, 'middle')).toBeFocused();
    const later = await position(page, 'middle');
    expect(later).not.toEqual(original);

    // Previous destination browses from the new anchor; Tab never selects
    // a candidate; Escape cancels and restores engraved-lyric focus.
    await panelButton(page, /^Move syllable:/).click();
    await panelButton(page, 'Previous destination').click();
    await expect(scoreNote(page, 'note4')).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await selectedLyricIds(page)).toEqual(['middle']);
    await expect(movePanel(page)).toContainText('Preview: neume 5');
    await page.keyboard.press('Escape');
    await expect(movePanel(page)).toHaveCount(0);
    expect(await position(page, 'middle')).toEqual(later);
    await expect(lyric(page, 'middle')).toBeFocused();
    await undo(page).click();
    await expect
      .poll(() => position(page, 'middle'), 'cancellation added no entry')
      .toEqual(original);
    await expect(undo(page)).toBeDisabled();
  });

  test('native Tab and Enter activate Move syllable and Previous destination', async ({
    page,
  }) => {
    await mountKyrie(page);
    await clickLyric(page, 'middle');
    const move = panelButton(page, /^Move syllable:/);
    await tabTo(page, move);
    await page.keyboard.press('Enter');
    await expect(movePanel(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(scoreNote(page, 'note5')).toBeFocused();
    await tabTo(page, panelButton(page, 'Previous destination'));
    await page.keyboard.press('Enter');
    // Browsing skips the current anchor (n4).
    await expect(scoreNote(page, 'note3')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(undo(page)).toBeDisabled();
  });

  test('Enter on Keyboard help opens it, keeping the move, its preview, the anchor and history', async ({
    page,
  }) => {
    await mountKyrie(page);
    const original = await position(page, 'middle');
    await startMove(page);
    await page.keyboard.press('ArrowLeft');
    await expect(scoreNote(page, 'note3')).toBeFocused();
    const help = page.locator('.editor-help');
    const summary = help.locator('summary');
    await tabTo(page, summary, 'Shift+Tab');
    await expect(help).not.toHaveAttribute('open');
    await page.keyboard.press('Enter');
    await expect(help).toHaveAttribute('open');
    await expect(movePanel(page)).toBeVisible();
    expect(await position(page, 'middle')).toEqual(original);
    await expect(
      page.locator('[data-neume-id="n3"] .score__move-target--preview'),
    ).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(undo(page)).toBeDisabled();
  });

  test('Lyrics on an occupied note focuses Edit syllable ahead of Move syllable', async ({
    page,
  }) => {
    await mountKyrie(page);
    await clickNote(page, 'note4');
    await lyricsButton(page).click();
    await expect(panelButton(page, 'Edit syllable')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(lyricInput(page)).toHaveValue('ri');
    await page.keyboard.press('Escape');
    await expect(lyricInput(page)).toHaveCount(0);
  });
});

test.describe('drafts and history', () => {
  for (const [label, text, saved] of [
    ['a dirty valid edit saves first as its own Undo step', 'ré', 'ré'],
    ['an unchanged edit adds no text history', 'ri', 'ri'],
    ['a cleared edit keeps the original and adds no text history', '', 'ri'],
  ] as const) {
    test(`moving from an open edit: ${label}`, async ({ page }) => {
      await mountKyrie(page);
      const original = await position(page, 'middle');
      await clickLyric(page, 'middle');
      await page.keyboard.press('Enter');
      await expect(lyricInput(page)).toHaveValue('ri');
      await page.keyboard.press('ControlOrMeta+a');
      if (text) await page.keyboard.type(text);
      else await page.keyboard.press('Backspace');
      await expect(lyricInput(page)).toHaveValue(text);
      await panelButton(page, /^Move syllable/).click();
      await expect(movePanel(page)).toBeVisible();
      await chooseDestination(page, 'n3');
      await expect(movePanel(page)).toHaveCount(0);
      await expect(lyric(page, 'middle')).toHaveText(saved);
      await undo(page).click();
      await expect.poll(() => position(page, 'middle')).toEqual(original);
      if (text === 'ré') {
        await expect(lyric(page, 'middle')).toHaveText('ré');
        await expect(undo(page), 'the text edit remains').toBeEnabled();
      } else await expect(undo(page)).toBeDisabled();
    });
  }

  test('an invalid draft blocks Move syllable and keeps its text', async ({
    page,
  }) => {
    await mountKyrie(page);
    await clickLyric(page, 'middle');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ControlOrMeta+a');
    // Space is the word delimiter, so invalid text arrives as inserted text,
    // as from an IME or autocorrect.
    await page.keyboard.insertText('bad text');
    await panelButton(page, /^Move syllable/).click();
    await expect(movePanel(page)).toHaveCount(0);
    await expect(lyricInput(page)).toHaveValue('bad text');
    await expect(announcement(page)).toHaveText(/one syllable/);
    await page.keyboard.press('Escape');
    await expect(undo(page)).toBeDisabled();
  });

  // Selection (ri), the Lyrics target (Ky, opened with L) and engraved focus
  // (e) stay distinct through a move. Selection buttons act on ri; focused
  // Delete acts on e.
  for (const outcome of ['commit', 'cancel'] as const) {
    for (const action of [
      'Edit selected syllable',
      'Delete selected syllable',
      'focused Delete',
    ] as const) {
      test(`${outcome}: selection, Lyrics target and engraved focus stay distinct; ${action} acts on its own target`, async ({
        page,
      }) => {
        await mountKyrie(page);
        await clickLyric(page, 'middle');
        await tabTo(page, lyric(page, 'first'), 'Shift+Tab');
        await page.keyboard.press('l');
        await expect(lyricInput(page)).toHaveValue('Ky');
        expect(await selectedLyricIds(page)).toEqual(['middle']);
        await tabTo(page, lyric(page, 'last'), 'Shift+Tab');
        expect(await selectedLyricIds(page)).toEqual(['middle']);

        await panelButton(page, 'Move syllable: ri').click();
        await expect(movePanel(page)).toBeVisible();
        if (outcome === 'commit') await chooseDestination(page, 'n3');
        else await page.keyboard.press('Escape');
        await expect(movePanel(page)).toHaveCount(0);
        expect(await selectedLyricIds(page)).toEqual(['middle']);
        await expect(lyricActions(page)).toContainText('Lyrics target: Ky');
        await expect(lyricActions(page)).toContainText(
          'Selection (purple cue): ri',
        );

        if (action === 'focused Delete') {
          await tabTo(page, lyric(page, 'last'), 'Shift+Tab');
          await page.keyboard.press('Delete');
          await expect(page.locator('.score__lyric')).toHaveText(['Ky', 'ri']);
        } else {
          await panelButton(page, action).click();
          if (action === 'Edit selected syllable') {
            await expect(lyricInput(page)).toHaveValue('ri');
            await expect(lyricInput(page)).toHaveAttribute(
              'data-target-neume-id',
              outcome === 'commit' ? 'n3' : 'n4',
            );
          } else
            await expect(page.locator('.score__lyric')).toHaveText(['Ky', 'e']);
        }
      });
    }
  }

  test('cancelling a move started while editing restores the neume selection and note focus', async ({
    page,
  }) => {
    await mountKyrie(page);
    await clickLyric(page, 'middle');
    await page.keyboard.press('Enter');
    await panelButton(page, 'Move syllable: ri').click();
    await page.keyboard.press('Escape');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(page.locator('[data-selected-neume-id]')).toHaveAttribute(
      'data-selected-neume-id',
      'n4',
    );
    await expect(scoreNote(page, 'note4')).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual([]);
    await expect(lyricActions(page)).toContainText('Lyrics target: ri');
  });
});

test.describe('320px', () => {
  // The legacy 320px section failed when pointer-press focus revealed an
  // edge lyric and moved it from under the button (PR #107, issue #121).
  test('a lyric pressed inside the bottom reveal margin selects without scrolling; the previewed candidate is revealed; no horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await mountKyrie(page);
    const target = lyric(page, 'middle');
    // Fixture setup: put the lyric 3px above the window bottom, inside the
    // 8px reveal margin, and press 2px inside its lower edge.
    const press = await target.evaluate(async (element) => {
      (document.activeElement as HTMLElement | null)?.blur();
      const viewport = element.closest('.score-viewport');
      const frame = viewport?.getBoundingClientRect();
      const first = element.getBoundingClientRect();
      if (viewport && frame)
        viewport.scrollLeft +=
          first.x + first.width / 2 - frame.x - frame.width / 2;
      for (let pass = 0; pass < 2; pass++) {
        const box = element.getBoundingClientRect();
        window.scrollTo(
          0,
          box.bottom + window.scrollY - window.innerHeight + 3,
        );
        await new Promise(requestAnimationFrame);
      }
      const box = element.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.bottom - 2;
      const hit = document.elementFromPoint(x, y);
      return {
        x,
        y,
        onTarget: hit !== null && element.contains(hit),
        inMargin: window.innerHeight - box.bottom < 8,
        scrollY: window.scrollY,
      };
    });
    expect(press.onTarget, 'the lyric is the pointer target').toBe(true);
    expect(press.inMargin, 'the lyric is inside the reveal margin').toBe(true);
    await page.mouse.move(press.x, press.y);
    await page.mouse.down();
    await expect(target).toBeFocused();
    await frames(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(press.scrollY);
    await page.mouse.up();
    await expect(target).toHaveAttribute('aria-pressed', 'true');

    await panelButton(page, /^Move syllable:/).click();
    await expect(movePanel(page)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    const candidate = scoreNote(page, 'note5');
    await expect(candidate).toBeFocused();
    expect(await selectedLyricIds(page)).toEqual(['middle']);
    await expect
      .poll(
        () =>
          candidate.evaluate((element) => {
            const r = element.getBoundingClientRect();
            const frame = element
              .closest('.score-viewport')
              ?.getBoundingClientRect();
            return (
              r.top >= 0 &&
              r.bottom <= window.innerHeight &&
              frame !== undefined &&
              r.left >= frame.left &&
              r.right <= frame.right
            );
          }),
        'the previewed candidate is revealed',
      )
      .toBe(true);
    await page.keyboard.press('Enter');
    await expect(movePanel(page)).toHaveCount(0);
    await expect(target).toBeFocused();
    expect(await pageIsContained(page)).toBe(true);
  });
});
