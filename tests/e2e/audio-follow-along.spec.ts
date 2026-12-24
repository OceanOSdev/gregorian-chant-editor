import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';
import {
  audioLog,
  cueControls,
  cueFrameTiming,
  cueLeadTolerance,
  cueIds,
  cueRecording,
  cueStates,
  envelopeNotes,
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
  recordingIssues,
  soundingCues,
  maxFramesLate,
  type CueState,
  type CueTimingOptions,
  type OscillatorRecord,
  type TimedTransition,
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
import { comparableDocument } from './helpers/saved-figures.ts';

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
      // Its records carry kinds: a v10 file (CN-5B-8: `current` is v11).
      version: 10,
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
// the writer's format (v11 since CN-5B-8, whose records store no kind), so
// the restored score is compared parsed and figure-shaped.
const savedDocument = async (page: Page) =>
  comparableDocument(await cached(page));

/** The synth's silence before each note's end (`articulationGapSeconds`
 * in web-audio-synth.ts), so repeated pitches are heard separately. */
const articulationGap = 0.04;

/**
 * The scheduled cue states of `played` (a tail of `ids`) for the latest
 * oscillator. Starts are the frequency events the app scheduled; each
 * note's cue ends at its performance end (start + expected length), which
 * the follow loop uses. Separately, the gain envelope the app actually
 * scheduled must match: one envelope per note, starting with the note and
 * reaching 0 the articulation gap before its performance end.
 */
async function scheduledStates(page: Page, played: string[], speed = 1) {
  const log = await audioLog(page);
  const index = log.oscillators.length - 1;
  const starts = log.oscillators[index].times;
  const ends = starts.map(
    (start, i) => start + (lengths[ids.indexOf(played[i])] * baseNote) / speed,
  );
  const envelope = envelopeNotes(log.gains, index);
  expect(envelope.notes, 'one envelope per scheduled note').toHaveLength(
    starts.length,
  );
  envelope.notes.forEach((note, i) => {
    expect(note.events.map((e) => [e.kind, e.value === 0])).toEqual([
      ['set', true],
      ['ramp', false],
      ['set', false],
      ['ramp', true],
    ]);
    expect(
      note.start,
      `${played[i]}: envelope starts with the note`,
    ).toBeCloseTo(starts[i], 9);
    expect(
      note.end,
      `${played[i]}: envelope reaches 0 the articulation gap before its end`,
    ).toBeCloseTo(ends[i] - articulationGap, 9);
  });
  return {
    log,
    index,
    envelope,
    starts,
    ends,
    states: cueStates(played, starts, ends),
  };
}

/**
 * The cue kept to the audio clock, frame by frame (issue #156; the rules are
 * in helpers/audio.ts and the verification record): no change before its
 * boundary, none later than one frame after the first frame that reached
 * it, not systematically late, nothing missing or persisting, at most one
 * state excused and never an essential one. Every deterministic negative
 * control built from this run's own log must be rejected for its intended
 * reason; the +50 ms shifted copy may instead be non-discriminating when
 * frame opportunities were too sparse. Evidence and coverage are attached
 * before anything is asserted.
 */
async function expectCueOnAudioClock(
  page: Page,
  testInfo: TestInfo,
  session: string,
  states: CueState[],
  options: CueTimingOptions & {
    /** An interrupted session's last required state (it is stopped once
     * this state is observed, so later states are not required). */
    through?: string;
  } = {},
) {
  // The transitions this test requires in every execution (the coverage
  // gate's identities): all of them after a natural end, or through the
  // state an interrupted session waits for.
  const keys = states.map((state) => state.key);
  if (options.interrupted && !options.through)
    throw Error('an interrupted session must name its last required state');
  const required = options.through
    ? keys.slice(0, keys.indexOf(options.through) + 1)
    : keys;
  if (options.through && !keys.includes(options.through))
    throw Error(`${options.through} is not a scheduled state`);
  const recording = await cueRecording(page);
  const timing = cueFrameTiming(recording, states, options);
  const controls = cueControls(recording, states, options);
  testInfo.annotations.push(
    {
      type: 'cue-coverage',
      description: JSON.stringify({
        session,
        required,
        observed: timing.transitions.map((tr) => tr.key),
        excused: timing.excused,
      }),
    },
    {
      type: 'cue-timing',
      description: JSON.stringify({
        session,
        problems: timing.problems,
        transitions: timing.transitions.map(
          ({ key, lagMs, offset, frame, firstFrame }) => ({
            key,
            lagMs: +lagMs.toFixed(1),
            offset,
            frame,
            firstFrame,
          }),
        ),
        lateCount: timing.lateCount,
        systematic: timing.systematic,
        maxFrameGapMs: +timing.maxFrameGapMs.toFixed(1),
        ordering: timing.ordering,
        naturalEnd: timing.naturalEnd && {
          ...timing.naturalEnd,
          earlierSessionEndings: recording.endings.filter(
            (e) => e.seq < recording.startSeq,
          ).length,
        },
        controls: controls.map(
          ({ name, status, expected, kinds, offsets, exercised }) => ({
            name,
            status,
            expected,
            kinds,
            offsets,
            exercised,
          }),
        ),
      }),
    },
  );
  expect(recordingIssues(recording), 'recording integrity').toEqual([]);
  expect(timing.problems, `cue timing (${session})`).toEqual([]);
  for (const control of controls) {
    expect(control.integrity, `${control.name}: consistent log`).toEqual([]);
    if (control.name === 'shifted +50 ms')
      expect(['rejected', 'non-discriminating']).toContain(control.status);
    else if (control.expected === 'accepted') {
      expect(
        control.status,
        `${control.name} (found ${control.kinds.join(', ') || 'nothing'})`,
      ).toBe('accepted');
      expect(control.exercised, `${control.name}: exception used`).toBe(true);
    } else
      expect(
        control.status,
        `${control.name}: rejected for ${control.intended.join('/')} (found ${control.kinds.join(', ') || 'nothing'})`,
      ).toBe('rejected');
  }
  return { recording, timing, controls };
}

/** The clock reading of the app's first sample after the frames in which
 * `tr` may be committed: every acceptable observation precedes it. */
function latestAcceptable(
  tr: TimedTransition,
  reads: { a: number; frame: number }[],
) {
  if (tr.firstFrame === null) return Infinity;
  const limit = tr.firstFrame + maxFramesLate;
  return reads.find((read) => read.frame > limit)?.a ?? Infinity;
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

/**
 * A deliberately interrupted, timed performance: the cue reached `through`
 * and cleared once when playback was stopped. Its order against the schedule
 * is checked by `expectCueOnAudioClock`, which allows one excused state.
 */
function expectInterruptedEnd(observed: (string | null)[], through: string) {
  expect(
    observed.at(-1),
    `ends cleared: ${JSON.stringify(observed)}`,
  ).toBeNull();
  expect(observed, `reached ${through}`).toContain(through);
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

    // Every note from p1 in order, clearing in each pause and at the end
    // (p1, null, m, b, null, c, null), on the audio clock frame by frame.
    // The first cue and both ends of the finalis silence are essential.
    const played = ids.slice(2);
    const scheduled = await scheduledStates(page, played);
    expect(scheduled.starts).toEqual(tail.times);
    expect(scheduled.states.map((state) => state.id)).toEqual(
      wholeSequence.slice(2),
    );
    const { recording, timing } = await expectCueOnAudioClock(
      page,
      testInfo,
      'from p1',
      scheduled.states,
      {
        essential: ['enter p1', 'clear after b-n', 'enter c-n'],
        naturalEnd: { oscillator: scheduled.index },
      },
    );
    const events = recording.events;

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

    // The finalis pause. Musically (the interpretation's timeline), c
    // starts 1.2 s (three base notes) after b's end. On the gain events the
    // app actually scheduled, b's envelope reaches 0 the articulation gap
    // (40 ms, by design) before b's musical end, and nothing is scheduled
    // on either gain until c's onset: 1.24 s of scheduled envelope silence.
    // (This is the schedule, not a measurement of the audio output.)
    const b = played.indexOf('b-n');
    const [bEnvelope, cEnvelope] = scheduled.envelope.notes.slice(b, b + 2);
    const scheduledPause = scheduled.starts[b + 1] - scheduled.ends[b];
    expect(scheduledPause, 'musical finalis pause').toBeCloseTo(
      3 * baseNote,
      9,
    );
    expect(bEnvelope.events.at(-1)).toMatchObject({ kind: 'ramp', value: 0 });
    expect(bEnvelope.end).toBeCloseTo(scheduled.ends[b] - articulationGap, 9);
    expect(cEnvelope.events[0]).toMatchObject({ kind: 'set', value: 0 });
    const scheduledSilence = cEnvelope.start - bEnvelope.end;
    expect(scheduledSilence, 'scheduled envelope silence').toBeCloseTo(
      3 * baseNote + articulationGap,
      9,
    );
    const between = (time: number) =>
      time > bEnvelope.end + 1e-9 && time < cEnvelope.start - 1e-9;
    expect(
      scheduled.log.gains
        .filter((gain) => gain.oscillator === scheduled.index)
        .flatMap((gain) => gain.events)
        .filter((event) => between(event.time)),
      'silent until c: no gain event inside the pause',
    ).toEqual([]);
    // The cue: it cleared and returned at frame-acceptable times (both are
    // timed transitions above), so the observed silence lies between the
    // earliest and latest acceptable observations of its two ends.
    const clear = timing.transitions.find((tr) => tr.key === 'clear after b-n');
    const back = timing.transitions.find((tr) => tr.key === 'enter c-n');
    if (!clear || !back) throw Error('finalis endpoints not observed');
    // The cue follows the musical timeline, not the earlier envelope
    // release: it clears at b's musical end (40 ms after the envelope
    // reached 0) and returns at c's onset, both under the strict rules.
    expect(clear.s, 'the cue clears at b’s musical end').toBeCloseTo(
      scheduled.ends[b],
      9,
    );
    expect(clear.s - bEnvelope.end).toBeCloseTo(articulationGap, 9);
    expect(
      clear.t,
      'not cleared at the envelope release',
    ).toBeGreaterThanOrEqual(scheduled.ends[b] - cueLeadTolerance);
    expect(back.s, 'the cue returns at c’s onset').toBeCloseTo(
      cEnvelope.start,
      9,
    );
    expect(back.t).toBeGreaterThanOrEqual(cEnvelope.start - cueLeadTolerance);
    const silence = back.t - clear.t;
    const silenceBounds = {
      min: back.s - latestAcceptable(clear, recording.reads),
      max: latestAcceptable(back, recording.reads) - clear.s,
    };
    expect(
      silence >= silenceBounds.min - 1e-6 &&
        silence <= silenceBounds.max + 1e-6,
      `finalis silence ${silence} within ${JSON.stringify(silenceBounds)}`,
    ).toBe(true);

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
      description: JSON.stringify({
        musicalPause: scheduledPause,
        scheduledEnvelopeSilence: scheduledSilence,
        observedCueSilence: silence,
        silenceBounds,
      }),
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

    const observed = await cueIds(page);
    expectInterruptedEnd(observed, 'm-n');
    const scheduled = await scheduledStates(page, ids);
    expect(scheduled.starts).toEqual(whole.times);
    await expectCueOnAudioClock(
      page,
      testInfo,
      'from beginning',
      scheduled.states,
      { interrupted: true, through: 'enter m-n' },
    );
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ observed }),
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

    const observed = await cueIds(page);
    expectInterruptedEnd(observed, 'b-n');
    const scheduled = await scheduledStates(page, ids, 0.5);
    expect(scheduled.starts).toEqual(slow.times);
    await expectCueOnAudioClock(
      page,
      testInfo,
      '0.5× from beginning',
      scheduled.states,
      { interrupted: true, through: 'enter b-n' },
    );
    await undo(page).click();
    await expect
      .poll(() => savedDocument(page))
      .toEqual(comparableDocument(JSON.parse(before ?? 'null')));
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ observed }),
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
 * Follow geometry recorded in the page for each cue change, synchronously
 * in the MutationObserver callback that sees the change. The follow reveal
 * for a cue runs synchronously when the store changes, before React commits
 * the cue, so the sample includes that cue's own reveal and nothing later
 * (issue #156: sampling one frame later could include the next cue's
 * reveal under load). Sampling every change in the page means no revealed
 * note is missed.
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
  /** The probe's frame number when the sample was taken. */
  frame: number;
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
      const note = document.querySelector<SVGElement>(
        `.score__note[data-note-id="${id}"]`,
      );
      const bar = document.querySelector<HTMLElement>('.editor-sticky-toolbar');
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
        frame:
          (window as unknown as { audioProbe?: { frame: number } }).audioProbe
            ?.frame ?? -1,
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

      // Static precondition, before Play: the next system starts below the
      // window, so following into it needs a reveal.
      const before = await page.evaluate(() => ({
        scrollY,
        innerHeight,
        nextSystemTop:
          document
            .querySelector('[data-system-index="3"] .score__note')
            ?.getBoundingClientRect().top ?? null,
      }));
      expect(
        before.nextSystemTop,
        "before Play, the next system's notes start below the window",
      ).toBeGreaterThan(before.innerHeight);

      await recordFollow(page);
      await recordCues(page);
      await pressPlay(page);
      // The start note's own cue, sampled as it was committed: its identity,
      // and the scroll position from before Play (the start note needed no
      // reveal, and no later reveal is included). Its cue establishes the
      // behaviour under test (following from a visible note into the next
      // system), so a start note that was never cued is not excused.
      const first = await sampleWhere(
        page,
        (s) => s.id === startId || s.system === '3',
        'the start note (or else the next system) was cued',
      );
      if (first.id !== startId)
        throw Error(
          `insufficient verification: the start note was never cued before the next system's note ${first.id} (frame ${first.frame}), so following from it was not exercised`,
        );
      expect(first.scrollY, 'no reveal before the start note').toBe(
        before.scrollY,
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
      .toEqual(comparableDocument(JSON.parse(before ?? 'null')));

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
      comparableDocument(JSON.parse(before ?? 'null')),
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
      .toEqual(comparableDocument(JSON.parse(before ?? 'null')));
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
