/**
 * Test-only support for the CN-2 structural command suites. Not imported by
 * production code.
 *
 * Oracles here are independent of the code under test: a group's expected
 * kind is the unique kind among all fourteen that `isValidNeume` accepts for
 * the notes (as in the CN-1b differential), never `classifyContour` or
 * the commands' `regroup` (formerly `neumeOfContour`).
 */
import {
  staffPosition,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
  type Neume,
  type NoteGroup,
  type NoteForm,
} from '../domain/chant-document';
import { moraChoices, moraIndexes } from '../domain/mora';
import { isValidNeume } from '../domain/neume';
import { fixtureNeume } from '../domain/neume-test-support';
import { allowedNoteForms } from '../domain/note-forms';
import {
  decodeDocument,
  encodeDocument,
  validateDocument,
} from '../persistence/native-document';
import type { StructuralEditRejection } from './structural-neume-edit';

export type Kind = Neume['kind'];

const kindRegistry: Record<Kind, true> = {
  punctum: true,
  podatus: true,
  clivis: true,
  bistropha: true,
  tristropha: true,
  scandicus: true,
  climacus: true,
  torculus: true,
  porrectus: true,
  'pes-subpunctis': true,
  'torculus-resupinus': true,
  'porrectus-flexus': true,
  'scandicus-flexus': true,
  'climacus-resupinus': true,
};
export const allKinds = Object.keys(kindRegistry).filter(
  (key): key is Kind => key in kindRegistry,
);

/** The CN-1b pitch window: unisons, steps, leaps and off-staff positions. */
export const pitchWindow = [-4, -1, 0, 1, 3, 6, 10] as const;
/** Five values, so every five-note merge result is realizable. */
export const mergeWindow = [-1, 0, 1, 2, 4] as const;

/**
 * Test-only: a neume of any kind over any notes, so that `isValidNeume`, not
 * the tuple types, decides which kind a sequence has. This is the only place
 * the types are bypassed.
 */
export function uncheckedNeume(
  id: string,
  kind: Kind,
  notes: readonly ChantNote[],
  liquescence?: string,
): Neume {
  return {
    id,
    kind,
    notes,
    ...(liquescence === undefined ? {} : { liquescence }),
  } as unknown as Neume;
}

const oracleCache = new Map<string, Kind | null>();

/** The unique kind `isValidNeume` accepts for these notes, or null. */
export function oracleKind(notes: readonly ChantNote[]): Kind | null {
  const key = JSON.stringify(notes.map(({ id: _id, ...rest }) => rest));
  const cached = oracleCache.get(key);
  if (cached !== undefined) return cached;
  const valid = allKinds.filter((kind) =>
    isValidNeume(uncheckedNeume('oracle', kind, notes)),
  );
  if (valid.length > 1)
    throw new Error(`Notes valid under ${valid.join(', ')}: ${key}`);
  const kind = valid[0] ?? null;
  oracleCache.set(key, kind);
  return kind;
}

/**
 * Expected result of regrouping these notes under the CN-2 policy, in the
 * open domain (restated at CN-5B-8): the named figure; `authored-notation`
 * when the bare notes form one but the appearance does not fit it; for a
 * contour no figure has (`isUnnamedContour`, refused for its contour before
 * CN-5B-8), `unnamed` when the CN-5A unnamed-group rule allows the
 * appearance, else `authored-notation`.
 */
export function expectedGroup(
  notes: readonly ChantNote[],
): Kind | 'unnamed' | Extract<StructuralEditRejection, 'authored-notation'> {
  if (notes.length > 255) throw new Error('beyond the technical limit');
  const kind = oracleKind(notes);
  if (kind) return kind;
  if (!isUnnamedContour(notes)) return 'authored-notation';
  return unnamedAllows(notes) ? 'unnamed' : 'authored-notation';
}

/** Whether no named figure has the notes' contour, whatever their marks. */
export function isUnnamedContour(notes: readonly ChantNote[]): boolean {
  return (
    oracleKind(
      notes.map(({ id, staffPosition }) => ({ id, staffPosition })),
    ) === null
  );
}

/**
 * The CN-5A design's unnamed-group appearance rule, restated independently
 * of the code (section 4): no note form, and a mora on the final note only.
 */
export function unnamedAllows(notes: readonly ChantNote[]): boolean {
  return notes.every(
    (n, i) => !('form' in n) && (!('mora' in n) || i === notes.length - 1),
  );
}

/** Adjacent-direction signature (`+`, `-`, `=`) of a position sequence. */
export function signatureOf(positions: readonly number[]): string {
  return positions
    .slice(1)
    .map((position, index) => {
      const previous = positions[index];
      return position > previous ? '+' : position < previous ? '-' : '=';
    })
    .join('');
}

export function* sequences(
  window: readonly number[],
  length: number,
): Generator<number[]> {
  if (length === 0) {
    yield [];
    return;
  }
  for (const prefix of sequences(window, length - 1))
    for (const position of window) yield [...prefix, position];
}

export function notesAt(
  positions: readonly number[],
  prefix: string,
): ChantNote[] {
  return positions.map((position, index) => ({
    id: `${prefix}${index}`,
    staffPosition: staffPosition(position),
  }));
}

/** Every position sequence of these lengths that some current kind accepts. */
export function supportedSequences(
  window: readonly number[],
  lengths: readonly number[],
): number[][] {
  return lengths.flatMap((length) =>
    [...sequences(window, length)].filter((positions) =>
      oracleKind(notesAt(positions, 'o')),
    ),
  );
}

/**
 * A valid unmarked neume over these positions, built through the oracle: the
 * figure itself, for figure-level and wire uses (classes F and W). A document
 * or command input uses `fixtureAt`.
 */
export function neumeAt(
  id: string,
  positions: readonly number[],
  notePrefix = `${id}-`,
): Neume {
  const notes = notesAt(positions, notePrefix);
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`No kind for ${positions.join(' ')}`);
  return uncheckedNeume(id, kind, notes);
}

/**
 * `neumeAt` as a checked document or command input (class G, CN-3c): the
 * oracle names the figure, and `fixtureNeume` checks the notes against it.
 */
export function fixtureAt(
  id: string,
  positions: readonly number[],
  notePrefix = `${id}-`,
) {
  const notes = notesAt(positions, notePrefix);
  const kind = oracleKind(notes);
  if (!kind) throw new Error(`No kind for ${positions.join(' ')}`);
  return fixtureNeume(kind, id, notes);
}

/**
 * One realization of each of the 19 supported signatures: start at 0 and
 * step by one per direction. Supported-ness is decided by the oracle.
 */
export function signatureRealizations(): number[][] {
  const result: number[][] = [];
  for (let length = 1; length <= 5; length++)
    for (const directions of sequences([1, -1, 0], length - 1)) {
      const positions = directions.reduce<number[]>(
        (acc, step) => [...acc, (acc.at(-1) ?? 0) + step],
        [0],
      );
      if (oracleKind(notesAt(positions, 'o'))) result.push(positions);
    }
  return result;
}

type MarkPatch = Partial<Omit<ChantNote, 'id' | 'staffPosition'>>;

/**
 * The T2 marked variants of an unmarked valid group. Forms and mora are
 * exhaustive: every combination of allowed forms per note and every allowed
 * mora scope. Episemata are representative, not exhaustive: no episema, or
 * exactly one note carrying a horizontal episema, a vertical episema or both
 * (1 + 3n patterns, not every combination across the n notes). Episemata on
 * several notes at once are covered by named cases. Only patterns that
 * `isValidNeume` accepts are returned.
 */
export function markedVariants(
  positions: readonly number[],
  prefix: string,
): ChantNote[][] {
  const kind = oracleKind(notesAt(positions, 'o'));
  if (!kind) return [];
  const length = positions.length;
  const formCombos = positions.reduce<(NoteForm | undefined)[][]>(
    (acc, _, index) =>
      acc.flatMap((combo) =>
        [undefined, ...allowedNoteForms(kind, index, length)].map((form) => [
          ...combo,
          form,
        ]),
      ),
    [[]],
  );
  const episemaKinds: readonly MarkPatch[] = [
    { episema: true },
    { verticalEpisema: true },
    { episema: true, verticalEpisema: true },
  ];
  const episemaPatches: (readonly [number, MarkPatch] | null)[] = [
    null,
    ...positions.flatMap((_, index) =>
      episemaKinds.map((patch) => [index, patch] as const),
    ),
  ];
  const result: ChantNote[][] = [];
  for (const { value } of moraChoices(kind, length)) {
    const mora = new Set(moraIndexes(value, length));
    for (const forms of formCombos)
      for (const episema of episemaPatches) {
        const notes = notesAt(positions, prefix).map((note, index) => ({
          ...note,
          ...(forms[index] ? { form: forms[index] } : {}),
          ...(mora.has(index) ? { mora: 1 as const } : {}),
          ...(episema && episema[0] === index ? episema[1] : {}),
        }));
        if (isValidNeume(uncheckedNeume('m', kind, notes))) result.push(notes);
      }
  }
  return result;
}

export function documentOf(
  neumes: readonly NoteGroup[],
  extra: Partial<ChantDocument> = {},
): ChantDocument {
  return {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: 'Structural test',
    clef: { type: 'c', staffLine: 3 },
    syllables: [],
    neumes: [...neumes],
    ...extra,
  };
}

/** Recursively freezes a document so that any mutation throws. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

export function sign(
  id: string,
  kind: ChantAccidental['kind'],
  ownerNoteId: string,
  placementNoteId?: string,
): ChantAccidental {
  return {
    id,
    kind,
    ownerNoteId,
    ...(placementNoteId
      ? { placement: { kind: 'above-note', noteId: placementNoteId } }
      : {}),
  };
}

/**
 * A pinned key inventory: the number of keys and the SHA-256 of the keys in
 * code-unit order, each followed by a line feed. Used where a sweep's cases
 * are pinned against an inventory recorded from another implementation.
 */
export async function keyInventory(
  keys: readonly string[],
): Promise<{ count: number; digest: string }> {
  const text = [...keys]
    .sort()
    .map((key) => `${key}\n`)
    .join('');
  const bytes = new TextEncoder().encode(text);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return {
    count: keys.length,
    digest: [...hash]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(''),
  };
}

/**
 * JSON with object keys sorted, so that structural equality can be checked
 * in tight loops without `toEqual` and independent of key order.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(
          Object.entries(item).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : item,
  );
}

/**
 * Test-only persistence property (CN-2 plan, section 3; restated for native
 * v11 at CN-5B-8): the document's wire form, its own kind-less records,
 * passes `validateDocument` at v11 back to the document unchanged, the
 * document encodes at schema version 11, and decodes to an equal document.
 * Production commands never call the parser.
 */
export function persistsNatively(document: ChantDocument): boolean {
  const encoded = encodeDocument(document);
  const parsed: unknown = JSON.parse(encoded);
  const version =
    typeof parsed === 'object' && parsed !== null && 'version' in parsed
      ? parsed.version
      : undefined;
  return (
    version === 11 &&
    canonicalJson(
      validateDocument(JSON.parse(JSON.stringify(document)), 11),
    ) === canonicalJson(document) &&
    canonicalJson(decodeDocument(encoded)) === canonicalJson(document)
  );
}
