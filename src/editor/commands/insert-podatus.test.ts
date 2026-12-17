import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type PodatusNeume,
} from '../domain/chant-document';
import {
  applyDocumentEdit,
  createDocumentHistory,
  redoDocumentEdit,
  undoDocumentEdit,
} from '../state/document-history';
import { insertPodatus } from './insert-podatus';
import { fixtureNeume, storedFormMismatch } from '../domain/neume-test-support';

function punctum(id: string) {
  return fixtureNeume('punctum', `neume-${id}`, [
    { id, staffPosition: staffPosition(3) },
  ]);
}

function podatus(
  id = 'podatus',
  lowerNoteId = 'lower',
  upperNoteId = 'upper',
): PodatusNeume {
  return {
    id,
    kind: 'podatus',
    notes: [
      { id: lowerNoteId, staffPosition: staffPosition(2) },
      { id: upperNoteId, staffPosition: staffPosition(3) },
    ],
  };
}

function createDocument(): ChantDocument {
  return {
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
        startsAtNeumeId: 'neume-note-1',
        boundaryBefore: 'word',
      },
    ],
    neumes: [punctum('note-1'), punctum('note-2')],
  };
}

describe('insertPodatus', () => {
  it.each([
    { index: 0, ids: ['inserted', 'neume-note-1', 'neume-note-2'] },
    { index: 1, ids: ['neume-note-1', 'inserted', 'neume-note-2'] },
    { index: 2, ids: ['neume-note-1', 'neume-note-2', 'inserted'] },
  ])('inserts at neume boundary $index', ({ index, ids }) => {
    const inserted = insertPodatus(
      createDocument(),
      podatus('inserted'),
      index,
    );

    expect(inserted.neumes.map((neume) => neume.id)).toEqual(ids);
  });

  it('preserves supplied identities and unrelated references immutably', () => {
    const document = createDocument();
    const insertedPodatus = podatus(
      'stable-neume',
      'stable-lower',
      'stable-upper',
    );
    const inserted = insertPodatus(document, insertedPodatus, 1);

    expect(storedFormMismatch(inserted.neumes[1], insertedPodatus)).toBeNull();
    expect(inserted.neumes[1]?.notes.map((note) => note.id)).toEqual([
      'stable-lower',
      'stable-upper',
    ]);
    expect(inserted.neumes[0]).toBe(document.neumes[0]);
    expect(inserted.neumes[2]).toBe(document.neumes[1]);
    expect(document.neumes).toHaveLength(2);
  });

  it.each([
    { insertionIndex: -1, candidate: podatus() },
    { insertionIndex: 3, candidate: podatus() },
    {
      insertionIndex: 1,
      candidate: {
        ...podatus(),
        notes: [
          podatus().notes[0],
          {
            ...podatus().notes[1],
            staffPosition: staffPosition(2),
          },
        ],
      },
    },
    {
      insertionIndex: 1,
      candidate: podatus('neume-note-1'),
    },
  ])(
    'returns the original document for an invalid insertion',
    ({ insertionIndex, candidate }) => {
      const document = createDocument();

      expect(
        insertPodatus(document, candidate as PodatusNeume, insertionIndex),
      ).toBe(document);
    },
  );

  it('undoes and redoes the complete Podatus as one edit', () => {
    const document = createDocument();
    const insertedPodatus = podatus(
      'stable-neume',
      'stable-lower',
      'stable-upper',
    );
    const inserted = applyDocumentEdit(
      createDocumentHistory(document),
      (current) => insertPodatus(current, insertedPodatus, 1),
    );
    const undone = undoDocumentEdit(inserted);
    const redone = redoDocumentEdit(undone);

    expect(inserted.past).toHaveLength(1);
    expect(undone.present).toBe(document);
    expect(
      storedFormMismatch(redone.present.neumes[1], insertedPodatus),
    ).toBeNull();
  });
});
