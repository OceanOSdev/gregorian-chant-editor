import { describe, expect, it } from 'vitest';
import {
  fourNotes,
  monotonicNotes,
  pesSubpunctisNotes,
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteForm,
} from './chant-document';
import { classifyContour } from './classify-contour';
import { allowedLiquescences } from './liquescence';
import { moraChoices, moraIndexes } from './mora';
import { isValidNeume, normalizeNeumeAfterNoteDeletion } from './neume';
import { allowedNoteForms } from './note-forms';

// CN-1b differential evidence (docs/plans/compositional-neume-architecture.md).
// PHASE A: a test-local candidate is compared with the unchanged production
// normalizeNeumeAfterNoteDeletion over one shared, kind-independent case
// inventory. Expected behaviour is never derived from the candidate.

type Kind = Neume['kind'];

// ---------------------------------------------------------------------------
// Candidate: classification by classifyContour plus explicit editing policy.

const isRepeatedNoteKind = (kind: Kind) =>
  kind === 'bistropha' || kind === 'tristropha';

/** The neume of `kind` over exactly these notes, or null if they do not fit. */
function neumeOfKind(
  id: string,
  kind: Kind,
  notes: readonly ChantNote[],
): Neume | null {
  const [a, b, c, ...rest] = notes;
  switch (kind) {
    case 'punctum':
      return a && !b ? { id, kind, notes: [a] } : null;
    case 'podatus':
    case 'clivis':
    case 'bistropha':
      return a && b && !c ? { id, kind, notes: [a, b] } : null;
    case 'torculus':
    case 'porrectus':
    case 'tristropha':
      return a && b && c && !rest.length
        ? { id, kind, notes: [a, b, c] }
        : null;
    case 'scandicus':
    case 'climacus': {
      const tuple = monotonicNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
    case 'pes-subpunctis': {
      const tuple = pesSubpunctisNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus': {
      const tuple = fourNotes(notes);
      return tuple ? { id, kind, notes: tuple } : null;
    }
  }
}

function candidateNormalize(neume: Neume, noteId: string): Neume | null {
  if (!neume.notes.some((note) => note.id === noteId)) return neume;
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  if (!survivors.length) return null;
  const kind = classifyContour(survivors);
  // Editing policy, not classification: a directional figure never reduces
  // to a repeated-note one (equal-outer Torculus/Porrectus deletion rejects).
  if (!kind || (isRepeatedNoteKind(kind) && !isRepeatedNoteKind(neume.kind)))
    return neume;
  // Rebuilt as { id, kind, notes }: no neume-level field is carried, so a
  // liquescent pair's survivor is an ordinary Punctum (ADR 0027 D5).
  const result = neumeOfKind(neume.id, kind, survivors);
  return result && isValidNeume(result) ? result : neume;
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

type Normalize = typeof normalizeNeumeAfterNoteDeletion;

function outcomeOf(neume: Neume, result: Neume | null | symbol): string {
  if (typeof result === 'symbol') return 'throws';
  if (result === neume) return 'unchanged';
  if (result === null) return 'removed';
  return `${result.kind}/${result.notes.length}`;
}

function sourceOf(neume: Neume): string {
  const liquescence =
    'liquescence' in neume && neume.liquescence ? `~${neume.liquescence}` : '';
  return `${neume.kind}/${neume.notes.length}${liquescence}`;
}

/**
 * Why `actual` differs from `expected`, or null when they agree exactly:
 * both the input reference, both null, or results with the same own keys and
 * values whose notes are the same note objects in the same order (so IDs,
 * order and every authored mark agree, and no mark moves between notes).
 * Also checks that the result keeps the neume ID and the survivors' order.
 */
function difference(
  neume: Neume,
  noteId: string,
  expected: Neume | null,
  actual: Neume | null,
): string | null {
  if (expected === neume || expected === null || actual === neume || !actual)
    return actual === expected ? null : 'outcome';
  const keys = Object.keys(expected).sort();
  if (keys.join() !== Object.keys(actual).sort().join()) return 'own keys';
  for (const key of keys)
    if (
      key !== 'notes' &&
      !Object.is(Reflect.get(expected, key), Reflect.get(actual, key))
    )
      return `field ${key}`;
  if (actual.id !== neume.id) return 'neume ID';
  if (
    actual.notes.length !== expected.notes.length ||
    actual.notes.some((note, index) => note !== expected.notes[index])
  )
    return 'note references';
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  if (actual.notes.some((note, index) => note !== survivors[index]))
    return 'survivor order';
  return null;
}

function describeCase(neume: Neume, noteId: string, why: string): string {
  return `${why}: ${sourceOf(neume)} ${JSON.stringify(neume)} delete ${noteId}`;
}

const threw = Symbol('threw');
type Result = Neume | null | typeof threw;

function attempt(normalize: Normalize, neume: Neume, noteId: string): Result {
  try {
    return normalize(neume, noteId);
  } catch {
    return threw;
  }
}

/** Runs one deletion through both implementations. */
function run(
  neume: Neume,
  noteId: string,
  reference: Normalize,
  subject: Normalize,
) {
  const expected = attempt(reference, neume, noteId);
  const actual = attempt(subject, neume, noteId);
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

// ---------------------------------------------------------------------------
// Which implementations are compared. PHASE A: the unchanged production
// function is the reference and the test-local candidate is the subject.

const reference: Normalize = normalizeNeumeAfterNoteDeletion;
const subject: Normalize = candidateNormalize;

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

describe('CN-1b deletion normalization differential', () => {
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
    for (const { neume } of inventory)
      for (const noteId of deletionIds(neume)) {
        const { outcome, why } = run(neume, noteId, reference, subject);
        if (why) mismatches.push(describeCase(neume, noteId, why));
        if (noteId === 'absent') {
          if (outcome === 'unchanged') absent.add(sourceOf(neume));
          else mismatches.push(`absent ID changed ${sourceOf(neume)}`);
        } else transitions.add(`${sourceOf(neume)} -> ${outcome}`);
        deletions++;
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
    for (const normalize of [reference, subject]) {
      const result = normalize(neume, noteId);
      if (expected === 'unchanged') expect(result).toBe(neume);
      else if (expected === 'removed') expect(result).toBeNull();
      else {
        expect(result).toEqual({
          id: neume.id,
          kind: expected.kind,
          notes: expected.ids.map((id) =>
            neume.notes.find((note) => note.id === id),
          ),
        });
        result?.notes.forEach((note, index) =>
          expect(note).toBe(
            neume.notes.find((n) => n.id === expected.ids[index]),
          ),
        );
        expect(result).not.toHaveProperty('liquescence');
      }
    }
    expect(run(neume, noteId, reference, subject).why).toBeNull();
  });

  // Malformed input is outside the equivalence claim. It is compared and
  // every difference is listed here and reported, not resolved silently.
  // Decoding rejects all of these (invalid neumes and duplicate IDs).
  it('reports the malformed-input differences', () => {
    const report: string[] = [];
    let compared = 0;
    for (const { name, neume } of malformedSample())
      for (const noteId of deletionIds(neume)) {
        compared++;
        const { why, expected, actual } = run(
          neume,
          noteId,
          reference,
          subject,
        );
        // The new implementation never throws and never returns an invalid
        // neume, whatever the input.
        const fresh = subject === candidateNormalize ? actual : expected;
        expect(fresh).not.toBe(threw);
        if (fresh && typeof fresh !== 'symbol' && fresh !== neume)
          expect(isValidNeume(fresh), name).toBe(true);
        if (why)
          report.push(
            `${name}, delete ${noteId}: ${outcomeOf(neume, expected)} -> ${outcomeOf(neume, actual)}`,
          );
      }
    expect(compared).toBe(134);
    expect(report).toEqual(expectedMalformedDifferences);
  });
});

/** Reference outcome -> subject outcome, for each differing malformed case. */
const expectedMalformedDifferences = [
  'tristropha contour 1,2,3, delete n0: unchanged -> podatus/2',
  'tristropha contour 1,2,3, delete n1: unchanged -> podatus/2',
  'tristropha contour 1,2,3, delete n2: unchanged -> podatus/2',
  'scandicus contour 0,2,1, delete n0: podatus/2 -> clivis/2',
  'pes-subpunctis contour 0,3,4,2,1, delete n3: unchanged -> scandicus-flexus/4',
  'pes-subpunctis contour 0,3,4,2,1, delete n4: unchanged -> scandicus-flexus/4',
  'punctum with two notes, delete n0: removed -> punctum/1',
  'punctum with two notes, delete n1: removed -> punctum/1',
  'podatus with three notes, delete n0: punctum/1 -> podatus/2',
  'podatus with three notes, delete n1: punctum/1 -> podatus/2',
  'podatus with three notes, delete n2: punctum/1 -> podatus/2',
  'climacus with two notes, delete n0: throws -> punctum/1',
  'climacus with two notes, delete n1: throws -> punctum/1',
  'bistropha with duplicate IDs, delete d: unchanged -> removed',
  'podatus with duplicate IDs, delete d: punctum/1 -> removed',
  'scandicus with duplicate first IDs, delete d: podatus/2 -> punctum/1',
  'scandicus with duplicate outer IDs, delete d: podatus/2 -> punctum/1',
  'torculus with duplicate outer IDs, delete d: clivis/2 -> punctum/1',
  'climacus with duplicate IDs, delete e: unchanged -> clivis/2',
  'pes subpunctis with duplicate IDs, delete d: unchanged -> clivis/2',
  'torculus resupinus with duplicate IDs, delete d: unchanged -> podatus/2',
];
