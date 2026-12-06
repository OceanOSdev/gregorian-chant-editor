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

export interface AudioLog {
  contexts: AudioContextState[];
  oscillators: OscillatorRecord[];
  /** In-page `error` and `unhandledrejection` events. */
  errors: string[];
}

interface AudioProbeWindow {
  audioProbe: {
    contexts: (AudioContext & { tap: AnalyserNode })[];
    oscillators: OscillatorRecord[];
    errors: string[];
    /** Reads a context's real clock without recording it as a page read. */
    now: (context: BaseAudioContext) => number;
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
  };
  (window as unknown as AudioProbeWindow).audioProbe = probe;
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
      });
      return oscillator;
    }
  }
  // Every page read of currentTime returns the real getter's value,
  // unchanged, and is remembered so createOscillator can attribute it.
  Object.defineProperty(RecordedAudioContext.prototype, 'currentTime', {
    configurable: true,
    get(this: RecordedAudioContext) {
      const time = now(this);
      this.pageClockRead = time;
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
 * note now carrying the cue (null when it cleared) and, for that note, what
 * a reader and the pointer can reach at that instant.
 */
export interface CueEvent {
  /** Audio-clock time of the change; null before any context exists. */
  t: number | null;
  id: string | null;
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
  cueRecorder?: { events: CueEvent[]; observer: MutationObserver };
}

/**
 * Installs a fresh cue recorder before playback begins. A MutationObserver
 * on the whole document runs as a microtask right after React commits a cue
 * change, and reads the same AudioContext clock the scheduler wrote to, so
 * no transition can fall between two polls from Node. Each change is logged
 * once; adding or removing the selection outline is not a cue change.
 */
export const recordCues = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const host = window as unknown as CueWindow & AudioProbeWindow;
    host.cueRecorder?.observer.disconnect();
    const events: CueEvent[] = [];
    let last: string | null = null;
    const observer = new MutationObserver(() => {
      const cue = document.querySelector('.score__note-sounding');
      const note = cue?.closest<SVGElement>('.score__note') ?? null;
      const id = note?.dataset.noteId ?? null;
      if (id === last) return;
      last = id;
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
      const context = host.audioProbe.contexts.at(-1);
      events.push({
        t: context ? host.audioProbe.now(context) : null,
        id,
        note: detail,
      });
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
    });
    host.cueRecorder = { events, observer };
  });

/** The cue changes recorded so far (the recorder keeps running). */
export const cueEvents = (page: Page): Promise<CueEvent[]> =>
  page.evaluate(() =>
    structuredClone((window as unknown as CueWindow).cueRecorder?.events ?? []),
  );

/** The recorded cue sequence: note IDs, null where the cue cleared. */
export const cueIds = async (page: Page) =>
  (await cueEvents(page)).map((event) => event.id);

export const soundingCues = (page: Page) =>
  page.locator('.score__note-sounding');

/** Largest accepted median lag of the cue after its note: a frame or two,
 * well under the 50 ms scheduling headroom (docs/playback.md). */
export const maxMedianCueLag = 0.025;
/** The cue must never lead its note by more than clock granularity. */
export const maxCueLead = 0.01;

export interface CueTiming {
  /** Every problem found; empty when the cue kept to the audio clock. */
  problems: string[];
  startLagsMs: number[];
  endLagsMs: number[];
}

const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * Compares recorded cue changes with the oscillator's scheduled audio-clock
 * times. `ids` are the scheduled notes, `starts` their scheduled start times
 * (the oscillator's frequency events) and `ends` their scheduled end times.
 * Each appearance is measured from its note's start and each clearing from
 * the end of the note it cleared. `interrupted` excludes the final clearing,
 * caused by Stop or an edit rather than the schedule. No lag may be below
 * −`maxCueLead`, and the median of each kind may not exceed
 * `maxMedianCueLag`.
 */
export function cueTiming(
  events: CueEvent[],
  ids: string[],
  starts: number[],
  ends: number[],
  { interrupted = false }: { interrupted?: boolean } = {},
): CueTiming {
  const problems: string[] = [];
  const timed = interrupted ? events.slice(0, -1) : events;
  const startLags: number[] = [];
  const endLags: number[] = [];
  let previous: string | null = null;
  for (const event of timed) {
    if (event.t === null) problems.push(`no audio clock for ${event.id}`);
    else if (event.id !== null)
      startLags.push(event.t - starts[ids.indexOf(event.id)]);
    else if (previous !== null)
      endLags.push(event.t - ends[ids.indexOf(previous)]);
    previous = event.id;
  }
  for (const [name, lags] of [
    ['start', startLags],
    ['end', endLags],
  ] as const) {
    if (!lags.length) continue;
    const early = Math.min(...lags);
    if (early < -maxCueLead)
      problems.push(`cue ${name} leads by ${(-early * 1000).toFixed(1)} ms`);
    const typical = median(lags);
    if (typical > maxMedianCueLag)
      problems.push(
        `cue ${name} median lag ${(typical * 1000).toFixed(1)} ms > ${maxMedianCueLag * 1000} ms`,
      );
  }
  const ms = (lags: number[]) => lags.map((lag) => Math.round(lag * 1000));
  return { problems, startLagsMs: ms(startLags), endLagsMs: ms(endLags) };
}

/** The same events shifted on the audio clock, to show a checker rejects a
 * cue offset (a fixed shift, not a simulated clock). */
export const shiftedCues = (events: CueEvent[], seconds: number) =>
  events.map((event) => ({
    ...event,
    t: event.t === null ? null : event.t + seconds,
  }));
