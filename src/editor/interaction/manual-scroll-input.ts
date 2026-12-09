/**
 * Manual scroll input for follow scrolling (issue #156, AF6).
 *
 * Manual viewport scrolling takes precedence over automatic following. The
 * follow policy already pauses when the reader scrolls the previous sounding
 * note away, but it reads geometry, and a scroll the browser applies
 * asynchronously (Firefox's APZ) can still show the old position when the
 * next note's reveal is decided. These pure decisions classify the input
 * events that announce a manual scroll before its geometry changes, and keep
 * the most recent one until the next reveal decision.
 *
 * Counted (trusted, not `defaultPrevented` at the window bubble phase):
 * - a wheel or trackpad scroll: a vertical delta, or a horizontal one where
 *   something under the pointer (or the page) can scroll horizontally; not
 *   with Ctrl (zoom, including trackpad pinch);
 * - a one-finger `touchmove` (`touchstart` and taps never count; two or more
 *   fingers are a pinch);
 * - a key that scrolls the viewport (PageUp, PageDown, Home, End, Space,
 *   arrows) without Ctrl, Meta or Alt and outside text composition, unless
 *   its target consumes it: text entry and form controls, ARIA widgets, and
 *   Space on a button or summary, which it activates (Space on a link
 *   scrolls, so it counts). Editor navigation calls
 *   `preventDefault`, so it never counts.
 *
 * Not counted: programmatic scrolling, script-dispatched events, clicks,
 * pointer presses, and anything that cannot be classified from an input
 * event (scrollbar dragging, find-in-page). Those keep the geometry rule.
 */

/**
 * How long after a manual input the next reveal decision still yields to it.
 * The input announces a scroll whose geometry may not be visible yet; in the
 * issue #156 diagnostics (Firefox under load) the stale reveal came 3-32 ms
 * after the wheel. 250 ms is a heuristic with margin over that, not a proven
 * bound on how late a browser can apply a scroll. Event timestamps and the decision time are
 * both `DOMHighResTimeStamp`s from the document's time origin.
 */
export const manualScrollEligibilityMs = 250;

export interface WheelInput {
  trusted: boolean;
  defaultPrevented: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  deltaX: number;
  deltaY: number;
  /** Whether something under the pointer, or the page, can scroll
   * horizontally; asked only for a horizontal-only wheel. */
  canScrollHorizontally: () => boolean;
}

/** A wheel or trackpad scroll the reader made. Shift turns a vertical wheel
 * horizontal, as browsers scroll it. A horizontal wheel that cannot scroll
 * anything is not a manual scroll and leaves following alone. */
export function isManualScrollWheel(input: WheelInput): boolean {
  if (!input.trusted || input.defaultPrevented || input.ctrlKey) return false;
  const vertical = input.deltaY !== 0 && !input.shiftKey;
  if (vertical) return true;
  const horizontal =
    input.deltaX !== 0 || (input.shiftKey && input.deltaY !== 0);
  return horizontal && input.canScrollHorizontally();
}

export interface TouchInput {
  trusted: boolean;
  defaultPrevented: boolean;
  /** Fingers on the surface. */
  touches: number;
}

/** A one-finger touch scroll (`touchmove`); a pinch has two fingers. */
export function isManualScrollTouch(input: TouchInput): boolean {
  return input.trusted && !input.defaultPrevented && input.touches === 1;
}

/** What a key's target does with keys, read from the DOM by the caller. */
export type KeyTarget =
  /** Text entry: input, textarea, select or contenteditable. */
  | 'text-entry'
  /** Another form control (checkbox, radio, range, colour, file…). */
  | 'form-control'
  /** An ARIA widget that handles its own keys (slider, tab, option…). */
  | 'widget'
  /** A control Space activates instead of scrolling: button, summary.
   * Links are not: Enter follows a link, and Space on it scrolls. */
  | 'activatable'
  | 'other';

export interface KeyTargetFacts {
  tagName: string;
  /** An input's `type`, lower case; null for other elements. */
  inputType: string | null;
  contentEditable: boolean;
  role: string | null;
}

const textInputTypes = new Set([
  '',
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'datetime-local',
  'month',
  'week',
  'time',
]);

const widgetRoles = new Set([
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'option',
  'menu',
  'menubar',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'radio',
  'radiogroup',
  'checkbox',
  'switch',
  'slider',
  'spinbutton',
  'scrollbar',
  'tab',
  'tablist',
  'tree',
  'treeitem',
  'treegrid',
  'grid',
  'gridcell',
]);

export function keyTarget(facts: KeyTargetFacts): KeyTarget {
  const tag = facts.tagName.toUpperCase();
  if (facts.contentEditable || tag === 'TEXTAREA' || tag === 'SELECT')
    return 'text-entry';
  if (tag === 'INPUT')
    return textInputTypes.has(facts.inputType ?? '')
      ? 'text-entry'
      : 'form-control';
  const role = facts.role?.trim().split(/\s+/)[0]?.toLowerCase() ?? null;
  if (role && widgetRoles.has(role)) return 'widget';
  if (role === 'button' || tag === 'BUTTON' || tag === 'SUMMARY')
    return 'activatable';
  return 'other';
}

export interface KeyInput {
  trusted: boolean;
  defaultPrevented: boolean;
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing: boolean;
  target: KeyTarget;
}

const scrollKeys = new Set([
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

/** A key the browser uses to scroll the viewport, not consumed earlier. */
export function isManualScrollKey(input: KeyInput): boolean {
  if (!input.trusted || input.defaultPrevented || input.isComposing)
    return false;
  if (input.ctrlKey || input.metaKey || input.altKey) return false;
  if (!scrollKeys.has(input.key)) return false;
  switch (input.target) {
    case 'text-entry':
    case 'form-control':
    case 'widget':
      return false;
    case 'activatable':
      return input.key !== ' ';
    case 'other':
      return true;
  }
}

/**
 * The most recent manual scroll input, until the next reveal decision takes
 * it. An input only counts for the playback it was made in, and only within
 * `manualScrollEligibilityMs` of the decision. No timer: expiry is decided
 * when the input is taken.
 */
export interface ManualScrollTracker {
  record(timeStamp: number, playback: number): void;
  /** Whether an eligible input is pending; clears it either way. */
  take(now: number, playback: number): boolean;
}

export function createManualScrollTracker(
  eligibilityMs = manualScrollEligibilityMs,
): ManualScrollTracker {
  let pending: { timeStamp: number; playback: number } | null = null;
  return {
    record(timeStamp, playback) {
      pending = { timeStamp, playback };
    },
    take(now, playback) {
      const input = pending;
      pending = null;
      return (
        input !== null &&
        input.playback === playback &&
        now - input.timeStamp <= eligibilityMs
      );
    },
  };
}
