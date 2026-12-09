import { expect, test, type Page } from '@playwright/test';
import {
  instrumentAudio,
  loadExample,
  playbackGroup,
  pressPlay,
  pressStop,
} from './helpers/audio.ts';
import { previewOrigin } from './helpers/origins.ts';
import { frames } from './helpers/score.ts';

// Issue #156 (AF6): manual scrolling takes precedence over follow scrolling.
// A manual scroll input made just before a reveal decision skips that
// reveal, even if the geometry does not show the scroll yet (Firefox applies
// wheel scrolls asynchronously). These tests make the order deterministic:
// a test-only clock hold keeps the app's audio clock just before the next
// system's first note, and the input's own capture-phase listener releases
// it, so the next frame's reveal decision is the first one after the input.
// AF5-AF8 in audio-follow-along.spec.ts stay the end-to-end checks.
//
// Reveals are observed directly: the app's reveal is a `scrollBy` call on
// the window or a scroll container, recorded with the time it was made.

test.use({ baseURL: previewOrigin });

interface HoldWindow {
  followHold: {
    /** Index of the oscillator to hold (the next one created). */
    oscillator: number;
    /** Index of the note to stop just before. */
    note: number;
    margin: number;
    /** Set by the release. */
    released: boolean;
    /** From the first read after the release: how far the page's clock
     * runs behind the real one. */
    offset: number | null;
  } | null;
  audioProbe: {
    oscillators: { times: number[] }[];
    contexts: BaseAudioContext[];
    now: (context: BaseAudioContext) => number;
  };
}

/**
 * Fixture: holds the audio clock the page reads just before a scheduled note
 * of the next playback. After the release, the page's clock resumes 10 ms
 * after that note and runs at the real rate behind the real clock, so the
 * first decision after the release is that note's, however long the hold
 * lasted. Only the page's reads change; the audio does not. Added after
 * `instrumentAudio`, so it wraps the probe's getter.
 */
const installClockHold = (page: Page) =>
  page.addInitScript(() => {
    const host = window as unknown as HoldWindow;
    host.followHold = null;
    const proto = window.AudioContext.prototype;
    const getter = Object.getOwnPropertyDescriptor(proto, 'currentTime')?.get;
    if (!getter) return;
    Object.defineProperty(proto, 'currentTime', {
      configurable: true,
      get(this: AudioContext) {
        const time = Reflect.apply(getter, this, []) as number;
        const hold = host.followHold;
        const at = hold
          ? host.audioProbe.oscillators[hold.oscillator]?.times[hold.note]
          : undefined;
        if (!hold || at === undefined) return time;
        if (!hold.released) return Math.min(time, at - hold.margin);
        hold.offset ??= Math.max(0, time - (at + 0.01));
        return time - hold.offset;
      },
    });
  });

interface TraceWindow {
  followTrace: {
    reveals: { t: number; top: number; left: number }[];
    cues: {
      t: number;
      id: string | null;
      system: string | null;
      scrollY: number;
      /** Rect top, and whether the note is within the window. */
      top: number | null;
      inWindow: boolean;
    }[];
    inputs: {
      type: string;
      t: number;
      timeStamp: number;
      scrollY: number;
      /** At the window's bubble phase, after the app's own listeners. */
      bubble?: { defaultPrevented: boolean; target: string };
    }[];
  };
}

/** Records every reveal (`scrollBy`) and every cue change, from now on. */
const traceFollow = (page: Page) =>
  page.evaluate(() => {
    const host = window as unknown as TraceWindow;
    const trace: TraceWindow['followTrace'] = {
      reveals: [],
      cues: [],
      inputs: [],
    };
    host.followTrace = trace;
    const log = (options: ScrollToOptions | number, y?: number) =>
      trace.reveals.push({
        t: performance.now(),
        top: typeof options === 'number' ? (y ?? 0) : (options.top ?? 0),
        left: typeof options === 'number' ? options : (options.left ?? 0),
      });
    // Both overloads: (options) and (x, y).
    const wrap = (scrollBy: (...args: never[]) => void) =>
      function (this: unknown, ...args: [ScrollToOptions | number, number?]) {
        log(...args);
        Reflect.apply(scrollBy, this, args);
      };
    window.scrollBy = wrap(window.scrollBy) as typeof window.scrollBy;
    Element.prototype.scrollBy = wrap(
      Element.prototype.scrollBy,
    ) as typeof Element.prototype.scrollBy;
    let last: string | null = null;
    new MutationObserver(() => {
      const note = document
        .querySelector('.score__note-sounding')
        ?.closest<SVGElement>('.score__note');
      const id = note?.dataset.noteId ?? null;
      if (id === last) return;
      last = id;
      const r = note?.getBoundingClientRect();
      trace.cues.push({
        t: performance.now(),
        id,
        system:
          note?.closest<HTMLElement>('[data-system-index]')?.dataset
            .systemIndex ?? null,
        scrollY,
        top: r?.top ?? null,
        inWindow: !!r && r.top >= 0 && r.bottom <= innerHeight,
      });
    }).observe(document.documentElement, { subtree: true, childList: true });
  });

const trace = (page: Page) =>
  page.evaluate(
    () => (window as unknown as TraceWindow).followTrace,
  ) as Promise<TraceWindow['followTrace']>;

/**
 * Releases the hold from inside the next trusted `type` event's
 * capture-phase listener on the window (before the app's bubble listener),
 * recording the event; or at once with `type` null. With `release` false it
 * only records the event.
 */
const releaseOn = (page: Page, type: string | null, release = true) =>
  page.evaluate(
    ({ type, release }) => {
      const host = window as unknown as HoldWindow & TraceWindow;
      if (!type) {
        if (host.followHold) host.followHold.released = true;
        return;
      }
      const capture = (event: Event) => {
        if (!event.isTrusted) return;
        removeEventListener(type, capture, true);
        const input: TraceWindow['followTrace']['inputs'][number] = {
          type: event.type,
          t: performance.now(),
          timeStamp: event.timeStamp,
          scrollY,
        };
        host.followTrace.inputs.push(input);
        if (release && host.followHold) host.followHold.released = true;
        const bubble = () => {
          removeEventListener(type, bubble);
          const target = event.target;
          input.bubble = {
            defaultPrevented: event.defaultPrevented,
            target:
              target instanceof Element
                ? `${target.tagName}${target.getAttribute('role') ? `[role=${target.getAttribute('role')}]` : ''}`
                : String(target),
          };
        };
        addEventListener(type, bubble);
      };
      addEventListener(type, capture, true);
    },
    { type, release },
  );

/** Test-only fixture, outside the score: a small fixed scroller, scrolled to
 * the middle of its content, so a trusted vertical wheel over it scrolls the
 * scroller itself and never the page. The page's geometry (scrollY and every
 * note) is unchanged at the reveal decision, as it is while the browser has
 * not yet applied a page scroll. */
const addInnerScroller = (page: Page) =>
  page.evaluate(() => {
    const pad = document.createElement('div');
    pad.id = 'inner-scroller';
    pad.style.cssText =
      'position:fixed;left:0;bottom:0;width:120px;height:80px;overflow:auto;overscroll-behavior:contain;z-index:2147483647;background:#eee';
    pad.innerHTML = '<div style="height:2000px"></div>';
    document.body.append(pad);
    pad.scrollTop = 1000;
  });

const wheelOverScroller = async (page: Page, deltaY = -100) => {
  await page.mouse.move(40, 900 - 40);
  await page.mouse.wheel(0, deltaY);
};

async function chooseSpeed(page: Page, speed: string) {
  const options = page.getByRole('button', { name: /Playback options/ });
  await options.click();
  await page.getByRole('radio', { name: speed }).check();
  await page.keyboard.press('Escape');
  await expect(options).toHaveAttribute('aria-expanded', 'false');
}

const startNote = (page: Page) =>
  page.locator('[data-system-index="2"] .score__note').last();
const nextSystemNotes = (page: Page) =>
  page.locator('[data-system-index="3"] .score__note');

/**
 * Dies Irae at 320×900 and 1.5×, from the last note of the third system,
 * placed 40 px above the window's bottom, so following into the next system
 * needs a reveal. The clock is held just before the next note.
 */
async function playHeldBeforeNextSystem(page: Page) {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/');
  await expect(playbackGroup(page)).toBeVisible();
  await loadExample(page, 'Dies Irae');
  await chooseSpeed(page, '1.5×');
  const start = startNote(page);
  const startId = (await start.getAttribute('data-note-id')) ?? '';
  await start.evaluate((element) => {
    const r = element.getBoundingClientRect();
    window.scrollBy(0, r.bottom - (window.innerHeight - 40));
  });
  await frames(page);
  await start.locator('.score__note-hit-target').click();
  await expect(start).toHaveAttribute('aria-pressed', 'true');
  const nextTop = await nextSystemNotes(page)
    .first()
    .evaluate((element) => element.getBoundingClientRect().top);
  expect(nextTop, 'the next system starts below the window').toBeGreaterThan(
    900,
  );
  await page.evaluate(() => {
    const host = window as unknown as HoldWindow;
    host.followHold = {
      oscillator: host.audioProbe.oscillators.length,
      note: 1,
      margin: 0.03,
      released: false,
      offset: null,
    };
  });
  await traceFollow(page);
  await pressPlay(page);
  // Held: the start note is cued and the real clock has passed the hold.
  await expect
    .poll(() =>
      page.evaluate((startId) => {
        const host = window as unknown as HoldWindow & TraceWindow;
        const hold = host.followHold;
        const context = host.audioProbe.contexts.at(-1);
        const at = hold
          ? host.audioProbe.oscillators[hold.oscillator]?.times[hold.note]
          : undefined;
        return (
          host.followTrace.cues.at(-1)?.id === startId &&
          !!context &&
          at !== undefined &&
          !!hold &&
          host.audioProbe.now(context) >= at
        );
      }, startId),
    )
    .toBe(true);
  return { startId, scrollY: await page.evaluate(() => scrollY) };
}

/** The first cue in the next system, and the reveals made from the release
 * (or the input) up to and including that cue's decision. */
async function nextSystemDecision(page: Page) {
  await expect
    .poll(async () => (await trace(page)).cues.some((c) => c.system === '3'))
    .toBe(true);
  const t = await trace(page);
  const cueIndex = t.cues.findIndex((c) => c.system === '3');
  const cue = t.cues[cueIndex];
  const from = t.inputs.at(0)?.t ?? t.cues[cueIndex - 1]?.t ?? 0;
  return {
    trace: t,
    cue,
    cueIndex,
    reveals: t.reveals.filter((r) => r.t >= from && r.t <= cue.t),
  };
}

test.describe('follow scrolling yields to manual scroll input', () => {
  let pageErrors: string[] = [];
  test.beforeEach(async ({ page }) => {
    pageErrors = await instrumentAudio(page);
    await installClockHold(page);
  });
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus)
      await testInfo.attach('follow-trace', {
        body: JSON.stringify(await trace(page).catch(() => null), null, 1),
        contentType: 'application/json',
      });
    expect(pageErrors, 'uncaught page errors').toEqual([]);
  });

  test('without input, the next system is revealed (control)', async ({
    page,
  }) => {
    const held = await playHeldBeforeNextSystem(page);
    await releaseOn(page, null);
    const { cue, reveals } = await nextSystemDecision(page);
    expect(reveals.length, 'the reveal was made').toBeGreaterThan(0);
    expect(cue.scrollY).toBeGreaterThan(held.scrollY);
    await pressStop(page);
  });

  test('a manual wheel just before the decision suppresses its reveal while the geometry is unchanged; following resumes at the next cue', async ({
    page,
  }, testInfo) => {
    const held = await playHeldBeforeNextSystem(page);
    await addInnerScroller(page);
    await releaseOn(page, 'wheel');
    await wheelOverScroller(page);
    const { trace: t, cue, cueIndex, reveals } = await nextSystemDecision(page);
    const input = t.inputs[0];
    // The geometry still shows the pre-input position at the decision: the
    // wheel scrolled nothing, the start note is still in the window, and
    // the next system's note is below it, so the geometry rule alone would
    // reveal it.
    expect(input.scrollY, 'no scroll at the input').toBe(held.scrollY);
    expect(cue.scrollY, 'no scroll at the decision').toBe(held.scrollY);
    expect(cue.inWindow, 'the next note needed a reveal').toBe(false);
    expect(reveals, 'the reveal was suppressed').toEqual([]);
    // The event's timestamp and performance.now() share one time origin:
    // the timestamp precedes its dispatch and is within the interval.
    expect(input.timeStamp).toBeLessThanOrEqual(input.t);
    expect(cue.t - input.timeStamp).toBeLessThan(250);

    // Resumption: the start note (the kept reference) is still on screen,
    // so the next sounding note (after any silence) is revealed.
    const nextSounding = (t: TraceWindow['followTrace']) =>
      t.cues.slice(cueIndex + 1).find((c) => c.id !== null);
    await expect.poll(async () => !!nextSounding(await trace(page))).toBe(true);
    const after = await trace(page);
    const following = nextSounding(after);
    if (!following) throw Error('unreachable: polled above');
    expect(
      after.reveals.filter((r) => r.t > cue.t && r.t <= following.t).length,
      'following resumed',
    ).toBeGreaterThan(0);
    expect(following.inWindow).toBe(true);
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({ held, input, cue, following }),
    });
    await pressStop(page);
  });

  test('a real vertical wheel on the page just before the decision is not fought', async ({
    page,
  }, testInfo) => {
    const held = await playHeldBeforeNextSystem(page);
    await releaseOn(page, 'wheel');
    await page.mouse.move(160, 450);
    await page.mouse.wheel(0, -40);
    const { trace: t, cue, reveals } = await nextSystemDecision(page);
    // The decision does not pull the page back. (The 40 px scroll leaves the
    // start note on screen, so following may resume at the next note.)
    expect(reveals, 'no reveal at the decision').toEqual([]);
    // Firefox applies the wheel asynchronously: the decision usually still
    // sees the pre-wheel position (AF6's stale geometry); Chromium has
    // usually applied it. Recorded, not asserted.
    testInfo.annotations.push({
      type: 'evidence',
      description: JSON.stringify({
        held,
        input: t.inputs[0],
        cue,
        geometryStaleAtDecision: cue.scrollY === held.scrollY,
      }),
    });
    await pressStop(page);
  });

  test('an input older than 250 ms does not suppress a later reveal', async ({
    page,
  }) => {
    const held = await playHeldBeforeNextSystem(page);
    await addInnerScroller(page);
    await wheelOverScroller(page);
    const wheeledAt = await page.evaluate(() => performance.now());
    await page.waitForTimeout(300);
    await releaseOn(page, null);
    const { cue, reveals } = await nextSystemDecision(page);
    expect(cue.t - wheeledAt, 'the input had expired').toBeGreaterThan(250);
    expect(reveals.length, 'the reveal was made').toBeGreaterThan(0);
    expect(cue.scrollY).toBeGreaterThan(held.scrollY);
    await pressStop(page);
  });

  test('programmatic scrolling and script-dispatched wheels do not suppress', async ({
    page,
  }) => {
    await playHeldBeforeNextSystem(page);
    await page.evaluate(() => {
      window.scrollBy(0, -5);
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
      const hold = (window as unknown as HoldWindow).followHold;
      if (hold) hold.released = true;
    });
    const { reveals } = await nextSystemDecision(page);
    // The test's own scrollBy is recorded first; the app's reveal follows.
    expect(
      reveals.filter((r) => r.top !== -5).length,
      'the reveal was made',
    ).toBeGreaterThan(0);
    await pressStop(page);
  });

  // Keys the note consumes (preventDefault and stopPropagation): Shift+Arrow
  // extends the selection and Space selects. A plain arrow on a note is not
  // consumed; the browser scrolls the score with it, so it counts.
  for (const key of ['Shift+ArrowLeft', ' '])
    test(`${key === ' ' ? 'Space' : key} consumed by a note does not suppress`, async ({
      page,
    }) => {
      const held = await playHeldBeforeNextSystem(page);
      await startNote(page).focus();
      await releaseOn(page, 'keydown');
      await page.keyboard.press(key);
      const { trace: t, reveals, cue } = await nextSystemDecision(page);
      expect(t.inputs[0].type, 'the key reached the release').toBe('keydown');
      expect(reveals.length, 'the reveal was made').toBeGreaterThan(0);
      expect(cue.scrollY).toBeGreaterThan(held.scrollY);
      await pressStop(page);
    });

  test('Space activating a control does not suppress', async ({ page }) => {
    const held = await playHeldBeforeNextSystem(page);
    await page.getByRole('button', { name: /Playback options/ }).focus();
    await releaseOn(page, 'keydown');
    await page.keyboard.press(' ');
    const { reveals, cue } = await nextSystemDecision(page);
    expect(reveals.length, 'the reveal was made').toBeGreaterThan(0);
    expect(cue.scrollY).toBeGreaterThan(held.scrollY);
    await page.keyboard.press('Escape');
    await pressStop(page);
  });

  test('Space on a focused link scrolls, so it suppresses the reveal', async ({
    page,
  }) => {
    await playHeldBeforeNextSystem(page);
    // Test-only fixture: the editor renders no links. Enter follows a link;
    // Space scrolls the page (checked natively in both browsers).
    await page.evaluate(() => {
      const link = document.createElement('a');
      link.href = '#fixture-link';
      link.textContent = 'fixture link';
      link.style.cssText = 'position:fixed;top:0;right:0;z-index:2147483647';
      document.body.append(link);
    });
    await page.locator('a[href="#fixture-link"]').focus();
    await releaseOn(page, 'keydown');
    await page.keyboard.press(' ');
    const { trace: t, reveals } = await nextSystemDecision(page);
    expect(t.inputs[0].bubble?.defaultPrevented).toBe(false);
    expect(reveals, 'the reveal was suppressed').toEqual([]);
    await pressStop(page);
  });

  test('a scrolling key on the page suppresses the reveal', async ({
    page,
  }) => {
    await playHeldBeforeNextSystem(page);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await releaseOn(page, 'keydown');
    await page.keyboard.press('PageUp');
    const { reveals } = await nextSystemDecision(page);
    expect(reveals, 'the reveal was suppressed').toEqual([]);
    await pressStop(page);
  });

  test('stopping and playing again discards an earlier input', async ({
    page,
  }) => {
    const held = await playHeldBeforeNextSystem(page);
    await addInnerScroller(page);
    // Still held, so no decision takes the wheel. From the wheel's own
    // capture listener (no test round trip): Stop (a silence, not a
    // decision), then Play again at the next frame, with the start note
    // scrolled out of the window so the new playback's first note needs a
    // reveal.
    await page.evaluate(() => {
      const host = window as unknown as TraceWindow &
        HoldWindow & {
          restart?: { revealed: boolean; inputAgeAtReveal: number | null };
        };
      const toggle = document.querySelector<HTMLButtonElement>(
        '.editor-playback__toggle',
      );
      const onWheel = async (event: WheelEvent) => {
        if (!event.isTrusted) return;
        removeEventListener('wheel', onWheel, true);
        host.followTrace.inputs.push({
          type: event.type,
          t: performance.now(),
          timeStamp: event.timeStamp,
          scrollY,
        });
        toggle?.click();
        host.followHold = null;
        await new Promise(requestAnimationFrame);
        window.scrollTo(0, 0);
        const before = host.followTrace.reveals.length;
        toggle?.click();
        const started = performance.now();
        while (
          host.followTrace.reveals.length === before &&
          performance.now() - started < 2000
        )
          await new Promise(requestAnimationFrame);
        const reveal = host.followTrace.reveals.at(before);
        host.restart = {
          revealed: !!reveal,
          inputAgeAtReveal: reveal ? reveal.t - event.timeStamp : null,
        };
      };
      addEventListener('wheel', onWheel, true);
    });
    await wheelOverScroller(page);
    await expect
      .poll(() => page.evaluate(() => 'restart' in window))
      .toBe(true);
    const restart = (await page.evaluate(
      () => (window as unknown as { restart: unknown }).restart,
    )) as { revealed: boolean; inputAgeAtReveal: number | null };
    expect(held.scrollY).toBeGreaterThan(40);
    expect(restart.revealed, "the new playback's first note revealed").toBe(
      true,
    );
    // Otherwise the stop and restart would not show that the input was
    // discarded: it must still have been within its 250 ms.
    if ((restart.inputAgeAtReveal ?? Infinity) > 250)
      throw Error(
        `insufficient verification: the restart took ${restart.inputAgeAtReveal} ms after the input`,
      );
    await pressStop(page);
  });
});

test.describe('touch (Chromium)', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'Native touch scrolling needs the DevTools protocol; Playwright cannot send a native touch scroll in Firefox',
  );
  let pageErrors: string[] = [];
  test.beforeEach(async ({ page }) => {
    pageErrors = await instrumentAudio(page);
    await installClockHold(page);
  });
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus)
      await testInfo.attach('follow-trace', {
        body: JSON.stringify(await trace(page).catch(() => null), null, 1),
        contentType: 'application/json',
      });
    expect(pageErrors, 'uncaught page errors').toEqual([]);
  });

  test('a one-finger touch scroll suppresses the reveal', async ({ page }) => {
    await playHeldBeforeNextSystem(page);
    const cdp = await page.context().newCDPSession(page);
    await releaseOn(page, 'touchmove');
    // A native one-finger drag downwards (the page scrolls up).
    for (const [type, y] of [
      ['touchStart', 450],
      ['touchMove', 470],
      ['touchMove', 490],
      ['touchEnd', null],
    ] as const)
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === null ? [] : [{ x: 160, y }],
      });
    const { reveals } = await nextSystemDecision(page);
    expect(reveals, 'the reveal was suppressed').toEqual([]);
    await pressStop(page);
  });

  test('a tap does not suppress', async ({ page }) => {
    await playHeldBeforeNextSystem(page);
    await addInnerScroller(page);
    const cdp = await page.context().newCDPSession(page);
    // Released on touchend: the tap is complete before the decision.
    await releaseOn(page, 'touchend');
    for (const type of ['touchStart', 'touchEnd'] as const)
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: 40, y: 860 }],
      });
    const { reveals } = await nextSystemDecision(page);
    expect(reveals.length, 'the reveal was made').toBeGreaterThan(0);
    await pressStop(page);
  });
});
