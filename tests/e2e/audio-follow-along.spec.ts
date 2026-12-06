import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  audioLog,
  cueEvents,
  cueIds,
  cueTiming,
  expectPlaybackStatus,
  expectSilenced,
  instrumentAudio,
  loadExample,
  playbackGroup,
  playbackStatus,
  playbackToggle,
  pressPlay,
  pressStop,
  recordCues,
  shiftedCues,
  soundingCues,
  type CueEvent,
  type OscillatorRecord,
} from './helpers/audio.ts';
import {
  authoredClef,
  clickClef,
  draftPreview,
  editClefGroup,
} from './helpers/clefs.ts';
import { clickLyric, panelButton } from './helpers/lyrics.ts';
import { previewOrigin } from './helpers/origins.ts';
import { clickNote, note, noteProperties, primary } from './helpers/palette.ts';
import {
  cached,
  cachedText,
  current,
  openWithCache,
  undo,
} from './helpers/preview-document.ts';
import { frames, pageIsContained, revealCentered } from './helpers/score.ts';

// Audio 2 (start from selection, speed, sounding-note cue and follow
// scrolling) on the production preview, against the browser's real Web Audio
// clock (helpers/audio.ts). Contract: docs/playback.md ("Navigation and
// follow-along (Audio 2)"); the options' dismissal follows the
// NeumeFamilyMenu contract (docs/editor-interactions.md, "Playback
// controls"). Pure start resolution, rebasing, speed scaling and lookup are
// Vitest's (src/editor/playback/performance-navigation.test.ts); these tests
// protect what the browser schedules, when the painted cue changes on the
// audio clock, real scrolling and hit-testing, and real input. They cannot
// show what a listener hears or sees in sync.
test.use({ baseURL: previewOrigin });

/** docs/playback.md: one base note, 0.4 s. */
const baseNote = 0.4;

const toggle = playbackToggle;
const optionsButton = (page: Page) =>
  page.getByRole('button', { name: /^Playback options, speed/ });
const optionsPanel = (page: Page) =>
  playbackGroup(page).getByRole('group', { name: 'Playback options' });
const fromBeginning = (page: Page) =>
  optionsPanel(page).getByRole('button', { name: 'Play from beginning' });
const speedRadio = (page: Page, speed: string) =>
  optionsPanel(page).getByRole('radio', { name: speed, exact: true });

let pageErrors: string[] = [];
test.beforeEach(async ({ page }) => {
  pageErrors = await instrumentAudio(page);
});
test.afterEach(async ({ page }) => {
  expect(pageErrors, 'uncaught page errors').toEqual([]);
  expect((await audioLog(page)).errors, 'in-page errors').toEqual([]);
});

interface SeedNote {
  id: string;
  staffPosition: number;
  mora?: number;
}
interface SeedNeume {
  id: string;
  kind: string;
  notes: SeedNote[];
}
const punctum = (id: string, staffPosition: number, mora = false) => ({
  id,
  kind: 'punctum',
  notes: [{ id: `${id}-n`, staffPosition, ...(mora ? { mora: 1 } : {}) }],
});

// Controlled setup: the score is restored from the cache, as after a reload.
async function seed(page: Page, document: Record<string, unknown>) {
  await openWithCache(
    page,
    JSON.stringify({
      ...current,
      document: {
        ...current.document,
        clef: { type: 'c', staffLine: 4 },
        syllables: [],
        divisions: [],
        clefChanges: [],
        accidentals: [],
        ...document,
      },
    }),
  );
  await expect(playbackGroup(page)).toBeVisible();
}

// The reference score, in one system: a | Podatus p0–p1 ‖minor‖ mora m | b
// ‖finalis‖ c. Scheduled gaps in base notes: 1, 1, 2 (p1 plus the minor
// pause), 2 (the mora), 4 (b plus the three-note finalis pause).
const referenceNeumes: SeedNeume[] = [
  punctum('a', 2),
  {
    id: 'pes',
    kind: 'podatus',
    notes: [
      { id: 'p0', staffPosition: 2 },
      { id: 'p1', staffPosition: 4 },
    ],
  },
  punctum('m', 3, true),
  punctum('b', 2),
  punctum('c', 1),
];
const ids = ['a-n', 'p0', 'p1', 'm-n', 'b-n', 'c-n'];
/** Each note's length in base notes. */
const lengths = [1, 1, 1, 2, 1, 1];
const seedReference = (page: Page) =>
  seed(page, {
    title: 'Follow',
    neumes: referenceNeumes,
    divisions: [
      { id: 'half', kind: 'minor', beforeNeumeId: 'm' },
      { id: 'end', kind: 'finalis', beforeNeumeId: 'c' },
    ],
  });
/** The complete cue sequence of a performance from the start: each note,
 * then a clearing in each pause and at the end. */
const wholeSequence = [
  'a-n',
  'p0',
  'p1',
  null,
  'm-n',
  'b-n',
  null,
  'c-n',
  null,
];

/** Scheduled gaps between consecutive notes, in base notes. */
const gapsInNotes = (oscillator: OscillatorRecord) =>
  oscillator.times
    .slice(1)
    .map((time, i) => +((time - oscillator.times[i]) / baseNote).toFixed(4));

const latestOscillator = async (page: Page) => {
  const oscillator = (await audioLog(page)).oscillators.at(-1);
  expect(oscillator, 'an oscillator was scheduled').toBeDefined();
  if (!oscillator) throw Error('No oscillator');
  return oscillator;
};

// Undo restores the document; its first commit rewrites the cache's bytes in
// the writer's format, so the restored score is compared parsed.
const savedDocument = async (page: Page) =>
  ((await cached(page)) as { document: unknown } | null)?.document;

/** The schedule of `played` (a tail of `ids`) on the audio clock. */
function schedule(oscillator: OscillatorRecord, played: string[], speed = 1) {
  const starts = oscillator.times;
  const ends = starts.map(
    (start, i) => start + (lengths[ids.indexOf(played[i])] * baseNote) / speed,
  );
  return { starts, ends };
}

/**
 * The cue kept to the audio clock, and the same log moved by the full 50 ms
 * scheduling headroom either way is rejected: early by the lead limit, late
 * by the median limit. Returns the measured lags as evidence.
 */
function expectCueOnAudioClock(
  events: CueEvent[],
  played: string[],
  starts: number[],
  ends: number[],
  options: { interrupted?: boolean } = {},
) {
  const timing = cueTiming(events, played, starts, ends, options);
  expect(timing.problems, JSON.stringify(timing)).toEqual([]);
  for (const offset of [-0.05, 0.05])
    expect(
      cueTiming(shiftedCues(events, offset), played, starts, ends, options)
        .problems,
      `a ${offset * 1000} ms offset is rejected`,
    ).not.toEqual([]);
  return timing;
}

/**
 * A deliberately interrupted performance: the cue visited a prefix of
 * `sequence` that reaches at least `through`, then cleared once when playback
 * was stopped (unless it was already clear, in a pause).
 */
function expectInterruptedPrefix(
  observed: (string | null)[],
  sequence: (string | null)[],
  through: string,
) {
  const clearing = observed.at(-1) === null ? observed.length - 1 : -1;
  expect(clearing, `ends cleared: ${JSON.stringify(observed)}`).toBe(
    observed.length - 1,
  );
  // The prefix up to the stop: everything if the stop fell in a pause.
  const prefix = sequence.slice(0, observed.length);
  const shown = prefix.at(-1) === null ? prefix : prefix.slice(0, -1);
  expect(
    observed.slice(0, shown.length),
    `a prefix of ${JSON.stringify(sequence)}`,
  ).toEqual(shown);
  expect(shown, `reached ${through}`).toContain(through);
}

// A cue on `id` has been recorded (read from the in-page log, so a brief
// cue cannot be missed between polls).
const cueReached = (page: Page, id: string) =>
  expect.poll(() => cueIds(page), { timeout: 10_000 }).toContain(id);

async function chooseSpeed(page: Page, speed: string) {
  await optionsButton(page).click();
  await speedRadio(page, speed).check();
  // Plain Escape closes only the options.
  await page.keyboard.press('Escape');
  await expect(optionsPanel(page)).toBeHidden();
  await expect(optionsButton(page)).toHaveAccessibleName(
    `Playback options, speed ${speed}`,
  );
}

test.describe('start from selection and the cue on the audio clock', () => {
  test('a selected mid-Podatus note starts the exact tail; selection is not announced; the cue keeps to the audio clock through the finalis pause and clears at the end', async ({
    page,
  }, testInfo) => {
    await seedReference(page);
    await expect(note(page, 'p1')).toBeVisible();

    // Whole score, nothing selected: the reference schedule.
    await expect(toggle(page)).toHaveAccessibleDescription('');
    await pressPlay(page);
    const whole = await latestOscillator(page);
    expect(whole.frequencies).toHaveLength(ids.length);
    expect(gapsInNotes(whole), 'mora and pauses').toEqual([1, 1, 2, 2, 4]);
    await pressStop(page);
    await expect(soundingCues(page)).toHaveCount(0);

    // Selection changes are never announced: the live status does not
    // mutate. The toggle's description carries a non-live hint instead.
    await playbackStatus(page).evaluate((status) => {
      const host = window as unknown as { statusMutations: number };
      host.statusMutations = 0;
      new MutationObserver(() => host.statusMutations++).observe(status, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
      });
    });
    const hint = page.locator('.editor-playback__hint');
    expect(await hint.getAttribute('role')).toBeNull();
    expect(await hint.getAttribute('aria-live')).toBeNull();
    const describedBy = (await toggle(page).getAttribute('aria-describedby'))
      ?.split(' ')
      .includes((await hint.getAttribute('id')) ?? '');
    expect(describedBy, 'the toggle is described by the hint').toBe(true);

    await clickNote(page, 'p1');
    await expect(toggle(page)).toHaveAccessibleDescription(
      'Plays from the selection',
    );
    // A selection that is not a playback start (a division) gives no hint.
    await noteProperties(page).click();
    await page
      .locator('[data-division-id="end"] .score__division-target')
      .click();
    await expect(page.locator('[data-division-id="end"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(toggle(page)).toHaveAccessibleDescription('');
    await clickNote(page, 'a-n');
    await expect(toggle(page)).toHaveAccessibleDescription(
      'Plays from the selection',
    );
    // Escape on the selected note clears the selection.
    await expect(note(page, 'a-n')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(note(page, 'a-n')).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle(page)).toHaveAccessibleDescription('');
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { statusMutations: number }).statusMutations,
      ),
      'selection changes are not announced',
    ).toBe(0);
    await expect(playbackStatus(page)).toHaveText('');

    // Play from the second note of the Podatus.
    await clickNote(page, 'p1');
    const p1Name = await note(page, 'p1').getAttribute('aria-label');
    await recordCues(page);
    await pressPlay(page);
    const tail = await latestOscillator(page);
    expect(tail.frequencies, 'exactly the tail from p1').toEqual(
      whole.frequencies.slice(2),
    );
    expect(gapsInNotes(tail), 'no inherited pause before p1').toEqual([
      2, 2, 4,
    ]);
    expect(tail.times[0]).toBeCloseTo(tail.start ?? Number.NaN, 9);
    await expect(toggle(page), 'focus stays on the toggle').toBeFocused();
    await expect(note(page, 'p1')).toHaveAttribute('aria-pressed', 'true');
    // While playing there is no start hint.
    await expect(toggle(page)).toHaveAccessibleDescription('Playing');

    // Natural end: idle, cue gone, selection and focus kept.
    await expectPlaybackStatus(page, 'idle');
    await expect(soundingCues(page)).toHaveCount(0);
    await expect(note(page, 'p1')).toHaveAttribute('aria-pressed', 'true');
    await expect(note(page, 'p1')).toHaveAccessibleName(p1Name ?? '');
    await expect(toggle(page)).toBeFocused();

    const played = ids.slice(2);
    const events = await cueEvents(page);
    expect(
      events.map((event) => event.id),
      'every note from p1 in order, clearing in each pause and at the end',
    ).toEqual(wholeSequence.slice(2));
    const { starts, ends } = schedule(tail, played);
    const timing = expectCueOnAudioClock(events, played, starts, ends);

    // The selected, sounding note shows both cues; the cue is decorative:
    // aria-hidden, no role, no pointer events, never the hit target, and
    // the note's own name and pressed state are unchanged.
    expect(events[0].note).toEqual({
      pressed: 'true',
      selectionOutline: true,
      cueHidden: true,
      cueRole: null,
      cuePointerEvents: 'none',
      cueHit: true,
    });
    for (const event of events.filter((e) => e.id !== null))
      expect(event.note, `${event.id}: decorative cue`).toMatchObject({
        cueHidden: true,
        cueRole: null,
        cuePointerEvents: 'none',
        cueHit: true,
      });

    // The finalis pause is silent: the cue clears at b's end and returns on
    // c, scheduled three base notes (1.2 s) later.
    const b = events.findIndex((event) => event.id === 'b-n');
    const silence = (events[b + 2].t ?? NaN) - (events[b + 1].t ?? NaN);
    expect(Math.abs(silence - 3 * baseNote), `finalis ${silence}`).toBeLessThan(
      0.04,
    );

    // p1 directly follows p0, so it cannot show a leaked pause. The mora
    // note m follows the minor pause: starting there, nothing is silent
    // before it, and later timing is unchanged.
    await clickNote(page, 'm-n');
    await pressPlay(page);
    const fromMora = await latestOscillator(page);
    expect(fromMora.frequencies).toEqual(whole.frequencies.slice(3));
    expect(
      fromMora.times[0],
      'the minor pause before m is not inherited',
    ).toBeCloseTo(fromMora.start ?? Number.NaN, 9);
    expect(gapsInNotes(fromMora)).toEqual([2, 4]);
    await pressStop(page);
    await expect(soundingCues(page)).toHaveCount(0);
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ ...timing, finalisSilence: silence }),
    });
  });

  test('Play from beginning ignores and keeps the selection; selecting during playback does not restart it; Stop clears the cue', async ({
    page,
  }, testInfo) => {
    await seedReference(page);
    await clickNote(page, 'p1');
    await recordCues(page);
    await optionsButton(page).click();
    await fromBeginning(page).click();
    await expectPlaybackStatus(page, 'playing');
    await expect(optionsPanel(page)).toBeHidden();
    const whole = await latestOscillator(page);
    expect(whole.frequencies).toHaveLength(ids.length);
    expect(gapsInNotes(whole)).toEqual([1, 1, 2, 2, 4]);
    await expect(note(page, 'p1')).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle(page)).toHaveAccessibleName('Stop');

    // A real selection change while playing moves neither the audio nor
    // the cue's schedule.
    await cueReached(page, 'a-n');
    await clickNote(page, 'b-n');
    await expect(note(page, 'p1')).toHaveAttribute('aria-pressed', 'false');
    await expectPlaybackStatus(page, 'playing');
    const log = await audioLog(page);
    expect(log.oscillators, 'no restart on selection').toHaveLength(1);
    expect(log.oscillators[0].ended).toBe(false);

    // Stop during the mora note.
    await cueReached(page, 'm-n');
    await pressStop(page);
    await expect(soundingCues(page)).toHaveCount(0);
    await expectSilenced(page);
    await expect(note(page, 'b-n')).toHaveAttribute('aria-pressed', 'true');
    await frames(page);

    const events = await cueEvents(page);
    const observed = events.map((event) => event.id);
    expectInterruptedPrefix(observed, wholeSequence, 'm-n');
    const { starts, ends } = schedule(whole, ids);
    const timing = expectCueOnAudioClock(events, ids, starts, ends, {
      interrupted: true,
    });
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ observed, ...timing }),
    });
  });

  test('at 0.5× every gap doubles, the speed is locked while playing, the cue keeps to the slowed audio clock and an edit stops it and clears the cue', async ({
    page,
  }, testInfo) => {
    await seedReference(page);
    await chooseSpeed(page, '0.5×');
    await recordCues(page);
    await pressPlay(page);
    await expect(playbackStatus(page)).toHaveText('Playing at 0.5×');
    const slow = await latestOscillator(page);
    expect(gapsInNotes(slow), 'half speed').toEqual([2, 2, 4, 4, 8]);

    // The speed choice is disabled while playing.
    await optionsButton(page).click();
    for (const speed of ['0.5×', '0.75×', '1×', '1.25×', '1.5×'])
      await expect(speedRadio(page, speed)).toBeDisabled();
    await expect(optionsPanel(page)).toContainText(
      'Change the speed after Stop.',
    );
    await page.keyboard.press('Escape');
    await expect(optionsPanel(page)).toBeHidden();

    // Partway, on b (4.8 s in at 0.5×), an initial-clef edit stops playback.
    await cueReached(page, 'b-n');
    const before = await cachedText(page);
    const clef = page.getByRole('combobox', { name: 'Initial clef type' });
    await clef.selectOption((await clef.inputValue()) === 'c' ? 'f' : 'c');
    await expectPlaybackStatus(page, 'idle');
    await expect(soundingCues(page)).toHaveCount(0);
    await expectSilenced(page);
    await frames(page);

    const events = await cueEvents(page);
    const observed = events.map((event) => event.id);
    expectInterruptedPrefix(observed, wholeSequence, 'b-n');
    const { starts, ends } = schedule(slow, ids, 0.5);
    const timing = expectCueOnAudioClock(events, ids, starts, ends, {
      interrupted: true,
    });
    await undo(page).click();
    await expect
      .poll(() => savedDocument(page))
      .toEqual(JSON.parse(before ?? 'null').document);
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ observed, ...timing }),
    });
  });

  test('replacing the document during playback stops it and clears the cue', async ({
    page,
  }) => {
    await seedReference(page);
    await recordCues(page);
    await pressPlay(page);
    await cueReached(page, 'a-n');
    await expect(soundingCues(page)).toHaveCount(1);
    await loadExample(page, 'Kyrie XI');
    await expectPlaybackStatus(page, 'idle');
    await expect(soundingCues(page)).toHaveCount(0);
    await expectSilenced(page);
    const observed = await cueIds(page);
    expectInterruptedPrefix(observed, wholeSequence, 'a-n');
  });
});

/**
 * Follow geometry recorded in the page for each cue change, one frame after
 * it (the follow reveal runs when the sounding note changes). Sampling
 * every change in the page means no revealed note is missed.
 */
interface FollowSample {
  id: string;
  system: string | null;
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** The usable top: the sticky toolbar's bottom when it sticks. */
  usableTop: number;
  innerHeight: number;
  innerWidth: number;
  /** The topmost element at the note's centre belongs to it. */
  topmost: boolean;
  pageContained: boolean;
  toolbarHeight: number;
  scrollY: number;
  /** The pinned playback controls, when pinned. */
  pinned: { left: number; right: number; top: number } | null;
  /** The score viewport (horizontal scrolling). */
  viewport: { left: number; right: number; scrollLeft: number };
  /** Top of the first note of the next system, if any. */
  nextSystemTop: number | null;
}
interface FollowWindow {
  followSamples: FollowSample[];
}

const recordFollow = (page: Page) =>
  page.evaluate(() => {
    const host = window as unknown as FollowWindow;
    host.followSamples = [];
    let last: string | null = null;
    new MutationObserver(() => {
      const cue = document.querySelector('.score__note-sounding');
      const id =
        cue?.closest<SVGElement>('.score__note')?.dataset.noteId ?? null;
      if (id === last) return;
      last = id;
      if (!id) return;
      requestAnimationFrame(() => {
        const note = document.querySelector<SVGElement>(
          `.score__note[data-note-id="${id}"]`,
        );
        const bar = document.querySelector<HTMLElement>(
          '.editor-sticky-toolbar',
        );
        const viewport = note?.closest('.score-viewport');
        if (!note || !bar || !viewport) return;
        const r = note.getBoundingClientRect();
        const b = bar.getBoundingClientRect();
        const sticky =
          getComputedStyle(bar).position === 'sticky' &&
          bar.dataset.tooTall !== 'true';
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        const pinned = document
          .querySelector('.editor-playback--pinned')
          ?.getBoundingClientRect();
        const v = viewport.getBoundingClientRect();
        const system = note.closest<SVGElement>('[data-system-index]')?.dataset
          .systemIndex;
        const next =
          system === undefined
            ? null
            : document.querySelector(
                `[data-system-index="${Number(system) + 1}"] .score__note`,
              );
        host.followSamples.push({
          id,
          system: system ?? null,
          top: r.top,
          bottom: r.bottom,
          left: r.left,
          right: r.right,
          usableTop: sticky ? Math.max(0, b.bottom) : 0,
          innerHeight,
          innerWidth,
          topmost: !!hit && note.contains(hit),
          pageContained: document.documentElement.scrollWidth <= innerWidth,
          toolbarHeight: b.height,
          scrollY,
          pinned: pinned
            ? { left: pinned.left, right: pinned.right, top: pinned.top }
            : null,
          viewport: {
            left: v.left,
            right: v.right,
            scrollLeft: viewport.scrollLeft,
          },
          nextSystemTop: next?.getBoundingClientRect().top ?? null,
        });
      });
    }).observe(document.documentElement, { subtree: true, childList: true });
  });

const followSamples = (page: Page) =>
  page.evaluate(() => (window as unknown as FollowWindow).followSamples);

/** Waits for a recorded follow sample matching `match`, and returns it. */
async function sampleWhere(
  page: Page,
  match: (sample: FollowSample) => boolean,
  message: string,
): Promise<FollowSample> {
  await expect
    .poll(async () => (await followSamples(page)).some(match), {
      message,
      timeout: 20_000,
    })
    .toBe(true);
  const sample = (await followSamples(page)).find(match);
  if (!sample) throw Error(message);
  return sample;
}

const inUsableView = (s: FollowSample) =>
  s.top >= s.usableTop &&
  s.bottom <= s.innerHeight &&
  s.left >= 0 &&
  s.right <= s.innerWidth;

// Fixture setup: CSS zoom on <main>, as the legacy driver did, emulating a
// zoomed page; real browser zoom is not affected (docs/playback.md).
const setZoom = (page: Page, zoom: string) =>
  page.locator('main').evaluate((main, value) => {
    main.style.zoom = value;
  }, zoom);

// Fixture setup: scroll the window so `locator`'s bottom sits 40 px above
// the bottom of the window, where it is still fully visible.
const placeNearBottom = (locator: Locator) =>
  locator.evaluate((element) => {
    const r = element.getBoundingClientRect();
    window.scrollBy(0, r.bottom - (window.innerHeight - 40));
  });

const lastNoteOfSystem = (page: Page, system: number) =>
  page.locator(`[data-system-index="${system}"] .score__note`).last();

const followCases = [
  { example: 'Dies Irae', width: 1440, height: 1000, zoom: '' },
  { example: 'Dies Irae', width: 320, height: 900, zoom: '' },
  { example: 'Salve Regina Dominican', width: 320, height: 900, zoom: '' },
  { example: 'Dies Irae', width: 1440, height: 1000, zoom: '1.5' },
];

test.describe('follow scrolling', () => {
  for (const { example, width, height, zoom } of followCases)
    test(`at 1.5× ${example} ${width}×${height}${zoom ? ` with ${Number(zoom) * 100}% CSS zoom` : ''}: the next system's sounding note is revealed below the toolbar and is the pointer target; a manual scroll away is respected`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await expect(playbackGroup(page)).toBeVisible();
      await loadExample(page, example);
      if (zoom) await setZoom(page, zoom);
      await chooseSpeed(page, '1.5×');

      // Start from the last note of the third system, placed just above the
      // bottom of the window, so the next system starts below it.
      const start = lastNoteOfSystem(page, 2);
      const startId = (await start.getAttribute('data-note-id')) ?? '';
      await placeNearBottom(start);
      await frames(page);
      await start.locator('.score__note-hit-target').click();
      await expect(start).toHaveAttribute('aria-pressed', 'true');
      const toolbarHeight = await page
        .locator('.editor-sticky-toolbar')
        .evaluate((bar) => bar.getBoundingClientRect().height);

      await recordFollow(page);
      await recordCues(page);
      await pressPlay(page);
      const first = await sampleWhere(
        page,
        (s) => s.id === startId,
        'the start note was cued',
      );
      expect(inUsableView(first), 'the start note is revealed').toBe(true);
      expect(
        first.nextSystemTop,
        "the next system's notes start below the window",
      ).toBeGreaterThan(first.innerHeight);

      const next = await sampleWhere(
        page,
        (s) => s.system === '3',
        'the cue reached the next system',
      );
      expect(
        {
          inView: inUsableView(next),
          topmost: next.topmost,
          pageContained: next.pageContained,
          toolbarHeight: next.toolbarHeight,
        },
        `revealed below the toolbar: ${JSON.stringify(next)}`,
      ).toEqual({
        inView: true,
        topmost: true,
        pageContained: true,
        toolbarHeight,
      });
      expect(await pageIsContained(page)).toBe(true);
      await expect(start, 'selection kept').toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await expect(toggle(page), 'focus not moved').toBeFocused();

      // A manual scroll away (a real wheel to the top) is respected: for
      // 1.5 s while the cue keeps advancing, the page is never pulled back.
      const box = await toggle(page).boundingBox();
      if (!box) throw Error('No toggle box');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      // Diagnostic only: every scroll from the wheel on, with the sounding
      // note, attached if the page does not reach the top.
      await page.evaluate(() => {
        const host = window as unknown as { scrollTrace: unknown[] };
        host.scrollTrace = [];
        const t0 = performance.now();
        addEventListener('scroll', () =>
          host.scrollTrace.push({
            ms: Math.round(performance.now() - t0),
            scrollY,
            cue:
              document
                .querySelector('.score__note-sounding')
                ?.closest<SVGElement>('.score__note')?.dataset.noteId ?? null,
          }),
        );
      });
      await page.mouse.wheel(0, -100_000);
      try {
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
      } catch (error) {
        await testInfo.attach('scroll trace', {
          body: JSON.stringify(
            await page.evaluate(
              () =>
                (window as unknown as { scrollTrace: unknown[] }).scrollTrace,
            ),
          ),
          contentType: 'application/json',
        });
        throw error;
      }
      const away = await page.evaluate(async () => {
        const cue = () =>
          document
            .querySelector('.score__note-sounding')
            ?.getBoundingClientRect();
        const onScreen = (r: DOMRect | undefined) =>
          !!r && r.bottom > 0 && r.top < innerHeight;
        const before = cue();
        let maxScroll = scrollY;
        const onScroll = () => (maxScroll = Math.max(maxScroll, scrollY));
        addEventListener('scroll', onScroll);
        const ids = new Set<string>();
        const end = performance.now() + 1500;
        while (performance.now() < end) {
          const id = document
            .querySelector('.score__note-sounding')
            ?.closest<SVGElement>('.score__note')?.dataset.noteId;
          if (id) ids.add(id);
          maxScroll = Math.max(maxScroll, scrollY);
          await new Promise(requestAnimationFrame);
        }
        removeEventListener('scroll', onScroll);
        return {
          cueOnScreenAtStart: onScreen(before),
          notesCued: ids.size,
          maxScroll,
        };
      });
      expect(away.cueOnScreenAtStart, 'the cue was scrolled away').toBe(false);
      expect(away.notesCued, 'the cue kept advancing').toBeGreaterThan(1);
      expect(away.maxScroll, 'no fight after a manual scroll').toBe(0);

      await pressStop(page);
      await expect(soundingCues(page)).toHaveCount(0);
      testInfo.annotations.push({
        type: 'evidence',
        description: JSON.stringify({ next, toolbarHeight, away }),
      });
    });

  test('at 320×600 the pinned controls: a note beside them keeps the full height, a note under their columns is lifted clear and stays the pointer target', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await page.goto('/');
    await expect(playbackGroup(page)).toBeVisible();
    await loadExample(page, 'Dies Irae');
    const start = lastNoteOfSystem(page, 6);
    await placeNearBottom(start);
    await frames(page);
    await start.locator('.score__note-hit-target').click();
    await expect(start).toHaveAttribute('aria-pressed', 'true');
    await recordFollow(page);
    await pressPlay(page);
    await expect(page.locator('.editor-playback--pinned')).toHaveCount(1);

    const onNext = (s: FollowSample) => s.system === '7' && s.pinned !== null;
    const under = (s: FollowSample) =>
      !!s.pinned && s.right > s.pinned.left && s.left < s.pinned.right;
    await sampleWhere(
      page,
      (s) => onNext(s) && under(s),
      'the cue reached a note under the pinned controls',
    );
    const samples = (await followSamples(page)).filter(onNext);
    const firstUnder = samples.findIndex(under);
    const beside = samples.slice(0, firstUnder).find((s) => !under(s));
    expect(beside, 'a note beside the controls before one under').toBeDefined();
    if (!beside) return;
    expect(
      inUsableView(beside) && beside.bottom > (beside.pinned?.top ?? 0),
      `beside the pinned controls, the full height: ${JSON.stringify(beside)}`,
    ).toBe(true);
    for (const sample of samples.filter(under))
      expect(
        inUsableView(sample) &&
          sample.topmost &&
          sample.bottom <= (sample.pinned?.top ?? -1),
        `under the pinned controls, revealed above them: ${JSON.stringify(sample)}`,
      ).toBe(true);
    await pressStop(page);
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ beside, under: samples[firstUnder] }),
    });
  });
});

test.describe('follow in a sideways-scrolling score at 320px', () => {
  // One syllable wider than a system makes every system scroll sideways.
  const seedWide = (page: Page) =>
    seed(page, {
      title: 'Wide',
      neumes: ['w0', 'w1', 'w2', 'w3'].map((id, i) => punctum(id, 2 + (i % 3))),
      syllables: [
        { id: 'sw0', text: 'A', startsAtNeumeId: 'w0', boundaryBefore: 'word' },
        {
          id: 'sw1',
          text: 'Constantinopolitanorumquesuperextraordinariissimaequeprotoplasmaticorum',
          startsAtNeumeId: 'w1',
          boundaryBefore: 'word',
        },
        {
          id: 'sw2',
          text: 'men',
          startsAtNeumeId: 'w2',
          boundaryBefore: 'word',
        },
        {
          id: 'sw3',
          text: 'et',
          startsAtNeumeId: 'w3',
          boundaryBefore: 'word',
        },
      ],
    });
  const scoreViewport = (page: Page) => page.locator('.score-viewport');
  // Fixture setup: the score viewport in the middle of the window, scrolled
  // to its left edge.
  const scrollScoreLeft = (page: Page) =>
    scoreViewport(page).evaluate((viewport) => {
      viewport.scrollIntoView({ block: 'center' });
      viewport.scrollLeft = 0;
    });
  const w0 = (page: Page) => note(page, 'w0-n');
  /** w0 relative to the score viewport's right edge. */
  const rightClearance = (page: Page) =>
    w0(page).evaluate((element) => {
      const viewport = element.closest('.score-viewport');
      if (!viewport) throw Error('No score viewport');
      const r = element.getBoundingClientRect();
      const v = viewport.getBoundingClientRect();
      return {
        inside: r.left >= v.left && r.right <= v.right,
        gap: +(v.right - r.right).toFixed(1),
        scrollLeft: Math.round(viewport.scrollLeft),
      };
    });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await seedWide(page);
    await scrollScoreLeft(page);
    const wide = await w0(page).evaluate((element) => {
      const viewport = element.closest('.score-viewport');
      if (!viewport) throw Error('No score viewport');
      return {
        overflow: viewport.scrollWidth > viewport.clientWidth,
        offRight:
          element.getBoundingClientRect().left >=
          viewport.getBoundingClientRect().right,
      };
    });
    expect(wide, 'the score scrolls sideways').toEqual({
      overflow: true,
      offRight: true,
    });
  });

  test('Play reveals the first sounding note, off to the right, inside the score viewport without page overflow or moving focus', async ({
    page,
  }) => {
    await recordFollow(page);
    await pressPlay(page);
    const first = await sampleWhere(
      page,
      (s) => s.id === 'w0-n',
      'the cue on the first note',
    );
    expect({
      scrolled: first.viewport.scrollLeft > 0,
      inside:
        first.left >= first.viewport.left &&
        first.right <= first.viewport.right,
      pageContained: first.pageContained,
    }).toEqual({ scrolled: true, inside: true, pageContained: true });
    await expect(toggle(page)).toBeFocused();
    await expectPlaybackStatus(page, 'idle');
    await expect(soundingCues(page)).toHaveCount(0);
  });

  test('under 150% CSS zoom, keyboard focus reveal and follow reveal both leave the note 8 ± 2 px inside the right edge', async ({
    page,
  }, testInfo) => {
    await setZoom(page, '1.5');
    await scrollScoreLeft(page);
    // Keyboard: Enter selects w0; with w0 scrolled out of view again,
    // ArrowUp transposes it and the app restores focus with a reveal.
    // (Programmatic focus without scrolling stands in for Tab browsing to
    // the note, which would reveal it first.)
    await w0(page).evaluate((element) =>
      (element as SVGElement).focus({ preventScroll: true }),
    );
    await page.keyboard.press('Enter');
    await expect(w0(page)).toHaveAttribute('aria-pressed', 'true');
    await scoreViewport(page).evaluate((viewport) => {
      viewport.scrollLeft = 0;
    });
    await expect
      .poll(async () => (await rightClearance(page)).inside)
      .toBe(false);
    const before = await cachedText(page);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => cachedText(page)).not.toBe(before);
    await expect(w0(page)).toBeFocused();
    await frames(page);
    const keyboard = await rightClearance(page);
    expect(keyboard.inside, JSON.stringify(keyboard)).toBe(true);
    expect(
      Math.abs(keyboard.gap - 8),
      `minimal keyboard reveal: ${JSON.stringify(keyboard)}`,
    ).toBeLessThanOrEqual(2);
    await undo(page).click();
    await expect
      .poll(() => savedDocument(page))
      .toEqual(JSON.parse(before ?? 'null').document);

    // Follow: from the left edge, Play reveals the first note.
    await scoreViewport(page).evaluate((viewport) => {
      viewport.scrollLeft = 0;
    });
    await recordFollow(page);
    await pressPlay(page);
    const first = await sampleWhere(
      page,
      (s) => s.id === 'w0-n',
      'the cue on the first note',
    );
    const follow = {
      inside:
        first.left >= first.viewport.left &&
        first.right <= first.viewport.right,
      gap: +(first.viewport.right - first.right).toFixed(1),
      scrollLeft: Math.round(first.viewport.scrollLeft),
    };
    expect(follow.inside, JSON.stringify(follow)).toBe(true);
    expect(
      Math.abs(follow.gap - 8),
      `minimal follow reveal: ${JSON.stringify(follow)}`,
    ).toBeLessThanOrEqual(2);
    await pressStop(page);
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ keyboard, follow }),
    });
  });
});

test.describe('playback options dismissal', () => {
  // Four Punctums with a flat on bb, an F clef change on line 3 before dd
  // (so ArrowUp drafts a legal move to line 4), and syllables on da and dc.
  const seedDismiss = (page: Page) =>
    seed(page, {
      title: 'Dismiss',
      neumes: [
        punctum('da', 2),
        punctum('bb', 5),
        punctum('dc', 3),
        punctum('dd', 2),
      ],
      accidentals: [{ id: 'fl', kind: 'flat', ownerNoteId: 'bb-n' }],
      clefChanges: [
        {
          id: 'zc',
          clef: { type: 'f', staffLine: 3 },
          beforeNeumeId: 'dd',
          beforeDivisionId: null,
        },
      ],
      syllables: [
        { id: 's1', text: 'Ky', startsAtNeumeId: 'da', boundaryBefore: 'word' },
        { id: 's2', text: 'ri', startsAtNeumeId: 'dc', boundaryBefore: 'word' },
      ],
    });

  async function openOptions(page: Page) {
    await optionsButton(page).click();
    await expect(optionsPanel(page)).toBeVisible();
    await expect(optionsButton(page)).toHaveAttribute('aria-expanded', 'true');
  }
  const focusInOptions = (page: Page) =>
    page.evaluate(
      () => !!document.activeElement?.closest('.editor-playback__options'),
    );

  let before: string | null = null;
  test.beforeEach(async ({ page }) => {
    await seedDismiss(page);
    before = await cachedText(page);
  });
  test.afterEach(async ({ page }) => {
    expect(await savedDocument(page), 'the score is unchanged').toEqual(
      JSON.parse(before ?? 'null').document,
    );
  });

  test('a score click closes the options without selecting, also with a placement tool armed, where nothing is placed', async ({
    page,
  }) => {
    await clickNote(page, 'dc-n');
    await openOptions(page);
    // A neighbouring note whose centre is its own (the note properties
    // panel may cover others).
    let other: string | null = null;
    for (const id of ['da-n', 'bb-n', 'dd-n']) {
      const target = note(page, id).locator('.score__note-hit-target');
      const own = await target.evaluate((element, noteId) => {
        const r = element.getBoundingClientRect();
        return (
          document
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            ?.closest<HTMLElement>('[data-note-id]')?.dataset.noteId === noteId
        );
      }, id);
      if (own) {
        other = id;
        break;
      }
    }
    expect(other, 'a clickable neighbouring note').not.toBeNull();
    if (!other) return;
    await note(page, other).locator('.score__note-hit-target').click();
    await expect(optionsPanel(page)).toBeHidden();
    await expect(note(page, 'dc-n'), 'selection kept').toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(note(page, other), 'no new selection').toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(optionsButton(page), 'focus returns').toBeFocused();

    // Punctum placement armed: a press on an empty staff point would place
    // a note; with the options open it only closes them.
    await primary(page, 'Punctum').click();
    await expect(primary(page, 'Punctum')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await openOptions(page);
    const staff = await page
      .locator('svg.score .score__staff-line')
      .first()
      .evaluate((line) => {
        const r = line.getBoundingClientRect();
        return { x: r.right - 30, y: r.top };
      });
    await page.mouse.click(staff.x, staff.y);
    await expect(optionsPanel(page)).toBeHidden();
    await expect(primary(page, 'Punctum'), 'tool still armed').toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await frames(page);
    expect(await cachedText(page), 'nothing placed').toBe(before);
    // Control: the same press without the options places a note.
    await page.mouse.click(staff.x, staff.y);
    await expect.poll(() => cachedText(page)).not.toBe(before);
    await undo(page).click();
    await expect
      .poll(() => savedDocument(page))
      .toEqual(JSON.parse(before ?? 'null').document);
  });

  test('Tab and Shift+Tab departure close the options; plain Escape closes them and keeps the selection', async ({
    page,
  }) => {
    await clickNote(page, 'dc-n');
    await openOptions(page);
    for (let i = 0; i < 4 && (await focusInOptions(page)); i++)
      await page.keyboard.press('Tab');
    expect(await focusInOptions(page), 'Tab left the options').toBe(false);
    await expect(optionsPanel(page)).toBeHidden();

    await openOptions(page);
    await expect(optionsButton(page)).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await focusInOptions(page), 'Shift+Tab left the options').toBe(
      false,
    );
    await expect(optionsPanel(page)).toBeHidden();

    await openOptions(page);
    await page.keyboard.press('Escape');
    await expect(optionsPanel(page)).toBeHidden();
    await expect(optionsButton(page)).toBeFocused();
    await expect(
      note(page, 'dc-n'),
      'Escape keeps the selection',
    ).toHaveAttribute('aria-pressed', 'true');
  });

  // Each pending interaction is established through its own controls and
  // recognised by the UI it shows; the first Escape closes only the options
  // and the editor's next Escape cancels the interaction.
  const pendingCases: {
    name: string;
    start: (page: Page) => Promise<void>;
    pending: (page: Page) => Locator;
    /** Where the reader resumes before the editor's own Escape. */
    resume?: (page: Page) => Promise<void>;
  }[] = [
    {
      name: 'a clef draft',
      start: async (page) => {
        const clef = authoredClef(page, 'zc');
        await clickClef(clef);
        await expect(clef).toHaveAttribute('aria-pressed', 'true');
        await expect(clef).toBeFocused();
        await page.keyboard.press('ArrowUp');
        await expect(clef).toHaveAccessibleName(/draft staff line 4/);
        await expect(draftPreview(page)).toHaveCount(1);
      },
      pending: (page) => editClefGroup(page),
      // The draft belongs to the focused clef; the options returned focus to
      // their button, so the reader goes back to the clef.
      resume: (page) => authoredClef(page, 'zc').focus(),
    },
    {
      name: 'a pending accidental placement',
      start: async (page) => {
        const glyph = page.locator('[data-accidental-id="fl"]');
        await revealCentered(glyph);
        await glyph.focus();
        await page.keyboard.press('Enter');
        await expect(glyph).toHaveAttribute('aria-pressed', 'true');
        await page
          .getByRole('group', { name: 'Selected accidental properties' })
          .getByRole('button', { name: 'Place above earlier note' })
          .click();
      },
      pending: (page) =>
        page.getByRole('group', { name: 'Choose accidental placement' }),
    },
    {
      name: 'a lyric move',
      start: async (page) => {
        await clickLyric(page, 's2');
        await panelButton(page, /^Move syllable:/).click();
      },
      pending: (page) => page.getByRole('region', { name: 'Move syllable' }),
    },
  ];
  for (const { name, start, pending, resume } of pendingCases)
    test(`during ${name}, the first Escape closes only the options and the next cancels it`, async ({
      page,
    }) => {
      await start(page);
      await expect(pending(page), `${name} is pending`).toBeVisible();
      await openOptions(page);
      await expect(pending(page), 'survives opening the options').toBeVisible();
      await page.keyboard.press('Escape');
      await expect(optionsPanel(page)).toBeHidden();
      await frames(page);
      await expect(pending(page), 'still pending').toBeVisible();
      if (resume) await resume(page);
      await page.keyboard.press('Escape');
      await expect(pending(page), 'the editor Escape cancels it').toBeHidden();
    });
});
