import type { ChantDocument, ChantNote } from '../domain/chant-document';
import {
  getMoraScope,
  moraChoices,
  moraIndexes,
  type MoraScope,
} from '../domain/mora';
import {
  findNote,
  groupOfFigure,
  hasGroupCardinality,
  mapGroupNotes,
  figureAs,
} from '../domain/neume';
import { neumeLiquescence } from '../domain/liquescence';

export type NoteModifierEdit =
  | { kind: 'mora'; value: 0 | 1 }
  | { kind: 'episema' | 'verticalEpisema'; value: boolean };

/** One note, one semantic edit. Omitted properties are the canonical off state. */
export function updateNoteModifiers(
  document: ChantDocument,
  noteId: string,
  edit: NoteModifierEdit,
): ChantDocument {
  const located = findNote(document, noteId);
  if (!located) return document;
  const note: ChantNote = { ...located.note };
  if (edit.kind === 'mora') {
    if (![0, 1].includes(edit.value)) return document;
    if ((note.mora ?? 0) === edit.value) return document;
    if (edit.value === 0) delete note.mora;
    else note.mora = edit.value;
  } else if (edit.kind === 'episema' || edit.kind === 'verticalEpisema') {
    if (typeof edit.value !== 'boolean') return document;
    if (!!note[edit.kind] === edit.value) return document;
    if (edit.value) note[edit.kind] = true;
    else delete note[edit.kind];
  } else return document;
  // Keep the figure explicitly: `mapGroupNotes` keeps the classification,
  // and `figureAs` the declared kind while figures are stored (until CN-3d).
  const replace = (n: ChantNote) => (n.id === noteId ? note : n);
  const neume = located.neume;
  if (!hasGroupCardinality(neume)) return document;
  const mapped = mapGroupNotes(groupOfFigure(neume), replace);
  const updated = mapped && figureAs(neume.kind, mapped);
  if (!updated) return document;
  return {
    ...document,
    neumes: document.neumes.map((n) => (n === neume ? updated : n)),
  };
}

/** A scope edit targets its owning neume and changes the pair in one snapshot. */
export function updateMoraScope(
  document: ChantDocument,
  neumeId: string,
  scope: MoraScope,
): ChantDocument {
  const neume = document.neumes.find((n) => n.id === neumeId);
  if (
    !neume ||
    !moraChoices(neume.kind, neume.notes.length, neumeLiquescence(neume)).some(
      (c) => c.value === scope,
    ) ||
    getMoraScope(neume) === scope
  )
    return document;
  if (!hasGroupCardinality(neume)) return document;
  const indexes = moraIndexes(scope, neume.notes.length);
  const replace = (note: ChantNote, index: number): ChantNote => {
    const marked = indexes.includes(index);
    if (!!note.mora === marked) return note;
    const result = { ...note };
    if (marked) result.mora = 1;
    else delete result.mora;
    return result;
  };
  const mapped = mapGroupNotes(groupOfFigure(neume), replace);
  const updated = mapped && figureAs(neume.kind, mapped);
  if (!updated) return document;
  return {
    ...document,
    neumes: document.neumes.map((n) => (n === neume ? updated : n)),
  };
}
