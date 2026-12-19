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

describe('buildNeumeGeometry through resolution (CN-4b, CN-4c)', () => {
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

  it('draws only the resolved parts outside the contract', () => {
    // CN-4c: a composite is drawn from its parts. One head resolves to one
    // part with no junction, so it draws as that Punctum alone; before CN-4c
    // the repeated-heads recipe also gave it the 18-unit band.
    expect(build('bistropha', [1])).toEqual(build('punctum', [1]));
  });
});
