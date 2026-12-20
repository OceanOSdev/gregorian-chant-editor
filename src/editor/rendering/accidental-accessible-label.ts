import type { AccidentalLayout } from '../layout/layout-chant';

/**
 * The note's group: its figure name, or `group` for an unnamed group, by
 * score number either way (CN-5A design, section 1.3).
 */
function groupNamed(kind: AccidentalLayout['owner']['neumeKind']): string {
  return kind ?? 'group';
}

export function getAccidentalAccessibleLabel(sign: AccidentalLayout): string {
  const { owner, placement } = sign;
  return `Written B-${sign.kind}, owned by note ${owner.noteIndex + 1} of ${groupNamed(owner.neumeKind)} ${owner.neumeIndex + 1}${placement ? `, above note ${placement.noteIndex + 1} of ${groupNamed(placement.neumeKind)} ${placement.neumeIndex + 1}` : ', before owning neume'}`;
}
