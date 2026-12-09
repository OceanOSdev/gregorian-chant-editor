import { describe, expect, it } from 'vitest';
import {
  followDecision,
  shouldRevealSoundingNote,
} from './follow-sounding-note';

describe('follow decision with manual scroll input', () => {
  const visible = { exists: true, onScreen: true };
  const away = { exists: true, onScreen: false };
  const first = { exists: false, onScreen: false };

  it('follows the geometry rule without manual input', () => {
    expect(followDecision(visible, false)).toEqual({
      reveal: true,
      advanceReference: true,
    });
    expect(followDecision(away, false)).toEqual({
      reveal: false,
      advanceReference: true,
    });
    expect(followDecision(first, false)).toEqual({
      reveal: true,
      advanceReference: true,
    });
  });

  it('skips a reveal the geometry would allow, keeping the previous note', () => {
    expect(followDecision(visible, true)).toEqual({
      reveal: false,
      advanceReference: false,
    });
  });

  it('adopts the skipped note as the reference when there is no previous note', () => {
    expect(followDecision(first, true)).toEqual({
      reveal: false,
      advanceReference: true,
    });
  });
});

describe('follow policy', () => {
  it('reveals the first sounding note of a playback', () => {
    expect(shouldRevealSoundingNote({ exists: false, onScreen: false })).toBe(
      true,
    );
  });

  it('keeps following while the previous note is on screen', () => {
    expect(shouldRevealSoundingNote({ exists: true, onScreen: true })).toBe(
      true,
    );
  });

  it('pauses when the reader scrolled the sounding note away', () => {
    expect(shouldRevealSoundingNote({ exists: true, onScreen: false })).toBe(
      false,
    );
  });
});
