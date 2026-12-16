import { describe, expect, it } from 'vitest';
import {
  deepFreeze,
  markedVariants,
  neumeAt,
  oracleKind,
  pitchWindow,
  signatureRealizations,
  supportedSequences,
  uncheckedNeume,
} from '../commands/structural-neume-test-support';
import {
  staffPosition,
  type ChantNote,
  type Neume,
  type NoteForm,
} from './chant-document';
import { allowedLiquescences } from './liquescence';
import { moraIndexes, type MoraScope } from './mora';
import {
  figureAs,
  groupOfFigure,
  isValidNeume,
  mapGroupNotes,
  mapNeumeNotes,
  validateGroup,
} from './neume';
import { neumeText } from './outcome-digest-test-support';

// CN-3a.2 direct differential (CN-3 plan, section 8, a.2). While both
// mapping helpers exist, every figure-preserving mapping of the CN-3a move,
// form and modifier inventories (plus the transposition, copy and paste
// mappings) is run through the pre-CN-3a.2 production path, `mapNeumeNotes` +
// `isValidNeume`, which supplies the expected outcome, and through the
// migrated path, `groupOfFigure` + `mapGroupNotes` + `figureAs(kind, …)`
// (approved Option 1: the declared kind is kept while figures are stored).
// Deleted with `mapNeumeNotes` in CN-3a.4; the family pins carry the evidence
// from then on.

/**
 * The CN-2 T1 unmarked sources and their T2 marked variants, as the CN-3a.1
 * family pins build them (`commands/command-family-pins.test.ts`), plus each
 * Podatus and Clivis source with every appearance it can validly carry
 * (ADR 0027), which the T1/T2 sources lack.
 */
function sources() {
  const unmarked = supportedSequences(pitchWindow, [1, 2, 3, 4, 5]).map(
    (positions) => neumeAt('g', positions),
  );
  const marked = signatureRealizations().flatMap((positions) =>
    markedVariants(positions, 'g-').map((notes) => {
      const kind = oracleKind(notes);
      if (!kind) throw new Error('marked source must be valid');
      return uncheckedNeume('g', kind, notes);
    }),
  );
  const plain = [...unmarked, ...marked];
  const liquescent = plain.flatMap((neume) =>
    allowedLiquescences(neume.kind)
      .map((liquescence): Neume => ({ ...neume, liquescence }) as Neume)
      .filter(isValidNeume),
  );
  return {
    plain: plain.length,
    liquescent: liquescent.length,
    all: [...plain, ...liquescent].map(deepFreeze),
  };
}

const inventory = sources();

/** One mapping: the note each slot maps to, precomputed so both paths receive the same objects. */
interface MappingCase {
  operation: string;
  targets: readonly ChantNote[];
}

type Patch = Partial<Omit<ChantNote, 'id' | 'staffPosition'>>;

const at = (notes: readonly ChantNote[], index: number, note: ChantNote) =>
  notes.map((n, i) => (i === index ? note : n));

const withForm = (note: ChantNote, form: NoteForm | undefined) => {
  const result: ChantNote = { ...note };
  if (form === undefined) delete result.form;
  else result.form = form;
  return result;
};

const forms: readonly (NoteForm | undefined)[] = [
  'virga',
  'inclinatum',
  'quilisma',
  undefined,
];

/** As `updateNoteModifiers` builds a note: on sets the canonical value, off omits it. */
const modifierEdits: readonly [string, (note: ChantNote) => ChantNote][] = (
  [
    ['mora', 1],
    ['episema', true],
    ['verticalEpisema', true],
  ] as const
).flatMap(([field, value]) => [
  [`${field} on`, (note: ChantNote) => ({ ...note, [field]: value })],
  [
    `${field} off`,
    (note: ChantNote) => {
      const result: ChantNote = { ...note };
      delete result[field];
      return result;
    },
  ],
]);

const notePatches: readonly Patch[] = [
  { form: 'virga' },
  { form: 'inclinatum' },
  { form: 'quilisma' },
  { mora: 1 },
  { episema: true },
  { verticalEpisema: true },
];

const moraScopes: readonly MoraScope[] = [
  'none',
  'sole',
  'first',
  'second',
  'both',
  'final',
  'final-two',
];

/** −1, +1, +7, and a delta each way that makes every T1/T2 sum unsafe. */
const transpositions = [-1, 1, 7, 2 ** 53 + 16, -(2 ** 53 + 16)];

const moved = (note: ChantNote, delta: number): ChantNote => ({
  ...note,
  staffPosition: staffPosition(note.staffPosition + delta),
});

/** The mapping cases of each family, over one source (production's mappers, case by case). */
const families: Record<string, (neume: Neume) => MappingCase[]> = {
  'move-note': ({ notes }) =>
    notes.flatMap((note, index) =>
      [-1, 1].map((delta) => ({
        operation: `note ${index} ${delta}`,
        targets: at(notes, index, moved(note, delta)),
      })),
    ),
  transpose: ({ notes }) =>
    transpositions.map((delta) => ({
      operation: `transpose ${delta}`,
      targets: notes.map((note) => moved(note, delta)),
    })),
  form: ({ notes }) =>
    notes.flatMap((note, index) =>
      forms.map((form) => ({
        operation: `note ${index} form ${form ?? 'default'}`,
        targets: at(notes, index, withForm(note, form)),
      })),
    ),
  modifiers: ({ notes }) =>
    notes.flatMap((note, index) =>
      modifierEdits.map(([name, edit]) => ({
        operation: `note ${index} ${name}`,
        targets: at(notes, index, edit(note)),
      })),
    ),
  'mora-scope': ({ notes }) =>
    moraScopes.map((scope) => {
      const indexes = moraIndexes(scope, notes.length);
      return {
        operation: `scope ${scope}`,
        targets: notes.map((note, index) => {
          const marked = indexes.includes(index);
          if (!!note.mora === marked) return note;
          const result = { ...note };
          if (marked) result.mora = 1;
          else delete result.mora;
          return result;
        }),
      };
    }),
  'allows-note-patch': ({ notes }) =>
    notes.flatMap((note, index) =>
      notePatches.map((patch) => ({
        operation: `note ${index} patch ${JSON.stringify(patch)}`,
        targets: at(notes, index, { ...note, ...patch }),
      })),
    ),
  copy: ({ notes }) => [
    { operation: 'copy', targets: notes.map((note) => ({ ...note, id: '' })) },
  ],
  paste: ({ notes }) =>
    [-7, 0, 7].map((shift) => ({
      operation: `paste ${shift}`,
      targets: notes.map((note, index) => ({
        ...moved(note, shift),
        id: `pasted-${index}`,
      })),
    })),
};

interface Tally {
  cases: number;
  accepted: number;
  rejected: number;
  /**
   * Candidate rejection reasons, recorded for information: `mapGroupNotes`
   * found the mapped notes classify differently, or `figureAs` rejected the
   * mapped group (for these valid sources, always its authored notation).
   */
  figureChanged: number;
  authored: number;
}

/** Runs both paths over one case and reports every disagreement. */
function compare(source: Neume, { operation, targets }: MappingCase) {
  const failures: string[] = [];
  const fail = (what: string) =>
    failures.push(`${neumeText(source)} ${operation}: ${what}`);
  const oldCalls: number[] = [];
  const newCalls: number[] = [];

  // Existing production path: the expected outcome.
  const candidate = mapNeumeNotes(source, (_, index) => {
    oldCalls.push(index);
    return targets[index];
  });
  const expected = candidate && isValidNeume(candidate) ? candidate : null;

  // The migrated production path.
  const group = mapGroupNotes(groupOfFigure(source), (_, index) => {
    newCalls.push(index);
    return targets[index];
  });
  const actual = group && figureAs(source.kind, group);

  if (oldCalls.join() !== newCalls.join())
    fail(`mapper calls ${oldCalls.join()} vs ${newCalls.join()}`);
  if ((expected === null) !== (actual === null))
    fail(`accepted ${expected !== null} vs ${actual !== null}`);
  if (expected && actual) {
    if (actual.kind !== expected.kind || actual.kind !== source.kind)
      fail(`kind ${expected.kind} vs ${actual.kind}`);
    if (actual.id !== expected.id) fail('neume ID');
    if (
      actual.notes.length !== expected.notes.length ||
      actual.notes.some(
        (note, index) =>
          note !== expected.notes[index] || note !== targets[index],
      )
    )
      fail('ordered note objects');
    if (actual.notes === source.notes) fail('shares the source tuple');
    const keys = (neume: Neume) => Object.keys(neume).sort().join();
    if (keys(actual) !== keys(expected))
      fail(`own fields ${keys(expected)} vs ${keys(actual)}`);
    if (neumeText(actual) !== neumeText(expected))
      fail(`${neumeText(expected)} vs ${neumeText(actual)}`);
  }
  return {
    failures,
    accepted: expected !== null,
    reason: !group ? 'figure-changed' : actual ? null : 'authored-notation',
  };
}

function run(family: string): { tally: Tally; failures: string[] } {
  const tally: Tally = {
    cases: 0,
    accepted: 0,
    rejected: 0,
    figureChanged: 0,
    authored: 0,
  };
  const failures: string[] = [];
  for (const source of inventory.all)
    for (const mapping of families[family](source)) {
      const result = compare(source, mapping);
      failures.push(...result.failures);
      tally.cases++;
      if (result.accepted) tally.accepted++;
      else tally.rejected++;
      if (result.reason === 'figure-changed') tally.figureChanged++;
      if (result.reason === 'authored-notation') tally.authored++;
    }
  return { tally, failures };
}

/** Case counts per family; asserted so the inventory cannot shrink silently. */
const expectedTallies: Record<string, Tally> = {
  'move-note': {
    cases: 18906,
    accepted: 15260,
    rejected: 3646,
    figureChanged: 3646,
    authored: 0,
  },
  transpose: {
    cases: 12615,
    accepted: 10233,
    rejected: 2382,
    figureChanged: 2382,
    authored: 0,
  },
  form: {
    cases: 37812,
    accepted: 9687,
    rejected: 28125,
    figureChanged: 0,
    authored: 28125,
  },
  modifiers: {
    cases: 56718,
    accepted: 49759,
    rejected: 6959,
    figureChanged: 0,
    authored: 6959,
  },
  'mora-scope': {
    cases: 17661,
    accepted: 6289,
    rejected: 11372,
    figureChanged: 0,
    authored: 11372,
  },
  'allows-note-patch': {
    cases: 56718,
    accepted: 21684,
    rejected: 35034,
    figureChanged: 0,
    authored: 35034,
  },
  copy: {
    cases: 2523,
    accepted: 2523,
    rejected: 0,
    figureChanged: 0,
    authored: 0,
  },
  paste: {
    cases: 7569,
    accepted: 7569,
    rejected: 0,
    figureChanged: 0,
    authored: 0,
  },
};

describe('CN-3a.2 figure-mapping differential (CN-3 plan, a.2)', () => {
  it('covers the CN-3a.1 sources and their liquescent appearances', () => {
    expect(inventory.plain).toBe(2436);
    expect(inventory.liquescent).toBe(87);
    expect(inventory.all).toHaveLength(2523);
    for (const source of inventory.all) expect(isValidNeume(source)).toBe(true);
  });

  it.each(Object.keys(families))(
    '%s: the seam agrees with mapNeumeNotes + isValidNeume',
    (family) => {
      const { tally, failures } = run(family);
      expect(failures.slice(0, 10)).toEqual([]);
      expect(failures).toHaveLength(0);
      expect(tally).toEqual(expectedTallies[family]);
    },
  );

  it('outside the valid domain, keeps the declared kind instead of reclassifying', () => {
    // A stored kind that disagrees with its contour never occurs in a valid
    // document (CN-1a; the reader rejects it). Both paths reject every
    // mapping that keeps the contour: the reference because the stored kind
    // no longer fits, the candidate because `figureAs` keeps the declared
    // kind. `validateGroup` alone would have accepted the Clivis.
    const source = deepFreeze(
      uncheckedNeume('g', 'podatus', [
        { id: 'a', staffPosition: staffPosition(2) },
        { id: 'b', staffPosition: staffPosition(1) },
      ]),
    );
    const shift = (note: ChantNote) => ({
      ...note,
      staffPosition: staffPosition(note.staffPosition + 3),
    });
    expect(isValidNeume(source)).toBe(false);
    const old = mapNeumeNotes(source, shift);
    expect(old && isValidNeume(old)).toBe(false);
    const group = mapGroupNotes(groupOfFigure(source), shift);
    expect(group && figureAs(source.kind, group)).toBeNull();
    expect(group && validateGroup(group).figure?.kind).toBe('clivis');
  });

  it('outside the valid domain, never truncates a tuple that does not fit its kind (reported for review)', () => {
    // A Punctum with two notes is never valid (`isValidNeume`) and never
    // produced. `mapNeumeNotes` maps only its first note, so the old path
    // accepted a one-note Punctum and dropped the second note; the migrated
    // path maps every slot and rejects it.
    const long = deepFreeze(
      uncheckedNeume('g', 'punctum', [
        { id: 'a', staffPosition: staffPosition(1) },
        { id: 'b', staffPosition: staffPosition(2) },
      ]),
    );
    expect(isValidNeume(long)).toBe(false);
    const old = mapNeumeNotes(long, (note) => note);
    expect(old && isValidNeume(old)).toBe(true);
    expect(old?.notes.map((note) => note.id)).toEqual(['a']);
    const mapped = mapGroupNotes(groupOfFigure(long), (note) => note);
    expect(mapped && figureAs(long.kind, mapped)).toBeNull();
  });

  it('outside the valid domain, builds exactly the figure fields (reported for review)', () => {
    // An own field outside the figure's shape is never produced by the
    // reader or a command. `mapNeumeNotes` spreads it for some kinds; the
    // migrated path builds exactly `{ id, kind, notes }` and the appearance.
    const extra = deepFreeze(
      Object.assign(neumeAt('g', [1, 2]), { extra: true }),
    );
    expect(mapNeumeNotes(extra, (note) => note)).toHaveProperty('extra');
    const mapped = mapGroupNotes(groupOfFigure(extra), (note) => note);
    const figure = mapped && figureAs(extra.kind, mapped);
    expect(figure).toEqual(neumeAt('g', [1, 2]));
    expect(figure).not.toHaveProperty('extra');
  });
});
