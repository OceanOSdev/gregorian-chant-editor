import { describe, expect, it } from 'vitest';
import {
  createManualScrollTracker,
  isManualScrollKey,
  isManualScrollTouch,
  isManualScrollWheel,
  keyTarget,
  manualScrollEligibilityMs,
  type KeyInput,
  type KeyTargetFacts,
  type WheelInput,
} from './manual-scroll-input';

const wheel = (overrides: Partial<WheelInput> = {}): WheelInput => ({
  trusted: true,
  defaultPrevented: false,
  ctrlKey: false,
  shiftKey: false,
  deltaX: 0,
  deltaY: -100,
  canScrollHorizontally: () => false,
  ...overrides,
});

describe('isManualScrollWheel', () => {
  it('counts a trusted vertical wheel, up or down', () => {
    expect(isManualScrollWheel(wheel())).toBe(true);
    expect(isManualScrollWheel(wheel({ deltaY: 3 }))).toBe(true);
  });

  it('ignores programmatic, consumed and zoom wheels', () => {
    expect(isManualScrollWheel(wheel({ trusted: false }))).toBe(false);
    expect(isManualScrollWheel(wheel({ defaultPrevented: true }))).toBe(false);
    // Ctrl + wheel zooms; trackpad pinch arrives as Ctrl + wheel too.
    expect(isManualScrollWheel(wheel({ ctrlKey: true }))).toBe(false);
  });

  it('ignores a wheel without any delta', () => {
    expect(isManualScrollWheel(wheel({ deltaY: 0 }))).toBe(false);
  });

  it('counts horizontal input only where something can scroll sideways', () => {
    expect(isManualScrollWheel(wheel({ deltaY: 0, deltaX: 40 }))).toBe(false);
    expect(
      isManualScrollWheel(
        wheel({ deltaY: 0, deltaX: 40, canScrollHorizontally: () => true }),
      ),
    ).toBe(true);
  });

  it('treats Shift + vertical wheel as horizontal, as browsers scroll it', () => {
    expect(isManualScrollWheel(wheel({ shiftKey: true }))).toBe(false);
    expect(
      isManualScrollWheel(
        wheel({ shiftKey: true, canScrollHorizontally: () => true }),
      ),
    ).toBe(true);
  });

  it('asks about horizontal scrolling only for a horizontal-only wheel', () => {
    let asked = 0;
    const ask = () => {
      asked++;
      return true;
    };
    isManualScrollWheel(wheel({ deltaX: 40, canScrollHorizontally: ask }));
    expect(asked).toBe(0);
  });
});

describe('isManualScrollTouch', () => {
  it('counts a one-finger touchmove', () => {
    expect(
      isManualScrollTouch({
        trusted: true,
        defaultPrevented: false,
        touches: 1,
      }),
    ).toBe(true);
  });

  it('ignores a pinch, a consumed or a synthetic touchmove', () => {
    expect(
      isManualScrollTouch({
        trusted: true,
        defaultPrevented: false,
        touches: 2,
      }),
    ).toBe(false);
    expect(
      isManualScrollTouch({
        trusted: true,
        defaultPrevented: true,
        touches: 1,
      }),
    ).toBe(false);
    expect(
      isManualScrollTouch({
        trusted: false,
        defaultPrevented: false,
        touches: 1,
      }),
    ).toBe(false);
  });
});

const facts = (overrides: Partial<KeyTargetFacts> = {}): KeyTargetFacts => ({
  tagName: 'BODY',
  inputType: null,
  contentEditable: false,
  role: null,
  ...overrides,
});

describe('keyTarget', () => {
  it.each([
    ['the page', facts(), 'other'],
    [
      'a text input',
      facts({ tagName: 'INPUT', inputType: 'text' }),
      'text-entry',
    ],
    [
      'an untyped input',
      facts({ tagName: 'INPUT', inputType: '' }),
      'text-entry',
    ],
    [
      'a number input',
      facts({ tagName: 'INPUT', inputType: 'number' }),
      'text-entry',
    ],
    ['a textarea', facts({ tagName: 'TEXTAREA' }), 'text-entry'],
    ['a select', facts({ tagName: 'SELECT' }), 'text-entry'],
    [
      'contenteditable',
      facts({ tagName: 'DIV', contentEditable: true }),
      'text-entry',
    ],
    [
      'a radio',
      facts({ tagName: 'INPUT', inputType: 'radio' }),
      'form-control',
    ],
    [
      'a checkbox',
      facts({ tagName: 'INPUT', inputType: 'checkbox' }),
      'form-control',
    ],
    [
      'a range',
      facts({ tagName: 'INPUT', inputType: 'range' }),
      'form-control',
    ],
    ['a slider role', facts({ tagName: 'DIV', role: 'slider' }), 'widget'],
    ['a tab role', facts({ tagName: 'DIV', role: 'tab' }), 'widget'],
    ['a button', facts({ tagName: 'BUTTON' }), 'activatable'],
    ['a button role', facts({ tagName: 'g', role: 'button' }), 'activatable'],
    ['a link', facts({ tagName: 'A' }), 'other'],
    ['a link role', facts({ tagName: 'SPAN', role: 'link' }), 'other'],
    ['a summary', facts({ tagName: 'SUMMARY' }), 'activatable'],
  ] as const)('%s is %s', (_name, input, kind) =>
    expect(keyTarget(input)).toBe(kind),
  );
});

const key = (overrides: Partial<KeyInput> = {}): KeyInput => ({
  trusted: true,
  defaultPrevented: false,
  key: 'PageDown',
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  isComposing: false,
  target: 'other',
  ...overrides,
});

describe('isManualScrollKey', () => {
  it.each(['PageUp', 'PageDown', 'Home', 'End', ' ', 'ArrowUp', 'ArrowDown'])(
    'counts %j on the page',
    (k) => expect(isManualScrollKey(key({ key: k }))).toBe(true),
  );

  it('ignores keys that do not scroll', () => {
    for (const k of ['Enter', 'Escape', 'a', 'Tab', 'Shift'])
      expect(isManualScrollKey(key({ key: k }))).toBe(false);
  });

  it('ignores editor-consumed keys (preventDefault) and synthetic keys', () => {
    expect(
      isManualScrollKey(key({ key: 'ArrowLeft', defaultPrevented: true })),
    ).toBe(false);
    expect(isManualScrollKey(key({ trusted: false }))).toBe(false);
  });

  it('ignores modified keys and text composition', () => {
    expect(isManualScrollKey(key({ ctrlKey: true }))).toBe(false);
    expect(isManualScrollKey(key({ metaKey: true }))).toBe(false);
    expect(isManualScrollKey(key({ altKey: true }))).toBe(false);
    expect(isManualScrollKey(key({ isComposing: true }))).toBe(false);
  });

  it('ignores keys typed into text entry, form controls and widgets', () => {
    for (const target of ['text-entry', 'form-control', 'widget'] as const)
      for (const k of ['PageDown', ' ', 'ArrowDown', 'Home'])
        expect(isManualScrollKey(key({ key: k, target }))).toBe(false);
  });

  it('counts Space on a link, which scrolls rather than activating it', () => {
    for (const link of [
      facts({ tagName: 'A' }),
      facts({ tagName: 'SPAN', role: 'link' }),
    ])
      expect(
        isManualScrollKey(key({ key: ' ', target: keyTarget(link) })),
      ).toBe(true);
  });

  it('ignores Space on a control it activates, but counts paging keys there', () => {
    expect(isManualScrollKey(key({ key: ' ', target: 'activatable' }))).toBe(
      false,
    );
    expect(
      isManualScrollKey(key({ key: 'PageDown', target: 'activatable' })),
    ).toBe(true);
  });
});

describe('createManualScrollTracker', () => {
  it('uses a 250 ms eligibility interval', () => {
    expect(manualScrollEligibilityMs).toBe(250);
  });

  it('reports nothing without an input', () => {
    expect(createManualScrollTracker().take(1000, 1)).toBe(false);
  });

  it('yields one decision to a recent input, then clears it', () => {
    const tracker = createManualScrollTracker();
    tracker.record(1000, 1);
    expect(tracker.take(1100, 1)).toBe(true);
    expect(tracker.take(1110, 1)).toBe(false);
  });

  it('is eligible through exactly 250 ms and not after', () => {
    const tracker = createManualScrollTracker();
    tracker.record(1000, 1);
    expect(tracker.take(1250, 1)).toBe(true);
    tracker.record(1000, 1);
    expect(tracker.take(1250.1, 1)).toBe(false);
  });

  it('clears an expired input, so it cannot suppress a later decision', () => {
    const tracker = createManualScrollTracker();
    tracker.record(1000, 1);
    expect(tracker.take(1400, 1)).toBe(false);
    expect(tracker.take(1401, 1)).toBe(false);
  });

  it('keeps only the latest input', () => {
    const tracker = createManualScrollTracker();
    tracker.record(1000, 1);
    tracker.record(1300, 1);
    expect(tracker.take(1400, 1)).toBe(true);
  });

  it('ignores an input from another playback (stop and restart)', () => {
    const tracker = createManualScrollTracker();
    tracker.record(1000, 1);
    expect(tracker.take(1050, 2)).toBe(false);
  });
});
