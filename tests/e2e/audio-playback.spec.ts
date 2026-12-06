import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import {
  audioLog,
  clockAdvance,
  expectPlaybackStatus,
  expectSilenced,
  instrumentAudio,
  outputPeak,
  playbackGroup,
  playbackStatus,
  playbackToggle,
} from './helpers/audio.ts';
import { previewOrigin } from './helpers/origins.ts';
import {
  answerNextConfirm,
  cachedText,
  current,
  documentAction,
  openWithCache,
  undo,
} from './helpers/preview-document.ts';
import { frames, pageIsContained } from './helpers/score.ts';

// Audio 1 basic melodic playback on the production preview, against the
// browser's real Web Audio clock and oscillator output (helpers/audio.ts).
// Contract: docs/playback.md ("Audio rendering", "Lifecycle", "Division
// pauses", "Mora"); toolbar placement: docs/editor-interactions.md
// ("Playback controls"). The pure timing matrix is Vitest's
// (src/editor/playback/*.test.ts); these tests protect what the browser
// actually schedules and renders, user activation through real pointer
// presses, the visible controls and integration with document editing. They
// do not establish what a listener hears.
test.use({ baseURL: previewOrigin });

/** docs/playback.md: one base note, 0.4 s. */
const baseNote = 0.4;
/** web-audio-synth.ts scheduling headroom. */
const headroom = 0.05;
/** The per-note envelope peak; a single monophonic voice cannot exceed it. */
const envelopePeak = 0.2;
/** A signal clearly above zero at the destination. */
const audible = 0.02;

interface Chant {
  neumes: { notes: { id: string; staffPosition: number; mora?: number }[] }[];
}
const bundled = async (file: string): Promise<Chant> =>
  (
    JSON.parse(
      await readFile(
        new URL(`../../src/editor/examples/${file}`, import.meta.url),
        'utf8',
      ),
    ) as { document: Chant }
  ).document;
const noteCount = (chant: Chant) =>
  chant.neumes.reduce((count, neume) => count + neume.notes.length, 0);

/** Equal temperament with A4 = 440 Hz on an integer MIDI note. */
const onMidiLattice = (frequency: number) => {
  const midi = 69 + 12 * Math.log2(frequency / 440);
  return Math.abs(midi - Math.round(midi)) < 1e-6;
};

const toggle = playbackToggle;
const optionsButton = (page: Page) =>
  page.getByRole('button', { name: /^Playback options, speed/ });

let pageErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  pageErrors = await instrumentAudio(page);
});
test.afterEach(async ({ page }) => {
  expect(pageErrors, 'uncaught page errors').toEqual([]);
  expect((await audioLog(page)).errors, 'in-page errors').toEqual([]);
});

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Document' })).toBeVisible();
  await expect(playbackGroup(page)).toBeVisible();
}

// The real Load example control, answering its native confirmation.
async function loadExample(page: Page, name: string) {
  const before = await cachedText(page);
  await answerNextConfirm(page, true, () =>
    page
      .getByRole('combobox', { name: 'Load example' })
      .selectOption({ label: name })
      .then(() => undefined),
  );
  await expect.poll(() => cachedText(page)).not.toBe(before);
}

// A real pointer press on the toggle grants the browser user activation.
async function pressPlay(page: Page) {
  await expect(toggle(page)).toHaveAccessibleName('Play');
  await toggle(page).click();
  await expectPlaybackStatus(page, 'playing');
  await expect(toggle(page)).toHaveAccessibleName('Stop');
}
async function pressStop(page: Page) {
  await expect(toggle(page)).toHaveAccessibleName('Stop');
  await toggle(page).click();
  await expectPlaybackStatus(page, 'idle');
  await expect(toggle(page)).toHaveAccessibleName('Play');
}

/** Waits until the destination carries signal, then returns its peak. */
async function expectAudible(page: Page) {
  await expect.poll(() => outputPeak(page)).toBeGreaterThan(audible);
  const peak = await outputPeak(page, 600);
  expect(peak, 'one voice at the envelope peak').toBeLessThanOrEqual(
    envelopePeak + 0.01,
  );
  return peak;
}

/** Scheduled gaps between consecutive notes, in seconds (µs precision). */
const gaps = (times: number[]) =>
  times.slice(1).map((time, i) => +(time - times[i]).toFixed(6));

function seededEnvelope(title: string, neumes: Chant['neumes']) {
  return JSON.stringify({
    ...current,
    document: {
      ...current.document,
      title,
      neumes: neumes.map((neume, i) => ({
        id: `n${i}`,
        kind: 'punctum',
        ...neume,
      })),
      syllables: [],
      divisions: [],
      clefChanges: [],
      accidentals: [],
    },
  });
}

test('Kyrie XI plays on the real audio clock, Play from beginning is inert, Stop silences and Play reuses the context', async ({
  page,
}, testInfo) => {
  const kyrie = await bundled('Kyrie-XI.chant.json');
  await open(page);
  await loadExample(page, 'Kyrie XI');
  await expectPlaybackStatus(page, 'idle');
  await expect(toggle(page)).toHaveAttribute('aria-disabled', 'false');
  await expect(playbackStatus(page)).toHaveText('');
  expect((await audioLog(page)).contexts, 'created lazily on Play').toEqual([]);

  await pressPlay(page);
  await expect(playbackStatus(page)).toHaveText('Playing');
  let log = await audioLog(page);
  expect(log.contexts).toEqual(['running']);
  expect(log.oscillators).toHaveLength(1);
  const [oscillator] = log.oscillators;
  expect(oscillator.frequencies).toHaveLength(noteCount(kyrie));
  expect(oscillator.frequencies.every(Number.isFinite)).toBe(true);
  expect(oscillator.frequencies.every(onMidiLattice)).toBe(true);
  // Scheduled ahead on the audio clock: start after the headroom, the first
  // note at the start, every later note after the one before.
  expect(oscillator.start).not.toBeNull();
  const start = oscillator.start ?? Number.NaN;
  expect(start - oscillator.createdAt).toBeCloseTo(headroom, 6);
  expect(oscillator.times[0]).toBeCloseTo(start, 9);
  expect(gaps(oscillator.times).every((gap) => gap >= baseNote)).toBe(true);
  expect(oscillator.stops).toHaveLength(1);

  const peak = await expectAudible(page);
  const clock = await clockAdvance(page, 300);
  expect(
    clock.audio / clock.wall,
    'the audio clock runs in real time',
  ).toBeGreaterThan(0.5);
  expect(clock.audio / clock.wall).toBeLessThan(1.5);

  // While playing, Play from beginning is inert: no second session.
  await optionsButton(page).click();
  const fromBeginning = page.getByRole('button', {
    name: 'Play from beginning',
  });
  await expect(fromBeginning).toHaveAttribute('aria-disabled', 'true');
  // A real press on an aria-disabled control; force skips Playwright's
  // enabled check, not the pointer input.
  await fromBeginning.click({ force: true });
  await frames(page);
  log = await audioLog(page);
  expect(log.oscillators, 'no overlapping session').toHaveLength(1);
  expect(log.contexts).toEqual(['running']);
  await expectPlaybackStatus(page, 'playing');
  await optionsButton(page).click();
  await expect(fromBeginning).toBeHidden();

  // Stop ends the oscillator early and the destination falls silent.
  await pressStop(page);
  await expectSilenced(page);
  log = await audioLog(page);
  expect(log.oscillators[0].stops, 'Stop cuts the schedule short').toHaveLength(
    2,
  );
  expect(log.oscillators[0].stops[1]).toBeLessThan(log.oscillators[0].stops[0]);
  expect(await outputPeak(page, 250), 'stays silent').toBe(0);

  // Play again reuses the one context with one sounding oscillator.
  await pressPlay(page);
  log = await audioLog(page);
  expect(log.contexts).toEqual(['running']);
  expect(log.oscillators).toHaveLength(2);
  expect(log.oscillators.map((o) => o.ended)).toEqual([true, false]);
  expect(log.oscillators[1].frequencies).toHaveLength(noteCount(kyrie));
  await expectAudible(page);
  await pressStop(page);
  await expectSilenced(page);
  testInfo.annotations.push({
    type: 'evidence',
    description: JSON.stringify({ peak, clock }),
  });
});

test('editing the initial clef during playback stops and silences it, and Undo restores the score', async ({
  page,
}) => {
  await open(page);
  await loadExample(page, 'Kyrie XI');
  const before = await cachedText(page);
  await pressPlay(page);
  await expectAudible(page);

  const clef = page.getByRole('combobox', { name: 'Initial clef type' });
  await clef.selectOption((await clef.inputValue()) === 'c' ? 'f' : 'c');
  await expectPlaybackStatus(page, 'idle');
  await expectSilenced(page);
  expect(await outputPeak(page, 150)).toBe(0);
  await expect.poll(() => cachedText(page)).not.toBe(before);

  await undo(page).click();
  await expect.poll(() => cachedText(page)).toBe(before);
  await expectPlaybackStatus(page, 'idle');
  expect((await audioLog(page)).oscillators).toHaveLength(1);
});

test('loading another example during playback stops it; Dies Irae schedules every note with division pauses', async ({
  page,
}, testInfo) => {
  const dies = await bundled('Dies-Irae.chant.json');
  expect(
    dies.neumes.some((neume) => neume.notes.some((note) => note.mora)),
    'Dies Irae has no morae',
  ).toBe(false);
  await open(page);
  await loadExample(page, 'Kyrie XI');
  await pressPlay(page);
  await loadExample(page, 'Dies Irae');
  await expectPlaybackStatus(page, 'idle');
  await expectSilenced(page);

  await pressPlay(page);
  const log = await audioLog(page);
  expect(log.contexts).toEqual(['running']);
  expect(log.oscillators.map((o) => o.ended)).toEqual([true, false]);
  const oscillator = log.oscillators[1];
  expect(oscillator.frequencies).toHaveLength(noteCount(dies));
  expect(oscillator.frequencies.every(onMidiLattice)).toBe(true);
  // Without morae, each gap is one base note plus at most one division pause
  // of 0.5, 1, 2 or 3 base notes (docs/playback.md, "Division pauses").
  const inNotes = gaps(oscillator.times).map(
    (gap) => +(gap / baseNote).toFixed(6),
  );
  expect(
    inNotes.filter((gap) => ![1, 1.5, 2, 3, 4].includes(gap)),
    'gaps outside one note plus one pause',
  ).toEqual([]);
  const tally = Object.fromEntries(
    [...new Set(inNotes)]
      .sort((a, b) => a - b)
      .map((gap) => [gap, inNotes.filter((x) => x === gap).length]),
  );
  expect(
    inNotes.filter((gap) => gap > 1).length,
    'some gaps include a division pause',
  ).toBeGreaterThan(0);
  const peak = await expectAudible(page);
  await pressStop(page);
  await expectSilenced(page);
  testInfo.annotations.push({
    type: 'evidence',
    description: JSON.stringify({ tally, peak }),
  });
});

// The toolbar's sticky/too-tall policy: docs/editor-interactions.md
// ("Sticky editing tools", "Playback controls").
const viewports = [
  { width: 1440, height: 1000, sticky: true },
  { width: 390, height: 1100, sticky: true },
  { width: 320, height: 900, sticky: false },
] as const;

const toolbarState = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>('.editor-sticky-toolbar');
    const slot = document.querySelector('.editor-playback-slot');
    const group = document.querySelector(
      '[role="group"][aria-label="Playback"]',
    );
    const stop = group?.querySelector('.editor-playback__toggle');
    if (!bar || !slot || !group || !stop) throw Error('Missing toolbar');
    const toolbar = bar.getBoundingClientRect();
    const own = group.getBoundingClientRect();
    const home = slot.getBoundingClientRect();
    const r = stop.getBoundingClientRect();
    const hit = document.elementFromPoint(
      r.x + r.width / 2,
      r.y + r.height / 2,
    );
    return {
      sticky:
        bar.dataset.tooTall !== 'true' &&
        getComputedStyle(bar).position === 'sticky',
      inToolbar: bar.contains(group),
      pinned: group.classList.contains('editor-playback--pinned'),
      inSlot:
        own.left >= home.left - 0.5 &&
        own.right <= home.right + 0.5 &&
        own.top >= home.top - 0.5 &&
        own.bottom <= home.bottom + 0.5,
      stopInsideToolbar: r.top >= toolbar.top && r.bottom <= toolbar.bottom,
      stopVisible:
        r.top >= 0 &&
        r.bottom <= innerHeight &&
        r.left >= 0 &&
        r.right <= innerWidth,
      stopTopmost: !!hit && stop.contains(hit),
      toolbar: Math.round(toolbar.height),
    };
  });

async function settle(page: Page, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await frames(page);
  await page.locator('.editor-playback-slot').scrollIntoViewIfNeeded();
  await frames(page);
}

test('Play and Stop stay reachable and are the pointer target during playback at 1440×1000, 390×1100 and 320×900', async ({
  page,
}, testInfo) => {
  await open(page);
  await loadExample(page, 'Dies Irae');
  // Toolbar heights before playback, to show playback never changes them.
  const idle = new Map<number, number>();
  for (const { width, height, sticky } of viewports) {
    await settle(page, width, height);
    await expect
      .poll(async () => (await toolbarState(page)).sticky, `${width}: policy`)
      .toBe(sticky);
    idle.set(width, (await toolbarState(page)).toolbar);
  }
  await settle(page, 1440, 1000);
  await pressPlay(page);

  const evidence: Record<number, unknown> = {};
  for (const { width, height, sticky } of viewports) {
    await settle(page, width, height);
    await expect
      .poll(() => toolbarState(page), `${width}: in its row while visible`)
      .toMatchObject({ inToolbar: true, pinned: false, sticky });
    const top = await toolbarState(page);
    expect(top.toolbar, `${width}: toolbar height`).toBe(idle.get(width));

    await page.evaluate(() =>
      scrollTo(0, document.documentElement.scrollHeight),
    );
    await frames(page);
    await expect
      .poll(() => toolbarState(page), `${width}: Stop at the end of the score`)
      .toMatchObject({
        stopVisible: true,
        stopTopmost: true,
        // Sticks: Stop stays inside the toolbar. Too tall: the group pins.
        pinned: !sticky,
        ...(sticky ? { stopInsideToolbar: true } : {}),
      });
    const end = await toolbarState(page);
    expect(end.toolbar, `${width}: toolbar height`).toBe(idle.get(width));
    expect(await pageIsContained(page), `${width}: no h-scroll`).toBe(true);
    // Playwright's own hit-target check, without pressing.
    await toggle(page).click({ trial: true });
    await expectPlaybackStatus(page, 'playing');
    evidence[width] = { toolbar: end.toolbar, sticky, pinned: end.pinned };
  }

  // At 320×900 the pinned Stop is pressed with a real click.
  await pressStop(page);
  await expectSilenced(page);
  await expect
    .poll(() => toolbarState(page), 'back in its row after Stop')
    .toMatchObject({ pinned: false, inToolbar: true, inSlot: true });
  testInfo.annotations.push({
    type: 'evidence',
    description: JSON.stringify(evidence),
  });
});

test('a one-note chant sounds once and ends by itself', async ({ page }) => {
  await openWithCache(
    page,
    seededEnvelope('One note', [{ notes: [{ id: 'only', staffPosition: 4 }] }]),
  );
  await pressPlay(page);
  await expectPlaybackStatus(page, 'idle');
  await expect(toggle(page)).toHaveAccessibleName('Play');
  const log = await audioLog(page);
  expect(log.oscillators).toHaveLength(1);
  const [oscillator] = log.oscillators;
  expect(oscillator.frequencies).toHaveLength(1);
  expect(oscillator.ended).toBe(true);
  expect(oscillator.stops, 'ended by its own schedule').toHaveLength(1);
  expect(+(oscillator.stops[0] - (oscillator.start ?? 0)).toFixed(6)).toBe(
    baseNote,
  );
  await expectSilenced(page);
});

test('a mora note is scheduled for two base notes: plain, mora, plain', async ({
  page,
}) => {
  // Dies Irae has no morae; Kyrie XI and Pater Noster do, and Vitest checks
  // every bundled mora note. This seeded score proves it in the browser.
  await openWithCache(
    page,
    seededEnvelope(
      'Mora',
      ['a', 'b', 'c'].map((id, i) => ({
        notes: [
          { id, staffPosition: 4 + i, ...(id === 'b' ? { mora: 1 } : {}) },
        ],
      })),
    ),
  );
  await pressPlay(page);
  const [oscillator] = (await audioLog(page)).oscillators;
  expect(oscillator.frequencies).toHaveLength(3);
  expect(gaps(oscillator.times), 'the mora note lasts two base notes').toEqual([
    0.4, 0.8,
  ]);
  expect(
    +(oscillator.stops[0] - (oscillator.start ?? 0)).toFixed(6),
    'total length includes the doubled note',
  ).toBe(1.6);
  await pressStop(page);
  await expectSilenced(page);
});

test('New leaves an empty score that cannot start playback', async ({
  page,
}) => {
  await open(page);
  await loadExample(page, 'Kyrie XI');
  await answerNextConfirm(page, true, () =>
    documentAction(page, 'New').click(),
  );
  await expect(playbackStatus(page)).toHaveText('No notes to play.');
  await expect(toggle(page)).toHaveAttribute('aria-disabled', 'true');
  // A real press on the aria-disabled toggle.
  await toggle(page).click({ force: true });
  await frames(page);
  await expectPlaybackStatus(page, 'idle');
  const log = await audioLog(page);
  expect(log.contexts, 'no context').toEqual([]);
  expect(log.oscillators, 'nothing scheduled').toEqual([]);
});

test('unavailable Web Audio reports the failure without an uncaught error', async ({
  page,
}) => {
  // Fault injection (controlled setup): this page has no Web Audio API.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  });
  await open(page);
  await loadExample(page, 'Kyrie XI');
  await toggle(page).click();
  await expectPlaybackStatus(page, 'failed');
  await expect(playbackStatus(page)).toHaveText(
    'Audio playback is not available in this browser.',
  );
  await expect(toggle(page)).toHaveAccessibleName('Play');
  expect((await audioLog(page)).oscillators).toEqual([]);
});
