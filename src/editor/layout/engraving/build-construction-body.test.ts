import { describe, expect, it } from 'vitest';
import {
  staffPosition,
  type NoteAppearance,
} from '../../domain/chant-document';
import { buildNeumeGeometry, type GeometryKind } from '../neume-geometry';

const build = (
  kind: GeometryKind,
  positions: readonly number[],
  appearance: readonly NoteAppearance[] = [],
) =>
  buildNeumeGeometry(kind, positions.map(staffPosition), 50, 140, appearance);

describe('buildNeumeGeometry through resolution (CN-4b)', () => {
  it('keeps the authored-form guards and their messages', () => {
    expect(() => build('podatus', [1, 2], [{ form: 'virga' }, {}])).toThrow(
      'Unsupported authored note form',
    );
    expect(() =>
      build('scandicus', [1, 2, 3], [{ form: 'quilisma' }, {}, {}]),
    ).toThrow('Unsupported authored note form');
    // The recipe's own guard still runs after resolution.
    expect(() => build('podatus', [2, 1], [{ form: 'quilisma' }, {}])).toThrow(
      'Quilisma requires ascending pitches',
    );
  });

  it('draws a liquescent figure before reading any authored form', () => {
    expect(build('epiphonus', [1, 2], [{ form: 'quilisma' }, {}])).toEqual(
      build('epiphonus', [1, 2]),
    );
  });

  it('keeps each figure on its recipe outside the contract', () => {
    // One head resolves to one part, but its profile still selects the
    // repeated-heads recipe and its 18-unit band, as before CN-4b.
    const [head] = build('bistropha', [1]).notes;
    expect(head?.hitBounds).toMatchObject({ x: (head?.x ?? 0) - 3, width: 18 });
  });
});
