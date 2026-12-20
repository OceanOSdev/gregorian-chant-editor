/**
 * CN-5B-4 preflight: rhythmic-sign placement never loses a requested mark
 * (design section 4.1 as refined). The broad sweeps are the diagnostic audit
 * in scripts/verification/sign-placement/; these are the regressions.
 */
import { describe, expect, it } from 'vitest';
import { staffPosition, type NoteAppearance } from '../domain/chant-document';
import { resolveOpenEngraving } from './engraving/resolve-open-engraving';
import {
  bottomStaffY,
  checkSigns,
  contours,
  drawUnnamed,
  unnamed,
} from './figure-optional-layout-test-support';
import { buildNeumeGeometry } from './neume-geometry';
import { addNoteModifiers } from './note-modifiers';

const marksOf = (text: string): NoteAppearance[] =>
  text.split(' ').map((t) => ({
    ...(t.includes('H') ? { episema: true as const } : {}),
    ...(t.includes('V') ? { verticalEpisema: true as const } : {}),
    ...(t.includes('M') ? { mora: 1 as const } : {}),
  }));
const repeat = (token: string, count: number, last = token) =>
  [...Array.from({ length: count - 1 }, () => token), last].join(' ');

/**
 * Every case the preflight audit printed in which the earlier rule silently
 * lost a horizontal episema: the three minimized reproductions, then the
 * examples of sweeps F and I.
 */
const lostBefore: [string, string][] = [
  ['3,6,7,9,12,3', '- H H H - -'],
  ['5,0,2,3,4,7,3', '- H H H H - -'],
  ['3,2,3,4,7,8,10,11,3', '- - - H H H - - -'],
  ['3,6,7,12,15,12,16,18,18', '- HV H H V H V V HM'],
  ['3,6,7,12,15,12,16,18,18', 'HV HV HV HV HV HV H V HVM'],
  ['3,6,7,12,15,12,16,18,18', repeat('HV', 9, 'HVM')],
  [
    '3,7,0,1,4,6,9,6,6,2,4,5,7,6,5,6,5,11,13,16,12,13,18,18',
    'HV HV HV HV HV H HV H HV HV V HV V HV H HV HV HV V HV HV - HV HVM',
  ],
  [
    '3,7,0,1,4,6,9,6,6,2,4,5,7,6,5,6,5,11,13,16,12,13,18,18',
    repeat('HV', 24, 'HVM'),
  ],
  [
    '3,0,1,-1,2,3,5,8,9,12,12,9,9,8,8,9,9,10,8,8,6,7,5,7,7,4,2,4,5,8,9,11,12,12,12,10,10,8,8,7,8,6,4,3,4,3',
    'HV HV H HV H HV HV HV HV V HV HV HV HV V HV V H V V H HV HV V HV HV HV HV H H HV HV HV V HV HV HV H V HV V HV HV HV HV HM',
  ],
  ['3,-1,-6,-6,0,-2,-1,0,3', repeat('HV', 9, 'HVM')],
  ['3,0,1,4,7,9,11,6,1,2,0,2', repeat('HV', 12)],
  ['3,3,2,1,1,4,5,7,10,9', 'HV HV HV H HV HV HV HV H VM'],
  ['3,6,12,12,12,12,12,12,7,8,9,2', repeat('HV', 12)],
  ['3,-2,-1,3,7,9,12,12,12,6,2,-5', repeat('HV', 12)],
  ['3,0,3,5,8,9,11,12,8,9,5,5', 'HV HV HV HV H HV HV HV V V H M'],
  ['3,3,5,-1,0,2,-5,-3', '- HV - H H H - -'],
  ['3,2,3,6,0,2,3,-3,-2,1,6,3', 'H H HV H HV HV H H HV HV HV HVM'],
  ['3,-2,-2,-4,0,1,5,6,9', 'HV HV HV HV HV H H HV HV'],
];

describe('horizontal episemata: outer rows (design section 4.1, refined)', () => {
  it.each(lostBefore)(
    'places every sign of %s, without loss or collision',
    (pitches, marks) => {
      const p = pitches.split(',').map(Number);
      expect(unnamed(p)).toBe(true);
      checkSigns(`${pitches} | ${marks}`, p, marksOf(marks));
    },
  );

  it('the minimized reproductions reach a further row, and only there differ', () => {
    for (const [pitches, text] of lostBefore.slice(0, 3)) {
      const p = pitches.split(',').map(Number);
      const plain = drawUnnamed(p);
      const signed = drawUnnamed(p, marksOf(text));
      const above = Math.min(plain.bounds.y - 16, 140 - 88);
      const below = Math.max(plain.bounds.y + plain.bounds.height + 14, 156);
      const episemata = signed.ink.slice(plain.ink.length);
      // At least one episema stands on a row beyond the outer pair, on the
      // 6-unit ladder that continues outward from it.
      const further = episemata.filter(
        (s) => s.bounds.y < above || s.bounds.y > below,
      );
      expect(further.length).toBeGreaterThan(0);
      for (const s of further)
        expect(
          (s.bounds.y < above ? above - s.bounds.y : s.bounds.y - below) % 6,
        ).toBe(0);
    }
  });

  it('never goes beyond row 6, the local bound of an unnamed construction', () => {
    for (const [pitches, text] of lostBefore) {
      const p = pitches.split(',').map(Number);
      const plain = drawUnnamed(p);
      const above = Math.min(plain.bounds.y - 16, bottomStaffY - 88);
      const below = Math.max(
        plain.bounds.y + plain.bounds.height + 14,
        bottomStaffY + 16,
      );
      for (const s of drawUnnamed(p, marksOf(text)).ink.slice(plain.ink.length))
        expect(
          Math.max(above - s.bounds.y, s.bounds.y - below),
        ).toBeLessThanOrEqual(36);
    }
  });

  it('gives further rows to unnamed groups only', () => {
    // The same crowded body, once as an unnamed group and once under a
    // named kind: the named kind keeps its original candidates and fails
    // loudly when they run out. No named figure reaches this in any sweep.
    const [pitches, text] = lostBefore[0];
    const p = pitches.split(',').map(Number);
    const marks = marksOf(text);
    const construction = resolveOpenEngraving({
      positions: p.map(staffPosition),
      appearance: p.map(() => ({})),
    });
    const body = drawUnnamed(p);
    const signed = (kind: 'torculus' | null) =>
      addNoteModifiers(body, marks, bottomStaffY, kind, construction);
    expect(signed(null).ink.length - body.ink.length).toBe(3);
    expect(() => signed('torculus')).toThrow(
      'Invariant: no horizontal episema placement for note 3',
    );
  });

  it('is deterministic: the same group draws the same signs', () => {
    const [pitches, text] = lostBefore[8];
    const p = pitches.split(',').map(Number);
    expect(drawUnnamed(p, marksOf(text))).toEqual(
      drawUnnamed(p, marksOf(text)),
    );
  });
});

describe('anchor columns of unnamed constructions (the local bound)', () => {
  it('rise in note order, hold at most two notes and stand 10.5 apart', () => {
    // Steps up to 3 reach every spacing plateau of the parts: 1, 2 and 3+.
    for (const pitches of contours([2, 3, 4, 5], [-3, -2, -1, 0, 1, 2, 3])) {
      if (!unnamed(pitches)) continue;
      const xs = drawUnnamed(pitches).notes.map((n) => n.anchorX);
      xs.slice(1).forEach((x, i) => {
        const gap = x - xs[i];
        if (gap !== 0) expect(gap, `${pitches}`).toBeGreaterThanOrEqual(10.5);
        if (gap === 0 && i > 0)
          expect(xs[i] - xs[i - 1], `${pitches}`).not.toBe(0);
      });
    }
  });
});

describe('mora invariants (no silent loss)', () => {
  it('three or more mora marks in one group are an invariant failure', () => {
    const three = marksOf('M M M');
    expect(() => drawUnnamed([0, 1, 0], three)).toThrow(
      'Invariant: 3 mora marks in one group; at most two are placed',
    );
    // Named figures never mark three notes (their mora scopes), but the
    // guard is the same for them.
    expect(() =>
      buildNeumeGeometry(
        'torculus',
        [0, 2, 1].map(staffPosition),
        50,
        140,
        three,
      ),
    ).toThrow('Invariant: 3 mora marks');
  });

  it('a mora on any one note of every short unnamed group is placed', () => {
    // The column search cannot run out (note-modifiers.ts): every candidate
    // list ends right of all ink and signs. This exercises that argument.
    for (const pitches of contours([2, 3, 4, 5], [-2, -1, 0, 1, 2]))
      if (unnamed(pitches))
        for (let index = 0; index < pitches.length; index++)
          checkSigns(
            `${pitches} mora at ${index}`,
            pitches,
            pitches.map((_, i) =>
              i === index
                ? { mora: 1 as const, episema: true as const }
                : { episema: true as const },
            ),
          );
  });
});
