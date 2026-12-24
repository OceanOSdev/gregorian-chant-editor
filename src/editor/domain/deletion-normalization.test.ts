import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteForm,
  type NoteGroup,
} from './chant-document';
import {
  deepFreeze,
  isUnnamedContour,
  keyInventory,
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
import { allowedNoteForms } from './note-forms';
import {
  dumpOutcomeLines,
  groupText,
  neumeText,
  outcomeLine,
  pinsOf,
  type OutcomeLine,
  type OutcomePin,
} from './outcome-digest-test-support';

// Deletion normalization over the CN-1b inventory
// (docs/plans/compositional-neume-architecture.md). Until CN-3e the
// production function was compared case by case with the frozen pre-CN-1b
// implementation; that reference is retired (CN-3 plan, 7.4, decision O4)
// and its evidence is a historical record in the verification README. The
// permanent evidence is the per-case outcome digest it certified, the
// transition table, the named policy cases and the direct assertions below.
// Expected behaviour is never derived from the subject.

type Kind = Neume['kind'];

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
// The subject's outcome of one deletion.

/**
 * The outcome of one deletion, classified at group level: a rejection is
 * the input group itself, and a result with no figure is reported as
 * `unclassifiable`, never mistaken for a removal. (Through CN-3d this
 * classification also fed the adapter that compared the subject with the
 * frozen reference, CN-3 plan 7.1; the comparison is retired.)
 */
type SubjectOutcome =
  | { outcome: 'unchanged' }
  | { outcome: 'removed' }
  | { outcome: 'normalized'; group: NoteGroup; figure: Neume }
  | { outcome: 'unnamed'; group: NoteGroup }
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
    : validateGroup(result).rejection === null
      ? { outcome: 'unnamed', group: result }
      : { outcome: 'unclassifiable', group: result };
}

function subjectOutcomeOf(result: SubjectOutcome | typeof threw): string {
  if (result === threw) return 'throws';
  if (result.outcome === 'normalized')
    return `${result.figure.kind}/${result.group.notes.length}`;
  if (result.outcome === 'unnamed')
    return `unnamed/${result.group.notes.length}`;
  return result.outcome;
}

/**
 * CN-5B-8 (decision O11): a deletion from a named figure that was refused
 * for its survivors' contour, and so returned the group unchanged, returns
 * a valid unnamed group of the survivors since activation. The failures of
 * such a result, empty when it is exactly that: a present ID, the group's
 * ID, own keys `id` and `notes`, valid with no figure, every survivor in
 * order, and survivors whose contour no figure has.
 */
function unnamedDeletionFailures(
  neume: Neume,
  noteId: string,
  result: NoteGroup,
): string[] {
  const survivors = neume.notes.filter((note) => note.id !== noteId);
  return [
    noteId === 'absent' && 'an absent ID changed the neume',
    result.id !== neume.id && 'neume ID',
    Object.keys(result).sort().join() !== 'id,notes' && 'own keys',
    (neumeFigure(result) !== null ||
      validateGroup(result).rejection !== null) &&
      'not a valid unnamed group',
    (result.notes.length !== survivors.length ||
      result.notes.some((note, index) => note !== survivors[index])) &&
      'surviving note identity or order',
    !isUnnamedContour(survivors) && 'the survivors form a figure',
  ]
    .filter((failure) => typeof failure === 'string')
    .map((failure) => `${failure}: ${sourceOf(neume)} delete ${noteId}`);
}

function sourceOf(neume: Neume): string {
  const liquescence =
    'liquescence' in neume && neume.liquescence ? `~${neume.liquescence}` : '';
  return `${neume.kind}/${neume.notes.length}${liquescence}`;
}

const deletionIds = (neume: Neume) => [
  ...new Set(neume.notes.map((note) => note.id)),
  'absent',
];

/**
 * The exact inventory of deletions admitted as unnamed groups (decision
 * O11), recorded from the preactivation implementation (master at 4856f73
 * with the switch on: the accepted enabled-domain contract), never from the
 * activated one. One key per deletion in enumeration order,
 * `index|neumeText|noteId`, with `index` the deletion's place among all
 * 143,909, pinned as `keyInventory` states them. The sweeps project each unnamed result as the refusal it was, so an
 * unexpected refusal of one of these deletions reads as that same refusal:
 * this inventory, not the historical tables, is what detects it.
 */
const admittedUnnamedDeletions = {
  count: 5_616,
  byKind: {
    'climacus-resupinus': 70,
    'pes-subpunctis': 2_188,
    'porrectus-flexus': 1_388,
    'scandicus-flexus': 70,
    'torculus-resupinus': 1_900,
  },
  digest: '988ed9cf6844e4d7f48a711c8132601a36f1bbc8899ef914381d95b0b93e1d64',
};

/** Collects the unnamed deletions of one sweep, as the inventory states them. */
function unnamedInventory() {
  const keys: string[] = [];
  const byKind: Record<string, number> = {};
  return {
    add(index: number, neume: Neume, noteId: string) {
      keys.push(`${index}|${neumeText(neume)}|${noteId}`);
      byKind[neume.kind] = (byKind[neume.kind] ?? 0) + 1;
    },
    async summary() {
      const { count, digest } = await keyInventory(keys);
      return { count, byKind, digest };
    },
  };
}

// ---------------------------------------------------------------------------
// Malformed input: outside the valid domain. Sparse arrays are excluded
// (issue #163).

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
  // ADR 0031 decision 5 (CN-5B-4, gate G-B): equal outer notes.
  'porrectus/3 -> bistropha/2',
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
  // ADR 0031 decision 5 (CN-5B-4, gate G-B): equal outer notes.
  'torculus/3 -> bistropha/2',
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

describe('CN-1b deletion normalization over the shared inventory', () => {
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

  it('reaches exactly the recorded transitions on every deletion of every valid inventory neume', async () => {
    // Through CN-3d each deletion was also compared with the frozen
    // reference (143,909 agreements, recorded in the verification README).
    // The transition table and the absent-ID set are the reference's
    // outcomes, unchanged; the subject must reach exactly them. Since CN-5B-8
    // a refusal for the survivors' contour is an unnamed group: each is
    // checked directly, then compared with the table as the refusal it was,
    // so the table holds exactly when activation changed nothing else, and
    // the unnamed results are exactly the admitted inventory.
    const transitions = new Set<string>();
    const absent = new Set<string>();
    const mismatches: string[] = [];
    let deletions = 0;
    const unnamed = unnamedInventory();
    for (const { neume } of inventory) {
      // The stored form of the case, built once.
      const group = groupOfFigure(neume);
      for (const noteId of deletionIds(neume)) {
        const subject = runSubject(group, noteId);
        let outcome = subjectOutcomeOf(subject);
        if (subject !== threw && subject.outcome === 'unnamed') {
          mismatches.push(
            ...unnamedDeletionFailures(neume, noteId, subject.group),
          );
          unnamed.add(deletions, neume, noteId);
          outcome = 'unchanged';
        }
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
    expect(await unnamed.summary()).toEqual(admittedUnnamedDeletions);
    expect([...transitions].sort()).toEqual([...expectedTransitions]);
    expect(absent).toEqual(new Set(expectedSources));
  });

  // Named policy cases. Each expectation is the documented policy. (Through
  // CN-3d it was also checked against the frozen reference.)
  const n = (id: string, position: number, extra?: Partial<ChantNote>) => ({
    id,
    staffPosition: staffPosition(position),
    ...extra,
  });
  const named: {
    name: string;
    neume: Neume;
    noteId: string;
    /** `unnamed`: refused before CN-5B-8, a valid unnamed group since. */
    expected:
      'unchanged' | 'removed' | 'unnamed' | { kind: Kind; ids: string[] };
  }[] = [
    // ADR 0031 decision 5 (CN-5B-4, gate G-B): these two were rejections.
    {
      name: 'equal-outer Torculus middle deletion leaves a Bistropha',
      neume: {
        id: 'g',
        kind: 'torculus',
        notes: [n('a', 0), n('b', 2), n('c', 0)],
      },
      noteId: 'b',
      expected: { kind: 'bistropha', ids: ['a', 'c'] },
    },
    {
      name: 'equal-outer Porrectus middle deletion leaves a Bistropha',
      neume: {
        id: 'g',
        kind: 'porrectus',
        notes: [n('a', 2), n('b', 0), n('c', 2)],
      },
      noteId: 'b',
      expected: { kind: 'bistropha', ids: ['a', 'c'] },
    },
    {
      name: 'equal-outer Torculus middle deletion keeps its episemata',
      neume: {
        id: 'g',
        kind: 'torculus',
        notes: [
          n('a', 0, { episema: true }),
          n('b', 2, { episema: true, verticalEpisema: true }),
          n('c', 0, { verticalEpisema: true }),
        ],
      },
      noteId: 'b',
      expected: { kind: 'bistropha', ids: ['a', 'c'] },
    },
    {
      name: 'equal-outer Torculus with a final mora still rejects (no mora on a Bistropha)',
      neume: {
        id: 'g',
        kind: 'torculus',
        notes: [n('a', 0), n('b', 2), n('c', 0, { mora: 1 })],
      },
      noteId: 'b',
      expected: 'unchanged',
    },
    {
      name: 'equal-outer Porrectus with a final mora still rejects (no mora on a Bistropha)',
      neume: {
        id: 'g',
        kind: 'porrectus',
        notes: [n('a', 2), n('b', 0), n('c', 2, { mora: 1 })],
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
      name: 'Pes subtripunctis apex deletion leaving a unison forms an unnamed group',
      neume: {
        id: 'g',
        kind: 'pes-subpunctis',
        notes: [n('a', 1), n('b', 4), n('c', 1), n('d', 0), n('e', -1)],
      },
      noteId: 'b',
      expected: 'unnamed',
    },
    {
      name: 'Torculus resupinus deletion leaving a unison forms an unnamed group',
      neume: {
        id: 'g',
        kind: 'torculus-resupinus',
        notes: [n('a', 0), n('b', 2), n('c', 0), n('d', 2)],
      },
      noteId: 'b',
      expected: 'unnamed',
    },
    {
      name: 'Porrectus flexus deletion leaving a unison forms an unnamed group',
      neume: {
        id: 'g',
        kind: 'porrectus-flexus',
        notes: [n('a', 2), n('b', 0), n('c', 2), n('d', 0)],
      },
      noteId: 'c',
      expected: 'unnamed',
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
    // The subject, on the stored group: the policy, with the kind of the
    // result's derived figure and no stored kind.
    const group = groupOfFigure(neume);
    const result = normalizeNeumeAfterNoteDeletion(group, noteId);
    if (expected === 'unchanged') expect(result).toBe(group);
    else if (expected === 'removed') expect(result).toBeNull();
    else if (expected === 'unnamed') {
      expect(result).not.toBeNull();
      if (result)
        expect(unnamedDeletionFailures(neume, noteId, result)).toEqual([]);
    } else {
      expect(result).toEqual({ id: neume.id, notes });
      expect(result && neumeFigure(result)?.kind).toBe(expected.kind);
      result?.notes.forEach((note, index) => expect(note).toBe(notes[index]));
      expect(result).not.toHaveProperty('liquescence');
      expect(result).not.toHaveProperty('kind');
    }
  });

  // Malformed input is outside the valid domain, and decoding rejects all
  // of it. Through CN-3c all 134 reference comparisons over the 34 inputs
  // ran, with 21 recorded differences. CN-3d retired the 95 of K1 and K2
  // (CN-3 plan, 7.2; decision O11), and CN-3e the 39 of N with the
  // reference (7.4). Their evidence, the 8 N difference rows included, is a
  // historical record in the verification README. What stays is about the
  // group-based subject alone: the sample's classes, and robustness over
  // the kind-less groups of K2 and both N classes.
  it('classifies the malformed sample as recorded (34 inputs, 134 deletions)', () => {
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

  it('keeps duplicate-ID groups robust (25 deletions)', () => {
    // The subject-side checks of the retired N comparisons (CN-3d review,
    // point 5): no throw, no unclassifiable result, and any new replacement
    // group passes `validateGroup` (a recognised figure alone is not
    // enough). It may return the invalid input unchanged.
    let deletions = 0;
    for (const { name, neume } of malformedSample()) {
      if (malformedClass(name, neume) !== 'N duplicate') continue;
      const group = deepFreeze(malformedGroup(neume));
      for (const noteId of deletionIds(neume)) {
        deletions++;
        const actual = runSubject(group, noteId);
        expect(actual, name).not.toBe(threw);
        if (actual === threw) continue;
        expect(actual.outcome, name).not.toBe('unclassifiable');
        if (actual.outcome === 'normalized')
          expect(validateGroup(actual.group).figure, name).not.toBeNull();
      }
    }
    expect(deletions).toBe(25);
  });

  it('removes a duplicate-ID unison when no note would survive, as any admitted contour', () => {
    // CN-3d review, point 1 (plan 4.1): the contour guard runs before the
    // empty-survivor return. A four-note unison has no named figure; before
    // CN-5B-8 that guard returned it unchanged. With open groups it is an
    // admitted contour, so it follows the recorded policy of a recognised
    // contour with one ID on every note: no survivor removes it.
    const notes = notesAt([2, 2, 2, 2]).map((note) => ({ ...note, id: 'd' }));
    const group = deepFreeze(uncheckedGroup('u', notes));
    expect(classifyContour(group.notes)).toBeNull();
    expect(normalizeNeumeAfterNoteDeletion(group, 'd')).toBeNull();
    expect(normalizeNeumeAfterNoteDeletion(group, 'absent')).toBe(group);
    // A recognised contour with one ID on every note: the same policy (the
    // recorded N rows).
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
    // group that passes `validateGroup`. Since CN-5B-8 a K2 group stored
    // kind-less is a valid unnamed group, inside the domain, so its 34
    // deletions are ordinary deletions: they keep the robustness checks,
    // and only the authored-notation outcomes stay pinned.
    const outcomes: string[] = [];
    let k2 = 0;
    for (const { name, neume } of malformedSample()) {
      const kind = malformedClass(name, neume);
      if (kind !== 'K2' && kind !== 'N authored') continue;
      const group = deepFreeze(malformedGroup(neume));
      if (kind === 'K2')
        expect(validateGroup(group).rejection, name).toBeNull();
      for (const noteId of deletionIds(neume)) {
        const actual = runSubject(group, noteId);
        expect(actual, name).not.toBe(threw);
        if (actual === threw) continue;
        expect(actual.outcome, name).not.toBe('unclassifiable');
        if (actual.outcome === 'normalized' || actual.outcome === 'unnamed')
          expect(validateGroup(actual.group).rejection, name).toBeNull();
        if (kind === 'K2') k2++;
        else
          outcomes.push(
            `${name}, delete ${noteId}: ${subjectOutcomeOf(actual)}`,
          );
      }
    }
    expect(k2).toBe(34);
    expect(outcomes).toEqual(expectedMalformedRobustness);
  });
});

/**
 * The group-based subject's outcome for each authored-notation deletion,
 * reviewed (7.2). Until CN-5B-8 the 34 K2 deletions were pinned here too: a
 * K2 group had no classification before the deletion, so every deletion
 * returned it unchanged (plan 4.1); stored kind-less it is now a valid
 * unnamed group (decision O11). Through CN-3c
 * the stored kind took part in the policy and 15 of these 34 deletions
 * normalized (13 as the reference did, and the 2 recorded `pes-subpunctis
 * contour 0,3,4,2,1` differences). The authored-notation outcomes equal the
 * frozen reference's, as through CN-3c (no difference was recorded for
 * them); since CN-3e they are pinned here alone.
 */
const expectedMalformedRobustness = [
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
// the frozen reference, which wrote the same line for every case at every
// commit from CN-3a.1 to CN-3d. The digest is permanent; the reference is
// retired in CN-3e (O4), and the pinned values are the ones it certified.
//
// CN-5B-4 (ADR 0031 decision 5, owner gate G-B) changed exactly three
// entries: `porrectus/3`, `torculus/3` and `total`. In each of the two
// groups 405 cases moved from `unchanged` to `normalized`: the deletion of
// the middle note of an equal-outer Torculus or Porrectus with no mora,
// which now leaves a Bistropha of the same group and survivors. Every other
// line is identical; the case-by-case record is
// docs/verification/cn-5b-4-open-domain/README.md.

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
    digest: 'e50f5ed5e0fff110886129861dc6bf7742d7f07183c2eda77dbfe496960ffad3',
    counts: { unchanged: 3771, normalized: 8073 },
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
    digest: '5e2025cc05a026d0a8aea906911ae99095f815ed01100d16b625b0f90a8efd32',
    counts: { unchanged: 3771, normalized: 8073 },
  },
  total: {
    digest: '8b2b7a94e8400e48219fcc87a2b3dd80da90c2fa16e9aeceeeb9dd00f0d6fff9',
    counts: { unchanged: 37760, removed: 138, normalized: 106011 },
  },
  'tristropha/3': {
    digest: 'b879cf6ea4a54fae61ef8d27fce84402121d98475f58ab83b12a70344e6e7b28',
    counts: { unchanged: 263, normalized: 789 },
  },
};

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
  // A directional figure reduces through equal survivors only as ADR 0031
  // decision 5 allows: the middle note of a Torculus or Porrectus with equal
  // outer notes, leaving a Bistropha. Checked from signatures, not from
  // classifyContour.
  if (
    !signatureOf(positionsOf(neume)).includes('=') &&
    signatureOf(positionsOf(result)).includes('=') &&
    !(
      (neume.kind === 'torculus' || neume.kind === 'porrectus') &&
      noteId === neume.notes[1].id &&
      signatureOf(positionsOf(result)) === '='
    )
  )
    fail('a directional figure became a repeated-note one');
  return failures;
}

describe('CN-3a.1 deletion outcome digest (CN-3 plan, 7.3)', () => {
  // Built once, as the tests above build theirs.
  const inventory = buildInventory();

  it('pins one digest per source variant', async () => {
    // Since CN-5B-8 a deletion refused for its survivors' contour is an
    // unnamed group: it is checked directly, then written as the refusal it
    // was (the input group), so the pinned digests hold exactly when
    // activation changed no other outcome; the admitted inventory pins
    // which deletions those are.
    const lines: OutcomeLine[] = [];
    const failures: string[] = [];
    const unnamed = unnamedInventory();
    for (const { neume } of inventory) {
      // Immutability: any write by the subject throws.
      deepFreeze(neume);
      // The subject's input: the stored form of the case, built once (7.1).
      const group = deepFreeze(groupOfFigure(neume));
      const source = neumeText(neume);
      if (classifyContour(neume.notes) !== neume.kind)
        failures.push(`input kind differs: ${source}`);
      for (const noteId of deletionIds(neume)) {
        const actual = normalizeNeumeAfterNoteDeletion(group, noteId);
        const isUnnamed =
          actual !== null && actual !== group && !neumeFigure(actual);
        if (isUnnamed) {
          unnamed.add(lines.length, neume, noteId);
          failures.push(...unnamedDeletionFailures(neume, noteId, actual));
        } else
          failures.push(
            ...deletionPostconditions(neume, group, noteId, actual),
          );
        lines.push(
          subjectLine(
            lines.length,
            neume,
            group,
            source,
            noteId,
            isUnnamed ? group : actual,
          ),
        );
      }
    }
    dumpOutcomeLines(lines);
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    expect(lines).toHaveLength(143_909);
    expect(await unnamed.summary()).toEqual(admittedUnnamedDeletions);
    const pins = await pinsOf(lines);
    expect(Object.keys(pins).sort()).toEqual(
      [...expectedSources, 'total'].sort(),
    );
    expect(pins).toEqual(pinnedDeletionOutcomes);
  });
});
