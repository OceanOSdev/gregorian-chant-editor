import { hasValidAccidentals } from '../domain/accidentals';
import { isNoteForm } from '../domain/note-forms';
import { isLiquescenceFor, type NeumeLiquescence } from '../domain/liquescence';
import {
  monotonicNotes,
  pesSubpunctisNotes,
  type ChantDocument,
  type ChantAccidental,
  type ChantNote,
  type Neume,
  type NoteGroup,
  type LyricSyllable,
} from '../domain/chant-document';
import {
  fourNotes,
  groupNoteLimit,
  groupNotes,
  isCompoundDirectionalKind,
  staffPosition,
} from '../domain/chant-document';
import { isValidClef } from '../domain/clef';
import {
  hasValidDivisions,
  isValidDivision,
  isValidClefChange,
} from '../domain/divisions';
import { hasValidLyricAnchors } from '../domain/lyrics';
import { resolveMoraScope } from '../domain/mora';
import { classifyContour } from '../domain/classify-contour';
import {
  figureAs,
  groupOfFigure,
  isValidNeume,
  validateGroup,
} from '../domain/neume';
import { openGroupsActive } from '../domain/open-groups';

/**
 * A document as the wire stage reads it: kind-bearing figures (5.1) in v1 to
 * v10, kind-less group records in v11.
 */
type WireDocument<Entry> = Omit<ChantDocument, 'neumes'> & { neumes: Entry[] };

export const maximumDocumentBytes = 1024 * 1024;
const format = 'gregorian-chant-editor';
type LegacySchemaVersion = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
type SchemaVersion = LegacySchemaVersion | 11;
/** The last kind-bearing version, written while open groups are disabled. */
export const legacySchemaVersion = 10;
/** Native v11: kind-less group records (CN-5B-6, ADR 0016). */
export const nativeSchemaVersion = 11;
/**
 * The version the writer writes. It depends only on the activation state,
 * never on the document (CN-5B plan, owner decision O4): v10 while open
 * groups are disabled, as deployed production writes until CN-5B-8, and v11
 * while they are enabled, even for a document of named figures only.
 */
export const currentSchemaVersion: 10 | 11 = openGroupsActive
  ? nativeSchemaVersion
  : legacySchemaVersion;
function fail(message: string): never {
  throw new Error(message);
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function record(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) fail('Expected a JSON object.');
  return value;
}
function shape(value: unknown, required: string[], optional: string[] = []) {
  const object = record(value);
  if (
    required.some((k) => !Object.hasOwn(object, k)) ||
    Object.keys(object).some((k) => ![...required, ...optional].includes(k))
  )
    fail(`Expected fields: ${required.join(', ')}.`);
  return object;
}
function string(value: unknown): string {
  return typeof value === 'string' ? value : fail('Expected text.');
}
function id(value: unknown): string {
  const result = string(value);
  return result.trim() ? result : fail('IDs must be nonblank.');
}
function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : fail('Expected an array.');
}
function clef(value: unknown) {
  shape(value, ['type', 'staffLine']);
  return isValidClef(value)
    ? value
    : fail('Clefs require C/F and staff line 1–4.');
}
function note(value: unknown, version: SchemaVersion): ChantNote {
  const n = shape(
    value,
    ['id', 'staffPosition'],
    version >= 4
      ? ['mora', 'episema', 'form', 'verticalEpisema']
      : version === 3
        ? ['mora', 'episema', 'form']
        : version === 2
          ? ['mora', 'episema']
          : [],
  );
  if (Object.hasOwn(n, 'verticalEpisema') && n.verticalEpisema !== true)
    fail('Vertical episema must be true or omitted.');
  if (Object.hasOwn(n, 'form') && !isNoteForm(n.form))
    fail('Unknown note form.');
  if (Object.hasOwn(n, 'mora') && n.mora !== 1)
    fail('Mora must be 1 or omitted.');
  if (Object.hasOwn(n, 'episema') && n.episema !== true)
    fail('Horizontal episema must be true or omitted.');
  if (
    typeof n.staffPosition !== 'number' ||
    !Number.isSafeInteger(n.staffPosition)
  )
    fail('Note positions must be safe integers.');
  return {
    id: id(n.id),
    ...(isNoteForm(n.form) ? { form: n.form } : {}),
    staffPosition: staffPosition(n.staffPosition),
    ...(n.mora === 1 ? { mora: n.mora } : {}),
    ...(n.episema === true ? { episema: true } : {}),
    ...(n.verticalEpisema === true ? { verticalEpisema: true } : {}),
  };
}
function neume(value: unknown, version: LegacySchemaVersion): Neume {
  // v10 adds the optional neume-level Podatus/Clivis appearance (ADR 0027).
  // Exact v1–v9 readers reject it under their own version tag.
  if (isRecord(value) && Object.hasOwn(value, 'liquescence')) {
    if (version < 10)
      fail('Unsupported neume appearance for this schema version.');
    if (value.kind !== 'podatus' && value.kind !== 'clivis')
      fail('Only a Podatus or Clivis may be liquescent.');
    if (!isLiquescenceFor(value.kind, value.liquescence))
      fail('Unknown liquescent appearance for this neume.');
  }
  const n = shape(
    value,
    ['id', 'kind', 'notes'],
    version >= 10 ? ['liquescence'] : [],
  );
  if (version < 6 && (n.kind === 'bistropha' || n.kind === 'tristropha'))
    fail('Unsupported neume kind for this schema version.');
  if (version < 7 && n.kind === 'pes-subpunctis')
    fail('Unsupported neume kind for this schema version.');
  // v9 adds the four compound directional kinds (ADR 0025).
  if (
    version < 9 &&
    typeof n.kind === 'string' &&
    isCompoundDirectionalKind(n.kind)
  )
    fail('Unsupported neume kind for this schema version.');
  const notes = array(n.notes).map((n) => note(n, version));
  const [a, b, c] = notes;
  const identity = id(n.id);
  let result: Neume;
  switch (n.kind) {
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus': {
      // Exactly four notes; never truncate or pad.
      const tuple = fourNotes(notes);
      if (!tuple) return fail('Compound neume requires four notes.');
      result = { id: identity, kind: n.kind, notes: tuple };
      break;
    }
    case 'pes-subpunctis': {
      // Exactly four or five notes; never truncate or pad.
      const tuple = pesSubpunctisNotes(notes);
      if (!tuple) return fail('Pes subpunctis requires four or five notes.');
      result = { id: identity, kind: n.kind, notes: tuple };
      break;
    }
    case 'punctum':
      if (notes.length !== 1 || !a) return fail('Punctum requires one note.');
      result = { id: identity, kind: n.kind, notes: [a] };
      break;
    case 'bistropha':
      if (notes.length !== 2 || !a || !b)
        return fail('Two-note neume requires two notes.');
      result = { id: identity, kind: n.kind, notes: [a, b] };
      break;
    case 'podatus':
      if (notes.length !== 2 || !a || !b)
        return fail('Two-note neume requires two notes.');
      result = {
        id: identity,
        kind: n.kind,
        notes: [a, b],
        ...(n.liquescence === 'diminutive' ||
        n.liquescence === 'augmentative-descending'
          ? { liquescence: n.liquescence }
          : {}),
      };
      break;
    case 'clivis':
      if (notes.length !== 2 || !a || !b)
        return fail('Two-note neume requires two notes.');
      result = {
        id: identity,
        kind: n.kind,
        notes: [a, b],
        ...(n.liquescence === 'diminutive'
          ? { liquescence: n.liquescence }
          : {}),
      };
      break;
    case 'scandicus':
    case 'climacus': {
      // Exact v1–v7 readers keep the original three-note contract even though
      // the kind name is unchanged; v8 adds four and five (ADR 0024).
      const tuple = monotonicNotes(notes);
      if (!tuple || (version < 8 && tuple.length !== 3))
        return fail(
          version < 8
            ? 'Three-note neume requires three notes.'
            : 'Scandicus and Climacus require three, four or five notes.',
        );
      result = { id: identity, kind: n.kind, notes: tuple };
      break;
    }
    case 'tristropha':
    case 'torculus':
    case 'porrectus':
      if (notes.length !== 3 || !a || !b || !c)
        return fail('Three-note neume requires three notes.');
      result = { id: identity, kind: n.kind, notes: [a, b, c] };
      break;
    default:
      return fail('Unsupported neume kind.');
  }
  return isValidNeume(result)
    ? result
    : fail('Invalid neume contour, note form or rhythmic pattern.');
}
function syllable(value: unknown): LyricSyllable {
  const s = shape(
    value,
    ['id', 'text', 'startsAtNeumeId', 'boundaryBefore'],
    ['alignment'],
  );
  if (s.boundaryBefore !== 'word' && s.boundaryBefore !== 'continuation')
    fail('Invalid lyric boundary.');
  const result: LyricSyllable = {
    id: id(s.id),
    text: string(s.text),
    startsAtNeumeId: id(s.startsAtNeumeId),
    boundaryBefore: s.boundaryBefore,
  };
  if (Object.hasOwn(s, 'alignment')) {
    const a = shape(s.alignment, ['start', 'end']);
    if (typeof a.start !== 'number' || typeof a.end !== 'number')
      fail('Alignment requires grapheme indexes.');
    result.alignment = { start: a.start, end: a.end };
  }
  return result;
}
/**
 * The stored group of one neume that the wire reader has accepted (CN-3 plan,
 * 5.1): its ID, a fresh tuple over the read notes and its own appearance,
 * without the wire kind. A stored kind that is not the figure of its notes is
 * rejected, never reinterpreted as the figure the notes do form (decision
 * O7). The wire reader's `isValidNeume` has already rejected every such
 * entry, so this is the boundary rule made explicit, with the same message.
 */
function groupFromStored(stored: Neume): NoteGroup {
  const group = groupOfFigure(stored);
  return figureAs(stored.kind, group)
    ? group
    : fail('Invalid neume contour, note form or rhythmic pattern.');
}

/**
 * The document reader with the neume reader passed in (CN-3 plan, 5.1): the
 * former `validateDocument` body, unchanged. `wire` holds the neumes as the
 * reader built them; `document` holds them mapped by `groupFromStored`, at
 * each neume's position, so error precedence is unchanged. Document-level
 * checks run on the mapped document.
 */
function readDocument<Entry>(
  value: unknown,
  version: SchemaVersion,
  readEntry: (entry: unknown) => { wire: Entry; group: NoteGroup },
): { wire: WireDocument<Entry>; document: ChantDocument } {
  const wireNeumes: Entry[] = [];
  const d = shape(value, [
    'title',
    'lyricLanguage',
    'clef',
    'neumes',
    'syllables',
    'divisions',
    'clefChanges',
    ...(version >= 5 ? ['accidentals'] : []),
  ]);
  if (
    d.lyricLanguage !== 'la' &&
    d.lyricLanguage !== 'en' &&
    d.lyricLanguage !== 'el' &&
    d.lyricLanguage !== 'und'
  )
    fail('Unsupported lyric language.');
  const document: ChantDocument = {
    accidentals:
      version >= 5
        ? array(d.accidentals).map((value) => {
            const a = shape(
              value,
              ['id', 'kind', 'ownerNoteId'],
              ['placement'],
            );
            if (a.kind !== 'flat' && a.kind !== 'natural')
              fail('Unknown accidental kind.');
            const sign: ChantAccidental = {
              id: id(a.id),
              kind: a.kind,
              ownerNoteId: id(a.ownerNoteId),
            };
            if (Object.hasOwn(a, 'placement')) {
              const p = shape(a.placement, ['kind', 'noteId']);
              if (p.kind !== 'above-note')
                fail('Unknown accidental placement.');
              sign.placement = { kind: 'above-note', noteId: id(p.noteId) };
            }
            return sign;
          })
        : [],
    title: string(d.title),
    lyricLanguage: d.lyricLanguage,
    clef: clef(d.clef),
    neumes: array(d.neumes).map((entry) => {
      const { wire, group } = readEntry(entry);
      wireNeumes.push(wire);
      return group;
    }),
    syllables: array(d.syllables).map(syllable),
    divisions: array(d.divisions).map((value) => {
      shape(value, ['id', 'kind', 'beforeNeumeId']);
      return isValidDivision(value) ? value : fail('Invalid division.');
    }),
    clefChanges: array(d.clefChanges).map((value) => {
      const c = shape(value, [
        'id',
        'clef',
        'beforeNeumeId',
        'beforeDivisionId',
      ]);
      clef(c.clef);
      return isValidClefChange(value) ? value : fail('Invalid clef change.');
    }),
  };
  if (!hasValidLyricAnchors(document))
    fail('Invalid lyric text, anchor order, boundary or alignment.');
  if (!hasValidDivisions(document))
    fail('Duplicate IDs or invalid division/clef slot anchors.');
  if (!hasValidAccidentals(document))
    fail('Invalid accidental identity, B ownership or placement span.');
  return { wire: { ...document, neumes: wireNeumes }, document };
}

/** A v1 to v10 entry: the kind-bearing figure and its stored group. */
function legacyEntry(entry: unknown, version: LegacySchemaVersion) {
  const stored = neume(entry, version);
  return { wire: stored, group: groupFromStored(stored) };
}

/** Any authored liquescence value; `validateGroup` decides where it fits. */
function isNeumeLiquescence(value: unknown): value is NeumeLiquescence {
  return value === 'diminutive' || value === 'augmentative-descending';
}

/**
 * One native v11 group record (CN-5B-6; CN-5A design, section 6.3): exactly
 * an ID, a non-empty note list and an optional authored liquescence, with
 * notes as in v10. No kind and nothing derived is accepted: any other field
 * is unknown. The group is valid only as `validateGroup` decides, with the
 * technical limit, so with open groups disabled only a named figure, which
 * v10 represents exactly, is accepted. The record is built explicitly from
 * the read values, so the wire entry and the document group are the same.
 */
function nativeGroup(value: unknown): NoteGroup {
  const g = shape(value, ['id', 'notes'], ['liquescence']);
  const notes = groupNotes(array(g.notes).map((n) => note(n, 11)));
  if (!notes) return fail('A note group requires at least one note.');
  const identity = id(g.id);
  if (Object.hasOwn(g, 'liquescence') && !isNeumeLiquescence(g.liquescence))
    fail('Unknown liquescent appearance.');
  const group: NoteGroup = isNeumeLiquescence(g.liquescence)
    ? { id: identity, notes, liquescence: g.liquescence }
    : { id: identity, notes };
  const { rejection } = validateGroup(group);
  if (rejection === 'technical-limit')
    fail(`A note group may hold at most ${groupNoteLimit} notes.`);
  return rejection
    ? fail('Invalid neume contour, note form or rhythmic pattern.')
    : group;
}

function nativeEntry(entry: unknown) {
  const group = nativeGroup(entry);
  return { wire: group, group };
}

/** A raw wire value of this schema version, validated, as a document. */
export function validateDocument(
  value: unknown,
  version: SchemaVersion = currentSchemaVersion,
): ChantDocument {
  return version === 11
    ? readDocument(value, version, nativeEntry).document
    : readDocument(value, version, (entry) => legacyEntry(entry, version))
        .document;
}
export class IncompatibleDraftDocumentError extends Error {
  readonly noteIds: readonly string[];
  constructor(noteIds: readonly string[]) {
    super(
      `This draft-v2 score requires resolution: unsupported mora assignments on ${noteIds.join(', ')}. Its original data has not been converted. Retain the original file or download the cached source, then explicitly revise its notation in a compatible editor.`,
    );
    this.name = 'IncompatibleDraftDocumentError';
    this.noteIds = noteIds;
  }
}

/** Validate the complete old strict shape before classifying it as recoverable. */
function checkDraftModifiers(value: unknown): void {
  const document = record(value);
  const draftMarks: { id: string; mora: unknown }[][] = [];
  const neumes = array(document.neumes).map((value) => {
    if (isRecord(value) && Object.hasOwn(value, 'liquescence'))
      fail('Unsupported neume appearance for this schema version.');
    const n = shape(value, ['id', 'kind', 'notes']);
    const rawNotes = array(n.notes);
    const marks: { id: string; mora: unknown }[] = [];
    const notes = rawNotes.map((value) => {
      const note = shape(value, ['id', 'staffPosition'], ['mora', 'episema']);
      if ('mora' in note && note.mora !== 1 && note.mora !== 2)
        fail('Mora must be 1 or 2 in the legacy draft, or omitted.');
      if ('episema' in note && note.episema !== true)
        fail('Horizontal episema must be true or omitted.');
      marks.push({ id: id(note.id), mora: note.mora });
      return { id: note.id, staffPosition: note.staffPosition };
    });
    draftMarks.push(marks);
    return { ...n, notes };
  });
  // This validates IDs, contour, anchors, unknown fields and every non-modifier
  // property under the exact original v1 contract, without discarding input.
  const { wire } = readDocument({ ...document, neumes }, 1, (entry) =>
    legacyEntry(entry, 1),
  );
  const issues = wire.neumes.flatMap((neume, index) => {
    const marks = draftMarks[index];
    return resolveMoraScope(
      neume.kind,
      marks.map((note) => note.mora),
    ) === null
      ? marks.filter((note) => note.mora !== undefined).map((note) => note.id)
      : [];
  });
  if (issues.length) throw new IncompatibleDraftDocumentError(issues);
}

function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function decodeDocument(text: string): ChantDocument {
  if (
    text.length > maximumDocumentBytes ||
    utf8Bytes(text) > maximumDocumentBytes
  )
    fail('Document exceeds the 1 MiB limit.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return fail('Invalid JSON. Choose an intact .chant.json file.');
  }
  const envelope = shape(value, ['format', 'version', 'document']);
  if (envelope.format !== format)
    fail('This is not a Gregorian Chant Editor file.');
  if (
    envelope.version !== 1 &&
    envelope.version !== 2 &&
    envelope.version !== 3 &&
    envelope.version !== 4 &&
    envelope.version !== 5 &&
    envelope.version !== 6 &&
    envelope.version !== 7 &&
    envelope.version !== 8 &&
    envelope.version !== 9 &&
    envelope.version !== 10 &&
    envelope.version !== 11
  )
    fail(
      'Unsupported schema version. This editor reads versions 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 11.',
    );
  if (envelope.version === 2) checkDraftModifiers(envelope.document);
  const document = validateDocument(envelope.document, envelope.version);
  // With open groups disabled a v11 file is accepted only if the v10 writer
  // can save it (owner decision O5): its named figures are guaranteed by
  // `validateGroup`, its size is checked here, on the canonical v10 text in
  // UTF-8 bytes. The text is built without being decoded again.
  if (
    envelope.version === nativeSchemaVersion &&
    currentSchemaVersion === legacySchemaVersion &&
    utf8Bytes(legacyText(document)) > maximumDocumentBytes
  )
    fail(
      'Document exceeds the 1 MiB limit when saved as version 10, the version this editor writes.',
    );
  return document;
}
const storedGroupFields = ['id', 'notes', 'liquescence'];

/** A note's position for classification, or undefined if it has none. */
function classifiedPosition(value: unknown) {
  return isRecord(value) && Number.isInteger(value.staffPosition)
    ? { staffPosition: staffPosition(Number(value.staffPosition)) }
    : undefined;
}

/**
 * The wire entry of one in-memory group, for the encoder (CN-3 plan, 5.2).
 * The shape is strict over every own key (`Reflect.ownKeys`: non-enumerable
 * and symbol keys included): any key other than `id`, `notes` and
 * `liquescence`, a stray `kind` included (an own `undefined` too), fails
 * with the wire reader's message for an unexpected neume field. The kind is
 * then derived by classification alone, inside the neume position of the
 * document reader, so error precedence is unchanged; every other check is
 * the verbatim wire reader applied to the derived entry. The entry is built
 * explicitly from the allowed keys, so an own `liquescence` is passed on
 * even when it is not enumerable. Notes with no current figure follow the
 * reader's order: note-level faults, then the group ID, then the contour.
 * Without a kind, the reader's kind-dependent appearance pre-check cannot
 * run for them (see the CN-3d record).
 */
function storedEntry(entry: unknown): unknown {
  const group = record(entry);
  if (
    !Object.hasOwn(group, 'id') ||
    !Object.hasOwn(group, 'notes') ||
    Reflect.ownKeys(group).some(
      (key) => typeof key !== 'string' || !storedGroupFields.includes(key),
    )
  )
    fail('Expected fields: id, kind, notes.');
  const notes = array(group.notes);
  // A hole or a note without an integer position has no contour.
  const positions = notes.flatMap((value) => classifiedPosition(value) ?? []);
  const kind =
    positions.length === notes.length ? classifyContour(positions) : null;
  if (kind)
    return Object.hasOwn(group, 'liquescence')
      ? { id: group.id, kind, notes, liquescence: group.liquescence }
      : { id: group.id, kind, notes };
  // As the reader: notes (holes skipped, as by its `map`), then the ID, then
  // the contour.
  notes.forEach((value) => note(value, legacySchemaVersion));
  id(group.id);
  return fail('Invalid neume contour, note form or rhythmic pattern.');
}

/**
 * The v11 entry of one in-memory group: as `storedEntry`, strict over every
 * own key, with the field message of the v11 reader, then the v11 reader
 * itself. The record is rebuilt from the allowed keys only.
 */
function nativeStoredEntry(entry: unknown) {
  const group = record(entry);
  if (
    !Object.hasOwn(group, 'id') ||
    !Object.hasOwn(group, 'notes') ||
    Reflect.ownKeys(group).some(
      (key) => typeof key !== 'string' || !storedGroupFields.includes(key),
    )
  )
    fail('Expected fields: id, notes.');
  return nativeEntry(
    Object.hasOwn(group, 'liquescence')
      ? { id: group.id, notes: group.notes, liquescence: group.liquescence }
      : { id: group.id, notes: group.notes },
  );
}

function serialize(version: 10 | 11, wire: unknown): string {
  return JSON.stringify({ format, version, document: wire }, null, 2);
}

/** The canonical v10 text of a document, not yet decoded again. */
function legacyText(document: ChantDocument): string {
  return serialize(
    legacySchemaVersion,
    readDocument(document, legacySchemaVersion, (entry) =>
      legacyEntry(storedEntry(entry), legacySchemaVersion),
    ).wire,
  );
}

/**
 * The document as native text in `currentSchemaVersion`: v10 while open
 * groups are disabled, byte for byte as before CN-5B-6, and v11 while they
 * are enabled. The choice reads the activation state alone. The text is
 * decoded again before it is returned, so the writer never produces bytes
 * its own reader rejects.
 */
export function encodeDocument(document: ChantDocument): string {
  const text =
    currentSchemaVersion === nativeSchemaVersion
      ? serialize(
          nativeSchemaVersion,
          readDocument(document, nativeSchemaVersion, nativeStoredEntry).wire,
        )
      : legacyText(document);
  decodeDocument(text);
  return text;
}
export function documentFilename(title: string): string {
  return `${
    title
      .normalize('NFKC')
      .replace(/[^\p{L}\p{N} -]/gu, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 80) || 'untitled'
  }.chant.json`;
}
export function blankDocument(): ChantDocument {
  return {
    accidentals: [],
    title: 'Untitled chant',
    lyricLanguage: 'la',
    clef: { type: 'c', staffLine: 3 },
    neumes: [],
    syllables: [],
    divisions: [],
    clefChanges: [],
  };
}
