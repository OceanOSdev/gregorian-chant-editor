/**
 * CN-5B-1: the single entry point leaves named figures to today's resolver
 * (design, section 2.3, step 1, rule G0), and the wider construction type
 * admits every approved construction.
 */
import { describe, expect, it } from 'vitest';
import { figureCases } from '../geometry-cases-test-support';
import { neumeLiquescence } from '../../domain/liquescence';
import type { EngravingConstruction } from './engraving-construction';
import type { OpenEngravingConstruction } from './open-engraving-construction';
import { resolveChecked } from './open-engraving-test-support';
import { resolveGroupEngraving } from './resolve-group-engraving';
import { engravingRequestFor, resolveEngraving } from './resolve-engraving';

/** The CN-4 inventory's candidate space, authored variants included. */
const inventory = figureCases({
  starts: [-2, 0, 1, 3, 6],
  steps: [-3, -2, -1, 0, 1, 2, 3],
});

describe('resolveGroupEngraving: named figures (G0)', () => {
  it('returns exactly what resolveEngraving returns for every inventory case', () => {
    expect(inventory.length).toBe(2500);
    for (const { key, figure, positions } of inventory) {
      const liquescence = neumeLiquescence(figure);
      const input = {
        positions,
        appearance: figure.notes,
        ...(liquescence === undefined ? {} : { liquescence }),
      };
      const expected = JSON.stringify(
        resolveEngraving(engravingRequestFor(figure)),
      );
      const { construction, provenance } = resolveChecked(input, key);
      if (JSON.stringify(construction) !== expected)
        expect(JSON.stringify(construction), key).toBe(expected);
      if (JSON.stringify(resolveGroupEngraving(input)) !== expected)
        expect(JSON.stringify(resolveGroupEngraving(input)), key).toBe(
          expected,
        );
      expect(
        provenance.every(({ rule }) => rule === 'G0'),
        key,
      ).toBe(true);
    }
  });

  it('keeps the existing construction type narrower than the wider one', () => {
    const [first] = inventory;
    if (!first) throw new Error('No inventory case');
    const approved: EngravingConstruction = resolveEngraving(
      engravingRequestFor(first.figure),
    );
    const widened: OpenEngravingConstruction = approved;
    expect(widened).toBe(approved);
    // @ts-expect-error A wider construction is not an approved one: its
    // junction may be general and its profile unnamed. `npm run build`
    // type-checks this line.
    const narrowed: EngravingConstruction = widened;
    expect(narrowed).toBe(approved);
  });
});
