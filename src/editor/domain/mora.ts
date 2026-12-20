import type { Neume } from './chant-document';
import { neumeLiquescence, type NeumeLiquescence } from './liquescence';

export type MoraScope =
  'none' | 'sole' | 'first' | 'second' | 'both' | 'final' | 'final-two';
export interface MoraChoice {
  value: MoraScope;
  label: string;
}

/**
 * A group's kind for the rule tables: its named figure's, or `null` for a
 * valid group with no figure (an unnamed group, ADR 0031 decision 2).
 */
export type GroupKind = Neume['kind'] | null;

/**
 * The supported notation profile, shared by controls, commands and decoding.
 * Choices depend on the actual tuple length as well as the kind (ADR 0024).
 * An unnamed group (`null`) allows none or its final note (CN-5A design,
 * section 4.2), the row `validateGroup` applies to it.
 */
export function moraChoices(
  kind: GroupKind,
  noteCount: number,
  liquescence?: NeumeLiquescence,
): readonly MoraChoice[] {
  const none: MoraChoice = { value: 'none', label: 'None' };
  // Accepted ADR 0027 (D7): every liquescent pair allows none or the first
  // note; the liquescent second note carries no mora in this product scope.
  if (liquescence && (kind === 'podatus' || kind === 'clivis'))
    return [none, { value: 'first', label: 'First note' }];
  if (kind === null) return [none, { value: 'final', label: 'Final note' }];
  switch (kind) {
    case 'bistropha':
    case 'tristropha':
      return [none];
    // Owner-approved Stage 9B-1 matrix (ADR 0023): final note only, on the
    // last note of the actual four- or five-note tuple. Final two is deferred.
    case 'pes-subpunctis':
      return [none, { value: 'final', label: 'Final note' }];
    // Owner-approved Stage 9B-3 matrix (ADR 0025): none or the final note,
    // by analogy and Gregorio; final-two and earlier notes are deferred.
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus':
      return [none, { value: 'final', label: 'Final note' }];
    case 'punctum':
      return [none, { value: 'sole', label: 'Sole note' }];
    case 'podatus':
    case 'clivis':
      return [
        none,
        { value: 'first', label: 'First note' },
        { value: 'second', label: 'Second note' },
        { value: 'both', label: 'Both notes' },
      ];
    case 'scandicus':
    case 'climacus':
      // Owner-approved Stage 9B-2 matrix (ADR 0024): four- and five-note
      // groups allow none or the final note of the actual tuple; final-two
      // is deferred. Three-note groups are unchanged.
      if (noteCount !== 3)
        return [none, { value: 'final', label: 'Final note' }];
      return [
        none,
        { value: 'final', label: 'Final note' },
        { value: 'final-two', label: 'Final two notes' },
      ];
    case 'torculus':
    case 'porrectus':
      return [
        none,
        { value: 'final', label: 'Final note' },
        { value: 'final-two', label: 'Final two notes' },
      ];
  }
}
/**
 * Affected note indexes for a scope on a tuple of `length` notes. Final scopes
 * are derived from the actual length, so three-note kinds keep [2] and [1, 2].
 */
export function moraIndexes(
  scope: MoraScope,
  length: number,
): readonly number[] {
  if (scope === 'none') return [];
  if (scope === 'sole' || scope === 'first') return [0];
  if (scope === 'second') return [1];
  if (scope === 'both') return [0, 1];
  return scope === 'final' ? [length - 1] : [length - 2, length - 1];
}
/** Resolve only the supported affected-note sets; counts are never coerced. */
export function resolveMoraScope(
  kind: GroupKind,
  values: readonly unknown[],
  liquescence?: NeumeLiquescence,
): MoraScope | null {
  if (values.some((value) => value !== undefined && value !== 1)) return null;
  const marked = values.flatMap((value, index) => (value === 1 ? [index] : []));
  return (
    moraChoices(kind, values.length, liquescence).find((choice) => {
      const indexes = moraIndexes(choice.value, values.length);
      return (
        indexes.length === marked.length &&
        indexes.every((value, index) => value === marked[index])
      );
    })?.value ?? null
  );
}
export function getMoraScope(neume: Neume): MoraScope | null {
  if (neume.notes.some((note) => 'mora' in note && note.mora !== 1))
    return null;
  return resolveMoraScope(
    neume.kind,
    neume.notes.map((note) => note.mora),
    neumeLiquescence(neume),
  );
}
