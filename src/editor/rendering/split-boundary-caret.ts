import type { ChantLayout } from '../layout/layout-chant';

export interface SplitBoundaryCaret {
  x: number;
  top: number;
  bottom: number;
}

/**
 * The decorative boundary shown while **Split group before note N** has focus
 * or hover (structural editing controls plan, section 3.1): a vertical caret
 * in the gap before the note, from committed layout only. It extends 12 units
 * past the staff, like the placement caret. Where the previous note's ink
 * reaches past the note's left edge (a stacked or overlapping head), the caret
 * sits at that left edge. Null when the note is the first of its group or not
 * laid out.
 */
export function splitBoundaryCaret(
  layout: ChantLayout,
  noteId: string,
): SplitBoundaryCaret | null {
  for (const system of layout.systems) {
    for (const neume of system.neumes) {
      const index = neume.notes.findIndex((note) => note.noteId === noteId);
      if (index < 0) continue;
      const previous = neume.notes[index - 1];
      const note = neume.notes[index];
      if (!previous || !note || !system.staffLines.length) return null;
      const previousRight = previous.x + previous.width;
      const lines = system.staffLines.map((line) => line.y);
      return {
        x: previousRight <= note.x ? (previousRight + note.x) / 2 : note.x,
        top: Math.min(...lines) - 12,
        bottom: Math.max(...lines) + 12,
      };
    }
  }
  return null;
}
