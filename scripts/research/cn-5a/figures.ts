import {
  staffPosition,
  type Neume,
} from '../../../src/editor/domain/chant-document';
import { classifyContour } from '../../../src/editor/domain/classify-contour';
import type { EngravingPart } from '../../../src/editor/layout/engraving/engraving-construction';
import { resolveEngraving } from '../../../src/editor/layout/engraving/resolve-engraving';
import type { Part, PartType, Position } from './model';

/**
 * The production vocabulary, read through production code: which pitch
 * sequences are a current figure (`classifyContour`), and how that figure is
 * constructed (`resolveEngraving`). Nothing is reimplemented here.
 */

export const maxFigureNotes = 5;

export function figureKind(
  positions: readonly Position[],
): Neume['kind'] | null {
  return classifyContour(
    positions.map((position) => ({ staffPosition: staffPosition(position) })),
  );
}

function partType(part: EngravingPart): PartType {
  if (part.type === 'element')
    switch (part.element) {
      case 'punctum':
        return 'pu';
      case 'podatus':
        return 'pes';
      case 'clivis':
        return 'cl';
      case 'porrectus':
        return 'por';
      case 'climacus':
        return 'cli';
      case 'diamond-tail':
        return 'tail';
    }
  switch (part.construction) {
    case 'scandicus-fitted':
      return 'sc';
    case 'torculus':
      return 'tor';
    case 'porrectus-flexus':
      return 'pf';
    default:
      throw new Error(`No research part for ${part.construction}`);
  }
}

/** The approved construction of a current figure, as research parts. */
export function figureParts(
  positions: readonly Position[],
  offset = 0,
): Part[] | null {
  const kind = figureKind(positions);
  if (!kind) return null;
  const construction = resolveEngraving({
    figure: kind,
    positions: positions.map(staffPosition),
    appearance: [],
  });
  return construction.parts.map((part) => ({
    type: partType(part),
    start: part.notes.start + offset,
    count: part.notes.count,
  }));
}
