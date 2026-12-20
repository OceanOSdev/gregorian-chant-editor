import { describe, expect, it } from 'vitest';
import {
  type ChantDocument,
  staffPosition,
  type ClivisNeume,
  type PodatusNeume,
  type PunctumNeume,
  type ScandicusNeume,
  type TorculusNeume,
} from './chant-document';
import {
  countNotes,
  findNeume,
  findNote,
  isValidNeume,
  normalizeNeumeAfterNoteDeletion,
} from './neume';
import { figureOf, fixtureNeume, kindOf } from './neume-test-support';

const punctum: PunctumNeume = {
  id: 'neume-punctum',
  kind: 'punctum',
  notes: [{ id: 'note-1', staffPosition: staffPosition(2) }],
};

function podatus(firstPosition: number, secondPosition: number): PodatusNeume {
  return {
    id: 'neume-podatus',
    kind: 'podatus',
    notes: [
      { id: 'note-1', staffPosition: staffPosition(firstPosition) },
      { id: 'note-2', staffPosition: staffPosition(secondPosition) },
    ],
  };
}

function clivis(firstPosition: number, secondPosition: number): ClivisNeume {
  return {
    id: 'neume-clivis',
    kind: 'clivis',
    notes: [
      { id: 'note-1', staffPosition: staffPosition(firstPosition) },
      { id: 'note-2', staffPosition: staffPosition(secondPosition) },
    ],
  };
}

function scandicus(
  firstPosition: number,
  secondPosition: number,
  thirdPosition: number,
): ScandicusNeume {
  return {
    id: 'neume-scandicus',
    kind: 'scandicus',
    notes: [
      { id: 'note-scandicus-1', staffPosition: staffPosition(firstPosition) },
      { id: 'note-scandicus-2', staffPosition: staffPosition(secondPosition) },
      { id: 'note-scandicus-3', staffPosition: staffPosition(thirdPosition) },
    ],
  };
}

function torculus(
  firstPosition: number,
  secondPosition: number,
  thirdPosition: number,
): TorculusNeume {
  return {
    id: 'neume-torculus',
    kind: 'torculus',
    notes: [
      { id: 'note-torculus-1', staffPosition: staffPosition(firstPosition) },
      { id: 'note-torculus-2', staffPosition: staffPosition(secondPosition) },
      { id: 'note-torculus-3', staffPosition: staffPosition(thirdPosition) },
    ],
  };
}

describe('neume validation', () => {
  it('accepts a one-note punctum', () => {
    expect(isValidNeume(punctum)).toBe(true);
  });

  it('accepts an ascending podatus', () => {
    expect(isValidNeume(podatus(2, 4))).toBe(true);
  });

  it('accepts a descending clivis', () => {
    expect(isValidNeume(clivis(4, 2))).toBe(true);
  });

  it('rejects equal-pitch two-note neumes', () => {
    expect(isValidNeume(podatus(3, 3))).toBe(false);
    expect(isValidNeume(clivis(3, 3))).toBe(false);
  });

  it('rejects reversed podatus and clivis structures', () => {
    expect(isValidNeume(podatus(4, 2))).toBe(false);
    expect(isValidNeume(clivis(2, 4))).toBe(false);
  });

  it.each([
    [2, 3, 4],
    [2, 4, 7],
    [-1, 1, 6],
  ])(
    'accepts a strictly ascending Scandicus %s, %s, %s',
    (first, second, third) => {
      expect(isValidNeume(scandicus(first, second, third))).toBe(true);
    },
  );

  it.each([
    [2, 2, 4],
    [2, 4, 4],
    [3, 2, 4],
    [2, 5, 4],
  ])('rejects a non-ascending Scandicus %s, %s, %s', (first, second, third) => {
    expect(isValidNeume(scandicus(first, second, third))).toBe(false);
  });

  it('rejects malformed Scandicus cardinality at runtime', () => {
    const malformed = scandicus(2, 4, 7);

    malformed.notes.pop();

    expect(isValidNeume(malformed)).toBe(false);
  });

  it.each([
    [2, 5, 3],
    [2, 5, 2],
    [4, 5, 2],
  ])('accepts a rise-then-fall Torculus %s, %s, %s', (first, second, third) => {
    expect(isValidNeume(torculus(first, second, third))).toBe(true);
  });

  it.each([
    [2, 2, 1],
    [3, 2, 1],
    [2, 4, 4],
    [2, 4, 5],
  ])('rejects an invalid Torculus %s, %s, %s', (first, second, third) => {
    expect(isValidNeume(torculus(first, second, third))).toBe(false);
  });

  it('rejects malformed Torculus cardinality at runtime', () => {
    const malformed = torculus(2, 5, 3);

    malformed.notes.pop();

    expect(isValidNeume(malformed)).toBe(false);
  });
});

describe('neume lookup', () => {
  const document: ChantDocument = {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: 'Test chant',
    clef: { type: 'c', staffLine: 3 },
    syllables: [
      {
        id: 'syllable-1',
        text: 'Ky',
        startsAtNeumeId: punctum.id,
        boundaryBefore: 'word',
      },
    ],
    neumes: [
      fixtureNeume('punctum', punctum.id, punctum.notes),
      fixtureNeume('podatus', 'neume-podatus', podatus(2, 4).notes),
      fixtureNeume('scandicus', 'neume-scandicus', scandicus(2, 4, 7).notes),
      fixtureNeume('torculus', 'neume-torculus', torculus(2, 5, 3).notes),
    ],
  };

  it('finds a neume and its document index', () => {
    expect(findNeume(document, 'neume-podatus')).toEqual({
      neume: document.neumes[1],
      neumeIndex: 1,
    });
  });

  it('returns null for a missing neume', () => {
    expect(findNeume(document, 'missing')).toBeNull();
  });

  it('resolves a note to its owning neume', () => {
    expect(findNote(document, 'note-2')?.neume).toBe(document.neumes[1]);
  });

  it('resolves every Scandicus constituent and counts its three units', () => {
    const locatedScandicus = document.neumes[2];

    if (!locatedScandicus) {
      throw new Error('Missing Scandicus fixture');
    }

    expect(findNote(document, 'note-scandicus-1')?.noteIndex).toBe(0);
    expect(findNote(document, 'note-scandicus-2')?.noteIndex).toBe(1);
    expect(findNote(document, 'note-scandicus-3')?.noteIndex).toBe(2);
    expect(countNotes([locatedScandicus])).toBe(3);
    expect(locatedScandicus).toMatchObject({
      id: 'neume-scandicus',
    });
    expect(locatedScandicus.notes.map((note) => note.id)).toEqual([
      'note-scandicus-1',
      'note-scandicus-2',
      'note-scandicus-3',
    ]);
  });

  it('resolves Torculus constituents in semantic order', () => {
    const locatedTorculus = document.neumes[3];

    expect(findNote(document, 'note-torculus-1')?.noteIndex).toBe(0);
    expect(findNote(document, 'note-torculus-2')?.noteIndex).toBe(1);
    expect(findNote(document, 'note-torculus-3')?.noteIndex).toBe(2);
    expect(countNotes(locatedTorculus ? [locatedTorculus] : [])).toBe(3);
  });
});

describe('Torculus deletion normalization', () => {
  it.each([
    {
      noteId: 'note-torculus-1',
      kind: 'clivis',
      ids: ['note-torculus-2', 'note-torculus-3'],
    },
    {
      noteId: 'note-torculus-3',
      kind: 'podatus',
      ids: ['note-torculus-1', 'note-torculus-2'],
    },
  ] as const)('deleting $noteId produces $kind', ({ noteId, kind, ids }) => {
    const neume = fixtureNeume(
      'torculus',
      'neume-torculus',
      torculus(2, 5, 3).notes,
    );
    const normalized = normalizeNeumeAfterNoteDeletion(neume, noteId);

    expect(normalized && figureOf(normalized)).toMatchObject({
      id: neume.id,
      kind,
    });
    expect(normalized?.notes.map((note) => note.id)).toEqual(ids);
  });

  it.each([
    { positions: [2, 5, 3] as const, kind: 'podatus' },
    { positions: [4, 5, 2] as const, kind: 'clivis' },
  ])('normalizes unequal outer notes to $kind', ({ positions, kind }) => {
    const neume = fixtureNeume(
      'torculus',
      'neume-torculus',
      torculus(positions[0], positions[1], positions[2]).notes,
    );
    const normalized = normalizeNeumeAfterNoteDeletion(
      neume,
      'note-torculus-2',
    );

    expect(kindOf(normalized)).toBe(kind);
    expect(normalized?.notes).toEqual([neume.notes[0], neume.notes[2]]);
  });

  // ADR 0031 decision 5 (CN-5B-4, gate G-B): formerly returned the exact
  // Torculus.
  it('normalizes equal outer notes to a Bistropha', () => {
    const neume = fixtureNeume(
      'torculus',
      'neume-torculus',
      torculus(2, 5, 2).notes,
    );
    const normalized = normalizeNeumeAfterNoteDeletion(
      neume,
      'note-torculus-2',
    );

    expect(kindOf(normalized)).toBe('bistropha');
    expect(normalized?.notes).toEqual([neume.notes[0], neume.notes[2]]);
  });

  it('returns the exact Torculus when equal outer notes would keep a final mora', () => {
    const [first, second, third] = torculus(2, 5, 2).notes;
    const neume = fixtureNeume('torculus', 'neume-torculus', [
      first,
      second,
      { ...third, mora: 1 },
    ]);

    expect(normalizeNeumeAfterNoteDeletion(neume, 'note-torculus-2')).toBe(
      neume,
    );
  });
});
