import {
  boundaryAfter,
  createInsertionEntry,
  createNoteEntry,
  entryLocation,
  insertionBoundaryValid,
  insertionEndedMessage,
  insertionNewGroupMessage,
  evaluateNoteEntry,
  moveEntryCursor,
  resolveEntryActivation,
  type EntryAction,
  type NoteEntry,
  type NoteInsertion,
} from '../interaction/incremental-note-entry';
import type { AccidentalEditResult } from '../domain/accidentals';
import {
  liquescentFigure,
  liquescentFigureLabels,
  liquescentFigureNames,
} from '../domain/liquescence';
import { deleteAccidental } from '../commands/update-accidental';
import { reconcileAccidentals } from '../domain/accidentals';
import {
  eligibleAccidentalAnchors,
  placeAccidental,
} from '../commands/update-accidental';
import { noteFormLabels } from '../domain/note-forms';
import {
  copyMusicalPassage,
  pasteMusicalPassage,
  pasteRejectionMessage,
  type MusicalClipboard,
} from '../commands/musical-passage-clipboard';
import {
  resolveGraphicalClefPlacement,
  resolveKeyboardClefPlacement,
  type ClefPlacementCursor,
} from '../interaction/resolve-graphical-clef-placement';
import type { PaletteTool } from '../interaction/palette-navigation';
import {
  insertClefChangeCandidate,
  updateClefChangeCandidate,
  deleteClefChangeCandidate,
  hasChangedEffectivePitches,
  preserveClefMelodyResult,
  hasValidClefCandidate,
} from '../commands/edit-clef-change';
import { isValidClef } from '../domain/clef';
import {
  deriveScoreOrder,
  scoreBoundaryAt,
  resolveScoreBoundary,
} from '../domain/divisions';
import { updateClef } from '../commands/update-clef';
import {
  insertDivision,
  updateDivisionKind,
  deleteDivision,
} from '../commands/edit-division';
import { resolveScoreSlot } from '../interaction/resolve-score-slot';
import {
  insertionUnavailability,
  resolveStructuralEdit,
  type StructuralEditRequest,
} from './structural-edit-availability';
import {
  compoundDirectionalContours,
  groupNotes,
  isCompoundDirectionalKind,
  type ChantDocument,
  type Clef,
  type DivisionKind,
  type NoteForm,
  type ScoreInsertionBoundary,
} from '../domain/chant-document';
import { reassignLyricSyllable } from '../commands/reassign-lyric-syllable';
import {
  noteMoveRefusal,
  type StaffPositionDelta,
} from '../commands/move-note';
import {
  transitionLyrics,
  reconcileLyricEntry,
  lyricTargetId,
  isDirtyLyricEntry,
  type LyricAction,
  type LyricEntry,
} from './lyric-entry';
import {
  findNeume,
  findNote,
  groupDisplayName,
  isValidGroup,
  neumeDisplayName,
  neumeFigure,
  validateGroup,
} from '../domain/neume';
import { getGraphicalNeumeKind } from '../interaction/get-graphical-neume-kind';
import {
  insertEditorNeume,
  resolveEditorToolbarInsertion,
  resolveDivisionSideBoundary,
  type InsertionIds,
} from '../interaction/insert-editor-neume';
import { resolveGraphicalNeumePlacement } from '../interaction/resolve-graphical-neume-placement';
import type { MeasureLyricText } from '../layout/lyric-text-metrics';
import { layoutChant, type GraphicalNeumeKind } from '../layout/layout-chant';
import {
  applyDocumentEdit,
  createDocumentHistory,
  redoDocumentEdit,
  undoDocumentEdit,
  type DocumentEdit,
  type DocumentHistory,
} from './document-history';
import {
  neumeFamilyMembers,
  toolNoteForm,
  isPlacementTool,
  selectTool,
  type EditorTool,
  type FamilyVariant,
  type NeumeFamily,
} from './editor-tool';
import {
  clearSelection,
  reconcileSelection,
  selectNote,
  selectNeume,
  selectSyllable,
  selectionNeumeId,
  type EditorSelection,
  extendSelection,
  stepSelection,
  resolveNeumeRange,
} from './selection';

const noteFormRejection =
  'Edit rejected: preserve the ascending contour and supported context of the authored form. Change Form to default before removing its required partner.';

export type EditorFocusRequest =
  | { kind: 'accidental'; accidentalId: string }
  | { kind: 'clef-placement'; clefChangeId?: string }
  | { kind: 'note-entry' }
  | { kind: 'clef' }
  | { kind: 'clef-change'; clefChangeId: string }
  | { kind: 'division'; divisionId: string }
  | { kind: 'lyrics' }
  | { kind: 'lyric'; syllableId: string }
  | { kind: 'note'; noteId: string }
  | { kind: 'placement'; noteId: string }
  | { kind: 'palette'; tool: PaletteTool };

export interface ClefTransaction {
  accidentalLossCount?: number;
  /** Preflight count for the existing deletion choice, not a loss-confirmation flag. */
  noteheadLossCount?: number;
  noteheadCandidate?: ChantDocument;
  keepScoreFocus?: boolean;
  placementTool?: Extract<EditorTool, { kind: 'place-clef' }>;
  policyError?: string;
  original: ChantDocument;
  previousSelection: EditorSelection;
  id: string;
  boundary: ScoreInsertionBoundary | null;
  clef: Clef;
  candidate: ChantDocument | null;
}

export interface EditorSession {
  noteEntry?: NoteEntry;
  noteEntryLyricChoice?: { candidateId: string };
  /** Null means the handoff remains open after its music group disappeared. */
  noteEntryLyricReturn?: {
    groupId: string;
    pitch: NoteEntry['pitch'];
    /** The insertion boundary to restore, when the handoff left insertion. */
    insertion?: NoteInsertion;
    /**
     * The note selected when the handoff left insertion, restored by
     * identity on return: the boundary does not define the selection.
     */
    selectedNoteId?: string | null;
  } | null;
  accidentalTargetId: string | null;
  /** Transient app-session music snapshot; never in history or persistence. */
  clipboard: MusicalClipboard | null;
  /** Visible explanation of the last failed copy/paste; spoken once via announcement. */
  clipboardFeedback: string | null;
  noteFormError: string | null;
  /**
   * Increments with every engraving-edit rejection, so a repeated identical
   * reason remounts its single role="alert" and is announced again.
   */
  noteFormErrorSequence: number;
  clefInsertionPolicy: 'melody' | 'noteheads';
  clefInsertionError: string | null;
  keyboardClefPlacement: ClefPlacementCursor | null;
  clefTransaction: ClefTransaction | null;
  history: DocumentHistory;
  lyricMove: {
    syllableId: string;
    candidateId: string;
    previousLyrics: LyricEntry | null;
    previousSelection: EditorSelection;
  } | null;
  lyrics: LyricEntry | null;
  pendingHistory: {
    direction: 'undo' | 'redo';
    focusedNoteId: string | null;
    focusedDivisionId?: string | null;
  } | null;
  selection: EditorSelection;
  activeTool: EditorTool;
  rememberedKind: GraphicalNeumeKind;
  rememberedForm?: NoteForm;
  quilismaFigure: 'podatus' | 'scandicus';
  hoveredPoint: { x: number; y: number } | null;
  focusRequest: EditorFocusRequest | null;
  announcement: { sequence: number; text: string };
}

export type LyricMoveAction =
  | { type: 'start'; syllableId: string; newId: string }
  | { type: 'browse'; direction: -1 | 1 }
  | { type: 'commit'; neumeId?: string }
  | { type: 'cancel' };

/** Derive the open interval between neighboring anchors without trial edits. */
export function lyricMoveTargets(
  document: ChantDocument,
  syllableId: string,
): string[] {
  const index = document.syllables.findIndex((s) => s.id === syllableId);
  if (index < 0) return [];
  const syllable = document.syllables[index];
  const previous = document.syllables[index - 1];
  const following = document.syllables[index + 1];
  const lower = previous
    ? document.neumes.findIndex((n) => n.id === previous.startsAtNeumeId)
    : -1;
  const upper = following
    ? document.neumes.findIndex((n) => n.id === following.startsAtNeumeId)
    : document.neumes.length;
  if ((previous && lower < 0) || upper < 0) return [];
  const occupied = new Set(document.syllables.map((s) => s.startsAtNeumeId));
  return document.neumes
    .filter(
      (n, i) =>
        i > lower &&
        i < upper &&
        n.id !== syllable.startsAtNeumeId &&
        !occupied.has(n.id),
    )
    .map((n) => n.id);
}

export type ClefKeyboardCommand =
  'start' | 'previous' | 'next' | 'up' | 'down' | 'first' | 'last';

export type EditorAction =
  | (EntryAction & { measureLyrics?: MeasureLyricText })
  | ({ type: 'entry-lyrics'; authority: object } & (
      | { command: 'active' | 'choose'; groupId: string | null; newId: string }
      | { command: 'confirm'; neumeId: string; newId: string }
      | { command: 'browse'; direction: -1 | 1 }
      | { command: 'cancel' }
    ))
  | { type: 'return-to-note-entry'; newId: string }
  | { type: 'copy-passage' }
  | { type: 'paste-passage'; ids: readonly string[] }
  | { type: 'delete-accidental'; id: string }
  | { type: 'start-accidental-placement'; id: string }
  | { type: 'cancel-accidental-placement' }
  | { type: 'commit-accidental-placement'; noteId: string }
  | { type: 'clef-insertion-policy'; preserve: 'melody' | 'noteheads' }
  | { type: 'clef-keyboard'; command: ClefKeyboardCommand }
  | {
      type: 'place-clef';
      clefType: Clef['type'];
      id: string;
      point?: { x: number; y: number };
      measureLyrics?: MeasureLyricText;
    }
  | { type: 'step-clef-change'; id: string; direction: 1 | -1 }
  | {
      type: 'start-clef-change';
      id: string;
      boundary?: ScoreInsertionBoundary;
      keepScoreFocus?: boolean;
    }
  | { type: 'draft-clef-change'; clef: Clef }
  | { type: 'apply-clef-change'; remove?: boolean }
  | { type: 'cancel-clef-change' }
  | { type: 'confirm-clef-change'; preserve: 'melody' | 'noteheads' }
  | { type: 'change-clef'; clef: Clef }
  | {
      type: 'place-division';
      point: { x: number; y: number };
      kind: DivisionKind;
      id: string;
      measureLyrics?: MeasureLyricText;
    }
  | { type: 'change-division'; id: string; kind: DivisionKind }
  | { type: 'delete-division'; id: string }
  | {
      type: 'engraving-edit';
      edit: DocumentEdit;
      /** Visible role="alert" reason when the edit leaves the document unchanged. */
      rejection?: string;
      /** Announced when the edit changes the document. */
      announcement?: string;
    }
  | {
      /**
       * Split before, or merge with the previous group from, the selected
       * note (structural editing controls plan, section 3.1). Revalidated
       * against the latest document, selection and mode at commit.
       */
      type: 'structural-edit';
      request: StructuralEditRequest;
      /** The panel's role="alert" when it is open, else the polite region. */
      feedback: 'alert' | 'announce';
    }
  | {
      /**
       * Insert note before or after the selected note (structural editing
       * controls plan, PR 2): arms Note entry insertion at that boundary.
       * Revalidated against the latest document, selection and mode.
       */
      type: 'start-insertion';
      noteId: string;
      groupId: string;
      placement: 'before' | 'after';
      beforeNoteId: string | null;
    }
  | { type: 'lyric-move'; action: LyricMoveAction }
  | {
      type: 'start-lyrics-at-focus';
      target: Extract<EditorSelection, { kind: 'note' | 'syllable' }>;
      newId: string;
    }
  | { type: 'lyrics'; action: LyricAction; newId: string }
  | {
      type: 'resolve-history';
      choice: 'save' | 'discard' | 'cancel';
      newId: string;
    }
  | { type: 'arm'; tool: EditorTool; lyricCommitId?: string }
  | { type: 'focus-palette' }
  | { type: 'hover'; point: { x: number; y: number } | null }
  | {
      type: 'place';
      /** Immutable displayed font snapshot; never stored in semantic history. */
      measureLyrics?: MeasureLyricText;
      kind: GraphicalNeumeKind;
      point: { x: number; y: number };
      ids: InsertionIds;
    }
  | {
      type: 'insert';
      ids: InsertionIds;
      lyricCommitId?: string;
      boundary?: ScoreInsertionBoundary;
      divisionSide?: { divisionId: string; side: 'before' | 'after' };
    }
  | { type: 'select-tool' }
  | { type: 'extend-selection'; noteId: string; direction?: -1 | 1 }
  | { type: 'select'; selection: EditorSelection; focusNoteId?: string }
  | {
      type: 'edit';
      musicalSelectionEdit?: boolean;
      formDeletionNoteId?: string;
      edit: (document: ChantDocument) => ChantDocument | AccidentalEditResult;
      focusNoteId?: string;
      /** Set only by single-note pitch moves, which repeated-note groups reject. */
      noteMoveId?: string;
      /** The direction of that move, so a refusal can name its actual cause. */
      noteMoveDelta?: StaffPositionDelta;
      clearSelection?: boolean;
    }
  | {
      type: 'history';
      direction: 'undo' | 'redo';
      focusedNoteId: string | null;
      focusedDivisionId?: string | null;
    }
  | { type: 'focus-handled'; request: EditorFocusRequest };

type ActionOf<T extends EditorAction['type']> = Extract<
  EditorAction,
  { type: T }
>;

/*
 * Actions claimed by an owner phase of reduceEditorSession (see its comment)
 * before ordinary handling. Each phase handles its own actions whether or not
 * its mode is active, so none of these ever reaches reduceOrdinaryAction.
 */
/** Phases 1–2: clipboard and passage extension. */
type SelectionPhaseActionType =
  'copy-passage' | 'paste-passage' | 'extend-selection';
/** Phase 3: accidental deletion and explicit placement. */
type AccidentalActionType =
  | 'delete-accidental'
  | 'start-accidental-placement'
  | 'cancel-accidental-placement'
  | 'commit-accidental-placement';
/** Phase 4: clef transactions and in-score clef placement. */
type ClefActionType =
  | 'clef-insertion-policy'
  | 'clef-keyboard'
  | 'place-clef'
  | 'step-clef-change'
  | 'start-clef-change'
  | 'draft-clef-change'
  | 'apply-clef-change'
  | 'cancel-clef-change'
  | 'confirm-clef-change';
/** Phases 5–7: lyric move, pending-history resolution and lyric entry. */
type LyricPhaseActionType =
  | 'lyric-move'
  | 'resolve-history'
  | 'start-lyrics-at-focus'
  | 'lyrics'
  | 'entry-lyrics'
  | 'return-to-note-entry';
/** What reaches phase 4 once phases 1–3 have declined an action. */
type ModeAction = Exclude<
  EditorAction,
  { type: SelectionPhaseActionType | AccidentalActionType }
>;
/** Phase 8: tools, selection, insertion, divisions, edits, history and focus. */
type OrdinaryEditorAction = Exclude<
  ModeAction,
  { type: ClefActionType | LyricPhaseActionType }
>;

/** Document replacement starts a new session but may keep the app clipboard. */
export function createEditorSession(
  document: ChantDocument,
  clipboard: MusicalClipboard | null = null,
): EditorSession {
  return {
    accidentalTargetId: null,
    clipboard,
    clipboardFeedback: null,
    noteFormError: null,
    noteFormErrorSequence: 0,
    clefInsertionPolicy: 'melody',
    clefInsertionError: null,
    keyboardClefPlacement: null,
    clefTransaction: null,
    history: createDocumentHistory(document),
    lyricMove: null,
    lyrics: null,
    pendingHistory: null,
    selection: clearSelection(),
    activeTool: selectTool(),
    rememberedKind: 'punctum',
    quilismaFigure: 'podatus',
    hoveredPoint: null,
    focusRequest: null,
    announcement: { sequence: 0, text: '' },
  };
}

export function neumeName(kind: GraphicalNeumeKind | DivisionKind): string {
  if (
    kind === 'epiphonus' ||
    kind === 'cephalicus' ||
    kind === 'augmentative-pes'
  )
    return liquescentFigureLabels[kind];
  // Extended Scandicus/Climacus entries name their actual note count.
  const extended = /^(scandicus|climacus)-([45])$/.exec(kind);
  if (extended)
    return `${extended[1][0].toUpperCase()}${extended[1].slice(1)} (${extended[2]} notes)`;
  return (kind[0].toUpperCase() + kind.slice(1)).replace('-', ' ');
}

/** One visual entry name for controls and live-region messages. */
export function entryName(kind: GraphicalNeumeKind, form?: NoteForm): string {
  return form
    ? noteFormLabels[form] + (form === 'quilisma' ? ' ' + neumeName(kind) : '')
    : neumeName(kind);
}

function announce(state: EditorSession, text: string): EditorSession {
  return {
    ...state,
    announcement: { sequence: state.announcement.sequence + 1, text },
  };
}

/** Reconcile semantic targets without losing dirty lyric drafts. */
function reconcile(state: EditorSession): EditorSession {
  const document = state.history.present;
  const selection = reconcileSelection(document, state.selection);
  return {
    ...state,
    selection,
    lyrics: reconcileLyricEntry(document, state.lyrics),
  };
}

/**
 * A structural edit applies only in ordinary Select mode, outside lyric
 * entry and every pending workflow, so a queued action never applies after
 * an incompatible mode change; the request itself is then revalidated
 * against the selected note and its groups. Each success is one history
 * entry and keeps the selected note, which receives focus.
 */
function structuralEditBlocked(state: EditorSession) {
  return (
    state.activeTool.kind !== 'select' ||
    !!state.lyrics ||
    !!state.lyricMove ||
    !!state.pendingHistory ||
    !!state.clefTransaction ||
    !!state.accidentalTargetId ||
    !!state.noteEntryLyricChoice
  );
}

function reduceStructuralEdit(
  state: EditorSession,
  action: Extract<EditorAction, { type: 'structural-edit' }>,
): EditorSession {
  if (structuralEditBlocked(state)) return state;
  const outcome = resolveStructuralEdit(
    state.history.present,
    state.selection,
    action.request,
  );
  if (outcome.kind === 'refused')
    return action.feedback === 'alert'
      ? {
          ...state,
          noteFormError: outcome.message,
          noteFormErrorSequence: state.noteFormErrorSequence + 1,
        }
      : announce(state, outcome.message);
  const history = applyDocumentEdit(state.history, () => outcome.document);
  return announce(
    reconcile({
      ...state,
      history,
      noteFormError: null,
      hoveredPoint: null,
      focusRequest: { kind: 'note', noteId: action.request.noteId },
    }),
    outcome.announcement,
  );
}

/**
 * Arms Note entry insertion from the Group row, in the same modes as split
 * and merge, only while the note is still selected in that group with that
 * boundary, and only when the command's pitch-independent dry run admits
 * the group (plan, section 5.2). A refusal goes to the panel's alert.
 */
function reduceStartInsertion(
  state: EditorSession,
  action: Extract<EditorAction, { type: 'start-insertion' }>,
): EditorSession {
  if (structuralEditBlocked(state)) return state;
  const document = state.history.present;
  const refuse = (message: string): EditorSession => ({
    ...state,
    noteFormError: message,
    noteFormErrorSequence: state.noteFormErrorSequence + 1,
  });
  const entry =
    state.selection.kind === 'note' && state.selection.noteId === action.noteId
      ? createInsertionEntry(document, action.noteId, action.placement)
      : null;
  if (
    !entry?.insertion ||
    entry.insertion.groupId !== action.groupId ||
    entry.insertion.beforeNoteId !== action.beforeNoteId
  )
    return refuse('This note could not be inserted. Try again.');
  const unavailable = insertionUnavailability(document, action.groupId);
  if (unavailable) return refuse(unavailable.message);
  return announce(
    {
      ...state,
      activeTool: { kind: 'note-entry' },
      noteEntry: entry,
      noteEntryLyricChoice: undefined,
      noteFormError: null,
      keyboardClefPlacement: null,
      hoveredPoint: null,
      focusRequest: { kind: 'note-entry' },
    },
    entryLocation(document, entry) +
      '. Up and Down choose the pitch, Enter places it, Escape ends.',
  );
}

/**
 * Insertion ends in Select mode with the selection it has, or none if that
 * is gone, and focus on it; it never becomes a ready-to-start-group state.
 */
function endInsertion(state: EditorSession, message: string): EditorSession {
  const next: EditorSession = {
    ...state,
    activeTool: selectTool(),
    noteEntry: undefined,
    noteEntryLyricChoice: undefined,
    keyboardClefPlacement: null,
    hoveredPoint: null,
  };
  return announce(
    { ...next, focusRequest: getSelectFocusRequest(next) },
    message,
  );
}

export function getSelectFocusRequest(
  state: EditorSession,
): EditorFocusRequest {
  const document = state.history.present;
  const selection = state.selection;
  if (
    selection.kind === 'accidental' &&
    document.accidentals.some((a) => a.id === selection.accidentalId)
  )
    return { kind: 'accidental', accidentalId: selection.accidentalId };
  if (selection.kind === 'clef-change')
    return { kind: 'clef-change', clefChangeId: selection.clefChangeId };
  if (selection.kind === 'clef') return { kind: 'clef' };
  if (
    selection.kind === 'syllable' &&
    document.syllables.some((s) => s.id === selection.syllableId)
  )
    return { kind: 'lyric', syllableId: selection.syllableId };
  if (
    selection.kind === 'division' &&
    document.divisions.some((d) => d.id === selection.divisionId)
  )
    return { kind: 'division', divisionId: selection.divisionId };
  if (selection.kind === 'neume-range') {
    const endpoint = resolveNeumeRange(document, selection)
      ? findNeume(document, selection.endpointNeumeId)?.neume
      : null;
    return endpoint
      ? { kind: 'note', noteId: endpoint.notes[0].id }
      : { kind: 'palette', tool: 'select' };
  }
  const note =
    state.selection.kind === 'note'
      ? findNote(document, state.selection.noteId)
      : null;
  if (note) return { kind: 'note', noteId: note.note.id };
  const neume =
    state.selection.kind === 'neume'
      ? findNeume(document, state.selection.neumeId)?.neume
      : null;
  return neume
    ? { kind: 'note', noteId: neume.notes[0].id }
    : { kind: 'palette', tool: 'select' };
}

/**
 * Phase 8 of reduceEditorSession: ordinary actions once no exclusive mode has
 * claimed them. Pure event transitions: no browser work or ID generation in
 * React updaters.
 */
function reduceOrdinaryAction(
  state: EditorSession,
  action: OrdinaryEditorAction,
): EditorSession {
  const placing = isPlacementTool(state.activeTool);
  const neumePlacing = getGraphicalNeumeKind(state.activeTool);
  switch (action.type) {
    case 'entry-next':
    case 'entry-key':
    case 'entry-place':
      return reduceNoteEntry(state, action);
    case 'arm': {
      const kind = getGraphicalNeumeKind(action.tool);
      // Arming Note entry while inserting ends insertion and starts
      // ordinary Note entry, never insertion.
      if (action.tool.kind === 'note-entry' && state.noteEntry?.insertion)
        return announce(
          {
            ...state,
            noteEntry: undefined,
            noteFormError: null,
            hoveredPoint: null,
            focusRequest: null,
          },
          'Note entry. Choose a slot and pitch.',
        );
      if (
        action.tool.kind === 'select' ||
        (action.tool.kind === state.activeTool.kind &&
          toolNoteForm(action.tool) === toolNoteForm(state.activeTool) &&
          (action.tool.kind !== 'place-division' ||
            (state.activeTool.kind === 'place-division' &&
              action.tool.divisionKind === state.activeTool.divisionKind)) &&
          (action.tool.kind !== 'place-clef' ||
            (state.activeTool.kind === 'place-clef' &&
              action.tool.clefType === state.activeTool.clefType)))
      )
        return state;
      return announce(
        {
          ...state,
          noteFormError: null,
          selection:
            state.selection.kind === 'neume-range'
              ? clearSelection()
              : state.selection,
          activeTool: action.tool,
          keyboardClefPlacement: null,
          rememberedKind: kind ?? state.rememberedKind,
          rememberedForm: kind
            ? toolNoteForm(action.tool)
            : state.rememberedForm,
          quilismaFigure:
            kind &&
            toolNoteForm(action.tool) === 'quilisma' &&
            (kind === 'podatus' || kind === 'scandicus')
              ? kind
              : state.quilismaFigure,
          hoveredPoint: null,
          focusRequest: null,
        },
        action.tool.kind === 'note-entry'
          ? 'Note entry. Choose a slot and pitch.'
          : `Placing ${kind ? entryName(kind, toolNoteForm(action.tool)) : action.tool.kind === 'place-division' ? action.tool.divisionKind + ' division' : action.tool.kind === 'place-clef' ? action.tool.clefType.toUpperCase() + ' clef' : ''}.${state.selection.kind === 'neume-range' ? ' Passage selection cleared.' : ''}`,
      );
    }
    case 'focus-palette':
      return {
        ...state,
        focusRequest: {
          kind: 'palette',
          tool:
            state.rememberedForm === 'quilisma'
              ? 'quilisma'
              : state.rememberedForm === 'virga' ||
                  state.rememberedForm === 'inclinatum'
                ? state.rememberedForm
                : rememberedPaletteTool(state.rememberedKind),
        },
      };
    case 'hover':
      return {
        ...state,
        keyboardClefPlacement: action.point
          ? null
          : state.keyboardClefPlacement,
        hoveredPoint: placing ? action.point : null,
      };
    case 'select-tool':
      if (placing && state.noteEntry?.insertion)
        return endInsertion(state, 'Insertion ended. Select tool.');
      return !placing
        ? state
        : announce(
            {
              ...state,
              activeTool: selectTool(),
              keyboardClefPlacement: null,
              hoveredPoint: null,
              focusRequest: getSelectFocusRequest(state),
            },
            'Select tool.',
          );
    case 'select': {
      if (placing) return state;
      const next: EditorSession = {
        ...state,
        noteFormError: null,
        selection: reconcileSelection(state.history.present, action.selection),
        focusRequest: action.focusNoteId
          ? { kind: 'note', noteId: action.focusNoteId }
          : null,
      };
      return state.selection.kind === 'neume-range' &&
        next.selection.kind !== 'neume-range'
        ? announce(next, 'Passage selection cleared.')
        : next;
    }
    case 'insert':
    case 'place': {
      if (state.noteEntry) return state;
      if (action.type === 'place' && neumePlacing !== action.kind) return state;
      const kind = action.type === 'place' ? action.kind : state.rememberedKind;
      const document = state.history.present;
      const sideBoundary =
        action.type === 'insert' && action.divisionSide
          ? resolveDivisionSideBoundary(
              document,
              action.divisionSide.divisionId,
              action.divisionSide.side,
            )
          : null;
      if (action.type === 'insert' && action.divisionSide && !sideBoundary)
        return state;
      // Latest semantic state plus the displayed font snapshot serializes rapid clicks.
      const insertion =
        action.type === 'place'
          ? resolveGraphicalNeumePlacement(
              layoutChant(document, action.measureLyrics),
              kind,
              action.point,
            )
          : resolveEditorToolbarInsertion(
              document,
              state.selection,
              kind,
              sideBoundary ?? action.boundary,
            );
      if (
        !insertion &&
        action.type === 'insert' &&
        (state.selection.kind === 'division' ||
          state.selection.kind === 'clef-change')
      )
        return announce(
          state,
          state.selection.kind === 'clef-change'
            ? 'Choose Insert before clef or Insert after clef in the selected clef controls.'
            : 'Choose Insert before division or Insert after division.',
        );
      if (!insertion)
        return state.hoveredPoint ? { ...state, hoveredPoint: null } : state;
      const nextDocument = insertEditorNeume(
        document,
        insertion,
        action.ids,
        action.type === 'place'
          ? toolNoteForm(state.activeTool)
          : state.rememberedForm,
      );
      if (nextDocument === document) return state;
      const graphical = action.type === 'place';
      const noteId = action.ids.noteIds[0];
      const next: EditorSession = {
        ...state,
        history: applyDocumentEdit(state.history, () => nextDocument),
        selection: selectNote(noteId),
        activeTool: graphical ? state.activeTool : selectTool(),
        keyboardClefPlacement: null,
        hoveredPoint: null,
        focusRequest: { kind: graphical ? 'placement' : 'note', noteId },
      };
      const reconciled = reconcile(next);
      return announce(
        {
          ...reconciled,
          focusRequest:
            state.lyrics?.kind === 'end' && reconciled.lyrics?.kind !== 'end'
              ? { kind: 'lyrics' }
              : reconciled.focusRequest,
        },
        `${entryName(kind, action.type === 'place' ? toolNoteForm(state.activeTool) : state.rememberedForm)} added.`,
      );
    }
    case 'place-division': {
      if (
        state.activeTool.kind !== 'place-division' ||
        state.activeTool.divisionKind !== action.kind
      )
        return state;
      const document = state.history.present;
      const resolved = resolveScoreSlot(
        layoutChant(document, action.measureLyrics),
        action.point,
      );
      if (!resolved) return state;
      const boundary = resolved.slot.boundary;
      const next = insertDivision(
        document,
        {
          id: action.id,
          kind: action.kind,
          beforeNeumeId: boundary.beforeNeumeId,
        },
        boundary,
      );
      if (next === document) return state;
      return announce(
        {
          ...state,
          history: applyDocumentEdit(state.history, () => next),
          selection: { kind: 'division', divisionId: action.id },
          hoveredPoint: null,
          focusRequest: {
            kind: 'division',
            divisionId: action.id,
          },
        },
        `${neumeName(action.kind)} division added.`,
      );
    }
    case 'change-division':
    case 'delete-division': {
      if (placing) return state;
      const history = applyDocumentEdit(state.history, (doc) =>
        action.type === 'change-division'
          ? updateDivisionKind(doc, action.id, action.kind)
          : deleteDivision(doc, action.id),
      );
      if (history === state.history) return state;
      return reconcile({
        ...state,
        history,
        hoveredPoint: null,
        focusRequest:
          action.type === 'change-division'
            ? { kind: 'division', divisionId: action.id }
            : { kind: 'palette', tool: 'select' },
      });
    }
    case 'change-clef': {
      if (state.pendingHistory || state.lyricMove) return state;
      const history = applyDocumentEdit(state.history, (doc) =>
        updateClef(doc, action.clef),
      );
      return history === state.history
        ? state
        : announce(
            { ...state, history, hoveredPoint: null },
            `Initial ${action.clef.type.toUpperCase()} clef, line ${action.clef.staffLine}. Melody preserved.`,
          );
    }
    case 'engraving-edit': {
      if (state.pendingHistory || state.lyricMove) return state;
      const history = applyDocumentEdit(state.history, action.edit);
      // The visible role="alert" reason is the one announcement; repeating it
      // in the polite live region would announce the rejection twice.
      if (history === state.history)
        return action.rejection
          ? {
              ...state,
              noteFormError: action.rejection,
              noteFormErrorSequence: state.noteFormErrorSequence + 1,
            }
          : state;
      const next = { ...state, history, noteFormError: null };
      return action.announcement ? announce(next, action.announcement) : next;
    }
    case 'structural-edit':
      return reduceStructuralEdit(state, action);
    case 'start-insertion':
      return reduceStartInsertion(state, action);
    case 'edit': {
      if (
        state.selection.kind === 'neume-range' &&
        (action.musicalSelectionEdit ||
          action.noteMoveId ||
          action.formDeletionNoteId)
      )
        return state;
      const edited = action.edit(state.history.present);
      const result =
        'document' in edited ? edited : { document: edited, rejection: null };
      const history = applyDocumentEdit(state.history, () => result.document);
      if (history === state.history && action.noteMoveId) {
        // The rejection text names the present figure, derived here; a group
        // without one behaves like a missing neume.
        const moving = findNote(state.history.present, action.noteMoveId);
        const moved = moving ? neumeFigure(moving.neume) : null;
        const kind = moved?.kind;
        // An unnamed group's refusal is announced by its actual cause, from
        // the move command itself; without the direction it is not known.
        if (
          moving &&
          !moved &&
          result.rejection === null &&
          isValidGroup(moving.neume)
        ) {
          const refusal =
            action.noteMoveDelta === undefined
              ? null
              : noteMoveRefusal(
                  state.history.present,
                  action.noteMoveId,
                  action.noteMoveDelta,
                );
          return announce(
            state,
            refusal === 'reclassification'
              ? 'Edit rejected: moving this note would turn the group into a named neume. Select the whole group to move it.'
              : refusal === 'staff-range'
                ? 'Edit rejected: the note is already at the furthest supported staff position in this direction.'
                : 'Edit rejected: this note cannot be moved in this direction.',
          );
        }
        if (kind === 'bistropha' || kind === 'tristropha')
          return announce(
            state,
            'Edit rejected: all notes of this neume must remain at the same pitch. Select the whole neume to move the group.',
          );
        if (
          kind === 'pes-subpunctis' &&
          result.rejection !== 'ownership-conflict'
        )
          return announce(
            state,
            'Edit rejected: a pes subpunctis must rise to its second note and then strictly descend. Select the whole neume to move the group.',
          );
        if (
          kind &&
          isCompoundDirectionalKind(kind) &&
          result.rejection !== 'ownership-conflict'
        )
          return announce(
            state,
            `Edit rejected: a ${neumeDisplayName(kind, 4)} must keep its contour (${compoundDirectionalContours[kind].map((step) => (step > 0 ? 'up' : 'down')).join(', ')}). Select the whole neume to move the group.`,
          );
        if (
          moved &&
          (moved.kind === 'scandicus' || moved.kind === 'climacus') &&
          moved.notes.length > 3 &&
          result.rejection !== 'ownership-conflict'
        )
          return announce(
            state,
            `Edit rejected: every note of a ${neumeDisplayName(moved.kind, moved.notes.length)} must be strictly ${moved.kind === 'scandicus' ? 'higher' : 'lower'} than the previous note. Select the whole neume to move the group.`,
          );
      }
      const shortenedGroup = action.formDeletionNoteId
        ? findNote(state.history.present, action.formDeletionNoteId)?.neume
        : undefined;
      const shortened = shortenedGroup ? neumeFigure(shortenedGroup) : null;
      const shortenedKind = shortened?.kind;
      if (
        history === state.history &&
        action.formDeletionNoteId &&
        shortenedGroup &&
        !shortened &&
        result.rejection === null &&
        isValidGroup(shortenedGroup)
      ) {
        // The survivors' group names the cause. An unnamed group carries no
        // note form or liquescence, so authored notation on the survivors is
        // a mark; any other refusal gets the general explanation.
        const deletedId = action.formDeletionNoteId;
        const survivors = groupNotes(
          shortenedGroup.notes.filter((note) => note.id !== deletedId),
        );
        return announce(
          state,
          survivors &&
            validateGroup({ id: shortenedGroup.id, notes: survivors })
              .rejection === 'authored-notation'
            ? 'Edit rejected: a mark on a remaining note is not available on the shorter group. Remove it before deleting this note, or delete the whole group.'
            : 'Edit rejected: this note cannot be deleted from the group. Delete the whole group instead.',
        );
      }
      if (
        history === state.history &&
        shortened &&
        (shortened.kind === 'scandicus' || shortened.kind === 'climacus') &&
        shortened.notes.length > 3 &&
        result.rejection !== 'ownership-conflict'
      )
        // Survivors of a strict contour stay strict; only a surviving mark that
        // the shorter group does not allow can reject the deletion.
        return announce(
          state,
          `Edit rejected: a mark on a remaining note is not available on the shorter ${shortened.kind}. Remove it before deleting this note, or delete the whole neume.`,
        );
      if (
        history === state.history &&
        action.formDeletionNoteId &&
        result.rejection !== 'ownership-conflict' &&
        (shortenedKind === 'pes-subpunctis' ||
          (shortenedKind !== undefined &&
            isCompoundDirectionalKind(shortenedKind)))
      )
        return announce(
          state,
          'Edit rejected: deleting this note would leave a contour that no supported neume represents, such as two equal adjacent pitches, or a mark the resulting neume does not allow. Delete the whole neume instead.',
        );
      if (history === state.history)
        return action.formDeletionNoteId &&
          findNote(
            state.history.present,
            action.formDeletionNoteId,
          )?.neume.notes.some((n) => n.form)
          ? announce(
              {
                ...state,
                noteFormError: noteFormRejection,
              },
              noteFormRejection,
            )
          : result.rejection === 'ownership-conflict'
            ? announce(
                state,
                'Edit rejected: written accidentals would share the same B register in one neume. Remove a conflicting accidental before retrying.',
              )
            : state;
      const next = reconcile({
        ...state,
        history,
        selection: action.clearSelection ? clearSelection() : state.selection,
        hoveredPoint: null,
        focusRequest:
          !placing &&
          action.focusNoteId &&
          findNote(history.present, action.focusNoteId)
            ? { kind: 'note', noteId: action.focusNoteId }
            : null,
      });
      // ADR 0027 D5: deleting a constituent of a liquescent pair leaves an
      // ordinary Punctum in the same undoable edit; say so explicitly.
      const deletedFrom = action.formDeletionNoteId
        ? findNote(state.history.present, action.formDeletionNoteId)?.neume
        : undefined;
      const deletedFigure = deletedFrom ? neumeFigure(deletedFrom) : null;
      const figure = deletedFigure && liquescentFigure(deletedFigure);
      if (deletedFrom && figure && findNeume(history.present, deletedFrom.id))
        return announce(
          next,
          `Note deleted from the ${liquescentFigureNames[figure]}. The remaining note is now an ordinary punctum. Undo restores the ${liquescentFigureNames[figure]}.`,
        );
      return next;
    }
    case 'history': {
      const history = (
        action.direction === 'undo' ? undoDocumentEdit : redoDocumentEdit
      )(state.history);
      if (history === state.history) return state;
      const next = reconcile({
        ...state,
        history,
        hoveredPoint: null,
        focusRequest:
          !placing &&
          action.focusedNoteId &&
          findNote(history.present, action.focusedNoteId)
            ? { kind: 'note', noteId: action.focusedNoteId }
            : null,
      });
      if (
        !placing &&
        action.focusedDivisionId &&
        history.present.divisions.some((d) => d.id === action.focusedDivisionId)
      )
        return {
          ...next,
          focusRequest: {
            kind: 'division',
            divisionId: action.focusedDivisionId,
          },
        };
      if (!placing) return next;
      return announce(next, action.direction === 'undo' ? 'Undo.' : 'Redo.');
    }
    case 'focus-handled':
      return state.focusRequest === action.request
        ? { ...state, focusRequest: null }
        : state;
  }
}

function applyLyrics(
  state: EditorSession,
  action: LyricAction,
  newId: string,
): EditorSession {
  const document = state.history.present;
  let entry = state.lyrics;
  if (!entry && action.type === 'select') {
    if (!document.syllables.some((s) => s.id === action.syllableId))
      return state;
    entry = { kind: 'selected', syllableId: action.syllableId };
  }
  if (!entry && action.type === 'delete' && action.syllableId) {
    if (!document.syllables.some((s) => s.id === action.syllableId))
      return state;
    entry = { kind: 'selected', syllableId: action.syllableId };
  }
  if (
    !entry &&
    (action.type === 'delete' || action.type === 'advance') &&
    state.selection.kind === 'syllable'
  )
    entry = { kind: 'selected', syllableId: state.selection.syllableId };
  if (!entry && action.type === 'edit') {
    const syllable = document.syllables.find((s) => s.id === action.syllableId);
    if (!syllable) return state;
    entry = transitionLyrics(
      document,
      null,
      { type: 'start', neumeId: syllable.startsAtNeumeId },
      newId,
    ).entry;
  }
  const next = transitionLyrics(document, entry, action, newId);
  const target = lyricTargetId(next.document, next.entry);
  const selection =
    state.selection.kind === 'neume-range' &&
    !state.lyrics &&
    action.type === 'delete'
      ? reconcileSelection(next.document, state.selection)
      : next.entry?.kind === 'selected'
        ? selectSyllable(next.entry.syllableId)
        : target
          ? selectNeume(target)
          : state.selection;
  const updated: EditorSession = {
    ...state,
    history: applyDocumentEdit(state.history, () => next.document),
    lyrics:
      !state.lyrics && (action.type === 'select' || action.type === 'delete')
        ? null
        : next.entry,
    selection,
    activeTool: selectTool(),
    hoveredPoint: null,
    focusRequest: next.focus
      ? next.entry?.kind === 'selected'
        ? { kind: 'lyric', syllableId: next.entry.syllableId }
        : next.entry?.kind === 'ready'
          ? getSelectFocusRequest({ ...state, selection })
          : next.entry
            ? { kind: 'lyrics' }
            : getSelectFocusRequest({ ...state, selection })
      : null,
  };
  return next.message ? announce(updated, next.message) : updated;
}

/**
 * The single public editor transition. It offers each action to one owner in
 * a fixed order: the first owner that claims the action decides the result,
 * and an active exclusive mode swallows the actions of every later phase.
 * Change a rule inside the phase that owns it and keep this order intact:
 *
 * 1. Clipboard: `copy-passage` and `paste-passage` always answer, with visible
 *    feedback when `clipboardBlocked` reports an exclusive mode.
 * 2. Passage selection: `extend-selection` (lyric recovery keeps one
 *    whole-neume Retry target); a selected range rejects single-target
 *    `insert` and lyric `start`.
 * 3. Accidental placement: the four accidental actions; an active placement
 *    then swallows every action except `focus-handled`.
 * 4. Clef: step, policy and start may open or adjust a transaction; an active
 *    transaction owns every action except `focus-handled`, and any other
 *    action on a stale document restores it (an acknowledgement does not);
 *    without one, keyboard and pointer clef placement open and apply a
 *    transaction.
 * 5. Lyric move: anchor correction; an active move swallows every action
 *    except `focus-handled`.
 * 6. Pending history: only `resolve-history` and `focus-handled` answer.
 * 7. Lyric entry and the Note entry handoff: the temporary chooser owns
 *    target confirmation and holds placement. A dirty draft turns
 *    Undo/Redo into the pending prompt, and arming a non-clef tool or
 *    inserting (except from an end-of-score entry) saves the draft first.
 * 8. Ordinary actions: `reduceOrdinaryAction` (tools, selection, insertion,
 *    divisions, engraving edits, history and focus acknowledgement).
 *
 * After phases 4–8, `applyDocumentChangeEffects` reports restored accidental
 * placements, refocuses a removed selected accidental and clears a stale
 * engraving error. After every phase, a resized passage selection is
 * announced and stale clipboard feedback is cleared. Step and place clef
 * actions re-enter this reducer for their start, draft or apply step, so each
 * step receives the same effects.
 *
 * Ordering is not the only exclusion. Several earlier-phase handlers also
 * refuse while a later exclusive mode is active: `clipboardBlocked`,
 * `extendPassageSelection`, the accidental actions and the clef start, step,
 * policy and placement actions each check the lyric move, pending history or
 * clef transaction themselves. A new exclusive mode may therefore need the
 * same check in those earlier handlers, not only a guard in its own phase.
 */
export function reduceEditorSession(
  state: EditorSession,
  action: EditorAction,
): EditorSession {
  const next = announceRangeReconciliation(
    state,
    reduceOwnedAction(state, action),
  );
  return clearStaleClipboardFeedback(
    state,
    action,
    reconcileNoteEntry(
      state,
      reconcileNoteEntryLyricReturn(state, next, action),
      action,
    ),
  );
}

function reconcileNoteEntryLyricReturn(
  previous: EditorSession,
  next: EditorSession,
  action: EditorAction,
): EditorSession {
  const bookmark = next.noteEntryLyricReturn;
  if (bookmark === undefined) return next;
  const historyChanged =
    (action.type === 'history' || action.type === 'resolve-history') &&
    next.history !== previous.history;
  if (!next.lyrics || next.activeTool.kind !== 'select' || historyChanged) {
    return { ...next, noteEntryLyricReturn: undefined };
  }
  if (
    bookmark &&
    !bookmark.insertion &&
    !findNeume(next.history.present, bookmark.groupId)
  ) {
    return announce(
      { ...next, noteEntryLyricReturn: null },
      'The music return group is gone. Note entry will use the current selection.',
    );
  }
  return next;
}

function reconcileNoteEntry(
  previous: EditorSession,
  next: EditorSession,
  action: EditorAction,
): EditorSession {
  if (next.activeTool.kind !== 'note-entry') {
    return next.noteEntry
      ? { ...next, noteEntry: undefined, noteEntryLyricChoice: undefined }
      : next;
  }
  if (!next.noteEntry) {
    return {
      ...next,
      noteEntry: createNoteEntry(next.history.present, next.selection),
      focusRequest: { kind: 'note-entry' },
    };
  }
  if (
    next.history.present === previous.history.present ||
    action.type === 'entry-place' ||
    action.type === 'return-to-note-entry'
  )
    return next;
  const document = next.history.present;
  // Recovery rule (plan, section 3.3): the boundary survives a document
  // change only while its group and anchor do; otherwise insertion ends.
  const insertion = next.noteEntry.insertion;
  if (insertion) {
    if (!insertionBoundaryValid(document, insertion))
      return endInsertion(next, insertionEndedMessage);
    return {
      ...next,
      selection: insertionSelection(
        document,
        insertion,
        next.selection,
        action.type === 'history' && action.direction === 'redo'
          ? redoneInsertion(previous.history.present, document, insertion)
          : undefined,
      ),
      noteEntry: {
        ...next.noteEntry,
        authority: {},
        feedback: undefined,
        boundary: boundaryAfter(document, insertion.groupId),
      },
      noteEntryLyricChoice: undefined,
      focusRequest: { kind: 'note-entry' },
    };
  }
  const cursor = createNoteEntry(document, next.selection);
  const previousEntry = previous.noteEntry;
  const id = previousEntry?.groupId;
  if (id && findNeume(document, id)) {
    cursor.boundary = boundaryAfter(document, id);
  } else if (id) {
    const oldOrder = deriveScoreOrder(previous.history.present) ?? [];
    const order = deriveScoreOrder(document) ?? [];
    const oldIndex = oldOrder.findIndex((item) => item.entity.id === id);
    const remaining = new Map(
      order.map((item, index) => [item.entity.id, index]),
    );
    const following = oldOrder
      .slice(oldIndex + 1)
      .find((item) => remaining.has(item.entity.id));
    const preceding = oldOrder
      .slice(0, oldIndex)
      .findLast((item) => remaining.has(item.entity.id));
    const afterIndex = following && remaining.get(following.entity.id);
    const beforeIndex = preceding && remaining.get(preceding.entity.id);
    cursor.boundary = scoreBoundaryAt(
      order,
      afterIndex ?? (beforeIndex === undefined ? 0 : beforeIndex + 1),
    );
  } else if (
    previousEntry &&
    resolveScoreBoundary(document, previousEntry.boundary)
  ) {
    cursor.boundary = previousEntry.boundary;
  }
  return {
    ...next,
    noteEntry: cursor,
    noteEntryLyricChoice: undefined,
    focusRequest: { kind: 'note-entry' },
  };
}

export function lyricAnchorLocation(document: ChantDocument, id: string) {
  const index = document.neumes.findIndex((group) => group.id === id);
  const group = document.neumes[index];
  const figure = group && neumeFigure(group);
  return group && (figure || isValidGroup(group))
    ? `Group ${index + 1}, ${groupDisplayName(figure?.kind ?? null, group.notes.length)}`
    : 'No lyric anchor selected';
}

function reduceEntryLyrics(
  state: EditorSession,
  action: ActionOf<'entry-lyrics'>,
): EditorSession {
  const entry = state.noteEntry;
  if (!entry || entry.authority !== action.authority) return state;
  const document = state.history.present;
  const choice = state.noteEntryLyricChoice;
  const focusRequest = { kind: 'note-entry' } as const;
  if (choice) {
    if (action.command === 'cancel') {
      return announce(
        {
          ...state,
          noteEntryLyricChoice: undefined,
          noteEntry: { ...entry, authority: {} },
          focusRequest,
        },
        'Lyric anchor choice canceled. ' + entryLocation(document, entry) + '.',
      );
    }
    if (action.command === 'browse') {
      const index = document.neumes.findIndex(
        (group) => group.id === choice.candidateId,
      );
      const nextIndex =
        index < 0
          ? action.direction > 0
            ? 0
            : document.neumes.length - 1
          : index + action.direction;
      const candidate = document.neumes[nextIndex];
      if (!candidate) return state;
      return announce(
        {
          ...state,
          noteEntryLyricChoice: { candidateId: candidate.id },
          focusRequest,
        },
        'Lyric anchor. ' + lyricAnchorLocation(document, candidate.id) + '.',
      );
    }
    if (action.command !== 'confirm') return state;
  } else if (action.command !== 'active' && action.command !== 'choose') {
    return state;
  } else if (action.groupId !== entry.groupId) {
    return announce(
      state,
      'The active group changed. Try the Lyrics action again.',
    );
  }
  if (action.command === 'choose') {
    if (!entry.groupId || !findNeume(document, entry.groupId)) return state;
    return announce(
      {
        ...state,
        noteEntry: { ...entry, authority: {} },
        noteEntryLyricChoice: { candidateId: entry.groupId },
        focusRequest,
      },
      'Choose lyric anchor. ' +
        lyricAnchorLocation(document, entry.groupId) +
        '. Use Left or Right to browse and Enter to confirm.',
    );
  }
  const selection = state.selection;
  const neumeId =
    action.command === 'confirm'
      ? action.neumeId
      : (entry.groupId ??
        (selection.kind === 'syllable'
          ? (document.syllables.find(
              (syllable) => syllable.id === selection.syllableId,
            )?.startsAtNeumeId ?? null)
          : selectionNeumeId(document, selection)));
  if (action.command === 'confirm' && !findNeume(document, neumeId ?? '')) {
    return announce(
      state,
      'That group no longer exists. Choose another lyric anchor.',
    );
  }
  const musicGroup = entry.groupId && findNeume(document, entry.groupId)?.neume;
  const pitch = musicGroup ? musicGroup.notes.at(-1)?.staffPosition : undefined;
  const next = applyLyrics(state, { type: 'start', neumeId }, action.newId);
  if (!next.lyrics) {
    return announce(
      { ...state, noteEntry: { ...entry, feedback: next.announcement.text } },
      next.announcement.text,
    );
  }
  return {
    ...next,
    noteEntryLyricReturn: entry.insertion
      ? {
          groupId: entry.insertion.groupId,
          pitch: entry.pitch,
          insertion: entry.insertion,
          selectedNoteId:
            state.selection.kind === 'note' ? state.selection.noteId : null,
        }
      : musicGroup && pitch !== undefined
        ? { groupId: musicGroup.id, pitch }
        : choice
          ? null
          : undefined,
  };
}

function returnToNoteEntry(state: EditorSession, newId: string): EditorSession {
  const bookmark = state.noteEntryLyricReturn;
  if (bookmark === undefined || !state.lyrics) return state;
  const resolved = applyLyrics(state, { type: 'done' }, newId);
  if (resolved.lyrics) return resolved;
  const document = resolved.history.present;
  const lyricMessage =
    document !== state.history.present
      ? 'Syllable saved. '
      : resolved.announcement.text.startsWith('Empty edit')
        ? resolved.announcement.text + ' '
        : '';
  if (bookmark?.insertion)
    return returnToInsertion(
      resolved,
      bookmark.insertion,
      bookmark.pitch,
      bookmark.selectedNoteId ?? null,
      lyricMessage,
    );
  const noteEntry = createNoteEntry(document, resolved.selection);
  const group = bookmark && findNeume(document, bookmark.groupId);
  const lastNote = group ? group.neume.notes.at(-1) : undefined;
  if (group && bookmark) {
    noteEntry.boundary = boundaryAfter(document, bookmark.groupId);
    noteEntry.pitch = bookmark.pitch;
  } else {
    noteEntry.feedback =
      'The music return group is gone. Using the current selection.';
  }
  return announce(
    {
      ...resolved,
      noteEntry,
      noteEntryLyricReturn: undefined,
      activeTool: { kind: 'note-entry' },
      selection: lastNote ? selectNote(lastNote.id) : resolved.selection,
      focusRequest: { kind: 'note-entry' },
    },
    lyricMessage +
      (noteEntry.feedback ? noteEntry.feedback + ' ' : '') +
      'Note entry. ' +
      entryLocation(document, noteEntry) +
      '. Staff position ' +
      noteEntry.pitch +
      '.',
  );
}

/**
 * While inserting, a note of the group stays selected, so one Escape ends on
 * it. The selection is independent of the boundary: a selected note of the
 * group is kept by identity, except that a redo of an insertion selects the
 * note it restored (the last inserted). Otherwise, predictably, the note
 * before the boundary, else the anchor.
 */
function insertionSelection(
  document: ChantDocument,
  insertion: NoteInsertion,
  selection: EditorSelection,
  redoneNoteId?: string,
): EditorSelection {
  const notes = findNeume(document, insertion.groupId)?.neume.notes ?? [];
  if (redoneNoteId) return selectNote(redoneNoteId);
  if (
    selection.kind === 'note' &&
    notes.some((note) => note.id === selection.noteId)
  )
    return selection;
  const index =
    insertion.beforeNoteId === null
      ? notes.length
      : notes.findIndex((note) => note.id === insertion.beforeNoteId);
  const note = notes[index - 1] ?? notes[index];
  return note ? selectNote(note.id) : selection;
}

/**
 * The note a redo inserted into the insertion group, if the redo did exactly
 * that: the group gained one note, new to the document, and kept every other
 * note in order. Any other change (an undo, or a redo that restored notes
 * some other way) names none, so it never displaces a valid selection.
 */
function redoneInsertion(
  previous: ChantDocument,
  document: ChantDocument,
  insertion: NoteInsertion,
): string | undefined {
  const before = findNeume(previous, insertion.groupId)?.neume.notes;
  const after = findNeume(document, insertion.groupId)?.neume.notes;
  if (!before || !after || after.length !== before.length + 1) return;
  const added = after.findIndex((note, i) => note.id !== before[i]?.id);
  const note = after[added];
  if (!note || findNote(previous, note.id)) return;
  const rest = after.filter((_, i) => i !== added);
  return rest.every((candidate, i) => candidate.id === before[i]?.id)
    ? note.id
    : undefined;
}

/**
 * The lyrics return to insertion: the boundary is restored under the
 * recovery rule, with the note selected at the handoff kept while it is in
 * the group (else the note before the boundary, or the anchor); otherwise
 * insertion ends in Select on that note if it remains, never a dangling one.
 */
function returnToInsertion(
  resolved: EditorSession,
  insertion: NoteInsertion,
  pitch: NoteEntry['pitch'],
  selectedNoteId: string | null,
  lyricMessage: string,
): EditorSession {
  const document = resolved.history.present;
  const base = { ...resolved, noteEntryLyricReturn: undefined };
  const kept =
    selectedNoteId && findNote(document, selectedNoteId)
      ? selectNote(selectedNoteId)
      : null;
  if (!insertionBoundaryValid(document, insertion))
    return endInsertion(
      {
        ...base,
        selection: kept ?? reconcileSelection(document, base.selection),
      },
      lyricMessage + insertionEndedMessage,
    );
  const noteEntry: NoteEntry = {
    authority: {},
    groupId: insertion.groupId,
    nextGroup: false,
    boundary: boundaryAfter(document, insertion.groupId),
    pitch,
    insertion,
  };
  return announce(
    {
      ...base,
      noteEntry,
      activeTool: { kind: 'note-entry' },
      selection: insertionSelection(
        document,
        insertion,
        kept ?? base.selection,
      ),
      focusRequest: { kind: 'note-entry' },
    },
    lyricMessage +
      entryLocation(document, noteEntry) +
      '. Staff position ' +
      pitch +
      '.',
  );
}

function reduceNoteEntry(
  state: EditorSession,
  action: EntryAction & { measureLyrics?: MeasureLyricText },
): EditorSession {
  const entry = state.noteEntry;
  const authority =
    action.type === 'entry-place' ? action.shown.authority : action.authority;
  if (
    !entry ||
    state.activeTool.kind !== 'note-entry' ||
    entry.authority !== authority
  )
    return state;
  const document = state.history.present;
  // While inserting, no route starts or splits a group.
  if (
    entry.insertion &&
    (action.type === 'entry-next' ||
      (action.type === 'entry-place' && action.next))
  )
    return announce(
      { ...state, noteEntry: { ...entry, feedback: insertionNewGroupMessage } },
      insertionNewGroupMessage,
    );
  if (action.type === 'entry-next') {
    if (!entry.groupId) return state;
    const noteEntry = {
      ...entry,
      authority: {},
      nextGroup: !entry.nextGroup,
      feedback: undefined,
      boundary: boundaryAfter(document, entry.groupId),
    };
    return announce(
      { ...state, noteEntry, focusRequest: { kind: 'note-entry' } },
      noteEntry.nextGroup
        ? 'New group armed. Choose a pitch.'
        : entryLocation(document, noteEntry),
    );
  }
  if (action.type === 'entry-key') {
    const noteEntry = moveEntryCursor(document, entry, action.key);
    if (noteEntry === entry) return state;
    return announce(
      { ...state, noteEntry, focusRequest: { kind: 'note-entry' } },
      entryLocation(document, noteEntry) +
        '. Staff position ' +
        noteEntry.pitch +
        '.',
    );
  }
  const target = resolveEntryActivation(
    document,
    action.displayed?.document === document
      ? action.displayed.layout
      : layoutChant(document, action.measureLyrics),
    entry,
    action,
  );
  // A click outside the group's system, or a stale shown boundary, does
  // nothing while inserting.
  if (entry.insertion && !target) return state;
  const result = target && evaluateNoteEntry(document, target, action.ids);
  if (!result || !result.ok || !target) {
    const feedback =
      result && !result.ok
        ? result.message
        : 'That point no longer resolves to the entry target. Check the highlighted staff or slot and try again.';
    return announce(
      {
        ...state,
        noteEntry: {
          ...entry,
          feedback,
          authority: entry.groupId ? entry.authority : {},
        },
      },
      feedback,
    );
  }
  const { group, figure } = result;
  return announce(
    reconcile({
      ...state,
      history: applyDocumentEdit(state.history, () => result.document),
      selection: selectNote(action.ids.noteId),
      focusRequest: { kind: 'placement', noteId: action.ids.noteId },
      noteEntry: {
        ...entry,
        authority: entry.nextGroup ? {} : entry.authority,
        nextGroup: false,
        groupId: group.id,
        firstBoundary:
          target.kind !== 'start'
            ? entry.firstBoundary
            : !entry.groupId && !action.next
              ? target.boundary
              : undefined,
        pitch: target.pitch,
        feedback: undefined,
        boundary: boundaryAfter(result.document, group.id),
      },
    }),
    (target.kind === 'start' ? 'New group. ' : '') +
      groupDisplayName(figure?.kind ?? null, group.notes.length) +
      ', ' +
      plural(group.notes.length, 'note') +
      '.',
  );
}

/**
 * Phases 1–3 answer here and return their own result unchanged; phases 4–8
 * run in `reduceModeAction`, and only that result passes through
 * `applyDocumentChangeEffects`. The split marks where those effects apply, not
 * which phases are exclusive modes (accidental placement, phase 3, is one).
 */
function reduceOwnedAction(
  state: EditorSession,
  action: EditorAction,
): EditorSession {
  // 1. Clipboard
  if (action.type === 'copy-passage') return copyPassage(state);
  if (action.type === 'paste-passage') return pastePassage(state, action.ids);
  // 2. Passage selection
  if (action.type === 'extend-selection')
    return extendPassageSelection(state, action);
  if (state.selection.kind === 'neume-range') {
    if (action.type === 'insert')
      return announce(state, 'Select one insertion target first.');
    if (action.type === 'lyrics' && action.action.type === 'start')
      return announce(state, 'Select one lyric target first.');
  }
  // 3. Accidental placement
  if (
    action.type === 'delete-accidental' ||
    action.type === 'start-accidental-placement' ||
    action.type === 'cancel-accidental-placement' ||
    action.type === 'commit-accidental-placement'
  )
    return state.noteEntryLyricChoice
      ? state
      : reduceAccidentalAction(state, action);
  if (state.accidentalTargetId && action.type !== 'focus-handled') return state;
  // 4–8
  return applyDocumentChangeEffects(state, reduceModeAction(state, action));
}

/** A failed copy/paste explanation goes stale once music or selection moves on. */
function clearStaleClipboardFeedback(
  previous: EditorSession,
  action: EditorAction,
  next: EditorSession,
): EditorSession {
  return next.clipboardFeedback !== null &&
    action.type !== 'copy-passage' &&
    action.type !== 'paste-passage' &&
    (next.history.present !== previous.history.present ||
      next.selection !== previous.selection)
    ? { ...next, clipboardFeedback: null }
    : next;
}

/**
 * A document change (an undo/redo or edit) can clear or resize a passage
 * through reconciliation; announce that unless the transition already spoke.
 */
function announceRangeReconciliation(
  previous: EditorSession,
  next: EditorSession,
): EditorSession {
  if (
    previous.selection.kind !== 'neume-range' ||
    next.history.present === previous.history.present ||
    next.announcement.sequence !== previous.announcement.sequence
  )
    return next;
  const before = resolveNeumeRange(
    previous.history.present,
    previous.selection,
  );
  const after = resolveNeumeRange(next.history.present, next.selection);
  if (!before) return next;
  if (!after) return announce(next, 'Passage selection cleared.');
  return after.neumes.length === before.neumes.length
    ? next
    : announce(next, `${after.neumes.length} neumes selected.`);
}

/** Ordinary Select only: no lyric entry, move, prompt, clef or sign placement. */
export function clipboardBlocked(state: EditorSession): boolean {
  return Boolean(
    state.activeTool.kind !== 'select' ||
    state.lyrics ||
    state.lyricMove ||
    state.pendingHistory ||
    state.clefTransaction ||
    state.accidentalTargetId,
  );
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function placementNotice(count: number): string {
  return count
    ? ` ${plural(count, 'copied accidental')} anchored outside the passage ${count === 1 ? 'uses' : 'use'} default placement.`
    : '';
}

/** Speaks once (live region) and shows the same text beside the controls. */
function rejectClipboard(state: EditorSession, text: string): EditorSession {
  return announce({ ...state, clipboardFeedback: text }, text);
}

function copyPassage(state: EditorSession): EditorSession {
  if (clipboardBlocked(state))
    return rejectClipboard(
      state,
      'Copy unavailable. Return to Select and finish the current lyric, clef, accidental or history action first.',
    );
  const result = copyMusicalPassage(state.history.present, state.selection);
  if (!result.clipboard)
    return rejectClipboard(
      state,
      result.rejection === 'invalid-target'
        ? 'Nothing copied. Select a whole neume (Shift) or a passage to copy.'
        : 'Nothing copied: the selected music cannot be read.',
    );
  const { clipboard } = result;
  const divisions = clipboard.divisionCount
    ? ` and ${plural(clipboard.divisionCount, 'division')}`
    : '';
  return announce(
    { ...state, clipboard, clipboardFeedback: null },
    `Copied ${plural(clipboard.neumeCount, 'neume')}${divisions}.${placementNotice(clipboard.restoredPlacementCount)}`,
  );
}

function pastePassage(
  state: EditorSession,
  ids: readonly string[],
): EditorSession {
  if (clipboardBlocked(state))
    return rejectClipboard(
      state,
      'Paste unavailable. Return to Select and finish the current lyric, clef, accidental or history action first.',
    );
  const document = state.history.present;
  const result = pasteMusicalPassage(
    document,
    state.selection,
    state.clipboard,
    ids,
  );
  if (!result.document)
    return rejectClipboard(state, pasteRejectionMessage(result.rejection));
  const pasted = result.document;
  const [first] = result.pastedNeumeIds;
  const last = result.pastedNeumeIds.at(-1) ?? first;
  const focusNoteId = pasted.neumes.find((n) => n.id === last)?.notes[0].id;
  const clipboard = state.clipboard;
  return announce(
    {
      ...state,
      history: applyDocumentEdit(state.history, () => pasted),
      selection:
        first === last
          ? selectNeume(first)
          : {
              kind: 'neume-range',
              anchorNeumeId: first,
              endpointNeumeId: last,
            },
      noteFormError: null,
      clipboardFeedback: null,
      hoveredPoint: null,
      focusRequest: focusNoteId ? { kind: 'note', noteId: focusNoteId } : null,
    },
    `Pasted ${plural(result.pastedNeumeIds.length, 'neume')}.${placementNotice(clipboard?.restoredPlacementCount ?? 0)}`,
  );
}

/** Phase 2: grow, shrink or step a passage selection from a note. */
function extendPassageSelection(
  state: EditorSession,
  action: ActionOf<'extend-selection'>,
): EditorSession {
  // Recovery keeps its established Shift activation: one whole-neume Retry
  // target, never a range.
  if (state.lyrics?.kind === 'recovery' && !action.direction) {
    const note = findNote(state.history.present, action.noteId);
    return note
      ? reduceOwnedAction(state, {
          type: 'select',
          selection: selectNeume(note.neume.id),
          focusNoteId: action.noteId,
        })
      : state;
  }
  if (
    state.activeTool.kind !== 'select' ||
    state.lyrics ||
    state.lyricMove ||
    state.pendingHistory ||
    state.clefTransaction ||
    state.accidentalTargetId
  )
    return state;
  const document = state.history.present;
  if (!findNote(document, action.noteId)) return state;
  const result = action.direction
    ? stepSelection(document, state.selection, action.noteId, action.direction)
    : {
        selection: extendSelection(document, state.selection, action.noteId),
        focusNoteId: action.noteId,
      };
  if (!result) return state;
  const range = resolveNeumeRange(document, result.selection);
  return announce(
    {
      ...state,
      selection: result.selection,
      noteFormError: null,
      focusRequest: result.focusNoteId
        ? { kind: 'note', noteId: result.focusNoteId }
        : null,
    },
    range
      ? `${range.neumes.length} neumes selected. Escape clears selection.`
      : 'Whole neume selected.',
  );
}

/** Phase 3: sign deletion and the explicit placement-target mode. */
function reduceAccidentalAction(
  state: EditorSession,
  action: ActionOf<AccidentalActionType>,
): EditorSession {
  switch (action.type) {
    case 'delete-accidental': {
      // Like note and division edits, this leaves any lyric entry and its draft
      // intact; it cannot change the syllables or neumes that the entry targets.
      if (
        state.accidentalTargetId ||
        state.clefTransaction ||
        state.lyricMove ||
        state.pendingHistory
      )
        return state;
      const sign = state.history.present.accidentals.find(
        (a) => a.id === action.id,
      );
      if (!sign) return state;
      const document = deleteAccidental(state.history.present, action.id);
      return announce(
        {
          ...state,
          history: applyDocumentEdit(state.history, () => document),
          selection: reconcileSelection(document, state.selection),
          focusRequest: { kind: 'note', noteId: sign.ownerNoteId },
        },
        'Accidental deleted.',
      );
    }
    case 'start-accidental-placement': {
      if (
        state.accidentalTargetId ||
        state.clefTransaction ||
        state.lyricMove ||
        state.pendingHistory ||
        state.lyrics ||
        state.activeTool.kind !== 'select'
      )
        return state;
      const ids = eligibleAccidentalAnchors(state.history.present, action.id);
      return ids.length
        ? announce(
            {
              ...state,
              selection:
                state.selection.kind === 'neume-range'
                  ? { kind: 'accidental', accidentalId: action.id }
                  : state.selection,
              accidentalTargetId: action.id,
              focusRequest: { kind: 'note', noteId: ids[0] },
            },
            'Choose an eligible earlier note. Enter places the accidental; Escape cancels.',
          )
        : announce(state, 'No eligible earlier note.');
    }
    case 'cancel-accidental-placement':
      return state.accidentalTargetId
        ? announce(
            {
              ...state,
              accidentalTargetId: null,
              focusRequest: {
                kind: 'accidental',
                accidentalId: state.accidentalTargetId,
              },
            },
            'Accidental placement canceled.',
          )
        : state;
    case 'commit-accidental-placement': {
      if (!state.accidentalTargetId) return state;
      const id = state.accidentalTargetId;
      const candidate = placeAccidental(
        state.history.present,
        id,
        action.noteId,
      );
      if (candidate === state.history.present) {
        if (
          state.history.present.accidentals.some(
            (a) => a.id === id && a.placement?.noteId === action.noteId,
          )
        )
          return announce(
            {
              ...state,
              accidentalTargetId: null,
              focusRequest: { kind: 'accidental', accidentalId: id },
            },
            'Accidental placement unchanged.',
          );
        return announce(
          state,
          'That note is not an eligible placement target.',
        );
      }
      return announce(
        {
          ...state,
          accidentalTargetId: null,
          history: applyDocumentEdit(state.history, () => candidate),
          focusRequest: { kind: 'accidental', accidentalId: id },
        },
        'Accidental placement updated.',
      );
    }
  }
}

/**
 * Effects shared by every phase 4–8 transition that changes the document:
 * announce placements restored by accidental reconciliation, refocus the
 * owner when the selected accidental disappears, and clear a stale engraving
 * error.
 */
function applyDocumentChangeEffects(
  state: EditorSession,
  transitioned: EditorSession,
): EditorSession {
  let next = transitioned;
  if (next.history.present !== state.history.present) {
    const before = state.history.present,
      after = next.history.present;
    const restored = before.accidentals.filter(
      (a) =>
        a.placement &&
        after.accidentals.some((b) => b.id === a.id && !b.placement),
    ).length;
    if (restored)
      next = announce(
        next,
        `${restored} accidental placement${restored === 1 ? '' : 's'} restored to before the owning neume.`,
      );
    if (state.selection.kind === 'accidental') {
      const id = state.selection.accidentalId;
      if (!after.accidentals.some((a) => a.id === id)) {
        const owner = before.accidentals.find((a) => a.id === id)?.ownerNoteId;
        next = {
          ...next,
          selection: reconcileSelection(after, next.selection),
          focusRequest:
            owner && findNote(after, owner)
              ? { kind: 'note', noteId: owner }
              : getSelectFocusRequest({ ...next, selection: clearSelection() }),
        };
      }
    }
  }
  return next.history.present !== state.history.present &&
    next.noteFormError !== null
    ? { ...next, noteFormError: null }
    : next;
}

/**
 * Phases 4–8: clef, lyric move, pending history, lyric entry, then ordinary
 * actions. Each early `return state` below either lets an active mode claim an
 * action that a later phase would otherwise handle, or drops a phase's own
 * action while its mode is inactive (clef resolution without a transaction,
 * `resolve-history` without a prompt).
 */
function reduceModeAction(
  state: EditorSession,
  action: ModeAction,
): EditorSession {
  // 4. Clef: these actions may open or adjust a transaction themselves.
  if (action.type === 'step-clef-change') return stepClefChange(state, action);
  if (action.type === 'clef-insertion-policy')
    return setClefInsertionPolicy(state, action);
  if (action.type === 'start-clef-change')
    return startClefChange(state, action);
  // An open transaction owns all editing until it is applied or canceled.
  const transaction = state.clefTransaction;
  if (transaction)
    return action.type === 'focus-handled'
      ? reduceOrdinaryAction(state, action)
      : resolveClefTransaction(state, transaction, action);
  // These resolve an open transaction and are inert without one.
  if (
    action.type === 'draft-clef-change' ||
    action.type === 'apply-clef-change' ||
    action.type === 'confirm-clef-change' ||
    action.type === 'cancel-clef-change'
  )
    return state;
  if (action.type === 'clef-keyboard')
    return moveKeyboardClefCursor(state, action);
  if (action.type === 'place-clef') return placeClef(state, action);
  // 5. Lyric move (the anchor chooser, phase 7, also drops stale move actions)
  if (action.type === 'lyric-move')
    return state.noteEntryLyricChoice
      ? state
      : reduceLyricMove(state, action.action);
  // Temporary reassignment owns editing until explicit commit or cancellation.
  if (state.lyricMove && action.type !== 'focus-handled') return state;
  // 6. Pending history: the Save / Discard / Cancel prompt owns editing.
  if (state.pendingHistory) {
    if (action.type === 'focus-handled')
      return reduceOrdinaryAction(state, action);
    return action.type === 'resolve-history'
      ? resolvePendingHistory(state, state.pendingHistory, action)
      : state;
  }
  // 7. Lyric entry
  if (action.type === 'entry-lyrics') return reduceEntryLyrics(state, action);
  if (state.noteEntryLyricChoice) {
    if (action.type === 'select-tool' && state.noteEntry) {
      return reduceEntryLyrics(state, {
        type: 'entry-lyrics',
        command: 'cancel',
        authority: state.noteEntry.authority,
      });
    }
    if (action.type !== 'focus-handled' && action.type !== 'history')
      return state;
  }
  if (action.type === 'return-to-note-entry')
    return returnToNoteEntry(state, action.newId);
  if (action.type === 'start-lyrics-at-focus')
    return startLyricsAtFocus(state, action);
  if (action.type === 'lyrics')
    return applyLyrics(state, action.action, action.newId);
  // Resolution answers only a pending prompt (phase 6).
  if (action.type === 'resolve-history') return state;
  // A dirty draft defers Undo/Redo into the Save / Discard / Cancel prompt.
  if (action.type === 'history' && isDirtyLyricEntry(state.lyrics))
    return {
      ...state,
      pendingHistory: {
        direction: action.direction,
        focusedNoteId: action.focusedNoteId,
        focusedDivisionId: action.focusedDivisionId,
      },
      focusRequest: null,
    };
  // Arming a non-clef tool or inserting saves the draft first.
  if (
    ((action.type === 'arm' && action.tool.kind !== 'place-clef') ||
      (action.type === 'insert' && state.lyrics?.kind !== 'end')) &&
    state.lyrics
  ) {
    const resolved = applyLyrics(
      state,
      { type: 'done' },
      action.lyricCommitId ?? '',
    );
    // Fresh lyric IDs, like musical IDs, enter through event handling.
    if (resolved.lyrics) return resolved;
    return reduceOrdinaryAction(resolved, action);
  }
  // 8. Ordinary actions
  const next = reduceOrdinaryAction(state, action);
  if (next.lyrics?.kind === 'recovery' && state.lyrics?.kind !== 'recovery')
    return announce(
      { ...next, focusRequest: { kind: 'lyrics' } },
      'Draft target changed. Your text is preserved; retry at a free neume or discard.',
    );
  return next;
}

/** Arrow-key line changes draft an authored clef, opening a transaction when needed. */
function stepClefChange(
  state: EditorSession,
  action: ActionOf<'step-clef-change'>,
): EditorSession {
  const transaction = state.clefTransaction;
  if (
    (action.direction !== 1 && action.direction !== -1) ||
    isPlacementTool(state.activeTool) ||
    state.pendingHistory ||
    state.lyricMove ||
    (transaction &&
      (transaction.id !== action.id ||
        transaction.boundary ||
        transaction.candidate ||
        transaction.original !== state.history.present))
  )
    return state;
  const clef =
    transaction?.clef ??
    state.history.present.clefChanges.find((c) => c.id === action.id)?.clef;
  if (!clef) return state;
  const staffLine = clef.staffLine + action.direction;
  if (staffLine !== 1 && staffLine !== 2 && staffLine !== 3 && staffLine !== 4)
    return state;
  const pending = transaction
    ? state
    : reduceEditorSession(state, {
        type: 'start-clef-change',
        id: action.id,
        keepScoreFocus: true,
      });
  return announce(
    reduceEditorSession(pending, {
      type: 'draft-clef-change',
      clef: { ...clef, staffLine },
    }),
    `Draft ${clef.type.toUpperCase()} clef, staff line ${staffLine}. Apply commits; Escape cancels.`,
  );
}

/** Keep pitches or Keep note positions; fixed once a candidate awaits confirmation. */
function setClefInsertionPolicy(
  state: EditorSession,
  action: ActionOf<'clef-insertion-policy'>,
): EditorSession {
  const transaction = state.clefTransaction;
  if (
    transaction?.candidate ||
    state.pendingHistory ||
    state.lyricMove ||
    (action.preserve !== 'melody' && action.preserve !== 'noteheads')
  )
    return state;
  return {
    ...state,
    clefInsertionPolicy: action.preserve,
    clefInsertionError: null,
    clefTransaction: transaction
      ? { ...transaction, policyError: undefined }
      : null,
  };
}

/** Open a transaction for an authored clef or a new clef at a boundary. */
function startClefChange(
  state: EditorSession,
  action: ActionOf<'start-clef-change'>,
): EditorSession {
  const transaction = state.clefTransaction;
  if (
    transaction ||
    state.pendingHistory ||
    state.lyricMove ||
    isPlacementTool(state.activeTool)
  )
    return state;
  const document = state.history.present;
  const existing = document.clefChanges.find((c) => c.id === action.id);
  if (
    action.boundary
      ? !resolveScoreBoundary(document, action.boundary)
      : !existing
  )
    return state;
  // Preserve the exact lyric draft; the transaction owns all editing until resolved.
  return {
    ...state,
    activeTool: selectTool(),
    hoveredPoint: null,
    focusRequest: null,
    selection:
      state.selection.kind === 'neume-range'
        ? { kind: 'clef-change', clefChangeId: action.id }
        : state.selection,
    clefTransaction: {
      keepScoreFocus: action.keepScoreFocus,
      original: document,
      previousSelection: state.selection,
      id: action.id,
      boundary: action.boundary ?? null,
      clef: existing?.clef ?? { type: 'c', staffLine: 3 },
      candidate: null,
    },
  };
}

/**
 * Resolve an action while a clef transaction is open. Cancel, or any action
 * after the document changed underneath the transaction, restores the prior
 * context. Draft edits the pending clef, Apply builds the candidate and
 * Confirm answers its pitch or accidental-loss prompt; every other action is
 * a no-op until the transaction resolves.
 */
function resolveClefTransaction(
  state: EditorSession,
  transaction: ClefTransaction,
  action: ModeAction,
): EditorSession {
  if (
    action.type === 'cancel-clef-change' ||
    transaction.original !== state.history.present
  )
    return restoreClefTransaction(state, transaction);
  if (
    action.type === 'draft-clef-change' &&
    !transaction.candidate &&
    isValidClef(action.clef)
  )
    return {
      ...state,
      clefTransaction: {
        ...transaction,
        clef: { ...action.clef },
        policyError: undefined,
      },
    };
  if (action.type === 'apply-clef-change' && !transaction.candidate)
    return applyClefTransaction(state, transaction, action.remove);
  if (action.type === 'confirm-clef-change' && transaction.candidate)
    return confirmClefTransaction(
      state,
      transaction,
      transaction.candidate,
      action.preserve,
    );
  return state;
}

/** Close without an edit and return to the invoking selection and control. */
function restoreClefTransaction(
  state: EditorSession,
  transaction: ClefTransaction,
): EditorSession {
  const selection = reconcileSelection(
    state.history.present,
    transaction.previousSelection,
  );
  return {
    ...state,
    clefTransaction: null,
    selection,
    focusRequest: transaction.placementTool
      ? { kind: 'clef-placement' }
      : !transaction.boundary &&
          state.history.present.clefChanges.some((c) => c.id === transaction.id)
        ? { kind: 'clef-change', clefChangeId: transaction.id }
        : getSelectFocusRequest({ ...state, selection }),
  };
}

/**
 * Build the insertion, update or removal candidate. Placement-tool insertions
 * and authored-clef edits apply the shared pitch policy at once; a removal or
 * boundary insertion that changes effective pitches waits for Confirm.
 */
function applyClefTransaction(
  state: EditorSession,
  transaction: ClefTransaction,
  remove: boolean | undefined,
): EditorSession {
  const candidate = remove
    ? deleteClefChangeCandidate(transaction.original, transaction.id)
    : transaction.boundary
      ? insertClefChangeCandidate(
          transaction.original,
          {
            id: transaction.id,
            clef: transaction.clef,
            beforeNeumeId: transaction.boundary.beforeNeumeId,
            beforeDivisionId: transaction.boundary.beforeDivisionId,
          },
          transaction.boundary,
        )
      : updateClefChangeCandidate(
          transaction.original,
          transaction.id,
          transaction.clef,
        );
  if (candidate === transaction.original)
    return restoreClefTransaction(state, transaction);
  if (!hasValidClefCandidate(candidate) && transaction.placementTool) {
    const message =
      'Cannot insert clef: existing note positions are unsafe. Correct the score and retry.';
    return announce(
      {
        ...restoreClefTransaction(state, transaction),
        clefInsertionError: message,
      },
      message,
    );
  }
  if (!hasValidClefCandidate(candidate)) {
    const message =
      'Clef change rejected: unsafe note positions. Cancel or revise the draft.';
    return announce(
      { ...state, clefTransaction: { ...transaction, policyError: message } },
      message,
    );
  }
  if (transaction.placementTool || (!remove && !transaction.boundary)) {
    const preservation =
      state.clefInsertionPolicy === 'melody'
        ? preserveClefMelodyResult(transaction.original, candidate)
        : { document: candidate, reason: null };
    const selected = preservation.document;
    if (!selected || !hasValidClefCandidate(selected)) {
      const reason = preservationFailureText(preservation.reason);
      const message = transaction.placementTool
        ? `Cannot insert with Keep pitches: ${reason}. Choose Keep note positions or a different clef and retry.`
        : `Cannot apply Keep pitches: ${reason}. Choose Keep note positions or revise the draft and retry Apply.`;
      return announce(
        transaction.placementTool
          ? {
              ...restoreClefTransaction(state, transaction),
              clefInsertionError: message,
            }
          : {
              ...state,
              clefTransaction: { ...transaction, policyError: message },
            },
        message,
      );
    }
    return commitClefCandidate(state, transaction, selected, {
      finalized: state.clefInsertionPolicy === 'melody',
      lossConfirmed: false,
    });
  }
  if (hasChangedEffectivePitches(transaction.original, candidate)) {
    const repaired = reconcileAccidentals(transaction.original, candidate);
    return {
      ...state,
      clefTransaction: {
        ...transaction,
        candidate,
        noteheadCandidate: repaired ?? undefined,
        noteheadLossCount: repaired
          ? transaction.original.accidentals.length -
            repaired.accidentals.length
          : 0,
      },
    };
  }
  return commitClefCandidate(state, transaction, candidate, {
    finalized: false,
    lossConfirmed: false,
  });
}

/** Answer the pending Preserve melody / Preserve noteheads (or loss) prompt. */
function confirmClefTransaction(
  state: EditorSession,
  transaction: ClefTransaction,
  pending: ChantDocument,
  preserve: 'melody' | 'noteheads',
): EditorSession {
  // Accidental loss can only be accepted by keeping note positions.
  if (transaction.accidentalLossCount && preserve !== 'noteheads') return state;
  if (preserve === 'melody') {
    const preservation = preserveClefMelodyResult(
      transaction.original,
      pending,
    );
    if (!preservation.document) {
      const policyError = `Cannot preserve melody: ${preservationFailureText(preservation.reason)}. Choose Preserve noteheads or cancel.`;
      return announce(
        { ...state, clefTransaction: { ...transaction, policyError } },
        policyError,
      );
    }
    return commitClefCandidate(state, transaction, preservation.document, {
      finalized: true,
      lossConfirmed: true,
    });
  }
  if (preserve === 'noteheads')
    return commitClefCandidate(
      state,
      transaction,
      transaction.noteheadCandidate ?? pending,
      { finalized: !!transaction.noteheadCandidate, lossConfirmed: true },
    );
  return state;
}

/**
 * The one history entry of a clef transaction. A candidate that is not yet
 * finalized is repaired here; unconfirmed accidental loss stages a prompt
 * instead of committing.
 */
function commitClefCandidate(
  state: EditorSession,
  transaction: ClefTransaction,
  candidate: ChantDocument,
  { finalized, lossConfirmed }: { finalized: boolean; lossConfirmed: boolean },
): EditorSession {
  if (!hasValidClefCandidate(candidate)) return state;
  const repaired = finalized
    ? candidate
    : reconcileAccidentals(transaction.original, candidate);
  if (!repaired)
    return announce(
      state,
      'Clef change rejected: relative pitch arithmetic is unsafe or distinct written accidentals would merge. Revise the clef or remove a conflicting sign.',
    );
  const lost =
    transaction.original.accidentals.length - repaired.accidentals.length;
  if (lost > 0 && !lossConfirmed)
    return {
      ...state,
      clefTransaction: {
        ...transaction,
        candidate: repaired,
        accidentalLossCount: lost,
        noteheadCandidate: repaired,
      },
    };
  const surviving = repaired.clefChanges.some((c) => c.id === transaction.id);
  const committedOrder = deriveScoreOrder(repaired) ?? [];
  const nextKeyboardBoundary = scoreBoundaryAt(
    committedOrder,
    committedOrder.findIndex((i) => i.entity.id === transaction.id) + 1,
  );
  return announce(
    reconcile({
      ...state,
      clefTransaction: null,
      clefInsertionError: null,
      history: applyDocumentEdit(state.history, () => repaired),
      keyboardClefPlacement:
        transaction.placementTool && state.keyboardClefPlacement
          ? { ...state.keyboardClefPlacement, boundary: nextKeyboardBoundary }
          : state.keyboardClefPlacement,
      selection: surviving
        ? { kind: 'clef-change', clefChangeId: transaction.id }
        : clearSelection(),
      focusRequest: transaction.placementTool
        ? { kind: 'clef-placement', clefChangeId: transaction.id }
        : surviving
          ? { kind: 'clef-change', clefChangeId: transaction.id }
          : { kind: 'palette', tool: 'select' },
    }),
    surviving ? 'Clef change applied.' : 'Clef change removed.',
  );
}

function preservationFailureText(
  reason: ReturnType<typeof preserveClefMelodyResult>['reason'],
): string {
  return reason === 'overflow'
    ? 'note positions would overflow'
    : 'pitches or written accidentals cannot be preserved safely';
}

/** Move the keyboard clef-placement cursor between score slots and staff lines. */
function moveKeyboardClefCursor(
  state: EditorSession,
  action: ActionOf<'clef-keyboard'>,
): EditorSession {
  if (
    state.activeTool.kind !== 'place-clef' ||
    state.pendingHistory ||
    state.lyricMove
  )
    return state;
  const order = deriveScoreOrder(state.history.present);
  if (!order) return state;
  const cursor = state.keyboardClefPlacement ?? {
    boundary: scoreBoundaryAt(order, 0),
    staffLine: 3 as const,
  };
  const resolved = resolveScoreBoundary(state.history.present, cursor.boundary);
  if (!resolved)
    return announce(
      { ...state, keyboardClefPlacement: null },
      'Placement target changed. Start keyboard placement again.',
    );
  let index = resolved.scoreIndex;
  if (action.command === 'previous') index = Math.max(0, index - 1);
  if (action.command === 'next') index = Math.min(order.length, index + 1);
  if (action.command === 'first') index = 0;
  if (action.command === 'last') index = order.length;
  const line =
    cursor.staffLine +
    (action.command === 'up' ? 1 : action.command === 'down' ? -1 : 0);
  const staffLine =
    line === 1 || line === 2 || line === 3 || line === 4
      ? line
      : cursor.staffLine;
  return announce(
    {
      ...state,
      keyboardClefPlacement: {
        boundary: scoreBoundaryAt(order, index),
        staffLine,
      },
      hoveredPoint: null,
      focusRequest: { kind: 'clef-placement' },
    },
    `${state.activeTool.clefType.toUpperCase()} clef, line ${staffLine}. ${index === order.length ? 'End of score' : 'Before ' + (order[index].type === 'clef' ? 'an authored clef' : 'a ' + order[index].type)}. Left/Right chooses a slot; Up/Down chooses a line; Enter inserts.`,
  );
}

/** Open a placement transaction at the resolved slot and apply it at once. */
function placeClef(
  state: EditorSession,
  action: ActionOf<'place-clef'>,
): EditorSession {
  if (
    state.activeTool.kind !== 'place-clef' ||
    state.activeTool.clefType !== action.clefType ||
    state.pendingHistory ||
    state.lyricMove
  )
    return state;
  const layout = layoutChant(state.history.present, action.measureLyrics);
  const placement = action.point
    ? resolveGraphicalClefPlacement(layout, action.clefType, action.point)
    : state.keyboardClefPlacement
      ? resolveKeyboardClefPlacement(
          layout,
          action.clefType,
          state.keyboardClefPlacement,
        )
      : null;
  if (
    !placement ||
    insertClefChangeCandidate(
      state.history.present,
      {
        id: action.id,
        clef: placement.clef,
        beforeNeumeId: placement.boundary.beforeNeumeId,
        beforeDivisionId: placement.boundary.beforeDivisionId,
      },
      placement.boundary,
    ) === state.history.present
  )
    return state;
  const pending: EditorSession = {
    ...state,
    hoveredPoint: null,
    clefTransaction: {
      original: state.history.present,
      previousSelection: state.selection,
      id: action.id,
      boundary: placement.boundary,
      clef: placement.clef,
      candidate: null,
      placementTool: state.activeTool,
    },
  };
  return reduceEditorSession(pending, { type: 'apply-clef-change' });
}

/** Phase 5: start, browse, commit or cancel a temporary lyric anchor move. */
function reduceLyricMove(
  state: EditorSession,
  intent: LyricMoveAction,
): EditorSession {
  const move = state.lyricMove;
  if (state.pendingHistory) return state;
  if (intent.type === 'start') {
    if (
      move ||
      !state.history.present.syllables.some((s) => s.id === intent.syllableId)
    )
      return state;
    // Done uses the established commit-on-navigation policy, including stale recovery.
    const resolved = state.lyrics
      ? applyLyrics(state, { type: 'done' }, intent.newId)
      : state;
    if (resolved.lyrics) return resolved;
    const syllable = resolved.history.present.syllables.find(
      (s) => s.id === intent.syllableId,
    );
    if (!syllable) return state;
    const previousLyrics = state.lyrics
      ? reconcileLyricEntry(
          resolved.history.present,
          state.lyrics.kind === 'draft'
            ? state.lyrics.original || state.lyrics.text !== ''
              ? {
                  kind: 'selected',
                  syllableId: state.lyrics.original?.id ?? intent.newId,
                }
              : state.lyrics
            : state.lyrics,
        )
      : null;
    const anchorNote = findNeume(
      resolved.history.present,
      syllable.startsAtNeumeId,
    )?.neume.notes[0];
    return announce(
      {
        ...resolved,
        lyrics: previousLyrics,
        lyricMove: {
          syllableId: syllable.id,
          candidateId: syllable.startsAtNeumeId,
          previousLyrics,
          previousSelection: state.selection,
        },
        selection: selectSyllable(syllable.id),
        activeTool: selectTool(),
        hoveredPoint: null,
        focusRequest: anchorNote
          ? { kind: 'note', noteId: anchorNote.id }
          : null,
      },
      `${resolved.announcement !== state.announcement ? resolved.announcement.text + ' ' : ''}Moving ${syllable.text} from neume ${resolved.history.present.neumes.findIndex((n) => n.id === syllable.startsAtNeumeId) + 1}. Click a highlighted destination to move immediately, or use Previous/Next or Left/Right then Enter. Escape cancels.`,
    );
  }
  if (!move) return state;
  const document = state.history.present;
  const syllable = document.syllables.find((s) => s.id === move.syllableId);
  if (intent.type === 'cancel')
    return announce(
      {
        ...state,
        lyricMove: null,
        lyrics: reconcileLyricEntry(document, move.previousLyrics),
        selection: reconcileSelection(document, move.previousSelection),
        focusRequest: getSelectFocusRequest({
          ...state,
          selection: reconcileSelection(document, move.previousSelection),
        }),
      },
      'Move canceled. Anchor unchanged.',
    );
  if (intent.type === 'browse') {
    const targets = lyricMoveTargets(document, move.syllableId);
    const current = document.neumes.findIndex((n) => n.id === move.candidateId);
    const ordered = intent.direction === 1 ? targets : [...targets].reverse();
    const candidateId = ordered.find(
      (id) =>
        (document.neumes.findIndex((n) => n.id === id) - current) *
          intent.direction >
        0,
    );
    if (!candidateId)
      return announce(state, 'No further legal destination in this direction.');
    const note = findNeume(document, candidateId)?.neume.notes[0];
    return announce(
      {
        ...state,
        lyricMove: { ...move, candidateId },
        focusRequest: note ? { kind: 'note', noteId: note.id } : null,
      },
      `Destination neume ${document.neumes.findIndex((n) => n.id === candidateId) + 1}. Enter moves ${syllable?.text ?? 'syllable'} here.`,
    );
  }
  const neumeId = intent.neumeId ?? move.candidateId;
  const next = reassignLyricSyllable(document, move.syllableId, neumeId);
  if (next === document) {
    const reason = !findNeume(document, neumeId)
      ? 'Destination no longer exists.'
      : syllable?.startsAtNeumeId === neumeId
        ? 'This is the current anchor; choose another destination.'
        : document.syllables.some((s) => s.startsAtNeumeId === neumeId)
          ? 'Destination already starts another syllable.'
          : 'Destination would cross a neighboring syllable anchor.';
    return announce(
      state,
      `${reason} Choose a highlighted neume, or Escape to cancel.`,
    );
  }
  return announce(
    {
      ...state,
      history: applyDocumentEdit(state.history, () => next),
      lyricMove: null,
      lyrics: reconcileLyricEntry(next, move.previousLyrics),
      selection: selectSyllable(move.syllableId),
      focusRequest: { kind: 'lyric', syllableId: move.syllableId },
    },
    `Moved ${syllable?.text ?? 'syllable'} to neume ${document.neumes.findIndex((n) => n.id === neumeId) + 1}.`,
  );
}

/** Phase 6: Save or Discard the dirty draft, then run the deferred Undo/Redo. */
function resolvePendingHistory(
  state: EditorSession,
  pending: NonNullable<EditorSession['pendingHistory']>,
  action: ActionOf<'resolve-history'>,
): EditorSession {
  if (action.choice === 'cancel')
    return {
      ...state,
      pendingHistory: null,
      focusRequest: { kind: 'lyrics' },
    };
  const resolved =
    action.choice === 'save'
      ? applyLyrics(state, { type: 'done' }, action.newId)
      : { ...state, lyrics: null };
  if (resolved.lyrics) return resolved;
  return reduceOrdinaryAction(
    { ...resolved, pendingHistory: null },
    { type: 'history', ...pending },
  );
}

/** Phase 7: L opens lyric entry at the focused note or syllable. */
function startLyricsAtFocus(
  state: EditorSession,
  action: ActionOf<'start-lyrics-at-focus'>,
): EditorSession {
  const document = state.history.present;
  const target = action.target;
  const neumeId =
    target.kind === 'note'
      ? findNote(document, target.noteId)?.neume.id
      : document.syllables.find((s) => s.id === target.syllableId)
          ?.startsAtNeumeId;
  if (!neumeId || !findNeume(document, neumeId)) return state;
  let next = applyLyrics(
    state,
    { type: state.lyrics ? 'navigate' : 'start', neumeId },
    action.newId,
  );
  // Explicit L expresses editing intent; sequential navigation still pauses.
  if (next.lyrics?.kind === 'occupied')
    next = applyLyrics(
      next,
      { type: 'edit', syllableId: next.lyrics.syllableId },
      action.newId,
    );
  // Mode activation uses focus as context, not as an implicit selection command.
  return {
    ...next,
    selection:
      state.selection.kind === 'neume-range' && next.lyrics
        ? next.selection
        : reconcileSelection(next.history.present, state.selection),
  };
}

/**
 * T focuses the remembered entry: an ordinary member by its own button, an
 * exact variant by its family's menu button.
 */
function rememberedPaletteTool(kind: GraphicalNeumeKind): PaletteTool {
  return isFamilyVariant(kind) ? `${variantFamily(kind)}-menu` : kind;
}

function variantFamily(kind: FamilyVariant): NeumeFamily {
  const family = (Object.keys(neumeFamilyMembers) as NeumeFamily[]).find(
    (candidate) =>
      neumeFamilyMembers[candidate].some((member) => member === kind),
  );
  if (!family) throw new Error(`No family lists ${kind}.`);
  return family;
}

function isFamilyVariant(kind: GraphicalNeumeKind): kind is FamilyVariant {
  return (Object.keys(neumeFamilyMembers) as NeumeFamily[]).some(
    (family) =>
      kind !== family &&
      neumeFamilyMembers[family].some((member) => member === kind),
  );
}
