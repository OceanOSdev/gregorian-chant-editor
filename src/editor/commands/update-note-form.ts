import type {
  ChantDocument,
  ChantNote,
  NoteForm,
} from '../domain/chant-document';
import {
  findNote,
  groupOfFigure,
  hasGroupCardinality,
  mapGroupNotes,
  figureAs,
} from '../domain/neume';
import { isNoteForm } from '../domain/note-forms';

/** Omission is the canonical contextual/default form. */
export function updateNoteForm(
  document: ChantDocument,
  noteId: string,
  form: NoteForm | undefined,
): ChantDocument {
  const located = findNote(document, noteId);
  if (
    !located ||
    (form !== undefined && !isNoteForm(form)) ||
    located.note.form === form
  )
    return document;
  const note: ChantNote = { ...located.note };
  if (form === undefined) delete note.form;
  else note.form = form;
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
