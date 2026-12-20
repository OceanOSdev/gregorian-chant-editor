import { figureParts, maxFigureNotes } from '../figures';
import {
  resolvePerSegment,
  type Part,
  type Position,
  type Strategy,
} from '../model';

/**
 * Strategy 2: whole-group partition search over the current figures.
 *
 * Every way of cutting a segment into current figures is a candidate. The
 * cost of a candidate is the sum of the weights below; the cheapest wins.
 * Ties go to the candidate whose first differing figure is longer, so the
 * result is a function of the pitches alone.
 *
 * The weights are the experiment. No preset is assumed to be musically
 * right: each is compared against the corpus.
 */
export interface PartitionWeights {
  /** Each figure. */
  readonly figure: number;
  /** A one-note figure in a segment of more than one note. */
  readonly isolatedPunctum: number;
  /** A boundary between two equal pitches. */
  readonly atUnison: number;
  /** A boundary inside a descent whose previous step also descended. */
  readonly splitDescent: number;
  /** A boundary straight after a peak: the apex is cut from its descent. */
  readonly afterPeak: number;
  /** A boundary inside an ascent whose previous step also ascended. */
  readonly splitAscent: number;
  /** A boundary straight after a low point: the next figure starts the rise. */
  readonly afterValley: number;
}

export const partitionPresets = {
  /** Figure count only: the “fewest parts” assumption on its own. */
  'fewest-figures': {
    figure: 1,
    isolatedPunctum: 0,
    atUnison: 0,
    splitDescent: 0,
    afterPeak: 0,
    splitAscent: 0,
    afterValley: 0,
  },
  /** Fewest figures, and isolated Puncta are penalized. */
  'avoid-isolated-puncta': {
    figure: 1,
    isolatedPunctum: 2,
    atUnison: 0,
    splitDescent: 0,
    afterPeak: 0,
    splitAscent: 0,
    afterValley: 0,
  },
  /**
   * Boundaries follow the contour: free at a repeated pitch and after a low
   * point, costly inside a run and straight after a peak. Figure count only
   * breaks ties.
   */
  'contour-boundaries': {
    figure: 0.25,
    isolatedPunctum: 0,
    atUnison: -0.5,
    splitDescent: 2,
    afterPeak: 3,
    splitAscent: 1,
    afterValley: 0,
  },
} as const satisfies Record<string, PartitionWeights>;

function boundaryCost(
  segment: readonly Position[],
  boundary: number,
  weights: PartitionWeights,
): number {
  const step = Math.sign(segment[boundary] - segment[boundary - 1]);
  if (step === 0) return weights.atUnison;
  const before =
    boundary >= 2
      ? Math.sign(segment[boundary - 1] - segment[boundary - 2])
      : 0;
  if (step < 0) return before > 0 ? weights.afterPeak : weights.splitDescent;
  return before < 0 ? weights.afterValley : weights.splitAscent;
}

export function partitionSearch(weights: PartitionWeights): Strategy {
  return (positions, constraints) =>
    resolvePerSegment(positions, constraints, (segment) => {
      const count = segment.length;
      const best: { cost: number; length: number }[] = [];
      best[count] = { cost: 0, length: 0 };
      for (let start = count - 1; start >= 0; start--) {
        let choice = { cost: Infinity, length: 0 };
        // Longest first with a strict comparison: ties keep the longer figure.
        for (
          let length = Math.min(maxFigureNotes, count - start);
          length >= 1;
          length--
        ) {
          if (!figureParts(segment.slice(start, start + length))) continue;
          const end = start + length;
          const cost =
            weights.figure +
            (length === 1 && count > 1 ? weights.isolatedPunctum : 0) +
            (end < count ? boundaryCost(segment, end, weights) : 0) +
            best[end].cost;
          if (cost < choice.cost) choice = { cost, length };
        }
        best[start] = choice;
      }
      const parts: Part[] = [];
      const figureStarts: number[] = [];
      for (let start = 0; start < count; start += best[start].length) {
        const figure = figureParts(
          segment.slice(start, start + best[start].length),
          start,
        );
        if (!figure) throw new Error('The search chose a non-figure');
        if (start > 0) figureStarts.push(start);
        parts.push(...figure);
      }
      return { parts, figureStarts };
    });
}
