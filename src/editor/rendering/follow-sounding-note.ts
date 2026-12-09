import { useEffect, type RefObject } from 'react';
import {
  createManualScrollTracker,
  isManualScrollKey,
  isManualScrollTouch,
  isManualScrollWheel,
  keyTarget,
} from '../interaction/manual-scroll-input';
import type { SoundingNoteStore } from '../playback/sounding-note';
import { isElementOnScreen, revealElement } from './focus-visibility';

/**
 * Follow policy: reveal the first sounding note of a playback; afterwards
 * reveal the next note only while the previous one is still at least partly
 * on screen. If the reader scrolls the sounding note away, following pauses
 * instead of fighting them, and resumes once it is visible again.
 */
export function shouldRevealSoundingNote(previous: {
  exists: boolean;
  onScreen: boolean;
}): boolean {
  return !previous.exists || previous.onScreen;
}

/**
 * One reveal decision. A manual scroll input made just before it takes
 * precedence even when the geometry does not show its scroll yet: the reveal
 * is skipped, and the previous note stays the visibility reference, so the
 * next decision pauses following if the reader scrolled it away and resumes
 * if they did not. With no previous note (the playback's first), the skipped
 * note becomes the reference.
 */
export function followDecision(
  previous: { exists: boolean; onScreen: boolean },
  manualInput: boolean,
): { reveal: boolean; advanceReference: boolean } {
  if (manualInput) return { reveal: false, advanceReference: !previous.exists };
  return { reveal: shouldRevealSoundingNote(previous), advanceReference: true };
}

function noteElement(root: Element | null, noteId: string): Element | null {
  return (
    root?.querySelector(`.score__note[data-note-id="${CSS.escape(noteId)}"]`) ??
    null
  );
}

/** Whether the page, or an element from `target` up, scrolls horizontally. */
function canScrollHorizontally(target: EventTarget | null): boolean {
  const page = document.scrollingElement;
  if (page && page.scrollWidth > page.clientWidth + 1) return true;
  for (
    let element = target instanceof Element ? target : null;
    element;
    element = element.parentElement
  )
    if (element.scrollWidth > element.clientWidth + 1) {
      const overflow = getComputedStyle(element).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
  return false;
}

/**
 * Keeps the sounding note on screen during playback, across systems and the
 * horizontally scrollable score, below the sticky toolbar. It scrolls only
 * (minimal, instant reveal); it never focuses, selects or changes the score.
 * Notes are looked up within `scoreRoot`, this editor's score. Manual
 * scrolling takes precedence (`followDecision`, `manual-scroll-input.ts`).
 */
export function useFollowSoundingNote(
  store: SoundingNoteStore,
  scoreRoot: RefObject<Element | null>,
) {
  useEffect(() => {
    let playback = store.playbackCount();
    let previous: string | null = null;
    const manual = createManualScrollTracker();
    // Bubble phase on the window: editor handlers have already had the
    // chance to consume (preventDefault) the event.
    const record = (event: Event) =>
      manual.record(event.timeStamp, store.playbackCount());
    const onWheel = (event: WheelEvent) => {
      if (
        isManualScrollWheel({
          trusted: event.isTrusted,
          defaultPrevented: event.defaultPrevented,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          canScrollHorizontally: () => canScrollHorizontally(event.target),
        })
      )
        record(event);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (
        isManualScrollTouch({
          trusted: event.isTrusted,
          defaultPrevented: event.defaultPrevented,
          touches: event.touches.length,
        })
      )
        record(event);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        isManualScrollKey({
          trusted: event.isTrusted,
          defaultPrevented: event.defaultPrevented,
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          isComposing: event.isComposing,
          target: target
            ? keyTarget({
                tagName: target.tagName,
                inputType:
                  target instanceof HTMLInputElement
                    ? target.type.toLowerCase()
                    : null,
                contentEditable:
                  target instanceof HTMLElement && target.isContentEditable,
                role: target.getAttribute('role'),
              })
            : 'other',
        })
      )
        record(event);
    };
    const options = { passive: true };
    window.addEventListener('wheel', onWheel, options);
    window.addEventListener('touchmove', onTouchMove, options);
    window.addEventListener('keydown', onKeyDown, options);
    const unsubscribe = store.subscribe(() => {
      const next = store.get();
      if (store.playbackCount() !== playback) {
        playback = store.playbackCount();
        previous = null;
      }
      // Silences between notes (division pauses) keep the previous note.
      if (!next) return;
      const target = noteElement(scoreRoot.current, next);
      if (!target) {
        previous = next;
        return;
      }
      const previousElement = previous
        ? noteElement(scoreRoot.current, previous)
        : null;
      const decision = followDecision(
        {
          exists: previousElement !== null,
          onScreen: previousElement
            ? isElementOnScreen(previousElement)
            : false,
        },
        manual.take(performance.now(), playback),
      );
      if (decision.advanceReference) previous = next;
      if (decision.reveal) revealElement(target);
    });
    return () => {
      unsubscribe();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [store, scoreRoot]);
}
