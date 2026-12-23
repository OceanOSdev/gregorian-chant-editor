import { describe, expect, it } from 'vitest';
import { staffPosition, type NoteGroup } from '../domain/chant-document';
import { documentOf } from '../commands/structural-neume-test-support';
import { layoutChant } from '../layout/layout-chant';
import { splitBoundaryCaret } from './split-boundary-caret';

const torculus: NoteGroup = {
  id: 'g',
  notes: [
    { id: 'a', staffPosition: staffPosition(0) },
    { id: 'b', staffPosition: staffPosition(1) },
    { id: 'c', staffPosition: staffPosition(0) },
  ],
};

describe('splitBoundaryCaret', () => {
  const layout = layoutChant(documentOf([torculus]));
  const system = layout.systems[0];
  const notes = system.neumes[0].notes;
  const lines = system.staffLines.map((line) => line.y);

  it('sits in the gap before the note and spans the staff', () => {
    for (const index of [1, 2]) {
      const caret = splitBoundaryCaret(layout, notes[index].noteId);
      const previous = notes[index - 1];
      if (!caret) throw new Error('no caret');
      expect(caret.x).toBeGreaterThanOrEqual(previous.x);
      expect(caret.x).toBeLessThanOrEqual(notes[index].x);
      expect(caret.top).toBe(Math.min(...lines) - 12);
      expect(caret.bottom).toBe(Math.max(...lines) + 12);
    }
  });

  it('is absent before a first note and for a note not laid out', () => {
    expect(splitBoundaryCaret(layout, 'a')).toBeNull();
    expect(splitBoundaryCaret(layout, 'missing')).toBeNull();
  });
});
