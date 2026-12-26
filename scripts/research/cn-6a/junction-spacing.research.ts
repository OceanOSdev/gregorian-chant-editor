import { expect, test } from 'vitest';
import { staffPosition } from '../../../src/editor/domain/chant-document';
import { resolveGroupEngraving } from '../../../src/editor/layout/engraving/resolve-group-engraving';
import { selectGeneralJunction } from '../../../src/editor/layout/engraving/resolve-open-engraving';
import { joinGeneral } from '../../../src/editor/layout/engraving/general-junctions';
import { intraSyllableInkGap } from '../../../src/editor/layout/horizontal-system-composition';
import {
  buildNeumeGeometry,
  getInkBounds,
} from '../../../src/editor/layout/neume-geometry';

/**
 * How far a Punctum stands from the shape before it with today's junctions,
 * against the space between two groups of one syllable. CN-6A design,
 * section 2.6: where the two are equal, a boundary looks like a cut.
 */
function spaceBefore(previous: readonly number[], next: number) {
  const positions = previous.map(staffPosition);
  const construction = resolveGroupEngraving({
    positions,
    appearance: positions.map(() => ({})),
  });
  expect(construction.parts).toHaveLength(1);
  const [part] = construction.parts;
  const name = part.type === 'element' ? part.element : part.construction;
  const last = previous[previous.length - 1];
  const junction = selectGeneralJunction(
    name,
    'punctum',
    next > last ? 'above' : next < last ? 'below' : 'on',
  );
  const before = buildNeumeGeometry(null, positions, 0, 0);
  const { joined } = joinGeneral(junction, {
    previous: before,
    previousPositions: positions,
    part: {
      type: 'element',
      element: 'punctum',
      notes: { start: previous.length, count: 1 },
    },
    positions: [staffPosition(next)],
    bottomStaffY: 0,
  });
  const right = getInkBounds(before.ink);
  return {
    junction,
    space: getInkBounds(joined.ink).x - (right.x + right.width),
  };
}

test('today’s junctions against the space of a cut', () => {
  expect(intraSyllableInkGap).toBe(6);
  // Above a square shape: the columns touch.
  expect(spaceBefore([3, 2], 3)).toEqual({
    junction: 'adjacent-column',
    space: 0,
  });
  // Below or level with a square shape: exactly the space of a cut.
  expect(spaceBefore([3, 2], 1)).toEqual({ junction: 'clear-gap', space: 6 });
  expect(spaceBefore([3, 2], 2)).toEqual({ junction: 'unison-gap', space: 6 });
  // After diamonds, in either direction.
  const above = spaceBefore([4, 3, 2], 3);
  const below = spaceBefore([4, 3, 2], 1);
  expect(above.junction).toBe('after-diamonds');
  expect(below).toEqual(above);
  expect(above.space).toBeCloseTo(intraSyllableInkGap, 6);
});
