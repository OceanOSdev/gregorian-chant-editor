import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantDocument,
  type PunctumNeume,
} from '../domain/chant-document';
import {
  applyDocumentEdit,
  createDocumentHistory,
  redoDocumentEdit,
  undoDocumentEdit,
} from '../state/document-history';
import { insertPunctum } from './insert-punctum';
import { fixtureNeume, storedFormMismatch } from '../domain/neume-test-support';

/** The candidate figure given to the typed wrapper (class F). */
function createPunctum(id: string, noteId = `${id}-note`): PunctumNeume {
  return {
    id,
    kind: 'punctum',
    notes: [{ id: noteId, staffPosition: staffPosition(3) }],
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
        startsAtNeumeId: 'neume-1',
        boundaryBefore: 'word',
      },
    ],
    neumes: [
      fixtureNeume('punctum', 'neume-1', [
        { id: 'note-1', staffPosition: staffPosition(3) },
      ]),
      fixtureNeume('punctum', 'neume-2', [
        { id: 'note-2', staffPosition: staffPosition(3) },
      ]),
    ],
  };
}

describe('insertPunctum', () => {
  it.each([
    { index: 0, ids: ['inserted', 'neume-1', 'neume-2'] },
    { index: 1, ids: ['neume-1', 'inserted', 'neume-2'] },
    { index: 2, ids: ['neume-1', 'neume-2', 'inserted'] },
  ])('inserts at neume boundary $index', ({ index, ids }) => {
    const inserted = insertPunctum(
      createDocument(),
      createPunctum('inserted'),
      index,
    );

    expect(inserted.neumes.map((neume) => neume.id)).toEqual(ids);
  });

  it('preserves supplied neume and note identities without mutation', () => {
    const document = createDocument();
    const punctum = createPunctum('stable-neume', 'stable-note');
    const inserted = insertPunctum(document, punctum, 1);

    expect(storedFormMismatch(inserted.neumes[1], punctum)).toBeNull();
    expect(inserted.neumes[1]?.notes[0]?.id).toBe('stable-note');
    expect(inserted.neumes[0]).toBe(document.neumes[0]);
    expect(inserted.neumes[2]).toBe(document.neumes[1]);
    expect(document.neumes).toHaveLength(2);
  });

  it('can be undone and redone and clears redo after replacement', () => {
    const document = createDocument();
    const inserted = applyDocumentEdit(
      createDocumentHistory(document),
      (current) => insertPunctum(current, createPunctum('inserted'), 1),
    );
    const undone = undoDocumentEdit(inserted);
    const redone = redoDocumentEdit(undone);
    const replacement = applyDocumentEdit(undone, (current) =>
      insertPunctum(current, createPunctum('replacement'), 1),
    );

    expect(undone.present).toBe(document);
    expect(redone.present).toBe(inserted.present);
    expect(replacement.future).toEqual([]);
    expect(replacement.present.neumes[1]?.id).toBe('replacement');
  });
});
