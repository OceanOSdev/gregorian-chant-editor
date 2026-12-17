import { describe, expect, it } from 'vitest';
import {
  isCompoundDirectionalKind,
  monotonicNotes,
  pesSubpunctisNotes,
  staffPosition,
  type ChantNote,
  type ClivisNeume,
  type Neume,
  type NoteForm,
  type NoteGroup,
  type PodatusNeume,
  type PunctumNeume,
} from './chant-document';
import {
  deepFreeze,
  signatureOf,
} from '../commands/structural-neume-test-support';
import { classifyContour } from './classify-contour';
import { allowedLiquescences } from './liquescence';
import { moraChoices, moraIndexes } from './mora';
import {
  groupOfFigure,
  isValidNeume,
  neumeFigure,
  normalizeNeumeAfterNoteDeletion,
  validateGroup,
} from './neume';
import { uncheckedGroup } from './neume-test-support';
import { allowedNoteForms, hasValidNoteForms } from './note-forms';
import {
  dumpOutcomeLines,
  groupText,
  neumeText,
  outcomeLine,
  pinsOf,
  type OutcomeLine,
  type OutcomePin,
} from './outcome-digest-test-support';

// CN-1b differential evidence (docs/plans/compositional-neume-architecture.md).
// The classifier-based production normalizeNeumeAfterNoteDeletion is compared
// with the frozen pre-CN-1b implementation over one shared, kind-independent
// case inventory. Expected behaviour is never derived from the subject.

type Kind = Neume['kind'];

// ---------------------------------------------------------------------------
// Frozen reference: the production normalizeNeumeAfterNoteDeletion exactly as
// it stood before CN-1b (master at 85eb637, src/editor/domain/neume.ts), with
// its two helpers. It is the oracle that the classifier-based production
// function must match, so it is kept verbatim and must not be edited, except
// to remove it once the owner no longer needs the differential guard.

/**
 * Three survivors of a compound four-note neume become the three-note kind
 * named by their adjacent contour (ADR 0025): ++ Scandicus, -- Climacus,
 * +- Torculus, -+ Porrectus. An adjacent unison, or a surviving mark the
 * result does not allow, rejects by returning the input.
 */
function normalizeCompoundSurvivors(
  neume: Neume,
  survivors: readonly ChantNote[],
): Neume {
  const [a, b, c] = survivors;
  if (!a || !b || !c || survivors.length !== 3) return neume;
  const first = Math.sign(b.staffPosition - a.staffPosition);
  const second = Math.sign(c.staffPosition - b.staffPosition);
  if (first === 0 || second === 0) return neume;
  const kind =
    first > 0
      ? second > 0
        ? 'scandicus'
        : 'torculus'
      : second < 0
        ? 'climacus'
        : 'porrectus';
  const result: Neume = { id: neume.id, kind, notes: [a, b, c] };
  return isValidNeume(result) ? result : neume;
}

/**
 * Preserves the owning neume ID and every surviving note ID while reducing
 * three-note kinds to a supported two-note contour, two-note kinds to Punctum,
 * or Punctum to no neume. Unsupported equal-pitch survivors reject deletion.
 */
function legacyNormalizeNeumeAfterNoteDeletion(
  neume: Neume,
  noteId: string,
): Neume | null {
  const noteIndex = neume.notes.findIndex((note) => note.id === noteId);

  if (noteIndex < 0) {
    return neume;
  }

  if (neume.kind === 'punctum') {
    return null;
  }

  if (isCompoundDirectionalKind(neume.kind)) {
    return normalizeCompoundSurvivors(
      neume,
      neume.notes.filter((note) => note.id !== noteId),
    );
  }

  if (neume.kind === 'pes-subpunctis') {
    return normalizePesSubpunctisSurvivors(
      neume,
      neume.notes.filter((note) => note.id !== noteId),
    );
  }

  if (neume.kind === 'bistropha' || neume.kind === 'tristropha') {
    const survivors = neume.notes.filter((note) => note.id !== noteId);
    const [a, b] = survivors;
    if (!a) return neume;
    const normalized: Neume = b
      ? { id: neume.id, kind: 'bistropha', notes: [a, b] }
      : { id: neume.id, kind: 'punctum', notes: [a] };
    return isValidNeume(normalized) ? normalized : neume;
  }

  if (
    (neume.kind === 'scandicus' || neume.kind === 'climacus') &&
    neume.notes.length > 3
  ) {
    // Five to four and four to three keep the family. Survivors of a strict
    // contour stay strict; any form or mora that the shorter group does not
    // allow rejects the deletion rather than being dropped or transferred.
    const notes = monotonicNotes(
      neume.notes.filter((note) => note.id !== noteId),
    );
    if (!notes) return neume;
    const shorter: Neume = { id: neume.id, kind: neume.kind, notes };
    return isValidNeume(shorter) ? shorter : neume;
  }

  if (neume.kind === 'scandicus') {
    const [firstNote, secondNote, thirdNote] = neume.notes;
    let survivingNotes: [ChantNote, ChantNote];

    if (noteIndex === 0) {
      survivingNotes = [secondNote, thirdNote];
    } else if (noteIndex === 1) {
      survivingNotes = [firstNote, thirdNote];
    } else {
      survivingNotes = [firstNote, secondNote];
    }

    const podatus: PodatusNeume = {
      id: neume.id,
      kind: 'podatus',
      notes: survivingNotes,
    };

    return hasValidNoteForms(podatus) ? podatus : neume;
  }

  if (
    neume.kind === 'torculus' ||
    neume.kind === 'climacus' ||
    neume.kind === 'porrectus'
  ) {
    const [firstNote, secondNote, thirdNote] = neume.notes;
    let survivingNotes: [ChantNote, ChantNote];

    if (noteIndex === 0) {
      survivingNotes = [secondNote, thirdNote];
    } else if (noteIndex === 1) {
      survivingNotes = [firstNote, thirdNote];
    } else {
      survivingNotes = [firstNote, secondNote];
    }

    if (survivingNotes[0].staffPosition === survivingNotes[1].staffPosition) {
      // Equal outer notes cannot form either supported two-note neume.
      return neume;
    }

    if (survivingNotes[0].staffPosition < survivingNotes[1].staffPosition) {
      const podatus: PodatusNeume = {
        id: neume.id,
        kind: 'podatus',
        notes: survivingNotes,
      };

      return hasValidNoteForms(podatus) ? podatus : neume;
    }

    const clivis: ClivisNeume = {
      id: neume.id,
      kind: 'clivis',
      notes: survivingNotes,
    };

    return hasValidNoteForms(clivis) ? clivis : neume;
  }

  // Accepted ADR 0027 D5: a liquescent pair's appearance belongs to the
  // two-note figure, so its survivor becomes an ordinary Punctum. It keeps its
  // ID, pitch and compatible marks; the neume field is not transferred, and no
  // single-note liquescent is synthesized.
  const [firstNote, secondNote] = neume.notes;
  const survivingNote = noteIndex === 0 ? secondNote : firstNote;
  const punctum: PunctumNeume = {
    id: neume.id,
    kind: 'punctum',
    notes: [survivingNote],
  };

  return hasValidNoteForms(punctum) ? punctum : neume;
}

/**
 * Decided from the surviving contour, not the deleted index. Four survivors
 * of a five-note group stay a Pes subpunctis when they still rise to the apex,
 * or become a four-note Climacus when they strictly descend (ADR 0023
 * amendment, ADR 0024). Three survivors become the three-note kind whose rule
 * they satisfy. Anything else (equal adjacent pitches) or any surviving mark
 * the result does not allow is rejected by returning the input.
 */
function normalizePesSubpunctisSurvivors(
  neume: Neume,
  survivors: readonly ChantNote[],
): Neume {
  const [a, b, c] = survivors;
  const candidates: Neume[] = [];
  const tuple = pesSubpunctisNotes(survivors);
  const monotonic = monotonicNotes(survivors);
  if (tuple) {
    candidates.push({ id: neume.id, kind: 'pes-subpunctis', notes: tuple });
    if (monotonic && survivors.length === 4)
      candidates.push({ id: neume.id, kind: 'climacus', notes: monotonic });
  } else if (a && b && c && survivors.length === 3)
    // Survivors of p0 < p1 > p2 > p3 can only rise-fall or strictly descend.
    for (const kind of ['torculus', 'climacus'] as const)
      candidates.push({ id: neume.id, kind, notes: [a, b, c] });
  return candidates.find(isValidNeume) ?? neume;
}

// ---------------------------------------------------------------------------
// Inventory helpers. The oracle for "valid input" is isValidNeume.

const kindRegistry = {
  punctum: true,
  podatus: true,
  clivis: true,
  bistropha: true,
  scandicus: true,
  climacus: true,
  torculus: true,
  porrectus: true,
  tristropha: true,
  'pes-subpunctis': true,
  'torculus-resupinus': true,
  'porrectus-flexus': true,
  'scandicus-flexus': true,
  'climacus-resupinus': true,
} as const satisfies Record<Kind, true>;
const allKinds = Object.keys(kindRegistry).filter(
  (key): key is Kind => key in kindRegistry,
);

/**
 * Test-only: builds a candidate of any kind with any note list, so that
 * isValidNeume, not the tuple types, decides which kind a sequence has. This
 * is the only place the types are bypassed.
 */
function uncheckedNeume(
  kind: Kind,
  notes: readonly ChantNote[],
  liquescence?: string,
): Neume {
  return {
    id: 'g',
    kind,
    notes,
    ...(liquescence === undefined ? {} : { liquescence }),
  } as unknown as Neume;
}

interface Marks {
  forms: readonly (NoteForm | undefined)[];
  mora: readonly number[];
  episema: number;
  vertical: number;
}

function notesAt(positions: readonly number[], marks?: Marks): ChantNote[] {
  return positions.map((position, index) => {
    const form = marks?.forms[index];
    return {
      id: `n${index}`,
      staffPosition: staffPosition(position),
      ...(form ? { form } : {}),
      ...(marks?.mora.includes(index) ? { mora: 1 } : {}),
      ...(marks && marks.episema & (1 << index) ? { episema: true } : {}),
      ...(marks && marks.vertical & (1 << index)
        ? { verticalEpisema: true }
        : {}),
    };
  });
}

function* sequences(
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

/**
 * Every allowed form for each note from `index` on. The total `length` is
 * passed unchanged: allowed forms depend on cardinality (the three-note
 * Scandicus quilisma; CN-1a review lesson).
 */
function* formChoices(
  kind: Kind,
  length: number,
  index = 0,
): Generator<(NoteForm | undefined)[]> {
  if (index === length) {
    yield [];
    return;
  }
  for (const form of [undefined, ...allowedNoteForms(kind, index, length)])
    for (const rest of formChoices(kind, length, index + 1))
      yield [form, ...rest];
}

/** The unique kind isValidNeume accepts for these unmarked positions. */
function kindOf(positions: readonly number[]): Kind | undefined {
  const notes = notesAt(positions);
  const valid = allKinds.filter((kind) =>
    isValidNeume(uncheckedNeume(kind, notes)),
  );
  expect(valid.length).toBeLessThan(2);
  return valid[0];
}

/**
 * Every valid decoration of a pitch sequence of a given kind: allowed forms
 * (full cardinality), every liquescence, every mora scope allowed for that
 * liquescence, and the given episema and vertical-episema subsets. Each
 * candidate is kept only if isValidNeume accepts it.
 */
function* decorated(
  kind: Kind,
  positions: readonly number[],
  markSubsets: readonly number[],
): Generator<Neume> {
  const length = positions.length;
  for (const liquescence of [undefined, ...allowedLiquescences(kind)])
    for (const forms of formChoices(kind, length))
      for (const scope of moraChoices(kind, length, liquescence))
        for (const episema of markSubsets)
          for (const vertical of markSubsets) {
            const neume = uncheckedNeume(
              kind,
              notesAt(positions, {
                forms,
                mora: moraIndexes(scope.value, length),
                episema,
                vertical,
              }),
              liquescence,
            );
            if (isValidNeume(neume)) yield neume;
          }
}

const allSubsets = (length: number) =>
  Array.from({ length: 1 << length }, (_, mask) => mask);

// ---------------------------------------------------------------------------
// The shared inventory.

/** Pitch tier: every valid sequence of 1-5 notes over this window. */
const pitchWindow = [-4, -1, 0, 1, 3, 6, 10] as const;
/** Mark tier, 1-3 notes: every valid sequence over this reduced window. */
const markWindow = [0, 1, 2, 4] as const;
/**
 * Mark tier, 4-5 notes (reduced, as the plan allows): one realization per
 * supported signature, plus survivors that meet in a unison.
 */
const markRealizations4And5 = [
  [0, 1, 2, 3],
  [3, 2, 1, 0],
  [0, 3, 2, 1],
  [0, 2, 1, 3],
  [3, 1, 2, 0],
  [0, 1, 3, 2],
  [3, 2, 0, 1],
  [0, 2, 1, 2], // Torculus resupinus whose first and third notes differ
  [0, 2, 0, 2], // Torculus resupinus whose deletions leave unisons
  [2, 0, 2, 0], // Porrectus flexus whose deletions leave unisons
  [0, 1, 2, 3, 4],
  [4, 3, 2, 1, 0],
  [0, 4, 3, 2, 1],
  [1, 4, 1, 0, -1], // Pes subtripunctis whose apex deletion leaves a unison
  [2, 4, 1, 0, -1], // ... and whose apex deletion leaves a descent
] as const;

interface Case {
  tier: 'pitch' | 'mark';
  neume: Neume;
}

function buildInventory(): Case[] {
  const cases: Case[] = [];
  for (let length = 1; length <= 5; length++)
    for (const positions of sequences(pitchWindow, length)) {
      const kind = kindOf(positions);
      if (kind)
        for (const neume of decorated(kind, positions, [0]))
          cases.push({ tier: 'pitch', neume });
    }
  for (let length = 1; length <= 3; length++)
    for (const positions of sequences(markWindow, length)) {
      const kind = kindOf(positions);
      if (kind)
        for (const neume of decorated(kind, positions, allSubsets(length)))
          cases.push({ tier: 'mark', neume });
    }
  for (const positions of markRealizations4And5) {
    const kind = kindOf(positions);
    expect(kind, positions.join(',')).toBeDefined();
    if (kind)
      for (const neume of decorated(
        kind,
        positions,
        allSubsets(positions.length),
      ))
        cases.push({ tier: 'mark', neume });
  }
  return cases;
}

// ---------------------------------------------------------------------------
// Differential comparison of one neume and one deletion.

/** The frozen reference's signature: figure in, figure or null out. */
type Reference = (neume: Neume, noteId: string) => Neume | null;

/**
 * The CN-3d adapter (CN-3 plan, 7.1). The subject takes and returns stored
 * groups; its outcome is classified at group level, before any conversion,
 * so a rejection is the input group itself and an unclassifiable result is
 * reported as such, never mistaken for a removal.
 */
type SubjectOutcome =
  | { outcome: 'unchanged' }
  | { outcome: 'removed' }
  | { outcome: 'normalized'; group: NoteGroup; figure: Neume }
  | { outcome: 'unclassifiable'; group: NoteGroup };

const threw = Symbol('threw');

function runSubject(
  group: NoteGroup,
  noteId: string,
): SubjectOutcome | typeof threw {
  let result: NoteGroup | null;
  try {
    result = normalizeNeumeAfterNoteDeletion(group, noteId);
  } catch {
    return threw;
  }
  if (result === group) return { outcome: 'unchanged' };
  if (result === null) return { outcome: 'removed' };
  const figure = neumeFigure(result);
  return figure
    ? { outcome: 'normalized', group: result, figure }
    : { outcome: 'unclassifiable', group: result };
}

function outcomeOf(neume: Neume, result: Neume | null | symbol): string {
  if (typeof result === 'symbol') return 'throws';
  if (result === neume) return 'unchanged';
  if (result === null) return 'removed';
  return `${result.kind}/${result.notes.length}`;
}

function subjectOutcomeOf(result: SubjectOutcome | typeof threw): string {
  if (result === threw) return 'throws';
  if (result.outcome === 'normalized')
    return `${result.figure.kind}/${result.group.notes.length}`;
  return result.outcome;
}

function sourceOf(neume: Neume): string {
  const liquescence =
    'liquescence' in neume && neume.liquescence ? `~${neume.liquescence}` : '';
  return `${neume.kind}/${neume.notes.length}${liquescence}`;
}

/**
 * Why the subject's outcome differs from the reference's, or null when they
 * agree exactly (7.1): a reference rejection must be `unchanged` (the input
 * group itself; an equal copy is `normalized` and fails), a removal
 * `removed`, and a new figure `normalized` with the same figure kind, the
 * neume ID, the reference's own keys without `kind`, equal values, the same
 * note objects in the same order, and the survivors in order. An
 * unclassifiable result is never accepted.
 */
function difference(
  neume: Neume,
  noteId: string,
  expected: Neume | null,
  actual: SubjectOutcome,
): string | null {
  if (expected === neume)
    return actual.outcome === 'unchanged' ? null : 'outcome';
  if (expected === null) return actual.outcome === 'removed' ? null : 'outcome';
  if (actual.outcome === 'unclassifiable')
    return `unclassifiable ${JSON.stringify(actual.group)}`;
  if (actual.outcome !== 'normalized') return 'outcome';
  const { group, figure } = actual;
  if (figure.kind !== expected.kind) return 'kind';
  if (group.id !== neume.id) return 'neume ID';
  const keys = Object.keys(expected)
    .filter((key) => key !== 'kind')
    .sort();
  if (keys.join() !== Object.keys(group).sort().join()) return 'own keys';
  for (const key of keys)
    if (
      key !== 'notes' &&
      !Object.is(Reflect.get(expected, key), Reflect.get(group, key))
    )
      return `field ${key}`;
  if (
    group.notes.length !== expected.notes.length ||
    group.notes.some((note, index) => note !== expected.notes[index])
  )
    return 'note references';
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  if (group.notes.some((note, index) => note !== survivors[index]))
    return 'survivor order';
  return null;
}

function describeCase(neume: Neume, noteId: string, why: string): string {
  return `${why}: ${sourceOf(neume)} ${JSON.stringify(neume)} delete ${noteId}`;
}

function attempt(
  normalize: Reference,
  neume: Neume,
  noteId: string,
): Neume | null | typeof threw {
  try {
    return normalize(neume, noteId);
  } catch {
    return threw;
  }
}

/**
 * Runs one deletion: the reference on the figure, the subject on `group`,
 * the stored form of the same input (built once by the caller and passed to
 * the subject).
 */
function run(
  neume: Neume,
  group: NoteGroup,
  noteId: string,
): {
  outcome: string;
  why: string | null;
  expected: Neume | null | typeof threw;
  actual: SubjectOutcome | typeof threw;
} {
  const expected = attempt(reference, neume, noteId);
  const actual = runSubject(group, noteId);
  const why =
    expected === threw || actual === threw
      ? expected === actual
        ? null
        : 'outcome'
      : difference(neume, noteId, expected, actual);
  return { outcome: outcomeOf(neume, expected), why, expected, actual };
}

const deletionIds = (neume: Neume) => [
  ...new Set(neume.notes.map((note) => note.id)),
  'absent',
];

// ---------------------------------------------------------------------------
// Malformed input: outside the equivalence claim, compared and reported.
// Sparse arrays are excluded (issue #163).

function malformedSample(): { name: string; neume: Neume }[] {
  const withIds = (positions: number[], ids: string[]) =>
    notesAt(positions).map((note, index) => ({ ...note, id: ids[index] }));
  const sample: { name: string; neume: Neume }[] = [];
  const add = (name: string, neume: Neume) => {
    expect(isValidNeume(neume), name).toBe(false);
    sample.push({ name, neume });
  };
  const wrongContours: [Kind, number[]][] = [
    ['podatus', [3, 1]],
    ['podatus', [2, 2]],
    ['clivis', [1, 3]],
    ['bistropha', [1, 2]],
    ['tristropha', [1, 2, 3]],
    ['scandicus', [0, 2, 1]],
    ['scandicus', [0, 1, 1, 2]],
    ['climacus', [3, 1, 2]],
    ['climacus', [4, 3, 2, 2, 1]],
    ['torculus', [0, 0, 0]],
    ['torculus', [2, 1, 0]],
    ['porrectus', [0, 1, 2]],
    ['pes-subpunctis', [0, 0, 0, 0]],
    ['pes-subpunctis', [0, 3, 4, 2, 1]],
    ['torculus-resupinus', [0, 0, 0, 0]],
    ['porrectus-flexus', [0, 1, 2, 3]],
    ['scandicus-flexus', [3, 2, 1, 0]],
    ['climacus-resupinus', [0, 1, 0, 1]],
  ];
  for (const [kind, positions] of wrongContours)
    add(
      `${kind} contour ${positions.join(',')}`,
      uncheckedNeume(kind, notesAt(positions)),
    );
  add('punctum with two notes', uncheckedNeume('punctum', notesAt([0, 1])));
  add(
    'podatus with three notes',
    uncheckedNeume('podatus', notesAt([0, 1, 2])),
  );
  add(
    'scandicus with six notes',
    uncheckedNeume('scandicus', notesAt([0, 1, 2, 3, 4, 5])),
  );
  add('climacus with two notes', uncheckedNeume('climacus', notesAt([1, 0])));
  add(
    'clivis with a quilisma',
    uncheckedNeume('clivis', [
      { ...notesAt([3])[0], form: 'quilisma' },
      notesAt([0, 1])[1],
    ]),
  );
  add(
    'torculus with a first-note mora',
    uncheckedNeume(
      'torculus',
      notesAt([0, 2, 1], { forms: [], mora: [0], episema: 0, vertical: 0 }),
    ),
  );
  add(
    'torculus with liquescence',
    uncheckedNeume('torculus', notesAt([0, 2, 1]), 'diminutive'),
  );
  add(
    'epiphonus with an episema on the second note',
    uncheckedNeume(
      'podatus',
      notesAt([0, 2], { forms: [], mora: [], episema: 2, vertical: 0 }),
      'diminutive',
    ),
  );
  // Duplicate note IDs: isValidNeume does not check IDs, so these are valid
  // by isValidNeume but malformed as documents; listed here, not above.
  const duplicates: [string, Neume][] = [
    [
      'bistropha with duplicate IDs',
      uncheckedNeume('bistropha', withIds([2, 2], ['d', 'd'])),
    ],
    [
      'podatus with duplicate IDs',
      uncheckedNeume('podatus', withIds([0, 2], ['d', 'd'])),
    ],
    [
      'scandicus with duplicate first IDs',
      uncheckedNeume('scandicus', withIds([0, 1, 2], ['d', 'd', 'e'])),
    ],
    [
      'scandicus with duplicate outer IDs',
      uncheckedNeume('scandicus', withIds([0, 1, 2], ['d', 'e', 'd'])),
    ],
    [
      'torculus with duplicate outer IDs',
      uncheckedNeume('torculus', withIds([0, 2, 1], ['d', 'e', 'd'])),
    ],
    [
      'climacus with duplicate IDs',
      uncheckedNeume('climacus', withIds([4, 3, 2, 1], ['d', 'e', 'e', 'f'])),
    ],
    [
      'pes subpunctis with duplicate IDs',
      uncheckedNeume(
        'pes-subpunctis',
        withIds([0, 3, 2, 1], ['d', 'e', 'f', 'd']),
      ),
    ],
    [
      'torculus resupinus with duplicate IDs',
      uncheckedNeume(
        'torculus-resupinus',
        withIds([0, 2, 1, 3], ['d', 'e', 'd', 'f']),
      ),
    ],
  ];
  for (const [name, neume] of duplicates) sample.push({ name, neume });
  return sample;
}

/**
 * The class of a malformed input once no kind is stored (7.2): K1 when its
 * notes form another figure, K2 when they form none (or six notes), N when
 * it is malformed without reference to the kind. Named, not derived from
 * the subject.
 */
type MalformedClass = 'K1' | 'K2' | 'N authored' | 'N duplicate';

const authoredNotation = new Set([
  'clivis with a quilisma',
  'torculus with a first-note mora',
  'torculus with liquescence',
  'epiphonus with an episema on the second note',
]);

function malformedClass(name: string, neume: Neume): MalformedClass {
  if (authoredNotation.has(name)) return 'N authored';
  if (name.includes('duplicate')) return 'N duplicate';
  return classifyContour(neume.notes) ? 'K1' : 'K2';
}

/** The input as a kind-less group: the same ID, notes and appearance. */
const malformedGroup = (neume: Neume): NoteGroup =>
  uncheckedGroup(
    neume.id,
    neume.notes,
    'liquescence' in neume ? neume.liquescence : undefined,
  );

// ---------------------------------------------------------------------------
// Which implementations are compared: the frozen pre-CN-1b reference and the
// production function, through the CN-3d adapter above (`runSubject`). (Phase
// A compared the same inventory with the production function as reference
// and a test-local candidate as subject.)

const reference: Reference = legacyNormalizeNeumeAfterNoteDeletion;

/** The deletion-policy inventory: every transition the inventory reaches. */
const expectedTransitions = [
  'bistropha/2 -> punctum/1',
  'climacus-resupinus/4 -> climacus/3',
  'climacus-resupinus/4 -> porrectus/3',
  'climacus-resupinus/4 -> unchanged',
  'climacus/3 -> clivis/2',
  'climacus/4 -> climacus/3',
  'climacus/5 -> climacus/4',
  'clivis/2 -> punctum/1',
  'clivis/2~diminutive -> punctum/1',
  'pes-subpunctis/4 -> climacus/3',
  'pes-subpunctis/4 -> torculus/3',
  'pes-subpunctis/4 -> unchanged',
  'pes-subpunctis/5 -> climacus/4',
  'pes-subpunctis/5 -> pes-subpunctis/4',
  'pes-subpunctis/5 -> unchanged',
  'podatus/2 -> punctum/1',
  'podatus/2 -> unchanged',
  'podatus/2~augmentative-descending -> punctum/1',
  'podatus/2~diminutive -> punctum/1',
  'porrectus-flexus/4 -> climacus/3',
  'porrectus-flexus/4 -> porrectus/3',
  'porrectus-flexus/4 -> torculus/3',
  'porrectus-flexus/4 -> unchanged',
  'porrectus/3 -> clivis/2',
  'porrectus/3 -> podatus/2',
  'porrectus/3 -> unchanged',
  'punctum/1 -> removed',
  'scandicus-flexus/4 -> scandicus/3',
  'scandicus-flexus/4 -> torculus/3',
  'scandicus-flexus/4 -> unchanged',
  'scandicus/3 -> podatus/2',
  'scandicus/3 -> unchanged',
  'scandicus/4 -> scandicus/3',
  'scandicus/5 -> scandicus/4',
  'torculus-resupinus/4 -> porrectus/3',
  'torculus-resupinus/4 -> scandicus/3',
  'torculus-resupinus/4 -> torculus/3',
  'torculus-resupinus/4 -> unchanged',
  'torculus/3 -> clivis/2',
  'torculus/3 -> podatus/2',
  'torculus/3 -> unchanged',
  'tristropha/3 -> bistropha/2',
] as const;

/** Every source variant (kind, length, liquescence) the inventory holds. */
const expectedSources = [
  'bistropha/2',
  'climacus-resupinus/4',
  'climacus/3',
  'climacus/4',
  'climacus/5',
  'clivis/2',
  'clivis/2~diminutive',
  'pes-subpunctis/4',
  'pes-subpunctis/5',
  'podatus/2',
  'podatus/2~augmentative-descending',
  'podatus/2~diminutive',
  'porrectus-flexus/4',
  'porrectus/3',
  'punctum/1',
  'scandicus-flexus/4',
  'scandicus/3',
  'scandicus/4',
  'scandicus/5',
  'torculus-resupinus/4',
  'torculus/3',
  'tristropha/3',
] as const;

const formPattern = (neume: Neume) =>
  `${neume.kind}/${neume.notes.length}:${neume.notes
    .map((note) => note.form ?? '-')
    .join(',')}`;

describe('CN-1b deletion normalization: production versus frozen reference', () => {
  const inventory = buildInventory();

  it('covers every kind, cardinality, form, liquescence and mark tier', () => {
    expect(inventory.every(({ neume }) => isValidNeume(neume))).toBe(true);
    // Pitch tier: the CN-1a window counts times each kind's allowed forms,
    // mora scopes and liquescences (4,431). Mark tier: the rest (24,752).
    expect(inventory).toHaveLength(29_183);
    expect(inventory.filter(({ tier }) => tier === 'pitch').length).toBe(4_431);
    expect(new Set(inventory.map(({ neume }) => sourceOf(neume)))).toEqual(
      new Set(expectedSources),
    );
    const forms = new Set(inventory.map(({ neume }) => formPattern(neume)));
    for (const pattern of [
      'punctum/1:-',
      'punctum/1:virga',
      'punctum/1:inclinatum',
      'podatus/2:-,-',
      'podatus/2:quilisma,-',
      'scandicus/3:-,-,-',
      'scandicus/3:-,quilisma,-',
    ])
      expect(forms, pattern).toContain(pattern);
    // The three-note quilisma is never inherited by longer groups.
    expect(
      [...forms].filter((pattern) =>
        /^scandicus\/[45]:.*quilisma/.test(pattern),
      ),
    ).toEqual([]);
    const marked = (key: 'mora' | 'episema' | 'verticalEpisema') =>
      new Set(
        inventory.flatMap(({ neume }) =>
          neume.notes.flatMap((note, index) =>
            note[key] ? [`${neume.kind}/${neume.notes.length}@${index}`] : [],
          ),
        ),
      );
    // Every note slot of every source carries an episema and a vertical
    // episema somewhere in the mark tier.
    const slots = expectedSources
      .filter((source) => !source.includes('~'))
      .flatMap((source) => {
        const length = Number(source.split('/')[1]);
        return Array.from({ length }, (_, index) => `${source}@${index}`);
      });
    expect([...marked('episema')].sort()).toEqual([...slots].sort());
    expect([...marked('verticalEpisema')].sort()).toEqual([...slots].sort());
    expect(marked('mora').size).toBeGreaterThan(0);
  });

  it('agrees exactly on every deletion of every valid inventory neume', () => {
    const transitions = new Set<string>();
    const absent = new Set<string>();
    const mismatches: string[] = [];
    let deletions = 0;
    for (const { neume } of inventory) {
      // The stored form of the case, built once (7.1).
      const group = groupOfFigure(neume);
      for (const noteId of deletionIds(neume)) {
        const { outcome, why } = run(neume, group, noteId);
        if (why) mismatches.push(describeCase(neume, noteId, why));
        if (noteId === 'absent') {
          if (outcome === 'unchanged') absent.add(sourceOf(neume));
          else mismatches.push(`absent ID changed ${sourceOf(neume)}`);
        } else transitions.add(`${sourceOf(neume)} -> ${outcome}`);
        deletions++;
      }
    }
    expect(mismatches.slice(0, 10)).toEqual([]);
    expect(mismatches).toHaveLength(0);
    expect(deletions).toBe(143_909);
    expect([...transitions].sort()).toEqual([...expectedTransitions]);
    expect(absent).toEqual(new Set(expectedSources));
  });

  // Named policy cases. Each expectation is the documented policy, checked
  // against both implementations.
  const n = (id: string, position: number, extra?: Partial<ChantNote>) => ({
    id,
    staffPosition: staffPosition(position),
    ...extra,
  });
  const named: {
    name: string;
    neume: Neume;
    noteId: string;
    expected: 'unchanged' | 'removed' | { kind: Kind; ids: string[] };
  }[] = [
    {
      name: 'equal-outer Torculus middle deletion rejects',
      neume: {
        id: 'g',
        kind: 'torculus',
        notes: [n('a', 0), n('b', 2), n('c', 0)],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'equal-outer Porrectus middle deletion rejects',
      neume: {
        id: 'g',
        kind: 'porrectus',
        notes: [n('a', 2), n('b', 0), n('c', 2)],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'quilismatic Podatus keeps no quilisma Punctum',
      neume: {
        id: 'g',
        kind: 'podatus',
        notes: [n('a', 0, { form: 'quilisma' }), n('b', 2)],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'quilismatic Podatus loses its quilisma note',
      neume: {
        id: 'g',
        kind: 'podatus',
        notes: [n('a', 0, { form: 'quilisma' }), n('b', 2)],
      },
      noteId: 'a',
      expected: { kind: 'punctum', ids: ['b'] },
    },
    {
      name: 'quilismatic Scandicus to quilismatic Podatus',
      neume: {
        id: 'g',
        kind: 'scandicus',
        notes: [n('a', 0), n('b', 1, { form: 'quilisma' }), n('c', 2)],
      },
      noteId: 'a',
      expected: { kind: 'podatus', ids: ['b', 'c'] },
    },
    {
      name: 'quilismatic Scandicus cannot leave a final quilisma',
      neume: {
        id: 'g',
        kind: 'scandicus',
        notes: [n('a', 0), n('b', 1, { form: 'quilisma' }), n('c', 2)],
      },
      noteId: 'c',
      expected: 'unchanged',
    },
    {
      name: 'epiphonus survivor is an ordinary Punctum',
      neume: {
        id: 'g',
        kind: 'podatus',
        liquescence: 'diminutive',
        notes: [n('a', 0), n('b', 2)],
      },
      noteId: 'b',
      expected: { kind: 'punctum', ids: ['a'] },
    },
    {
      name: 'augmentative pes survivor is an ordinary Punctum',
      neume: {
        id: 'g',
        kind: 'podatus',
        liquescence: 'augmentative-descending',
        notes: [n('a', 0), n('b', 2)],
      },
      noteId: 'a',
      expected: { kind: 'punctum', ids: ['b'] },
    },
    {
      name: 'cephalicus survivor is an ordinary Punctum',
      neume: {
        id: 'g',
        kind: 'clivis',
        liquescence: 'diminutive',
        notes: [n('a', 2), n('b', 0)],
      },
      noteId: 'b',
      expected: { kind: 'punctum', ids: ['a'] },
    },
    {
      name: 'Pes subtripunctis to four-note Climacus',
      neume: {
        id: 'g',
        kind: 'pes-subpunctis',
        notes: [n('a', 0), n('b', 4), n('c', 3), n('d', 2), n('e', 1)],
      },
      noteId: 'a',
      expected: { kind: 'climacus', ids: ['b', 'c', 'd', 'e'] },
    },
    {
      name: 'Pes subtripunctis apex deletion leaving a unison rejects',
      neume: {
        id: 'g',
        kind: 'pes-subpunctis',
        notes: [n('a', 1), n('b', 4), n('c', 1), n('d', 0), n('e', -1)],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'Torculus resupinus deletion leaving a unison rejects',
      neume: {
        id: 'g',
        kind: 'torculus-resupinus',
        notes: [n('a', 0), n('b', 2), n('c', 0), n('d', 2)],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'Porrectus flexus deletion leaving a unison rejects',
      neume: {
        id: 'g',
        kind: 'porrectus-flexus',
        notes: [n('a', 2), n('b', 0), n('c', 2), n('d', 0)],
      },
      noteId: 'c',
      expected: 'unchanged',
    },
    {
      name: 'Tristropha to Bistropha',
      neume: {
        id: 'g',
        kind: 'tristropha',
        notes: [n('a', 3), n('b', 3), n('c', 3)],
      },
      noteId: 'b',
      expected: { kind: 'bistropha', ids: ['a', 'c'] },
    },
    {
      name: 'Bistropha to Punctum',
      neume: { id: 'g', kind: 'bistropha', notes: [n('a', 3), n('b', 3)] },
      noteId: 'a',
      expected: { kind: 'punctum', ids: ['b'] },
    },
    {
      name: 'Punctum deletion removes the neume',
      neume: { id: 'g', kind: 'punctum', notes: [n('a', 3)] },
      noteId: 'a',
      expected: 'removed',
    },
    {
      name: 'an unknown note ID leaves the neume unchanged',
      neume: {
        id: 'g',
        kind: 'torculus',
        notes: [n('a', 0), n('b', 2), n('c', 1)],
      },
      noteId: 'missing',
      expected: 'unchanged',
    },
  ];

  it.each(named)('$name', ({ neume, noteId, expected }) => {
    expect(isValidNeume(neume)).toBe(true);
    const notes =
      typeof expected === 'string'
        ? []
        : expected.ids.map((id) => neume.notes.find((note) => note.id === id));
    // The reference, on the figure.
    const legacy = reference(neume, noteId);
    if (expected === 'unchanged') expect(legacy).toBe(neume);
    else if (expected === 'removed') expect(legacy).toBeNull();
    else {
      expect(legacy).toEqual({ id: neume.id, kind: expected.kind, notes });
      legacy?.notes.forEach((note, index) => expect(note).toBe(notes[index]));
      expect(legacy).not.toHaveProperty('liquescence');
    }
    // The subject, on the stored group (CN-3d): the same policy, with the
    // kind of the result's derived figure and no stored kind.
    const group = groupOfFigure(neume);
    const result = normalizeNeumeAfterNoteDeletion(group, noteId);
    if (expected === 'unchanged') expect(result).toBe(group);
    else if (expected === 'removed') expect(result).toBeNull();
    else {
      expect(result).toEqual({ id: neume.id, notes });
      expect(result && neumeFigure(result)?.kind).toBe(expected.kind);
      result?.notes.forEach((note, index) => expect(note).toBe(notes[index]));
      expect(result).not.toHaveProperty('liquescence');
      expect(result).not.toHaveProperty('kind');
    }
    expect(run(neume, group, noteId).why).toBeNull();
  });

  // Malformed input is outside the equivalence claim. Through CN-3c all 134
  // comparisons over the 34 inputs ran, with 21 recorded differences. CN-3d
  // splits them by class (CN-3 plan, 7.2; decision O11): the 95 comparisons
  // of K1 and K2, whose condition is the stored kind, are retired as
  // reference comparisons (their evidence is in the verification README);
  // the 39 of N stay, with the subject on a kind-less group of the same ID,
  // notes and appearance; K2 and the authored-notation inputs gain
  // group-level robustness cases. Decoding rejects all of these.
  it('classifies the malformed sample as recorded (34 inputs, 134 comparisons)', () => {
    const counts = new Map<MalformedClass, [number, number]>();
    for (const { name, neume } of malformedSample()) {
      const kind = malformedClass(name, neume);
      const [inputs, comparisons] = counts.get(kind) ?? [0, 0];
      counts.set(kind, [inputs + 1, comparisons + deletionIds(neume).length]);
    }
    expect(Object.fromEntries(counts)).toEqual({
      K1: [16, 61],
      K2: [6, 34],
      'N authored': [4, 14],
      'N duplicate': [8, 25],
    });
  });

  it('reports the N malformed-input differences (39 comparisons)', () => {
    const report: string[] = [];
    let compared = 0;
    for (const { name, neume } of malformedSample()) {
      if (!malformedClass(name, neume).startsWith('N')) continue;
      const group = malformedGroup(neume);
      for (const noteId of deletionIds(neume)) {
        compared++;
        const { why, expected, actual } = run(neume, group, noteId);
        // The subject does not throw, and any new replacement group passes
        // `validateGroup` (a recognised figure alone is not enough); it may
        // return the invalid input unchanged.
        expect(actual, name).not.toBe(threw);
        if (actual !== threw) {
          expect(actual.outcome, name).not.toBe('unclassifiable');
          if (actual.outcome === 'normalized')
            expect(validateGroup(actual.group).figure, name).not.toBeNull();
        }
        if (why)
          report.push(
            `${name}, delete ${noteId}: ${outcomeOf(neume, expected)} -> ${subjectOutcomeOf(actual)}`,
          );
      }
    }
    expect(compared).toBe(39);
    expect(report).toEqual(expectedMalformedDifferences);
  });

  it('returns an unsupported contour with duplicate IDs unchanged, even when no note would survive', () => {
    // CN-3d review, point 1 (plan 4.1): the contour guard runs before the
    // empty-survivor return. A four-note unison has no recognised contour;
    // with one ID on every note, deleting it would leave no survivor.
    const notes = notesAt([2, 2, 2, 2]).map((note) => ({ ...note, id: 'd' }));
    const group = deepFreeze(uncheckedGroup('u', notes));
    expect(classifyContour(group.notes)).toBeNull();
    expect(normalizeNeumeAfterNoteDeletion(group, 'd')).toBe(group);
    expect(normalizeNeumeAfterNoteDeletion(group, 'absent')).toBe(group);
    // A recognised contour with one ID on every note keeps the existing
    // policy: no survivor removes it (the recorded N rows).
    const bistropha = deepFreeze(
      uncheckedGroup(
        'b',
        notesAt([2, 2]).map((note) => ({ ...note, id: 'd' })),
      ),
    );
    expect(normalizeNeumeAfterNoteDeletion(bistropha, 'd')).toBeNull();
  });

  it('keeps K2 and authored-notation groups robust (48 deletions, reviewed outcomes)', () => {
    // Not a comparison: a statement about the group-based subject alone.
    // It does not throw, and returns the input group itself, null, or a
    // group that passes `validateGroup`.
    const outcomes: string[] = [];
    for (const { name, neume } of malformedSample()) {
      const kind = malformedClass(name, neume);
      if (kind !== 'K2' && kind !== 'N authored') continue;
      const group = deepFreeze(malformedGroup(neume));
      for (const noteId of deletionIds(neume)) {
        const actual = runSubject(group, noteId);
        expect(actual, name).not.toBe(threw);
        if (actual !== threw && actual.outcome === 'normalized')
          expect(validateGroup(actual.group).figure, name).not.toBeNull();
        outcomes.push(`${name}, delete ${noteId}: ${subjectOutcomeOf(actual)}`);
      }
    }
    expect(outcomes).toEqual(expectedMalformedRobustness);
  });
});

/**
 * Reference outcome -> subject outcome, for each differing N case: the 8
 * duplicate-ID rows, unchanged from CN-1b. The other 13 rows of the 21 that
 * CN-1b recorded (11 K1, 2 K2) are retired with their comparisons (O11) and
 * recorded verbatim in the verification README.
 */
const expectedMalformedDifferences = [
  'bistropha with duplicate IDs, delete d: unchanged -> removed',
  'podatus with duplicate IDs, delete d: punctum/1 -> removed',
  'scandicus with duplicate first IDs, delete d: podatus/2 -> punctum/1',
  'scandicus with duplicate outer IDs, delete d: podatus/2 -> punctum/1',
  'torculus with duplicate outer IDs, delete d: clivis/2 -> punctum/1',
  'climacus with duplicate IDs, delete e: unchanged -> clivis/2',
  'pes subpunctis with duplicate IDs, delete d: unchanged -> clivis/2',
  'torculus resupinus with duplicate IDs, delete d: unchanged -> podatus/2',
];

/**
 * The group-based subject's outcome for each K2 and authored-notation
 * deletion, reviewed (7.2). A K2 group has no classification before the
 * deletion, so every deletion returns it unchanged (plan 4.1). Through CN-3c
 * the stored kind took part in the policy and 15 of these 34 deletions
 * normalized (13 as the reference did, and the 2 recorded `pes-subpunctis
 * contour 0,3,4,2,1` differences). The authored-notation outcomes are the
 * reference's, as through CN-3c (no difference was recorded for them).
 */
const expectedMalformedRobustness = [
  'scandicus contour 0,1,1,2, delete n0: unchanged',
  'scandicus contour 0,1,1,2, delete n1: unchanged',
  'scandicus contour 0,1,1,2, delete n2: unchanged',
  'scandicus contour 0,1,1,2, delete n3: unchanged',
  'scandicus contour 0,1,1,2, delete absent: unchanged',
  'climacus contour 4,3,2,2,1, delete n0: unchanged',
  'climacus contour 4,3,2,2,1, delete n1: unchanged',
  'climacus contour 4,3,2,2,1, delete n2: unchanged',
  'climacus contour 4,3,2,2,1, delete n3: unchanged',
  'climacus contour 4,3,2,2,1, delete n4: unchanged',
  'climacus contour 4,3,2,2,1, delete absent: unchanged',
  'pes-subpunctis contour 0,0,0,0, delete n0: unchanged',
  'pes-subpunctis contour 0,0,0,0, delete n1: unchanged',
  'pes-subpunctis contour 0,0,0,0, delete n2: unchanged',
  'pes-subpunctis contour 0,0,0,0, delete n3: unchanged',
  'pes-subpunctis contour 0,0,0,0, delete absent: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete n0: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete n1: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete n2: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete n3: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete n4: unchanged',
  'pes-subpunctis contour 0,3,4,2,1, delete absent: unchanged',
  'torculus-resupinus contour 0,0,0,0, delete n0: unchanged',
  'torculus-resupinus contour 0,0,0,0, delete n1: unchanged',
  'torculus-resupinus contour 0,0,0,0, delete n2: unchanged',
  'torculus-resupinus contour 0,0,0,0, delete n3: unchanged',
  'torculus-resupinus contour 0,0,0,0, delete absent: unchanged',
  'scandicus with six notes, delete n0: unchanged',
  'scandicus with six notes, delete n1: unchanged',
  'scandicus with six notes, delete n2: unchanged',
  'scandicus with six notes, delete n3: unchanged',
  'scandicus with six notes, delete n4: unchanged',
  'scandicus with six notes, delete n5: unchanged',
  'scandicus with six notes, delete absent: unchanged',
  'clivis with a quilisma, delete n0: punctum/1',
  'clivis with a quilisma, delete n1: unchanged',
  'clivis with a quilisma, delete absent: unchanged',
  'torculus with a first-note mora, delete n0: clivis/2',
  'torculus with a first-note mora, delete n1: podatus/2',
  'torculus with a first-note mora, delete n2: podatus/2',
  'torculus with a first-note mora, delete absent: unchanged',
  'torculus with liquescence, delete n0: clivis/2',
  'torculus with liquescence, delete n1: podatus/2',
  'torculus with liquescence, delete n2: podatus/2',
  'torculus with liquescence, delete absent: unchanged',
  'epiphonus with an episema on the second note, delete n0: punctum/1',
  'epiphonus with an episema on the second note, delete n1: punctum/1',
  'epiphonus with an episema on the second note, delete absent: unchanged',
];

// ---------------------------------------------------------------------------
// CN-3a.1 per-case outcome digest (CN-3 plan, section 7.3). One canonical line
// per case of the valid inventory above, in its generator order. Pinned
// against the unchanged figure-based production function and certified by
// the frozen reference: both must write the same line for every case. The
// digest is permanent; the reference is retired only after CN-3d (O4).

/** One SHA-256 and the outcome counts per source variant, and in total. */
const pinnedDeletionOutcomes: Record<string, OutcomePin> = {
  'bistropha/2': {
    digest: 'f5fe270afcc45fd46f0a2711816dacc5e12ee46f3210d2c139932b4c65374405',
    counts: { unchanged: 71, normalized: 142 },
  },
  'climacus-resupinus/4': {
    digest: '1f27b7e4bb4ad6e1986dcd27fbf9dc8fa1bca771ea5dc89cedbfd3c4ca37ce3c',
    counts: { unchanged: 932, normalized: 3378 },
  },
  'climacus/3': {
    digest: '8f3cb3d84bcf2598c9a5d4d5ceb0ab8a674794a2404fb06a74c1401619962c69',
    counts: { unchanged: 873, normalized: 2619 },
  },
  'climacus/4': {
    digest: '3b2a8170eefdf465b28cbcf33ba6d96ac4fb12fed8b4756b75e63acb7cceea33',
    counts: { unchanged: 582, normalized: 2328 },
  },
  'climacus/5': {
    digest: '3ded996c1e6c0848673f97acbd82dcd1c86037a6312751672b52dd30336531fc',
    counts: { unchanged: 2090, normalized: 10450 },
  },
  'clivis/2': {
    digest: '11a2a24e9929a67ce2f1d1c0048139dc67f4aaa8f6f48809ae6e26b766df32b8',
    counts: { unchanged: 468, normalized: 936 },
  },
  'clivis/2~diminutive': {
    digest: '3d53c3aa608344741833512bf1570eda1611258b753afba44e3d4b5f0c73b825',
    counts: { unchanged: 90, normalized: 180 },
  },
  'pes-subpunctis/4': {
    digest: '9971c0101ee80b0bb744cc653b69adfabf29d854cd52c69885540c5e8837bbb1',
    counts: { unchanged: 932, normalized: 3378 },
  },
  'pes-subpunctis/5': {
    digest: 'dcb2c3b8e8018e29a88902f272005d46748a0d177656de062efad731e7e346d6',
    counts: { unchanged: 8640, normalized: 30492 },
  },
  'podatus/2': {
    digest: 'effd826fea8a2bd746a137782aa30a8d2e079007f792703fd6741155ddd83269',
    counts: { unchanged: 1404, normalized: 1404 },
  },
  'podatus/2~augmentative-descending': {
    digest: '54c1bbee2bdbeb5b67efdaca58a312b298bd30325a2864363c24c560ec06d259',
    counts: { unchanged: 90, normalized: 180 },
  },
  'podatus/2~diminutive': {
    digest: '136441de9c8f8e975c2b298ef15d9aed0fa089fc6e4ef1dbf8c0e323d2b05a86',
    counts: { unchanged: 90, normalized: 180 },
  },
  'porrectus-flexus/4': {
    digest: '6fdd2eda2a27fa540432e408e96ec159dc13639f21f84216a450344b338bf03e',
    counts: { unchanged: 3154, normalized: 5676 },
  },
  'porrectus/3': {
    digest: 'b71f77593c9cefb3ec74c19bab9459181231d0f37e6faca6e475fcd7514b28f7',
    counts: { unchanged: 4176, normalized: 7668 },
  },
  'punctum/1': {
    digest: '9611f07d33052dfbec4fedec60b73c57e74dfc83d4d1c5c68bcfe2e62fef7165',
    counts: { unchanged: 138, removed: 138 },
  },
  'scandicus-flexus/4': {
    digest: '5efe8760c9e5ee7cc46eab8efe274354f38be754a6a9a3b6c24a8fa9d7fed49b',
    counts: { unchanged: 932, normalized: 3378 },
  },
  'scandicus/3': {
    digest: '2ee938fbcf080b2362bba6c227e01414123bfbe20d727b35be7a10ab1b1ab77b',
    counts: { unchanged: 2619, normalized: 4365 },
  },
  'scandicus/4': {
    digest: 'b2eaed393faeace7c6efd9280b59fb3817397902b76c56323e7c9f7598313027',
    counts: { unchanged: 582, normalized: 2328 },
  },
  'scandicus/5': {
    digest: '8d686f33e9706dd1674afdc979ea3230d8d9f7d1a77cbb328a60e98387c47a45',
    counts: { unchanged: 2090, normalized: 10450 },
  },
  'torculus-resupinus/4': {
    digest: '3bc8b9040536ea70fee9c00045ccdb41eab45d6a9a71a7e0eb7bc5c85343b2c6',
    counts: { unchanged: 4178, normalized: 7212 },
  },
  'torculus/3': {
    digest: '87182a8416b2254316c9adb211c97990a64062beeadd137040448401fa3f6efc',
    counts: { unchanged: 4176, normalized: 7668 },
  },
  total: {
    digest: 'f57052a96d00b26341e9431933ad29b1ab14cebdc38097821d8922c48a0ded1e',
    counts: { unchanged: 38570, removed: 138, normalized: 105201 },
  },
  'tristropha/3': {
    digest: 'b879cf6ea4a54fae61ef8d27fce84402121d98475f58ab83b12a70344e6e7b28',
    counts: { unchanged: 263, normalized: 789 },
  },
};

function deletionLine(
  index: number,
  neume: Neume,
  source: string,
  noteId: string,
  result: Neume | null,
): OutcomeLine {
  const at = (category: string, detail?: string) =>
    outcomeLine(sourceOf(neume), index, source, noteId, category, detail);
  if (result === neume) return at('unchanged');
  if (result === null) return at('removed');
  return at('normalized', neumeText(result));
}

/**
 * The subject's line (CN-3d): the same canonical form, from the stored
 * group, with the kind of its derived figure (7.3). A result with no figure,
 * or with an own `kind`, has no normalized line; it is written as its own
 * category and so differs from the certified line.
 */
function subjectLine(
  index: number,
  neume: Neume,
  group: NoteGroup,
  source: string,
  noteId: string,
  result: NoteGroup | null,
): OutcomeLine {
  const at = (category: string, detail?: string) =>
    outcomeLine(sourceOf(neume), index, source, noteId, category, detail);
  if (result === group) return at('unchanged');
  if (result === null) return at('removed');
  return neumeFigure(result) && !Object.hasOwn(result, 'kind')
    ? at('normalized', groupText(result))
    : at('unclassifiable', JSON.stringify(result));
}

const positionsOf = (neume: { readonly notes: readonly ChantNote[] }) =>
  neume.notes.map((note) => note.staffPosition);

/**
 * The direct assertions kept beside the digest (7.3), on the subject's
 * group; empty when all hold. Through CN-3c an accepted result's stored kind
 * was also checked against `classifyContour`; from CN-3d it stores none, so
 * its own keys are exactly `id` and `notes` and it passes `validateGroup`.
 */
function deletionPostconditions(
  neume: Neume,
  group: NoteGroup,
  noteId: string,
  result: NoteGroup | null,
): string[] {
  const failures: string[] = [];
  const fail = (why: string) =>
    failures.push(`${why}: ${neumeText(neume)} delete ${noteId}`);
  const present = noteId !== 'absent';
  if (neume.kind === 'punctum' && present && result !== null)
    fail('a Punctum deletion keeps the neume');
  if (result === null) {
    if (neume.kind !== 'punctum' || !present) fail('removed a non-Punctum');
    return failures;
  }
  if (result === group) return failures;
  if (!present) fail('an absent ID changed the neume');
  if (result.id !== neume.id) fail('neume ID');
  if (Object.keys(result).sort().join() !== 'id,notes')
    fail(`own keys ${Object.keys(result).sort().join()}`);
  if (!validateGroup(result).figure) fail('invalid result');
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  if (
    result.notes.length !== survivors.length ||
    result.notes.some((note, index) => note !== survivors[index])
  )
    fail('surviving note identity or order');
  // A directional figure never reduces through equal survivors, checked from
  // signatures, not from classifyContour.
  if (
    !signatureOf(positionsOf(neume)).includes('=') &&
    signatureOf(positionsOf(result)).includes('=')
  )
    fail('a directional figure became a repeated-note one');
  return failures;
}

describe('CN-3a.1 deletion outcome digest (CN-3 plan, 7.3)', () => {
  // Built once, as the differential above builds its inventory.
  const inventory = buildInventory();

  it('pins one digest per source variant, certified case by case by the frozen reference', async () => {
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    for (const { neume } of inventory) {
      // Immutability: any write by either implementation throws.
      deepFreeze(neume);
      // The subject's input: the stored form of the case, built once (7.1).
      const group = deepFreeze(groupOfFigure(neume));
      const source = neumeText(neume);
      if (classifyContour(neume.notes) !== neume.kind)
        failures.push(`input kind differs: ${source}`);
      for (const noteId of deletionIds(neume)) {
        const actual = normalizeNeumeAfterNoteDeletion(group, noteId);
        const line = subjectLine(
          lines.length,
          neume,
          group,
          source,
          noteId,
          actual,
        );
        const certified = deletionLine(
          lines.length,
          neume,
          source,
          noteId,
          reference(neume, noteId),
        );
        if (certified.line !== line.line)
          failures.push(`reference ${certified.line} subject ${line.line}`);
        failures.push(...deletionPostconditions(neume, group, noteId, actual));
        lines.push(line);
      }
    }
    dumpOutcomeLines(lines);
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect(lines).toHaveLength(143_909);
    const pins = await pinsOf(lines);
    expect(Object.keys(pins).sort()).toEqual(
      [...expectedSources, 'total'].sort(),
    );
    expect(pins).toEqual(pinnedDeletionOutcomes);
  });
});
