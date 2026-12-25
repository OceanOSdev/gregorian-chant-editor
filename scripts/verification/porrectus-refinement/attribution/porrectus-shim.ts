// Draws either recipe and records each call's (approved, refined) path pairs.
import type { StaffPosition } from '../../../../src/editor/domain/chant-document';
import type { NeumeGeometry } from '../../../../src/editor/layout/neumes/shared';
import { buildPorrectus as production } from '../../../../src/editor/layout/neumes/porrectus';
import { buildPorrectusVariant } from '../candidates';
import { attribution, pair } from './state';

function pathsOf(g: NeumeGeometry): string[] {
  return [...g.ink, ...g.notes.map((n) => n.head)].map((s) =>
    s.kind === 'path' ? s.d : '',
  );
}

export function buildPorrectus(
  positions: readonly StaffPosition[],
  leftX: number,
  bottomStaffY: number,
  leftStemBottom?: number,
): NeumeGeometry {
  const state = attribution();
  const old = buildPorrectusVariant(
    'current',
    positions,
    leftX,
    bottomStaffY,
    leftStemBottom,
  );
  const next = production(positions, leftX, bottomStaffY, leftStemBottom);
  const before = pathsOf(old);
  const after = pathsOf(next);
  before.forEach((d, i) => state.pairs.add(pair(d, after[i] ?? '')));
  return state.mode === 'old' ? old : next;
}
