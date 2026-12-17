import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type Neume,
} from '../domain/chant-document';
import { documentOf } from '../commands/structural-neume-test-support';
import { fixtureNeume } from '../domain/neume-test-support';
import {
  decodeDocument,
  encodeDocument,
  validateDocument,
} from './native-document';

// CN-3b persistence boundary (CN-3 plan, 5.1-5.3 and section 8): a stored
// kind that is not the figure of its notes is rejected at decode and at
// encode, with its exact message, and never reclassified as the figure that
// the notes do form. While `ChantDocument` stores kind-bearing figures the
// mismatch is representable in memory, so both directions are named.

const contour = 'Invalid neume contour, note form or rhythmic pattern.';
const notesAt = (positions: number[]) =>
  positions.map((position, index) => ({
    id: `n${index}`,
    staffPosition: position,
  }));

function envelope(version: number, neume: Record<string, unknown>): string {
  const { accidentals: _accidentals, ...legacy } = documentOf([]);
  return JSON.stringify({
    format: 'gregorian-chant-editor',
    version,
    document: { ...(version >= 5 ? documentOf([]) : legacy), neumes: [neume] },
  });
}

describe('decode rejects a stored kind that disagrees with its notes', () => {
  it.each([
    {
      name: 'v1: a Clivis stored over ascending notes',
      version: 1,
      neume: { id: 'g', kind: 'clivis', notes: notesAt([2, 3]) },
      message: contour,
    },
    {
      name: 'v7: a Scandicus stored over four notes (three-note gate)',
      version: 7,
      neume: { id: 'g', kind: 'scandicus', notes: notesAt([0, 1, 2, 3]) },
      message: 'Three-note neume requires three notes.',
    },
    {
      name: 'v10: a Clivis with the augmentative-descending appearance',
      version: 10,
      neume: {
        id: 'g',
        kind: 'clivis',
        notes: notesAt([3, 1]),
        liquescence: 'augmentative-descending',
      },
      message: 'Unknown liquescent appearance for this neume.',
    },
    {
      name: 'v10: Torculus notes stored as a Porrectus',
      version: 10,
      neume: { id: 'g', kind: 'porrectus', notes: notesAt([1, 3, 2]) },
      message: contour,
    },
    {
      name: 'v10: Scandicus notes stored as a Climacus',
      version: 10,
      neume: { id: 'g', kind: 'climacus', notes: notesAt([1, 2, 3, 4]) },
      message: contour,
    },
    {
      name: 'v10: a unison (Bistropha notes) stored as a Podatus',
      version: 10,
      neume: { id: 'g', kind: 'podatus', notes: notesAt([3, 3]) },
      message: contour,
    },
  ])('$name', ({ version, neume, message }) => {
    expect(() => decodeDocument(envelope(version, neume))).toThrow(
      new Error(message),
    );
  });

  it('accepts the same notes under the kind they form, unchanged', () => {
    const text = envelope(10, {
      id: 'g',
      kind: 'torculus',
      notes: notesAt([1, 3, 2]),
    });
    const decoded = decodeDocument(text);
    expect(decoded.neumes[0].kind).toBe('torculus');
    expect(validateDocument(JSON.parse(text).document)).toEqual(decoded);
  });
});

describe('encode rejects an in-memory stored kind that disagrees with its notes', () => {
  const p = staffPosition;
  const mismatched = (neume: Neume): ChantDocument => documentOf([neume]);
  it.each([
    {
      name: 'Podatus notes stored as a Clivis',
      neume: {
        id: 'g',
        kind: 'clivis',
        notes: [
          { id: 'a', staffPosition: p(2) },
          { id: 'b', staffPosition: p(3) },
        ],
      } as Neume,
      message: contour,
    },
    {
      name: 'Torculus notes stored as a Porrectus',
      neume: {
        id: 'g',
        kind: 'porrectus',
        notes: [
          { id: 'a', staffPosition: p(1) },
          { id: 'b', staffPosition: p(3) },
          { id: 'c', staffPosition: p(2) },
        ],
      } as Neume,
      message: contour,
    },
    {
      name: 'three notes stored as a Podatus',
      neume: {
        id: 'g',
        kind: 'podatus',
        notes: [
          { id: 'a', staffPosition: p(1) },
          { id: 'b', staffPosition: p(3) },
          { id: 'c', staffPosition: p(2) },
        ],
      } as unknown as Neume,
      message: 'Two-note neume requires two notes.',
    },
  ])('$name: no bytes, and no reclassification', ({ neume, message }) => {
    expect(() => encodeDocument(mismatched(neume))).toThrow(new Error(message));
  });

  it('encodes the figure the notes form, with its own kind', () => {
    const document = documentOf([
      fixtureNeume('podatus', 'g', [
        { id: 'a', staffPosition: p(2) },
        { id: 'b', staffPosition: p(3) },
      ]),
    ]);
    expect(JSON.parse(encodeDocument(document)).document.neumes[0].kind).toBe(
      'podatus',
    );
  });
});
