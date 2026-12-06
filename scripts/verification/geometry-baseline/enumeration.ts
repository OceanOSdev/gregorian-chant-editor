// Geometry-baseline enumeration (scripts/verification/README.md).
//
// Copied into each disposable worktree as src/__geometry-baseline-enumeration__.ts,
// next to the dump, so these relative imports resolve there. The tool
// type-checks this file against the candidate revision before dumping: if a
// Neume kind, liquescence, note form or note modifier is added or removed, the
// checks below fail and the tool stops instead of silently under-covering.
import type {
  ClivisLiquescence,
  Neume,
  NoteForm,
  NoteModifiers,
  PodatusLiquescence,
} from './editor/domain/chant-document';

/** Every semantic kind and each tuple length it accepts. */
export const kindLengths = {
  punctum: [1],
  podatus: [2],
  clivis: [2],
  bistropha: [2],
  tristropha: [3],
  scandicus: [3, 4, 5],
  climacus: [3, 4, 5],
  torculus: [3],
  porrectus: [3],
  'pes-subpunctis': [4, 5],
  'torculus-resupinus': [4],
  'porrectus-flexus': [4],
  'scandicus-flexus': [4],
  'climacus-resupinus': [4],
} as const satisfies Record<Neume['kind'], readonly number[]>;

/** Authored liquescent appearances (ADR 0027), each a distinct geometry kind. */
export const liquescences = {
  podatus: ['diminutive', 'augmentative-descending'],
  clivis: ['diminutive'],
} as const satisfies {
  podatus: readonly PodatusLiquescence[];
  clivis: readonly ClivisLiquescence[];
};

export const noteForms = [
  'virga',
  'inclinatum',
  'quilisma',
] as const satisfies readonly NoteForm[];

export const noteModifiers = [
  'mora',
  'episema',
  'verticalEpisema',
] as const satisfies readonly (keyof NoteModifiers)[];

type Covers<All, Listed> = [Exclude<All, Listed>] extends [never]
  ? true
  : false;
type LiquescentKind = Extract<Neume, { liquescence?: unknown }>['kind'];

/** Compile-time completeness: each entry must be `true` for the candidate. */
export const completeness: [
  Covers<LiquescentKind, keyof typeof liquescences>,
  Covers<PodatusLiquescence, (typeof liquescences.podatus)[number]>,
  Covers<ClivisLiquescence, (typeof liquescences.clivis)[number]>,
  Covers<NoteForm, (typeof noteForms)[number]>,
  Covers<keyof NoteModifiers, (typeof noteModifiers)[number]>,
] = [true, true, true, true, true];

/** First staff positions: below, on and above the staff (ledger lines). */
export const starts = [-2, 0, 1, 3, 6] as const;

/** Adjacent intervals in staff steps; each revision's validation filters. */
export const steps = [-3, -2, -1, 0, 1, 2, 3] as const;

/**
 * Note subsets as bit masks. Up to three notes: every subset. Four or five:
 * none, all, each single note and the final two (the bounded matrix).
 */
export function noteMasks(length: number): number[] {
  const all = (1 << length) - 1;
  if (length <= 3) return Array.from({ length: all + 1 }, (_, i) => i);
  return [
    0,
    all,
    ...Array.from({ length }, (_, i) => 1 << i),
    (1 << (length - 1)) | (1 << (length - 2)),
  ];
}
