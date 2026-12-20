import { figureParts } from '../figures';
import {
  resolvePerSegment,
  type Part,
  type PartType,
  type Position,
  type Strategy,
} from '../model';

/**
 * Strategy 3: a source-informed construction grammar.
 *
 * A segment (the notes between two authored cuts) that is a current figure
 * keeps its approved construction (rule G0). Any other segment is read left
 * to right as a sequence of melodic arcs, and each arc is drawn from the
 * existing elements by one rule. The rules, their sources and their
 * confidence are in docs/research/cn-5a/README.md, “Proposed engraving
 * rules”. A rule name ending in `?` has no source in the corpus: it is an
 * extrapolation, kept so that resolution is total.
 *
 * The result is flat: a list of parts over contiguous notes, never nested.
 */
export const grammarRules = {
  G0: 'A segment that is a current figure keeps its approved construction',
  G1: 'A repeated pitch starts a new part',
  G2: 'An authored quilisma or virga is its own part',
  G3: 'A descent of three or more notes is a stemmed head and diamonds',
  G4: 'Two descending notes are a Clivis',
  G5: 'Down a step and up again is a Porrectus',
  G6: 'An ascent is a staircase of Podatus columns; an odd note is a Punctum before the last Podatus',
  G7: 'Up one, down one is a Torculus',
  G8: 'Up one, down one, up again is a Punctum and a Porrectus',
  G9: 'An even ascent that then falls two or more notes ends in a diamond tail',
  G10: 'An odd ascent that then falls two or more notes ends in a stemmed head and diamonds',
  G11: 'A Porrectus that then falls two or more notes takes a diamond tail',
  'G12?': 'A longer ascent that falls one note ends in a Clivis',
  'G13?': 'Down, up, down is a Porrectus flexus',
} as const;

export type GrammarRule = keyof typeof grammarRules;

function resolveSegment(
  segment: readonly Position[],
  forms: ReadonlyMap<number, 'vi' | 'q'>,
): Part[] {
  if (forms.size === 0) {
    const figure = figureParts(segment);
    if (figure) return figure.map((part) => ({ ...part, rule: 'G0' }));
  }
  const parts: Part[] = [];
  const emit = (
    type: PartType,
    start: number,
    count: number,
    rule: GrammarRule,
  ) => parts.push({ type, start, count, rule });
  /** The step from note `index` to the next, or a break. */
  const step = (index: number): '+' | '-' | null => {
    const from = segment[index];
    const to = segment[index + 1];
    if (to === undefined || forms.has(index + 1) || from === to) return null;
    return to > from ? '+' : '-';
  };
  const run = (index: number, direction: '+' | '-'): number => {
    let length = 0;
    while (step(index + length) === direction) length++;
    return length;
  };
  /** Why the part starting at `index` starts there, if not by an arc rule. */
  const opening = (index: number): GrammarRule | null =>
    index > 0 && segment[index] === segment[index - 1] ? 'G1' : null;
  const staircase = (start: number, count: number) => {
    let next = start;
    const pairs = Math.floor(count / 2);
    for (let pair = 0; pair < pairs; pair++) {
      if (count % 2 === 1 && pair === pairs - 1) emit('pu', next++, 1, 'G6');
      emit('pes', next, 2, 'G6');
      next += 2;
    }
    if (count === 1) emit('pu', next, 1, opening(next) ?? 'G6');
  };

  let index = 0;
  while (index < segment.length) {
    const form = forms.get(index);
    if (form === 'q' || (form === 'vi' && run(index, '-') < 2)) {
      emit(form, index, 1, 'G2');
      index += 1;
      continue;
    }
    const up = run(index, '+');
    const apex = index + up;
    const down = run(apex, '-');
    if (up === 0) {
      if (down >= 2) {
        emit('cli', index, down + 1, 'G3');
        index += down + 1;
      } else if (down === 1 && step(index + 1) === '+') {
        const after = run(index + 2, '-');
        if (after === 1) {
          emit('pf', index, 4, 'G13?');
          index += 4;
        } else {
          emit('por', index, 3, 'G5');
          index += 3;
          if (after >= 2) {
            emit('tail', index, after, 'G11');
            index += after;
          }
        }
      } else if (down === 1) {
        emit('cl', index, 2, 'G4');
        index += 2;
      } else {
        emit('pu', index, 1, opening(index) ?? 'G6');
        index += 1;
      }
    } else if (down === 0) {
      staircase(index, up + 1);
      index += up + 1;
    } else if (down === 1) {
      if (up === 1 && step(index + 2) === '+') {
        emit('pu', index, 1, 'G8');
        emit('por', index + 1, 3, 'G8');
        index += 4;
      } else if (up === 1) {
        emit('tor', index, 3, 'G7');
        index += 3;
      } else {
        staircase(index, up);
        emit('cl', apex, 2, 'G12?');
        index += up + 2;
      }
    } else if ((up + 1) % 2 === 0) {
      for (let pair = 0; pair < (up + 1) / 2; pair++)
        emit('pes', index + 2 * pair, 2, 'G9');
      emit('tail', apex + 1, down, 'G9');
      index += up + 1 + down;
    } else {
      for (let pair = 0; pair < up / 2; pair++)
        emit('pes', index + 2 * pair, 2, 'G10');
      emit('cli', apex, down + 1, 'G10');
      index += up + 1 + down;
    }
  }
  return parts;
}

export const grammar: Strategy = (positions, constraints) =>
  resolvePerSegment(positions, constraints, (segment, forms) => ({
    parts: resolveSegment(segment, forms),
  }));
