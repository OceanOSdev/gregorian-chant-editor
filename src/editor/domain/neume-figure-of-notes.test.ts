import { describe, expect, it } from 'vitest';
import { groupNotes, staffPosition, type ChantNote } from './chant-document';
import { classifyContour } from './classify-contour';
import { isValidNeume, neumeFigure } from './neume';

// CN-3a.4 retired `neumeOfContour` into `neumeFigure` over a group with no
// appearance (CN-3 plan, 4.1). These are its CN-2 cases, unchanged, against
// that replacement: no group (no notes, more than five, a missing slot) has
// no figure.
const neumeOfContour = (id: string, notes: readonly ChantNote[]) => {
  const tuple = groupNotes(notes);
  return tuple && neumeFigure({ id, notes: tuple });
};

const window = [0, 1, 2, 4] as const;

function* sequences(length: number): Generator<number[]> {
  if (length === 0) {
    yield [];
    return;
  }
  for (const prefix of sequences(length - 1))
    for (const position of window) yield [...prefix, position];
}

const notesAt = (positions: readonly number[]): ChantNote[] =>
  positions.map((position, index) => ({
    id: `n${index}`,
    staffPosition: staffPosition(position),
  }));

describe('neumeFigure of a group without appearance (CN-2 cases, CN-3a.4)', () => {
  it('builds the classified kind with the given note objects, or null', () => {
    let built = 0;
    let rejected = 0;
    for (let length = 0; length <= 6; length++)
      for (const positions of sequences(length)) {
        const notes = notesAt(positions);
        const kind = classifyContour(notes);
        const neume = neumeOfContour('g', notes);
        if (!kind) {
          expect(neume, positions.join(' ')).toBeNull();
          rejected++;
          continue;
        }
        built++;
        expect(neume?.kind).toBe(kind);
        expect(Object.keys(neume ?? {})).toEqual(['id', 'kind', 'notes']);
        expect(neume?.id).toBe('g');
        expect(neume?.notes).toHaveLength(notes.length);
        neume?.notes.forEach((note, index) => expect(note).toBe(notes[index]));
        // Unmarked notes of a classified contour are always a valid neume.
        expect(neume && isValidNeume(neume)).toBe(true);
      }
    // 4^0 + … + 4^6 sequences; lengths 0 and 6 are never classified.
    expect(built + rejected).toBe(5461);
    expect(rejected).toBeGreaterThan(4096);
  });

  it('decides no validity: a disallowed form is kept, not rejected', () => {
    const notes = [
      { id: 'a', staffPosition: staffPosition(2), form: 'virga' as const },
      { id: 'b', staffPosition: staffPosition(4) },
    ];
    const neume = neumeOfContour('g', notes);
    expect(neume?.kind).toBe('podatus');
    expect(neume?.notes[0]).toBe(notes[0]);
    expect(neume && isValidNeume(neume)).toBe(false);
  });

  it('never adds a neume-level field such as liquescence', () => {
    const neume = neumeOfContour('g', notesAt([2, 4]));
    expect(neume && Object.hasOwn(neume, 'liquescence')).toBe(false);
  });

  it('returns null for a sparse array without throwing, and leaves frozen input unchanged', () => {
    const sparse = new Array<ChantNote>(2);
    expect(neumeOfContour('g', sparse)).toBeNull();
    const frozen = Object.freeze(
      notesAt([0, 3, 2, 1]).map((note) => Object.freeze(note)),
    );
    expect(neumeOfContour('g', frozen)?.kind).toBe('pes-subpunctis');
  });
});
