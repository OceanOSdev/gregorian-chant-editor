import type { AccidentalLayout } from '../layout/layout-chant';
import { namedNeumeKind } from './named-neume-kind';

export function getAccidentalAccessibleLabel(sign: AccidentalLayout): string {
  const { owner, placement } = sign;
  return `Written B-${sign.kind}, owned by note ${owner.noteIndex + 1} of ${namedNeumeKind(owner.neumeKind)} ${owner.neumeIndex + 1}${placement ? `, above note ${placement.noteIndex + 1} of ${namedNeumeKind(placement.neumeKind)} ${placement.neumeIndex + 1}` : ', before owning neume'}`;
}
