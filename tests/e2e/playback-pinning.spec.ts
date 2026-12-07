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

// Issue #156 (AF9): the playback controls pin when their toolbar slot is
// scrolled out of view during playback. One IntersectionObserver callback can
// carry several entries for the slot; the latest one is its current state.
// These tests hand the app's own observer callback such batches directly, so
// the ordering does not depend on scrolling or load. AF9 in
// audio-follow-along.spec.ts covers real scrolling and stays unchanged.

test.use({ baseURL: previewOrigin });

interface SlotObserverWindow {
  slotObservers: {
    callback: IntersectionObserverCallback;
    observer: IntersectionObserver;
    target: Element;
    live: boolean;
  }[];
}

/**
 * Fixture: wraps IntersectionObserver so the test can reach the callback of
 * the observer that watches `.editor-playback-slot`. Every observer keeps its
 * own callback, options and behaviour; the wrapper only remembers which
 * observer observes the slot.
 */
const captureSlotObserver = (page: Page) =>
  page.addInitScript(() => {
    const host = window as unknown as SlotObserverWindow;
    host.slotObservers = [];
    const Native = window.IntersectionObserver;
    window.IntersectionObserver = class extends Native {
      readonly #callback: IntersectionObserverCallback;
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        super(callback, options);
        this.#callback = callback;
      }
      observe(target: Element) {
        if (target.classList.contains('editor-playback-slot'))
          host.slotObservers.push({
            callback: this.#callback,
            observer: this,
            target,
            live: true,
          });
        super.observe(target);
      }
      disconnect() {
        for (const record of host.slotObservers)
          if (record.observer === this) record.live = false;
        super.disconnect();
      }
    };
  });

/**
 * Calls the live slot observer's own callback with one batch: an entry per
 * ratio, oldest first, as the browser delivers them. Returns the error the
 * callback threw, if any.
 */
const deliver = (page: Page, ratios: number[]) =>
  page.evaluate((ratios) => {
    const host = window as unknown as SlotObserverWindow;
    const live = host.slotObservers.filter((record) => record.live);
    if (live.length !== 1)
      throw Error(`expected one live slot observer, found ${live.length}`);
    const [{ callback, observer, target }] = live;
    const rect = target.getBoundingClientRect();
    const entries = ratios.map(
      (ratio, i) =>
        ({
          target,
          intersectionRatio: ratio,
          isIntersecting: ratio > 0,
          time: performance.now() + i,
          boundingClientRect: rect,
          intersectionRect: rect,
          rootBounds: null,
        }) as IntersectionObserverEntry,
    );
    try {
      callback(entries, observer);
      return null;
    } catch (error) {
      return String(error);
    }
  }, ratios);

const pinned = (page: Page) => page.locator('.editor-playback--pinned');

/** Playing, with the slot fully in view and the controls not pinned. */
async function playWithSlotInView(page: Page) {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto('/');
  await expect(playbackGroup(page)).toBeVisible();
  await loadExample(page, 'Dies Irae');
  await page.evaluate(() => scrollTo(0, 0));
  await pressPlay(page);
  await frames(page);
  await expect(pinned(page)).toHaveCount(0);
  const live = await page.evaluate(
    () =>
      (window as unknown as SlotObserverWindow).slotObservers.filter(
        (record) => record.live,
      ).length,
  );
  expect(live, 'one live observer watches the slot').toBe(1);
}

test.describe('pinned playback controls with batched observer entries', () => {
  let pageErrors: string[] = [];
  test.beforeEach(async ({ page }) => {
    pageErrors = await instrumentAudio(page);
    await captureSlotObserver(page);
  });
  test.afterEach(() => {
    expect(pageErrors, 'uncaught page errors').toEqual([]);
  });

  test('visible then hidden in one batch: the controls pin', async ({
    page,
  }) => {
    await playWithSlotInView(page);
    expect(await deliver(page, [1, 0])).toBeNull();
    await expect(pinned(page), 'the latest entry (hidden) wins').toHaveCount(1);
    await pressStop(page);
    await expect(pinned(page)).toHaveCount(0);
  });

  test('hidden then visible in one batch: the controls unpin', async ({
    page,
  }) => {
    await playWithSlotInView(page);
    // Setup: a single hidden entry pins the controls.
    expect(await deliver(page, [0])).toBeNull();
    await expect(pinned(page)).toHaveCount(1);
    expect(await deliver(page, [0, 1])).toBeNull();
    await expect(pinned(page), 'the latest entry (visible) wins').toHaveCount(
      0,
    );
    await pressStop(page);
  });

  test('an empty batch is ignored in either state', async ({ page }) => {
    await playWithSlotInView(page);
    expect(await deliver(page, []), 'no error while unpinned').toBeNull();
    await frames(page);
    await expect(pinned(page)).toHaveCount(0);
    expect(await deliver(page, [0])).toBeNull();
    await expect(pinned(page)).toHaveCount(1);
    expect(await deliver(page, []), 'no error while pinned').toBeNull();
    await frames(page);
    await expect(pinned(page)).toHaveCount(1);
    await pressStop(page);
  });
});
