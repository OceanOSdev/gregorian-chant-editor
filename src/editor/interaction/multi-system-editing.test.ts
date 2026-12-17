import { describe, expect, it } from 'vitest';
import { staffPosition, type ChantDocument } from '../domain/chant-document';
import { getSurvivingFocusNoteId } from './multi-system-editing';
import { fixtureNeume } from '../domain/neume-test-support';

const document: ChantDocument = {
  accidentals: [],
  clefChanges: [],
  divisions: [],
  lyricLanguage: 'la',
  title: 'Test',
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
      { id: 'note-1', staffPosition: staffPosition(2) },
    ]),
  ],
};

describe('multi-system focus targets', () => {
  it('restores only a grounded invoking note that survives', () => {
    expect(getSurvivingFocusNoteId(document, 'note-1')).toBe('note-1');
    expect(getSurvivingFocusNoteId(document, 'deleted')).toBeNull();
    expect(getSurvivingFocusNoteId(document, null)).toBeNull();
  });
});
