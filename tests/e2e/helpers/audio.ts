import { expect, type Page } from '@playwright/test';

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
  /** context.currentTime when the oscillator was created. */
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
  };
}

function installProbe() {
  const probe: AudioProbeWindow['audioProbe'] = {
    contexts: [],
    oscillators: [],
    errors: [],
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
    constructor(options?: AudioContextOptions) {
      super(options);
      this.tap = this.createAnalyser();
      probe.contexts.push(this);
    }
    createOscillator(): OscillatorNode {
      const oscillator = super.createOscillator();
      const record: OscillatorRecord = {
        createdAt: this.currentTime,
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
    const context = (
      window as unknown as AudioProbeWindow
    ).audioProbe.contexts.at(-1);
    if (!context) throw Error('No audio context');
    const audio = context.currentTime;
    const wall = performance.now();
    await new Promise((resolve) => setTimeout(resolve, duration));
    return {
      audio: context.currentTime - audio,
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
