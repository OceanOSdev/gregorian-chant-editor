import {
  staffPosition,
  type ChantDocument,
  type Clef,
  type ClefChange,
} from './domain/chant-document';
import { fixtureNeume } from './domain/neume-test-support';
/** A checked Punctum for documents and `insertNeume` (class G, CN-3c). */
export const punctum = (id: string, position = 2) =>
  fixtureNeume('punctum', id, [
    { id: `note-${id}`, staffPosition: staffPosition(position) },
  ]);
export const fixture = (): ChantDocument => ({
  accidentals: [],
  title: 'Clef passages',
  clef: { type: 'c', staffLine: 3 },
  clefChanges: [],
  divisions: [],
  lyricLanguage: 'la',
  syllables: [],
  neumes: ['A', 'B', 'E'].map((id) => punctum(id)),
});
export const change = (
  id: string,
  beforeNeumeId: string | null = 'B',
  beforeDivisionId: string | null = null,
  clef: Clef = { type: 'c', staffLine: 4 },
): ClefChange => ({ id, beforeNeumeId, beforeDivisionId, clef });
