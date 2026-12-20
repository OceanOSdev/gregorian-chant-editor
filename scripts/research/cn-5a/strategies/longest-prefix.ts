import { figureParts, maxFigureNotes } from '../figures';
import { resolvePerSegment, type Part, type Strategy } from '../model';

/**
 * Strategy 1: longest-prefix segmentation over the current figures.
 *
 * From the left, take the longest run of up to five notes that is a current
 * figure, draw it with its approved construction, and repeat. Authored cuts
 * are hard boundaries. Authored forms are ignored: the current figures carry
 * forms only as whole-figure variants.
 */
export const longestPrefix: Strategy = (positions, constraints) =>
  resolvePerSegment(positions, constraints, (segment) => {
    const parts: Part[] = [];
    const figureStarts: number[] = [];
    let start = 0;
    while (start < segment.length) {
      let length = Math.min(maxFigureNotes, segment.length - start);
      let figure = figureParts(segment.slice(start, start + length), start);
      while (!figure) {
        length -= 1;
        figure = figureParts(segment.slice(start, start + length), start);
      }
      if (start > 0) figureStarts.push(start);
      parts.push(...figure);
      start += length;
    }
    return { parts, figureStarts };
  });
