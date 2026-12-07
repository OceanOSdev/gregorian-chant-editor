import { expect, type Page } from '@playwright/test';
import { answerNextConfirm, cachedText } from './preview-document.ts';

// Observes the application's real Web Audio graph; it never replaces it. An
// init script, installed before the application's own scripts, subclasses
// the browser's AudioContext so every context the app creates is recorded,
// wraps each oscillator's start/stop/setValueAtTime to log what the app
// schedules on the real audio clock, and taps every signal the app connects
// to the AudioDestinationNode into an AnalyserNode. Audio still renders on
// the browser's own clock and reaches the destination unchanged.
//
// A peak above zero proves the browser rendered a signal at the destination.
// It cannot prove what a listener hears (Playwright's headless Chromium is
// started with --mute-audio, and neither browser enforces autoplay rules
// here; see docs/verification/audio-playback/README.md).

export interface OscillatorRecord {
  /**
   * The last `currentTime` value the page read from this context before it
   * created the oscillator, exactly as the getter returned it: the clock
   * read the app's scheduler adds its headroom to. Null if the page never
   * read the clock.
   */
  clockRead: number | null;
  /** Diagnostic: the probe's own clock reading at creation, which can be
   * later than `clockRead` (the audio clock runs on its own thread). */
  createdAt: number;
  start: number | null;
  stops: number[];
  frequencies: number[];
  /** Audio-clock times of the frequency events, in the same order. */
  times: number[];
  ended: boolean;
}

/** One scheduled change of a GainNode's gain, as the app requested it. */
export interface GainEvent {
  kind: 'set' | 'ramp' | 'cancel';
  value: number | null;
  time: number;
}

export interface GainRecord {
  /** Index in `oscillators` of the oscillator created just before this
   * gain (the app creates its envelope, then its output gain, right after
   * each performance's oscillator); -1 if none. */
  oscillator: number;
  events: GainEvent[];
}

export interface AudioLog {
  contexts: AudioContextState[];
  oscillators: OscillatorRecord[];
  gains: GainRecord[];
  /** In-page `error` and `unhandledrejection` events. */
  errors: string[];
}

/**
 * One animation frame, logged by the probe's own requestAnimationFrame
 * callback. That callback is requested by the init script, before any of
 * the app's, so in each frame it normally runs first: `a` is the latest
 * context's clock as the frame began. Whether it did run first is checked
 * per transition (`CueFrameTiming.ordering`), not assumed.
 */
export interface FrameRecord {
  /** Frame number, counted from the first frame of the page. */
  i: number;
  /** `performance.now()` when the probe's callback ran. */
  w: number;
  /** The latest context's `currentTime`, or null before any context. */
  a: number | null;
}

/**
 * An oscillator's `ended` event, as dispatched to the page. The probe's
 * listener is added when the oscillator is created, before the app can set
 * `onended`, so it runs before the app's handler.
 */
export interface EndedRecord {
  /** Index of the oscillator in `AudioLog.oscillators`. */
  oscillator: number;
  /** Position in the probe's sequence of ended events and cue
   * observations: orders them even where timestamps are equal. */
  seq: number;
  /** The frame number current when the event was dispatched. */
  frame: number;
  /** `performance.now()` at dispatch. */
  w: number;
  /** The context's `currentTime` at dispatch. */
  a: number;
  /** The oscillator's last scheduled stop time. */
  stop: number | null;
  /** The context's sample rate (one render quantum is 128 frames). */
  sampleRate: number;
}

/** One read of `currentTime` by the page (during playback, the follow
 * loop's sample of the audio clock: `PlaybackController.elapsedSeconds`). */
export interface ClockRead {
  a: number;
  /** The frame number current when the page read the clock. */
  frame: number;
  w: number;
}

interface AudioProbeWindow {
  audioProbe: {
    contexts: (AudioContext & { tap: AnalyserNode })[];
    oscillators: OscillatorRecord[];
    errors: string[];
    /** Reads a context's real clock without recording it as a page read. */
    now: (context: BaseAudioContext) => number;
    gains: GainRecord[];
    /** The current frame number (see `FrameRecord`). */
    frame: number;
    /** While true (from `recordCues`), every frame and every page read of
     * the clock is logged. */
    recording: boolean;
    frames: FrameRecord[];
    reads: ClockRead[];
    /** Every oscillator's `ended` event (see `EndedRecord`). */
    endings: EndedRecord[];
    /** The last sequence number handed out (see `EndedRecord.seq`). */
    seq: number;
  };
}

function installProbe() {
  // The browser's own currentTime getter. The probe reads the clock only
  // through it, so its reads never count as the page's.
  const clock = Object.getOwnPropertyDescriptor(
    BaseAudioContext.prototype,
    'currentTime',
  )?.get;
  const now = (context: BaseAudioContext): number =>
    clock ? (Reflect.apply(clock, context, []) as number) : Number.NaN;
  const probe: AudioProbeWindow['audioProbe'] = {
    contexts: [],
    oscillators: [],
    errors: [],
    now,
    gains: [],
    frame: 0,
    recording: false,
    frames: [],
    reads: [],
    endings: [],
    seq: 0,
  };
  (window as unknown as AudioProbeWindow).audioProbe = probe;
  // Frame log: requested here, before the app's scripts run.
  const tick = () => {
    probe.frame += 1;
    if (probe.recording) {
      const context = probe.contexts.at(-1);
      probe.frames.push({
        i: probe.frame,
        w: performance.now(),
        a: context ? now(context) : null,
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  addEventListener('error', (event) =>
    probe.errors.push(String(event.message)),
  );
  addEventListener('unhandledrejection', (event) =>
    probe.errors.push(String(event.reason)),
  );
  const Real = window.AudioContext;
  if (typeof Real !== 'function') return;
  class RecordedAudioContext extends Real {
    tap: AnalyserNode;
    /** The last currentTime value returned to the page. */
    pageClockRead: number | null = null;
    constructor(options?: AudioContextOptions) {
      super(options);
      this.tap = this.createAnalyser();
      probe.contexts.push(this);
    }
    createOscillator(): OscillatorNode {
      const oscillator = super.createOscillator();
      const index = probe.oscillators.length;
      const record: OscillatorRecord = {
        clockRead: this.pageClockRead,
        createdAt: now(this),
        start: null,
        stops: [],
        frequencies: [],
        times: [],
        ended: false,
      };
      probe.oscillators.push(record);
      const start = oscillator.start.bind(oscillator);
      const stop = oscillator.stop.bind(oscillator);
      const frequency = oscillator.frequency;
      const set = frequency.setValueAtTime.bind(frequency);
      oscillator.start = (when?: number) => {
        record.start = when ?? 0;
        start(when);
      };
      oscillator.stop = (when?: number) => {
        record.stops.push(when ?? 0);
        stop(when);
      };
      frequency.setValueAtTime = (value: number, time: number) => {
        record.frequencies.push(value);
        record.times.push(time);
        return set(value, time);
      };
      oscillator.addEventListener('ended', () => {
        record.ended = true;
        probe.endings.push({
          oscillator: index,
          seq: ++probe.seq,
          frame: probe.frame,
          w: performance.now(),
          a: now(this),
          stop: record.stops.at(-1) ?? null,
          sampleRate: this.sampleRate,
        });
      });
      return oscillator;
    }
    createGain(): GainNode {
      const node = super.createGain();
      const record: GainRecord = {
        oscillator: probe.oscillators.length - 1,
        events: [],
      };
      probe.gains.push(record);
      const gain = node.gain;
      const set = gain.setValueAtTime.bind(gain);
      const ramp = gain.linearRampToValueAtTime.bind(gain);
      const cancel = gain.cancelScheduledValues.bind(gain);
      gain.setValueAtTime = (value: number, time: number) => {
        record.events.push({ kind: 'set', value, time });
        return set(value, time);
      };
      gain.linearRampToValueAtTime = (value: number, time: number) => {
        record.events.push({ kind: 'ramp', value, time });
        return ramp(value, time);
      };
      gain.cancelScheduledValues = (time: number) => {
        record.events.push({ kind: 'cancel', value: null, time });
        return cancel(time);
      };
      return node;
    }
  }
  // Every page read of currentTime returns the real getter's value,
  // unchanged, and is remembered so createOscillator can attribute it.
  Object.defineProperty(RecordedAudioContext.prototype, 'currentTime', {
    configurable: true,
    get(this: RecordedAudioContext) {
      const time = now(this);
      this.pageClockRead = time;
      if (probe.recording)
        probe.reads.push({ a: time, frame: probe.frame, w: performance.now() });
      return time;
    },
  });
  window.AudioContext = RecordedAudioContext;
  // Whatever the app connects to the destination is also fed to the tap.
  const connect = AudioNode.prototype.connect;
  function tappedConnect(this: AudioNode, ...args: unknown[]): unknown {
    const result: unknown = Reflect.apply(connect, this, args);
    const tap = (this.context as Partial<RecordedAudioContext>).tap;
    if (args[0] instanceof AudioDestinationNode && tap)
      Reflect.apply(connect, this, [tap]);
    return result;
  }
  AudioNode.prototype.connect = tappedConnect as AudioNode['connect'];
}

/**
 * Installs the probe for every later navigation of this page and collects
 * uncaught page errors on the Playwright side as well.
 */
export async function instrumentAudio(page: Page): Promise<string[]> {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.addInitScript(installProbe);
  return pageErrors;
}

// Reading the probe is the only view of the scheduled audio graph; the page
// offers no user-facing one.
export const audioLog = (page: Page): Promise<AudioLog> =>
  page.evaluate(() => {
    const probe = (window as unknown as AudioProbeWindow).audioProbe;
    return {
      contexts: probe.contexts.map((context) => context.state),
      oscillators: structuredClone(probe.oscillators),
      gains: structuredClone(probe.gains),
      errors: [...probe.errors],
    };
  });

/**
 * The highest absolute sample at the destination tap of the latest context,
 * read every 20 ms for `ms` milliseconds of wall time. A window of zero
 * milliseconds reads the tap once (its last fftSize samples).
 */
export const outputPeak = (page: Page, ms = 0): Promise<number> =>
  page.evaluate(async (duration) => {
    const tap = (window as unknown as AudioProbeWindow).audioProbe.contexts.at(
      -1,
    )?.tap;
    if (!tap) return 0;
    const data = new Float32Array(tap.fftSize);
    let peak = 0;
    const end = performance.now() + duration;
    do {
      tap.getFloatTimeDomainData(data);
      for (const value of data) peak = Math.max(peak, Math.abs(value));
      if (performance.now() >= end) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    } while (performance.now() < end);
    return peak;
  }, ms);

/**
 * Advance of the latest context's audio clock and of wall time over `ms`,
 * both in seconds, so a test can show the audio clock is real time.
 */
export const clockAdvance = (page: Page, ms: number) =>
  page.evaluate(async (duration) => {
    const probe = (window as unknown as AudioProbeWindow).audioProbe;
    const context = probe.contexts.at(-1);
    if (!context) throw Error('No audio context');
    const audio = probe.now(context);
    const wall = performance.now();
    await new Promise((resolve) => setTimeout(resolve, duration));
    return {
      audio: probe.now(context) - audio,
      wall: (performance.now() - wall) / 1000,
    };
  }, ms);

export const playbackGroup = (page: Page) =>
  page.getByRole('group', { name: 'Playback', exact: true });
export const playbackToggle = (page: Page) =>
  playbackGroup(page).locator('.editor-playback__toggle');
export const playbackStatus = (page: Page) =>
  playbackGroup(page).getByRole('status');

export async function expectPlaybackStatus(
  page: Page,
  status: 'idle' | 'starting' | 'playing' | 'failed',
): Promise<void> {
  await expect(playbackGroup(page)).toHaveAttribute(
    'data-playback-status',
    status,
  );
}

/** Waits until the latest oscillator has ended and the tap reads silence. */
export async function expectSilenced(page: Page): Promise<void> {
  await expect
    .poll(async () => (await audioLog(page)).oscillators.every((o) => o.ended))
    .toBe(true);
  await expect.poll(() => outputPeak(page)).toBe(0);
}

// The real Load example control, answering its native confirmation when the
// page asks for one.
export async function loadExample(page: Page, name: string): Promise<void> {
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
export async function pressPlay(page: Page): Promise<void> {
  await expect(playbackToggle(page)).toHaveAccessibleName('Play');
  await playbackToggle(page).click();
  await expectPlaybackStatus(page, 'playing');
  await expect(playbackToggle(page)).toHaveAccessibleName('Stop');
}
export async function pressStop(page: Page): Promise<void> {
  await expect(playbackToggle(page)).toHaveAccessibleName('Stop');
  await playbackToggle(page).click();
  await expectPlaybackStatus(page, 'idle');
  await expect(playbackToggle(page)).toHaveAccessibleName('Play');
}

/**
 * One change of the sounding-note cue, observed in the page as it happened:
 * the latest context's `currentTime` (the clock the app schedules on), the
 * frame it happened in, the app's clock sample that produced it, the note
 * now carrying the cue (null when it cleared) and, for that note, what a
 * reader and the pointer can reach at that instant.
 */
export interface CueEvent {
  /** Audio-clock time of the change; null before any context exists. */
  t: number | null;
  id: string | null;
  /** The frame number current when the change was observed. */
  frame: number;
  /** `performance.now()` when the change was observed. */
  w: number;
  /** Position in the probe's sequence (see `EndedRecord.seq`). */
  seq: number;
  /** The page's latest clock read before the change was observed: during
   * playback, the follow loop's sample that published it. */
  read: ClockRead | null;
  note: {
    /** aria-pressed of the sounding note. */
    pressed: string | null;
    selectionOutline: boolean;
    /** The cue's wrapper: aria-hidden, no role, no pointer events. */
    cueHidden: boolean;
    cueRole: string | null;
    cuePointerEvents: string;
    /** The topmost element at the cue's centre is not the cue. */
    cueHit: boolean;
  } | null;
}

interface CueWindow {
  cueRecorder?: {
    events: CueEvent[];
    observer: MutationObserver;
    startSeq: number;
  };
}

/**
 * Installs a fresh cue recorder before playback begins, and starts the
 * probe's frame and clock-read logs. A MutationObserver on the whole
 * document runs as a microtask right after React commits a cue change, and
 * reads the same AudioContext clock the scheduler wrote to, so no
 * transition can fall between two polls from Node. Each change is logged
 * once; adding or removing the selection outline is not a cue change.
 */
export const recordCues = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const host = window as unknown as CueWindow & AudioProbeWindow;
    host.cueRecorder?.observer.disconnect();
    const probe = host.audioProbe;
    probe.frames = [];
    probe.reads = [];
    probe.recording = true;
    const startSeq = ++probe.seq;
    const events: CueEvent[] = [];
    let last: string | null = null;
    const observer = new MutationObserver(() => {
      const cue = document.querySelector('.score__note-sounding');
      const note = cue?.closest<SVGElement>('.score__note') ?? null;
      const id = note?.dataset.noteId ?? null;
      if (id === last) return;
      last = id;
      const context = probe.contexts.at(-1);
      const t = context ? probe.now(context) : null;
      const read = probe.reads.at(-1) ?? null;
      let detail: CueEvent['note'] = null;
      const wrapper = cue?.parentElement;
      if (cue && note && wrapper) {
        const r = cue.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.x + r.width / 2,
          r.y + r.height / 2,
        );
        detail = {
          pressed: note.getAttribute('aria-pressed'),
          selectionOutline: !!note.querySelector('.score__note-selection'),
          cueHidden: wrapper.getAttribute('aria-hidden') === 'true',
          cueRole: wrapper.getAttribute('role'),
          cuePointerEvents: getComputedStyle(wrapper).pointerEvents,
          cueHit: !!hit && !hit.closest('.score__note-sounding'),
        };
      }
      events.push({
        t,
        id,
        frame: probe.frame,
        w: performance.now(),
        seq: ++probe.seq,
        read: read ? { ...read } : null,
        note: detail,
      });
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
    });
    host.cueRecorder = { events, observer, startSeq };
  });

/** The cue changes recorded so far (the recorder keeps running). */
export const cueEvents = (page: Page): Promise<CueEvent[]> =>
  page.evaluate(() =>
    structuredClone((window as unknown as CueWindow).cueRecorder?.events ?? []),
  );

/** Everything recorded since `recordCues`: cue changes, frames, the
 * page's clock reads, and the oscillators' ended events (all of them, with
 * the sequence number at which recording started). */
export interface CueRecording {
  events: CueEvent[];
  frames: FrameRecord[];
  reads: ClockRead[];
  endings: EndedRecord[];
  startSeq: number;
}

export const cueRecording = (page: Page): Promise<CueRecording> =>
  page.evaluate(() => {
    const host = window as unknown as CueWindow & AudioProbeWindow;
    return structuredClone({
      events: host.cueRecorder?.events ?? [],
      frames: host.audioProbe.frames,
      reads: host.audioProbe.reads,
      endings: host.audioProbe.endings,
      startSeq: host.cueRecorder?.startSeq ?? Number.NaN,
    });
  });

/** The recorded cue sequence: note IDs, null where the cue cleared. */
export const cueIds = async (page: Page) =>
  (await cueEvents(page)).map((event) => event.id);

export const soundingCues = (page: Page) =>
  page.locator('.score__note-sounding');

/**
 * Each note's envelope on the gain the app created right after oscillator
 * `oscillator`: per note, the scheduled events `set 0` at its start, a ramp
 * up, `set` at the hold level and a ramp back to 0 at its end. Returns the
 * groups as scheduled, so a test can compare each note's actual scheduled
 * start and end (not ones derived from expected lengths).
 */
export function envelopeNotes(gains: GainRecord[], oscillator: number) {
  const envelope = gains.find((gain) => gain.oscillator === oscillator);
  const events = envelope?.events ?? [];
  const notes: { start: number; end: number; events: GainEvent[] }[] = [];
  for (let i = 0; i + 4 <= events.length; i += 4) {
    const group = events.slice(i, i + 4);
    notes.push({ start: group[0].time, end: group[3].time, events: group });
  }
  return { events, notes };
}

// Frame-relative cue timing (issue #156). See
// docs/verification/audio-playback/README.md#frame-relative-cue-timing-issue-156.

/** A state the cue passes through: a note sounding, or a clearing (a pause
 * or the end), over [start, end) on the audio clock. */
export interface CueState {
  id: string | null;
  /** Identity within one playback session: `enter <id>` or
   * `clear after <id>` (with `#n` for a repeated note). */
  key: string;
  start: number;
  end: number;
}

/** The app's tolerance for floating-point seams (`activeNoteAt`). */
const seam = 1e-9;
/** Float rounding allowed between the scheduled boundary and the observed
 * clock (no lead is allowed beyond it). */
export const cueLeadTolerance = 1e-6;
/** A change may be committed at most this many frames after the first frame
 * in which the clock reached its boundary (React's commit latency). */
export const maxFramesLate = 1;
/** Fewest timed transitions for the systematic-lateness rule. */
export const minSystematicPopulation = 4;
/** At most this many states may be excused per execution. */
export const maxExcused = 1;
/** Web Audio renders in quanta of 128 sample frames. */
export const renderQuantumFrames = 128;

/** Options for `cueFrameTiming` and `cueControls`. */
export interface CueTimingOptions {
  /** The session ended by Stop or an edit: its final change is excluded. */
  interrupted?: boolean;
  /** State keys that may never be excused. */
  essential?: string[];
  /** The session ended naturally: the final clearing may be caused by the
   * session oscillator's `ended` event (see `cueFrameTiming`). */
  naturalEnd?: { oscillator: number };
}

/** The scheduled states of `played`, with a clearing wherever the next note
 * starts after this one ends, and at the end. */
export function cueStates(
  played: string[],
  starts: number[],
  ends: number[],
): CueState[] {
  const states: CueState[] = [];
  const seen = new Map<string, number>();
  played.forEach((id, i) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    const suffix = n > 1 ? `#${n}` : '';
    states.push({
      id,
      key: `enter ${id}${suffix}`,
      start: starts[i],
      end: ends[i],
    });
    const next = i + 1 < played.length ? starts[i + 1] : Infinity;
    if (next > ends[i] + seam)
      states.push({
        id: null,
        key: `clear after ${id}${suffix}`,
        start: ends[i],
        end: next,
      });
  });
  return states;
}

export type CueProblemKind =
  | 'premature'
  | 'late'
  | 'systematic'
  | 'missing'
  | 'persistent'
  | 'unexpected'
  | 'essential'
  | 'insufficient'
  | 'empty'
  | 'completion'
  | 'integrity';

export interface CueProblem {
  kind: CueProblemKind;
  message: string;
}

export interface TimedTransition {
  key: string;
  /** Index of the event in the recording. */
  event: number;
  /** The scheduled boundary (the state's start). */
  s: number;
  t: number;
  frame: number;
  /** f*: the first frame in which the probe's or the app's clock reading
   * reached the boundary; null if none was recorded. */
  firstFrame: number | null;
  /** frame − f*; null without f*. */
  offset: number | null;
  lagMs: number;
}

export interface ExcusedTransition {
  key: string;
  start: number;
  end: number;
  /** The app's clock samples either side of the state, in consecutive
   * frames: neither fell inside it. */
  before: ClockRead;
  after: ClockRead;
  gapMs: number;
}

export interface CueFrameTiming {
  problems: CueProblem[];
  transitions: TimedTransition[];
  excused: ExcusedTransition[];
  lateCount: number;
  systematic: 'evaluated' | 'too few transitions';
  maxFrameGapMs: number;
  /** Checks of the assumed ordering, per timed transition: the app's
   * sample was taken in the commit's frame; the probe's frame callback ran
   * before the app's sample; the observation read the clock after it. */
  ordering: {
    total: number;
    readInCommitFrame: number;
    probeBeforeRead: number;
    observedAfterRead: number;
  };
  /** With `naturalEnd`: the session oscillator's ended event and how the
   * final clearing relates to it. */
  naturalEnd?: NaturalEnd;
}

export interface NaturalEnd {
  ended: EndedRecord | null;
  /** One render quantum, in seconds (null without an ended event). */
  quantum: number | null;
  /** The final clearing's clock minus its boundary, in ms. */
  discrepancyMs: number | null;
  /** The ended event's clock minus the oscillator's stop time, in ms. */
  endedDiscrepancyMs: number | null;
  /** The final clearing was observed after the ended event (by sequence). */
  clearedAfterEnded: boolean | null;
  /** The final clearing was accepted only under the natural-end rule. */
  exceptionUsed: boolean;
  /** Frame of the final clearing minus the ended event's frame. */
  framesAfterEnded: number | null;
}

/** The session oscillator's ended event, dispatched after recording began. */
const sessionEnding = (recording: CueRecording, oscillator: number) =>
  recording.endings.find(
    (e) => e.oscillator === oscillator && e.seq > recording.startSeq,
  ) ?? null;

/**
 * Checks a recording against the scheduled states:
 *
 * - each observed change matches the next scheduled state in order;
 * - no change is observed before its boundary s (clock ≥ s − 1 µs);
 * - each change is committed no later than frame f* + 1;
 * - fewer than half of the timed changes are late by a frame or more
 *   (evaluated from 4 changes; with none, the run verified nothing);
 * - a state the app had a chance to show (one of its clock samples fell
 *   inside it) is never skipped: a skipped note is missing, a skipped
 *   clearing is a persistent cue;
 * - a state is excused only if the app sampled the clock in consecutive
 *   frames and neither sample fell inside it; essential states are never
 *   excused, and at most `maxExcused` are.
 *
 * `interrupted` excludes the final clearing (Stop or an edit) and anything
 * after it.
 *
 * `naturalEnd` (a session that played to its end; never with `interrupted`)
 * admits one exception, for the final clearing only. The app clears the cue
 * there from the session oscillator's `ended` event, and when that event is
 * dispatched the page's `currentTime` can still trail the oscillator's stop
 * by up to one render quantum. So the final clearing may be observed up to
 * `128 / sampleRate` s (plus the 1 µs rounding allowance) before its
 * boundary, if, and only if, it was observed after the `ended` event of the
 * session's own oscillator (by the probe's sequence numbers, not
 * timestamps). A final clearing observed after that event must also be
 * committed by the frame after the first frame that began after it
 * (`framesAfterEnded` ≤ 1 + `maxFramesLate`). The final clearing must be
 * observed, and the session's ended event recorded. All other rules,
 * including the frame-relative lateness bound, apply to it unchanged.
 */
export function cueFrameTiming(
  recording: CueRecording,
  states: CueState[],
  { interrupted = false, essential = [], naturalEnd }: CueTimingOptions = {},
): CueFrameTiming {
  const problems: CueProblem[] = [];
  const problem = (kind: CueProblemKind, message: string) =>
    problems.push({ kind, message });
  const finalKey = naturalEnd ? states.at(-1)?.key : undefined;
  if (naturalEnd && interrupted)
    problem(
      'integrity',
      'a session cannot both end naturally and be interrupted',
    );
  if (naturalEnd && states.at(-1)?.id !== null)
    problem('integrity', 'the final scheduled state is not a clearing');
  const ending = naturalEnd
    ? sessionEnding(recording, naturalEnd.oscillator)
    : null;
  const quantum = ending ? renderQuantumFrames / ending.sampleRate : null;
  if (naturalEnd && !ending)
    problem(
      'completion',
      `no ended event for the session's oscillator ${naturalEnd.oscillator} after recording began`,
    );
  let exceptionUsed = false;
  const { events } = recording;
  const stop = interrupted ? events.at(-1) : undefined;
  const timed = interrupted ? events.slice(0, -1) : events;
  // Stopping reads the clock too (to fade out); that read, recorded as the
  // interrupting change's sample, and anything after it are not the follow
  // loop's samples.
  const cutoff = stop === undefined ? Infinity : (stop.read?.w ?? stop.w);
  const before = (w: number) => w < cutoff;
  const reads = recording.reads.filter((read) => before(read.w));
  const frames = recording.frames.filter((frame) => before(frame.w));
  const inside = (state: CueState, a: number) =>
    a >= state.start - seam && a < state.end - seam;
  const transitions: TimedTransition[] = [];
  const excused: ExcusedTransition[] = [];
  const ordering = {
    total: 0,
    readInCommitFrame: 0,
    probeBeforeRead: 0,
    observedAfterRead: 0,
  };

  const skip = (state: CueState) => {
    const label = state.id === null ? 'persistent' : 'missing';
    if (reads.some((read) => inside(state, read.a))) {
      problem(
        label,
        state.id === null
          ? `persistent cue: no ${state.key}, though the app sampled the clock in it`
          : `missing cue: no ${state.key}, though the app sampled the clock in it`,
      );
      return;
    }
    const prior = reads.filter((read) => read.a < state.start - seam).at(-1);
    const next = reads.find((read) => read.a >= state.end - seam);
    if (!prior || !next || next.frame - prior.frame > 1) {
      problem(
        label,
        `${state.key} not observed, and the app did not sample the clock in every frame around it`,
      );
      return;
    }
    if (essential.includes(state.key)) {
      problem(
        'essential',
        `insufficient verification: essential ${state.key} had no frame opportunity (app samples ${prior.a.toFixed(4)} and ${next.a.toFixed(4)}, ${(next.w - prior.w).toFixed(0)} ms apart)`,
      );
      return;
    }
    excused.push({
      key: state.key,
      start: state.start,
      end: state.end,
      before: prior,
      after: next,
      gapMs: next.w - prior.w,
    });
  };

  const firstFrame = (s: number) => {
    const probe = frames.find((f) => f.a !== null && f.a >= s - seam)?.i;
    const app = reads.find((read) => read.a >= s - seam)?.frame;
    if (probe === undefined) return app ?? null;
    return app === undefined ? probe : Math.min(probe, app);
  };

  let j = 0;
  timed.forEach((event, index) => {
    let m = j;
    while (m < states.length && states[m].id !== event.id) m++;
    if (m === states.length) {
      problem(
        'unexpected',
        `unexpected cue ${String(event.id)} at event ${index}`,
      );
      return;
    }
    for (let x = j; x < m; x++) skip(states[x]);
    j = m + 1;
    const state = states[m];
    if (event.t === null) {
      problem('integrity', `no audio clock for ${state.key}`);
      return;
    }
    const early = event.t < state.start - cueLeadTolerance;
    const leadMs = ((state.start - event.t) * 1000).toFixed(2);
    if (early && state.key === finalKey) {
      const afterEnded = ending !== null && event.seq > ending.seq;
      const withinQuantum =
        quantum !== null && event.t >= state.start - quantum - cueLeadTolerance;
      if (afterEnded && withinQuantum) exceptionUsed = true;
      else
        problem(
          'premature',
          `${state.key} observed ${leadMs} ms before the natural end, ${
            !ending
              ? "with no ended event from the session's oscillator"
              : !afterEnded
                ? "before the session oscillator's ended event"
                : `more than one render quantum (${((quantum ?? 0) * 1000).toFixed(2)} ms) early`
          }`,
        );
    } else if (early)
      problem(
        'premature',
        `${state.key} observed ${leadMs} ms before its boundary`,
      );
    const fStar = firstFrame(state.start);
    const offset = fStar === null ? null : event.frame - fStar;
    if (offset !== null && offset > maxFramesLate)
      problem(
        'late',
        `${state.key} committed ${offset} frames after the first frame that reached its boundary`,
      );
    transitions.push({
      key: state.key,
      event: index,
      s: state.start,
      t: event.t,
      frame: event.frame,
      firstFrame: fStar,
      offset,
      lagMs: (event.t - state.start) * 1000,
    });
    if (event.read) {
      const { read } = event;
      ordering.total++;
      if (read.frame === event.frame) ordering.readInCommitFrame++;
      const probe = recording.frames.find((f) => f.i === read.frame);
      if (probe && probe.w <= read.w) ordering.probeBeforeRead++;
      if (event.t >= read.a) ordering.observedAfterRead++;
      else
        problem('integrity', `${state.key} observed before the app's sample`);
    }
  });
  for (let x = j; x < states.length; x++)
    if (reads.some((read) => inside(states[x], read.a))) skip(states[x]);

  let natural: NaturalEnd | undefined;
  if (naturalEnd) {
    const final = transitions.find((tr) => tr.key === finalKey);
    const finalEvent = final ? events[final.event] : undefined;
    if (!final)
      problem(
        'persistent',
        `persistent cue: ${String(finalKey)} never observed after natural completion`,
      );
    const clearedAfterEnded =
      finalEvent && ending ? finalEvent.seq > ending.seq : null;
    const framesAfterEnded =
      finalEvent && ending ? finalEvent.frame - ending.frame : null;
    if (
      clearedAfterEnded &&
      framesAfterEnded !== null &&
      framesAfterEnded > 1 + maxFramesLate
    )
      problem(
        'completion',
        `${String(finalKey)} committed ${framesAfterEnded} frames after the ended event (at most ${1 + maxFramesLate})`,
      );
    natural = {
      ended: ending,
      quantum,
      discrepancyMs: final ? (final.t - final.s) * 1000 : null,
      endedDiscrepancyMs:
        ending && ending.stop !== null ? (ending.a - ending.stop) * 1000 : null,
      clearedAfterEnded,
      exceptionUsed,
      framesAfterEnded,
    };
  }

  if (excused.length > maxExcused)
    problem(
      'insufficient',
      `insufficient frame opportunities: ${excused.length} states excused (${excused.map((e) => e.key).join(', ')})`,
    );
  const lateCount = transitions.filter((tr) => (tr.offset ?? 0) >= 1).length;
  let systematic: CueFrameTiming['systematic'] = 'evaluated';
  if (!transitions.length) problem('empty', 'no timed transitions');
  else if (transitions.length < minSystematicPopulation)
    systematic = 'too few transitions';
  else if (2 * lateCount >= transitions.length)
    problem(
      'systematic',
      `systematically late: ${lateCount} of ${transitions.length} changes committed a frame or more after f*`,
    );
  const window = timed.length
    ? frames.filter(
        (f) => f.w >= timed[0].w - 1000 && f.w <= (timed.at(-1)?.w ?? 0),
      )
    : [];
  let maxFrameGapMs = 0;
  for (let i = 1; i < window.length; i++)
    maxFrameGapMs = Math.max(maxFrameGapMs, window[i].w - window[i - 1].w);
  return {
    problems,
    transitions,
    excused,
    lateCount,
    systematic,
    maxFrameGapMs,
    ordering,
    naturalEnd: natural,
  };
}

/**
 * Integrity of a recording (real or fabricated for a control): frames and
 * events in order, each observation after the app's sample and in or after
 * its frame, and no repeated consecutive cue. Empty when consistent.
 */
export function recordingIssues(recording: CueRecording): string[] {
  const issues: string[] = [];
  const { frames, events } = recording;
  for (let i = 1; i < frames.length; i++) {
    const [a, b] = [frames[i - 1], frames[i]];
    if (b.i <= a.i || b.w < a.w) issues.push(`frame ${b.i} out of order`);
    if (a.a !== null && b.a !== null && b.a < a.a)
      issues.push(`frame ${b.i} clock went back`);
  }
  const sequenced = [
    ...events.map((e, i) => ({ label: `event ${i}`, seq: e.seq, w: e.w })),
    ...recording.endings.map((e) => ({
      label: `ended ${e.oscillator}`,
      seq: e.seq,
      w: e.w,
    })),
  ].sort((a, b) => a.seq - b.seq);
  for (let i = 1; i < sequenced.length; i++)
    if (
      sequenced[i].seq === sequenced[i - 1].seq ||
      sequenced[i].w < sequenced[i - 1].w
    )
      issues.push(`${sequenced[i].label} out of sequence`);
  events.forEach((event, i) => {
    const previous = events[i - 1];
    if (previous) {
      if (event.frame < previous.frame || event.w < previous.w)
        issues.push(`event ${i} out of order`);
      if (event.t !== null && previous.t !== null && event.t < previous.t)
        issues.push(`event ${i} clock went back`);
      if (event.id === previous.id) issues.push(`event ${i} repeats its cue`);
    }
    if (event.read) {
      if (event.t !== null && event.t < event.read.a)
        issues.push(`event ${i} observed before its sample`);
      if (event.frame < event.read.frame)
        issues.push(`event ${i} committed before its sample's frame`);
      if (event.w < event.read.w)
        issues.push(`event ${i} observed before its sample (wall time)`);
    }
  });
  return issues;
}

/**
 * A fabricated log renumbered so that, after recording began, sequence
 * order is wall-time order (ties keep their fabricated order): a control
 * that moves a change moves its place among the ended events with it.
 */
function resequenced(recording: CueRecording): CueRecording {
  const items: { w: number; seq: number }[] = [
    ...recording.events,
    ...recording.endings.filter((e) => e.seq > recording.startSeq),
  ].sort((a, b) => a.w - b.w || a.seq - b.seq);
  const seq = new Map<object, number>(
    items.map((item, i) => [item, recording.startSeq + 1 + i]),
  );
  const renumber = <T extends { seq: number }>(item: T): T => {
    const next = seq.get(item);
    return next === undefined ? item : { ...item, seq: next };
  };
  return {
    ...recording,
    events: recording.events.map(renumber),
    endings: recording.endings.map(renumber),
  };
}

export interface CueControl {
  name: string;
  intended: CueProblemKind[];
  /** What the checker must do with it: reject it for an intended kind, or
   * (a positive control) accept it with no problem at all. */
  expected: 'rejected' | 'accepted';
  /** Positive natural-end control: the exception was what accepted it. */
  exercised?: boolean;
  /** rejected: an intended problem was found; accepted: it was not;
   * non-discriminating: too few frame opportunities to tell (+50 ms only);
   * not constructible: the log offers no place to apply it. */
  status: 'rejected' | 'accepted' | 'non-discriminating' | 'not constructible';
  kinds: CueProblemKind[];
  integrity: string[];
  /** Frame offsets of the fabricated transitions (elapsed-time shifts). */
  offsets?: (number | null)[];
}

/**
 * Deterministic negative controls on a real recording: each fabricates one
 * defect, keeping frames, samples, timestamps and cue identities consistent
 * (`recordingIssues`), and must be rejected for its intended reason.
 */
export function cueControls(
  recording: CueRecording,
  states: CueState[],
  options: CueTimingOptions = {},
): CueControl[] {
  const base = cueFrameTiming(recording, states, options);
  const { events, frames, reads } = recording;
  const timedCount = options.interrupted ? events.length - 1 : events.length;
  const essential = options.essential ?? [];
  const frameAt = (i: number) => frames.find((f) => f.i === i);
  // The app's (last) sample in frame `i`, or the probe's reading of it.
  const sampleIn = (i: number): ClockRead | null => {
    const read = reads.filter((r) => r.frame === i).at(-1);
    if (read) return read;
    const frame = frameAt(i);
    return frame?.a == null ? null : { a: frame.a, frame: i, w: frame.w };
  };
  const moved = (event: CueEvent, sample: ClockRead, t: number): CueEvent => ({
    ...event,
    t,
    frame: sample.frame,
    w: sample.w + 0.01,
    read: sample,
  });
  const run = (
    name: string,
    intended: CueProblemKind[],
    fabricated: CueEvent[] | null,
    endings = recording.endings,
    expected: CueControl['expected'] = 'rejected',
  ): CueControl => {
    if (!fabricated)
      return {
        name,
        intended,
        expected,
        status: 'not constructible',
        kinds: [],
        integrity: [],
      };
    const copy = resequenced({ ...recording, events: fabricated, endings });
    const integrity = recordingIssues(copy);
    const timing = cueFrameTiming(copy, states, options);
    const kinds = [...new Set(timing.problems.map((p) => p.kind))];
    const rejected =
      expected === 'accepted'
        ? kinds.length > 0
        : intended.some((kind) => kinds.includes(kind));
    return {
      name,
      intended,
      expected,
      status: rejected ? 'rejected' : 'accepted',
      kinds,
      integrity,
      ...(options.naturalEnd
        ? { exercised: timing.naturalEnd?.exceptionUsed ?? false }
        : {}),
    };
  };
  const timedTransitions = base.transitions.filter(
    (tr) => tr.event < timedCount,
  );
  // In an interrupted session, a change delayed to or past the interruption
  // is never shown: the fabricated log ends with the interruption there. If
  // the kept log already ends cleared, stopping changes nothing visible.
  const stop = options.interrupted ? events.at(-1) : undefined;
  const stopW = stop ? (stop.read?.w ?? stop.w) : Infinity;
  const endAt = (log: CueEvent[], keep: number) => {
    const kept = log.slice(0, keep);
    const end = stop && kept.at(-1)?.id !== stop.id ? [stop] : [];
    return [...kept, ...end];
  };
  const neighbours = (index: number) => ({
    prev: events[index - 1]?.frame ?? -Infinity,
    next: events[index + 1]?.frame ?? Infinity,
  });

  // Premature: a change committed in the frame before f*, on the app's own
  // sample there (which had not reached the boundary).
  let premature: CueEvent[] | null = null;
  for (const tr of timedTransitions) {
    if (tr.firstFrame === null) continue;
    const { prev } = neighbours(tr.event);
    const sample = reads
      .filter(
        (r) =>
          r.frame < (tr.firstFrame ?? 0) &&
          r.frame > prev &&
          r.a < tr.s - cueLeadTolerance,
      )
      .at(-1);
    if (!sample) continue;
    premature = events.map((e, i) =>
      i === tr.event ? moved(e, sample, sample.a) : e,
    );
    break;
  }

  // Late: a change committed two frames after f* (before the next change).
  let late: CueEvent[] | null = null;
  for (const tr of timedTransitions) {
    if (tr.firstFrame === null) continue;
    const target = tr.firstFrame + maxFramesLate + 1;
    const { prev, next } = neighbours(tr.event);
    const sample = sampleIn(target);
    if (!sample || target <= prev || target >= next || target <= tr.frame)
      continue;
    late = events.map((e, i) =>
      i === tr.event ? moved(e, sample, Math.max(tr.t, sample.a)) : e,
    );
    break;
  }

  // Systematic: every timed change committed one frame later than observed.
  let systematic: CueEvent[] | null = events.slice(0, timedCount);
  let systematicKeep = timedCount;
  for (const tr of timedTransitions) {
    const sample = sampleIn(tr.frame + 1);
    if (stop && (!sample || sample.w >= stopW)) {
      systematicKeep = tr.event;
      break;
    }
    if (!systematic || !sample) {
      systematic = null;
      break;
    }
    systematic[tr.event] = moved(
      events[tr.event],
      sample,
      Math.max(tr.t, sample.a),
    );
  }

  if (systematic) systematic = endAt(systematic, systematicKeep);

  // Missing: a non-essential, non-first note change dropped.
  const dropNote = timedTransitions.find(
    (tr, k) =>
      k > 0 && events[tr.event].id !== null && !essential.includes(tr.key),
  );
  const missing = dropNote
    ? events.filter((_, i) => i !== dropNote.event)
    : null;

  // Persistent: a non-essential clearing dropped.
  const dropClear = timedTransitions.find(
    (tr) =>
      events[tr.event].id === null &&
      !essential.includes(tr.key) &&
      events[tr.event + 1] !== undefined &&
      events[tr.event + 1].id !== events[tr.event - 1]?.id,
  );
  const persistent = dropClear
    ? events.filter((_, i) => i !== dropClear.event)
    : null;

  // Natural end (with `naturalEnd` only): the final clearing re-timed
  // around the session oscillator's real ended event.
  function naturalEndControls(): CueControl[] {
    if (!options.naturalEnd) return [];
    const finalKey = states.at(-1)?.key;
    const final = base.transitions.find((tr) => tr.key === finalKey);
    const ending = sessionEnding(recording, options.naturalEnd.oscillator);
    const names = {
      accepted: 'natural end: within one quantum, after ended (accepted)',
      beforeEnded: 'natural end: cleared before the ended event',
      beyond: 'natural end: more than one quantum early',
      never: 'natural end: final cue never cleared',
      unrelated: 'natural end: ended event of an unrelated oscillator',
      earlier: "natural end: only an earlier session's ended event",
      slow: 'natural end: cleared too long after ended',
    };
    if (!final || !ending)
      return Object.values(names).map((name) => run(name, [], null));
    const event = events[final.event];
    const previous = events[final.event - 1];
    const quantum = renderQuantumFrames / ending.sampleRate;
    const s = final.s;
    // The final clearing observed at clock `t`, just after (or just before)
    // the ended event, on the app's latest sample that could precede it.
    const clearingAt = (t: number, afterEnded: boolean): CueEvent[] | null => {
      const w = afterEnded
        ? Math.max(event.w, ending.w + 0.01)
        : ending.w - 0.01;
      const frame = afterEnded
        ? Math.max(event.frame, ending.frame)
        : ending.frame;
      const seq = ending.seq + (afterEnded ? 0.5 : -0.5);
      const read = recording.reads
        .filter((r) => r.w <= w && r.frame <= frame && r.a <= t)
        .at(-1);
      if (
        !read ||
        !previous ||
        previous.w > w ||
        previous.frame > frame ||
        previous.seq > seq ||
        (previous.t ?? Infinity) > t
      )
        return null;
      return events.map((e, i) =>
        i === final.event ? { ...e, t, w, frame, seq, read } : e,
      );
    };
    const within = clearingAt(s - quantum / 2, true);
    const others = recording.endings.filter((e) => e !== ending);
    const unrelatedId =
      Math.max(...recording.endings.map((e) => e.oscillator)) + 1;
    // Too slow: committed in the second frame after the first frame that
    // began after the ended event.
    const slowFrame = recording.frames.find(
      (f) => f.i === ending.frame + 2 + maxFramesLate,
    );
    const slowRead = recording.reads
      .filter((r) => slowFrame && r.w <= slowFrame.w)
      .at(-1);
    const slow =
      slowFrame?.a != null && slowFrame.a >= s && slowRead
        ? events.map((e, i) =>
            i === final.event
              ? {
                  ...e,
                  t: slowFrame.a ?? s,
                  w: slowFrame.w + 0.01,
                  frame: slowFrame.i,
                  seq: ending.seq + 0.5,
                  read: slowRead,
                }
              : e,
          )
        : null;
    return [
      run(names.accepted, [], within, recording.endings, 'accepted'),
      run(names.beforeEnded, ['premature'], clearingAt(s - quantum / 2, false)),
      run(names.beyond, ['premature'], clearingAt(s - quantum - 0.0005, true)),
      run(
        names.never,
        ['persistent'],
        events.filter((_, i) => i !== final.event),
      ),
      run(names.unrelated, ['premature'], within, [
        ...others,
        { ...ending, oscillator: unrelatedId },
      ]),
      run(names.earlier, ['premature'], within, others),
      run(names.slow, ['completion'], slow),
    ];
  }

  // The same log moved by the full 50 ms headroom: each change re-attributed
  // to the app's sample that would have produced it.
  const shifted = (seconds: number) => {
    const out: CueEvent[] = events.slice(0, timedCount);
    const offsets: (number | null)[] = [];
    // After a natural end the app stops sampling; the probe's frames
    // stand in for the samples it would have taken.
    const probeSample = (frame: FrameRecord | undefined) =>
      frame?.a == null ? undefined : { a: frame.a, frame: frame.i, w: frame.w };
    let keep = timedCount;
    for (const tr of timedTransitions) {
      const t = tr.t + seconds;
      const sample =
        seconds < 0
          ? reads.filter((r) => r.a <= t).at(-1)
          : (reads.find((r) => r.a >= t) ??
            probeSample(frames.find((f) => f.a !== null && f.a >= t)));
      // A change delayed past the interruption is never shown before it:
      // the shifted log ends with the interruption there.
      if (stop && (!sample || sample.w >= stopW)) {
        keep = Math.min(keep, tr.event);
        break;
      }
      if (!sample) return { events: null, offsets };
      out[tr.event] = moved(events[tr.event], sample, Math.max(t, sample.a));
      offsets.push(
        tr.firstFrame === null ? null : sample.frame - tr.firstFrame,
      );
    }
    return { events: endAt(out, keep), offsets };
  };
  const early = shifted(-0.05);
  const later = shifted(0.05);
  const plus = run('shifted +50 ms', ['late', 'systematic'], later.events);
  if (
    plus.status === 'accepted' &&
    !later.offsets.some((o) => (o ?? 0) > maxFramesLate)
  )
    plus.status = 'non-discriminating';
  if (plus.status === 'not constructible') plus.status = 'non-discriminating';
  plus.offsets = later.offsets;
  const minus = run('shifted −50 ms', ['premature'], early.events);
  minus.offsets = early.offsets;
  return [
    run('premature: one frame before f*', ['premature'], premature),
    run('late: committed at f* + 2', ['late'], late),
    run('systematic: every change one frame later', ['systematic'], systematic),
    run('missing: a note change dropped', ['missing'], missing),
    run('persistent: a clearing dropped', ['persistent'], persistent),
    minus,
    plus,
    ...naturalEndControls(),
  ];
}
