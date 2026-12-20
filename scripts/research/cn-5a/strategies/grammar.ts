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
 * rules”. Where no sourced rule applies, the fallback `F` draws the notes
 * with the plainest elements only (Punctum, Podatus, Clivis), so that
 * resolution is total without inventing a construction.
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
  G8: 'Up one, down one, up again starts with a Punctum; the rest is read as down-and-up (a Porrectus by G5 when no descent follows)',
  G9: 'An even ascent that then falls two or more notes ends in a diamond tail',
  G10: 'An odd ascent that then falls two or more notes ends in a stemmed head and diamonds',
  G11: 'A Porrectus that then falls two or more notes takes a diamond tail',
  G12: 'Four ascending notes that fall one note are a Podatus and a Torculus',
  G13: 'Down, up, down, up starts with a Clivis; the rest is read as down-and-up (a Porrectus by G5 when no descent follows)',
  F: 'Fallback, no source: Podatus, Clivis and Punctum only',
} as const;

export type GrammarRule = keyof typeof grammarRules;

/**
 * Which of the less certain rules apply (CN-5A.3). `porrectusTail` is rule
 * G11: always, only when the third note returns to the first (`level`), or
 * never, in which case the same notes are a Clivis and a Climacus by rules
 * G4 and G3. With `ascentThenOne` or `clivisPorrectus` off, rules G12 and
 * G13 give way to the fallback.
 */
export interface GrammarDisposition {
  readonly porrectusTail: 'always' | 'level' | 'never';
  readonly ascentThenOne: boolean;
  readonly clivisPorrectus: boolean;
}

const everyRule: GrammarDisposition = {
  porrectusTail: 'always',
  ascentThenOne: true,
  clivisPorrectus: true,
};

function resolveSegment(
  segment: readonly Position[],
  forms: ReadonlyMap<number, 'vi' | 'q'>,
  asFirstReviewed: boolean,
  disposition: GrammarDisposition = everyRule,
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
    rule?: GrammarRule,
  ) => parts.push({ type, start, count, ...(rule ? { rule } : {}) });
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

  /**
   * The notes before the apex of an ascent that falls one note and has no
   * rule of its own: drawn as an ascent of that many notes (G6's pattern),
   * marked as fallback.
   */
  const fallbackAscent = (start: number, count: number) => {
    if (count === 1) return emit('pu', start, 1, 'F');
    const pairs = Math.floor(count / 2);
    let next = start;
    for (let pair = 0; pair < pairs; pair++) {
      if (count % 2 === 1 && pair === pairs - 1) emit('pu', next++, 1, 'F');
      emit('pes', next, 2, 'F');
      next += 2;
    }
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
        if (after === 1 && asFirstReviewed) {
          emit('pf', index, 4);
          index += 4;
        } else if (
          after === 1 &&
          step(index + 3) === '+' &&
          disposition.clivisPorrectus
        ) {
          // The third note is read next: a Porrectus (G5) unless a descent
          // follows it, so that no part ever starts below the one before.
          emit('cl', index, 2, 'G13');
          index += 2;
        } else if (after === 1) {
          emit('cl', index, 2, 'F');
          emit('cl', index + 2, 2, 'F');
          index += 4;
        } else if (
          after >= 2 &&
          (disposition.porrectusTail === 'never' ||
            (disposition.porrectusTail === 'level' &&
              segment[index + 2] !== segment[index]))
        ) {
          // The apex then starts a Climacus (G3) on the next pass.
          emit('cl', index, 2, 'G4');
          index += 2;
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
      if (up === 1 && step(index + 2) === '+' && asFirstReviewed) {
        emit('pu', index, 1, 'G8');
        emit('por', index + 1, 3, 'G8');
        index += 4;
      } else if (up === 1 && step(index + 2) === '+') {
        // The second note is read next, by the rules for down-and-up: a
        // Porrectus (G5) when no descent follows it.
        emit('pu', index, 1, 'G8');
        index += 1;
      } else if (up === 1) {
        emit('tor', index, 3, 'G7');
        index += 3;
      } else if (asFirstReviewed) {
        staircase(index, up);
        emit('cl', apex, 2);
        index += up + 2;
      } else if (up === 3 && disposition.ascentThenOne) {
        emit('pes', index, 2, 'G12');
        emit('tor', index + 2, 3, 'G12');
        index += 5;
      } else {
        fallbackAscent(index, up);
        emit('cl', apex, 2, 'F');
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
    parts: resolveSegment(segment, forms, false),
  }));

/**
 * The grammar as it stood at the first review (`d0ef900`), before rules G12
 * and G13 were drawn from the examples added afterwards: its two unsourced
 * rules drew a longer ascent that falls one note as a staircase and a
 * Clivis, and down–up–down as a Porrectus flexus. Kept only to show how the
 * earlier rules fared on examples they had not seen.
 */
export const grammarAsFirstReviewed: Strategy = (positions, constraints) =>
  resolvePerSegment(positions, constraints, (segment, forms) => ({
    parts: resolveSegment(segment, forms, true),
  }));

/** The grammar with some of its less certain rules switched off. */
export const grammarWith =
  (disposition: GrammarDisposition): Strategy =>
  (positions, constraints) =>
    resolvePerSegment(positions, constraints, (segment, forms) => ({
      parts: resolveSegment(segment, forms, false, disposition),
    }));

/**
 * The defaults proposed for the first release (CN-5A.3, second revision):
 * rules G11a, G12 and G13 are provisional and withheld.
 */
export const firstReleaseDisposition: GrammarDisposition = {
  porrectusTail: 'never',
  ascentThenOne: false,
  clivisPorrectus: false,
};

export const grammarFirstRelease = grammarWith(firstReleaseDisposition);
