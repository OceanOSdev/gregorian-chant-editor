import { noteFormLabels } from '../domain/note-forms';
import {
  isCompoundDirectionalKind,
  type NoteAppearance,
} from '../domain/chant-document';
import type { GroupKind } from '../domain/mora';
import { groupDisplayName, neumeDisplayName } from '../domain/neume';
import {
  liquescentFigureNames,
  type LiquescentFigure,
} from '../domain/liquescence';

const ordinals = ['first', 'second', 'third', 'fourth', 'fifth'] as const;

/**
 * A note's accessible name. A note of an unnamed group (`kind` null) is
 * numbered within its group, which is named by its note count (CN-5A design,
 * section 1.3); figure notes keep their ordinal or positional names.
 */
export function getNoteAccessibleLabel(
  kind: GroupKind,
  noteIndex: number,
  noteCount = 0,
  figure?: LiquescentFigure,
): string {
  if (kind === null)
    return `Select note ${noteIndex + 1} of ${groupDisplayName(null, noteCount)}`;
  if (figure) {
    // ADR 0027: name the actual appearance and each constituent's order.
    const name = liquescentFigureNames[figure];
    if (figure === 'cephalicus')
      return noteIndex === 0
        ? `Select upper note of ${name}`
        : `Select lower liquescent note of ${name}`;
    return noteIndex === 0
      ? `Select lower note of ${name}`
      : `Select upper ${figure === 'epiphonus' ? 'liquescent ' : ''}note of ${name}`;
  }
  if (
    isCompoundDirectionalKind(kind) ||
    kind === 'pes-subpunctis' ||
    ((kind === 'scandicus' || kind === 'climacus') && noteCount > 3)
  )
    return `Select ${ordinals[noteIndex]} note of ${neumeDisplayName(kind, noteCount)}`;

  if (kind === 'podatus') {
    return noteIndex === 0
      ? 'Select lower note of podatus'
      : 'Select upper note of podatus';
  }

  if (kind === 'clivis') {
    return noteIndex === 0
      ? 'Select upper note of clivis'
      : 'Select lower note of clivis';
  }

  if (kind === 'scandicus') {
    if (noteIndex === 0) {
      return 'Select lowest note of scandicus';
    }

    return noteIndex === 1
      ? 'Select middle note of scandicus'
      : 'Select highest note of scandicus';
  }

  if (kind === 'torculus') {
    if (noteIndex === 0) {
      return 'Select first note of torculus';
    }

    return noteIndex === 1
      ? 'Select second note of torculus'
      : 'Select third note of torculus';
  }

  if (kind === 'bistropha' || kind === 'tristropha')
    return `Select ${['first', 'second', 'third'][noteIndex]} note of ${kind}`;
  if (kind === 'porrectus') {
    if (noteIndex === 0) {
      return 'Select first note of porrectus';
    }

    return noteIndex === 1
      ? 'Select second note of porrectus'
      : 'Select third note of porrectus';
  }

  if (kind === 'climacus') {
    if (noteIndex === 0) {
      return 'Select highest note of climacus';
    }

    return noteIndex === 1
      ? 'Select middle note of climacus'
      : 'Select lowest note of climacus';
  }

  return 'Select punctum';
}

export const wholeNeumeSelectionInstruction =
  'Shift plus Enter or Space selects a whole neume or extends the musical selection. Shift plus Left or Right extends by neume.';

export function getSelectedNeumeDescription(
  kind: GroupKind,
  isSelected: boolean,
  noteCount = 0,
  figure?: LiquescentFigure,
): string | null {
  if (!isSelected) {
    return null;
  }

  return `Whole ${figure ? liquescentFigureNames[figure] : groupDisplayName(kind, noteCount)} selected. Arrow Up or Arrow Down moves it. Delete or Backspace removes it.`;
}

export function getNoteModifierDescription(
  note: NoteAppearance,
  paired = false,
): string {
  return (
    (note.form ? '. ' + noteFormLabels[note.form] : '') +
    (note.mora
      ? paired
        ? '. Punctum mora, part of auctum duplex affecting final two notes'
        : '. Punctum mora'
      : '') +
    (note.episema ? '. Horizontal episema' : '') +
    (note.verticalEpisema ? '. Vertical episema' : '')
  );
}
