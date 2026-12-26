import { mkdirSync, writeFileSync } from 'node:fs';
import { format } from 'prettier';
import { expect, test } from 'vitest';
import {
  staffPosition,
  type StaffPosition,
} from '../../../src/editor/domain/chant-document';
import { corpus } from '../cn-5a/corpus';
import {
  conflict,
  constrained,
  unconstrained,
  type Constraints,
  type Shape,
} from './constrained';
import { classifyContour } from '../../../src/editor/domain/classify-contour';
import { representative } from './cases';
import { readings } from './readings';

const output = 'docs/research/cn-6a/results';

/** Shapes, positions and cut positions of a reference transcription. */
function parse(reference: string) {
  const positions: StaffPosition[] = [];
  const shapes: Shape[] = [];
  const cuts = [0];
  for (const token of reference.split(/\s+/)) {
    if (/^\/+$/.test(token)) {
      cuts.push(positions.length);
      continue;
    }
    const [name = '', letters = ''] = token.split(':');
    shapes.push({ name, start: positions.length, count: letters.length });
    for (const letter of letters)
      positions.push(staffPosition(letter.charCodeAt(0) - 100));
  }
  return { positions, shapes, cuts };
}

const show = (shapes: readonly Shape[]) =>
  shapes.map((s) => `${s.name}@${s.start}+${s.count}`).join(' ');

/**
 * The reference shapes as the comparison reads them. A virga or a liquescent
 * Podatus that is a whole group is authored today, and the research input
 * carries no such mark, so it is compared as a Punctum or a Podatus. Only the
 * reference is normalized: a virga that the prototype derives stays visible.
 * Returns the names that were normalized.
 */
function normalize(shapes: readonly Shape[], cuts: readonly number[]) {
  const replaced: string[] = [];
  const total = shapes.reduce((n, s) => n + s.count, 0);
  const wanted = shapes.map((shape) => {
    const name = { vi: 'pu', lpes: 'pes' }[shape.name];
    if (!name) return shape;
    // Never inside a longer group: that would hide a real difference.
    expect(cuts).toContain(shape.start);
    expect([...cuts, total]).toContain(shape.start + shape.count);
    replaced.push(shape.name);
    return { ...shape, name };
  });
  return { wanted: show(wanted), replaced };
}

/** The constraints each corpus example that differs today would need. */
const corpusConstraints: Record<string, Constraints> = {
  'BD-1-alt': { breaks: [4] },
  'SL-1': { quilismata: [2], diamonds: [6, 7, 8] },
  'PN-1': { breaks: [1] },
  'PN-3': { quilismata: [1] },
  'PN-11': { quilismata: [1] },
  'VA-2': { breaks: [2] },
  'VA-5': { diamonds: [3, 4] },
  'VA-6': { breaks: [2] },
  'OP-1': { diamonds: [5, 6] },
  'OP-2': { breaks: [1] },
};

function within(
  constraints: Constraints,
  from: number,
  to: number,
): Constraints {
  const local = (indexes: readonly number[] = []) =>
    indexes.filter((i) => i >= from && i < to).map((i) => i - from);
  return {
    breaks: local(constraints.breaks),
    quilismata: local(constraints.quilismata),
    diamonds: local(constraints.diamonds),
  };
}

function resolveCut(
  positions: readonly StaffPosition[],
  cuts: readonly number[],
  constraints: Constraints,
): Shape[] {
  return cuts.flatMap((from, index) => {
    const to = cuts[index + 1] ?? positions.length;
    const element = positions.slice(from, to);
    const local = within(constraints, from, to);
    expect(conflict(element, local)).toBeNull();
    return constrained(element, local).map((s) => ({
      ...s,
      start: s.start + from,
    }));
  });
}

const staff = (value: number) => staffPosition(value);

/** Every contour of `length` notes by steps of -1, 0 and +1. */
function contours(length: number): StaffPosition[][] {
  let all: number[][] = [[0]];
  for (let i = 1; i < length; i++)
    all = all.flatMap((c) => [-1, 0, 1].map((d) => [...c, c[i - 1] + d]));
  return all.map((c) => c.map(staff));
}

const subsets = (items: readonly number[]): number[][] =>
  items.reduce<number[][]>(
    (all, item) => [...all, ...all.map((s) => [...s, item])],
    [[]],
  );

type Stage = 'none' | 'cn-6b' | 'cn-6c';

/** The constraints one stage allows; the others are dropped, not refused. */
function allowed(stage: Stage, all: Constraints): Constraints {
  if (stage === 'none') return {};
  const { breaks, quilismata, diamonds } = all;
  return stage === 'cn-6b'
    ? { breaks, quilismata }
    : { breaks, quilismata, diamonds };
}

const describe = (constraints: Constraints) =>
  Object.entries(constraints)
    .filter(([, indexes]) => indexes?.length)
    .map(([name, indexes]) => `${name} ${indexes.join(', ')}`)
    .join('; ') || 'none';

function corpusRun(stage: Stage) {
  return corpus.map((example) => {
    const { positions, shapes, cuts } = parse(example.reference);
    const { wanted, replaced } = normalize(shapes, cuts);
    const constraints = allowed(stage, corpusConstraints[example.id] ?? {});
    return {
      id: example.id,
      exact: show(resolveCut(positions, cuts, constraints)) === wanted,
      replaced,
    };
  });
}

function readingsRun(stage: Stage) {
  return readings.map((reading) => {
    const { positions, shapes } = parse(reading.reference);
    const quilismata = shapes
      .filter((s) => s.name === 'q' || s.name === 'qpes')
      .map((s) => s.start);
    const constraints = allowed(stage, {
      quilismata,
      diamonds: reading.diamonds,
    });
    expect(conflict(positions, constraints)).toBeNull();
    const result = constrained(positions, constraints);
    return { reading, exact: show(result) === show(shapes), result };
  });
}

const inexact = (rows: readonly { id: string; exact: boolean }[]) =>
  rows.filter((row) => !row.exact).map((row) => row.id);

/** Reads `e(w)f|g`: pitches, quilismata and breaks. */
function parseCase(text: string) {
  const positions: StaffPosition[] = [];
  const quilismata: number[] = [];
  const breaks: number[] = [];
  for (const [token] of text.matchAll(/\(w\)|\||[a-m]/g)) {
    if (token === '(w)') quilismata.push(positions.length - 1);
    else if (token === '|') breaks.push(positions.length);
    else positions.push(staffPosition(token.charCodeAt(0) - 100));
  }
  return { positions, constraints: { breaks, quilismata } };
}

/** `q:e cl:fe`, the notation of the readings. */
const spell = (positions: readonly StaffPosition[], shapes: readonly Shape[]) =>
  shapes
    .map(
      (s) =>
        `${s.name}:${positions
          .slice(s.start, s.start + s.count)
          .map((p) => String.fromCharCode(p + 100))
          .join('')}`,
    )
    .join(' ');

test('corpus, separately with each stage of constraints', () => {
  expect(corpus).toHaveLength(22);
  const [none, breaksAndQuilismata, withDiamonds] = (
    ['none', 'cn-6b', 'cn-6c'] as const
  ).map(corpusRun);
  expect(inexact(none)).toEqual(
    corpus.map((e) => e.id).filter((id) => id in corpusConstraints),
  );
  expect(none.filter((row) => row.exact)).toHaveLength(12);
  expect(inexact(breaksAndQuilismata)).toEqual(['SL-1', 'VA-5', 'OP-1']);
  expect(breaksAndQuilismata.filter((row) => row.exact)).toHaveLength(19);
  expect(inexact(withDiamonds)).toEqual([]);
});

test('readings, with and without explicit diamonds', () => {
  const rows = (stage: Stage) =>
    inexact(
      readingsRun(stage).map(({ reading, exact }) => ({
        id: reading.id,
        exact,
      })),
    );
  expect(readings).toHaveLength(15);
  expect(rows('cn-6b')).toEqual(['QP-5', 'QP-13', 'QP-14']);
  expect(rows('cn-6c')).toEqual(['QP-14']);
});

test.each(representative)('$input', ({ input, shapes, today }) => {
  const { positions, constraints } = parseCase(input);
  expect(conflict(positions, constraints)).toBeNull();
  expect(spell(positions, constrained(positions, constraints))).toBe(shapes);
  if (today) expect(spell(positions, unconstrained(positions))).toBe(today);
});

test('sweep, and the generated report', async () => {
  const stages = (['none', 'cn-6b', 'cn-6c'] as const).map(corpusRun);
  const word = (exact: boolean) => (exact ? 'exact' : 'differs');
  const total = (rows: readonly { exact: boolean }[]) =>
    rows.filter((row) => row.exact).length;
  const lines = [
    '# CN-6A constrained resolution (generated)',
    '',
    'Generated by `scripts/research/cn-6a/constraints.research.ts`. Do not edit; rerun the tool. Every total below is also asserted by that file. The [evidence record](../evidence.md) says what these results do and do not show.',
    '',
    '## CN-5A corpus',
    '',
    'The whole corpus is run three times. “Exact” means the same **partition**: the same shapes over the same notes. It does not mean that signs, liquescence, spacing or drawing agree. The constraints were chosen by hand from the print.',
    '',
    '| Example | Constraints | No new constraints | CN-6B: quilismata and breaks | CN-6C: diamonds too | Normalized |',
    '| --- | --- | --- | --- | --- | --- |',
    ...corpus.map(
      (example, i) =>
        `| ${example.id} | ${describe(corpusConstraints[example.id] ?? {})} | ${stages.map((rows) => word(rows[i].exact)).join(' | ')} | ${stages[0][i].replaced.join(', ') || '–'} |`,
    ),
    `| **Exact** | | ${stages.map((rows) => `**${total(rows)} of ${corpus.length}**`).join(' | ')} | |`,
    '',
    'Normalized: a virga (`vi`) or liquescent Podatus (`lpes`) that forms a whole group in the print is compared as a Punctum or Podatus. Those marks are authored today and are not in the research input. Only the reference side is normalized, and the run fails if such a shape is not a whole group.',
    '',
    '## Quilisma readings',
    '',
    'The quilisma rules were written from QP-1 to QP-13, so agreement there is not independent validation. QP-14 and QP-15 were read afterwards.',
    '',
    '| Reading | GABC | Printed shapes | CN-6B | CN-6C |',
    '| --- | --- | --- | --- | --- |',
  ];
  const later = readingsRun('cn-6c');
  readingsRun('cn-6b').forEach(({ reading, exact, result }, i) => {
    const { positions } = parse(reading.reference);
    const cell = (ok: boolean, shapes: readonly Shape[]) =>
      ok ? 'exact' : `differs: \`${spell(positions, shapes)}\``;
    lines.push(
      `| ${reading.id} | \`${reading.gabc}\` | \`${reading.reference}\` | ${cell(exact, result)} | ${cell(later[i].exact, later[i].result)} |`,
    );
  });
  lines.push(
    '',
    '## Representative cases',
    '',
    'Each is asserted. `(w)` marks a quilisma and `/` here stands for a shape break, which the design writes as a bar.',
    '',
    '| Notes | Shapes | Point |',
    '| --- | --- | --- |',
    ...representative.map(
      ({ input, shapes, point }) =>
        `| \`${input.replaceAll('|', '/')}\` | \`${shapes}\` | ${point} |`,
    ),
  );

  // Every contour of one to seven notes, with every break set and every
  // quilisma set, valid or not.
  let groups = 0;
  let valid = 0;
  let breaksTested = 0;
  let redundant = 0;
  let regrouped = 0;
  const conflicts = new Map<string, number>();
  const pairs = new Map<string, number>();
  const descending = new Map<string, { explicit: number; implicit: number }>();
  const named = new Map<string, { cases: number; same: number }>();
  const count = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);
  for (let length = 1; length <= 7; length++) {
    const indexes = Array.from({ length }, (_, i) => i);
    for (const positions of contours(length)) {
      for (const quilismata of subsets(indexes))
        for (const breaks of subsets(indexes)) {
          groups++;
          const why = conflict(positions, { breaks, quilismata });
          if (why) {
            count(conflicts, why);
            continue;
          }
          if (!breaks.length && !quilismata.length) continue;
          valid++;
          const shapes = constrained(positions, { breaks, quilismata });
          let next = 0;
          for (const shape of shapes) {
            if (shape.start !== next || shape.count < 1)
              throw new Error('Not a flat cover');
            next += shape.count;
          }
          if (next !== length) throw new Error('Notes left over');
          for (const index of breaks) {
            if (!shapes.some((s) => s.start === index))
              throw new Error('A break was not honoured');
            breaksTested++;
          }
          const [only] = breaks;
          if (breaks.length === 1 && !quilismata.length)
            if (unconstrained(positions).some((s) => s.start === only)) {
              redundant++;
              if (show(unconstrained(positions)) !== show(shapes)) regrouped++;
            }
          // Alone, a break before a lower note always changes the shapes.
          if (breaks.length === 1 && !quilismata.length)
            if (positions[only] < positions[only - 1])
              expect(show(shapes)).not.toBe(show(unconstrained(positions)));
          const kind = classifyContour(
            positions.map((staffPosition) => ({ staffPosition })),
          );
          if (kind) {
            const row = named.get(kind) ?? { cases: 0, same: 0 };
            row.cases++;
            if (show(shapes) === show(unconstrained(positions))) row.same++;
            named.set(kind, row);
          }
          shapes.slice(1).forEach((shape, i) => {
            const previous = shapes[i];
            const step = positions[shape.start] - positions[shape.start - 1];
            const relation = step > 0 ? 'above' : step < 0 ? 'below' : 'on';
            const involvesNew = [previous.name, shape.name].some((n) =>
              ['q', 'qpes', 'vi'].includes(n),
            );
            if (involvesNew)
              count(pairs, `${previous.name} then ${shape.name}, ${relation}`);
            if (relation !== 'below' || shape.name === 'tail') return;
            const explicit = breaks.includes(shape.start);
            // Automatic reading never descends between shapes, so the cause
            // is a break or a quilisma.
            expect(explicit || quilismata.includes(shape.start)).toBe(true);
            const junction = ['cli', 'tail'].includes(previous.name)
              ? 'after diamonds'
              : 'clear gap';
            const key = `${previous.name} then ${shape.name} | ${junction}`;
            const row = descending.get(key) ?? { explicit: 0, implicit: 0 };
            row[explicit ? 'explicit' : 'implicit']++;
            descending.set(key, row);
          });
        }
    }
  }
  const list = (map: Map<string, number>) =>
    [...map].sort().map(([key, n]) => `| ${key} | ${n} |`);
  lines.push(
    '',
    '## Sweep',
    '',
    `Every contour of one to seven notes by steps of -1, 0 and +1, with every set of breaks and quilismata: ${groups} combinations. ${valid} are valid and constrained; each resolves to a flat cover of all notes and starts a shape at every authored break (${breaksTested} breaks). This is a bounded check of structure, not a proof and not a check of drawings. Without constraints the prototype calls the production resolver, so it cannot differ from it: that says nothing about a future implementation, which needs its own comparison with recorded production results.`,
    '',
    `With one break and nothing else authored, ${redundant} breaks fall where automatic resolution already starts a shape. In ${regrouped} of those the break still changes the notes after it, because each side is read on its own (VA-6 is one); the rest are redundant.`,
    '',
    '| First conflict found | Combinations |',
    '| --- | --- |',
    ...list(conflicts),
    '',
    '### Shape pairs that need a new or reviewed junction',
    '',
    '| Pair and relation | Times met |',
    '| --- | --- |',
    ...list(pairs),
    '',
    '### Shapes that start below the shape before',
    '',
    'Explicit: at an authored break. Implicit: at a quilisma, without a break. Automatic resolution never does this.',
    '',
    '| Pair | Existing junction | Explicit | Implicit |',
    '| --- | --- | --- | --- |',
    ...[...descending]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, n]) => `| ${key} | ${n.explicit} | ${n.implicit} |`),
    '',
    '### Named contours that carry a valid constraint',
    '',
    'The contour keeps its name, but only the last column may use the approved whole figure. A quilismatic Podatus and the three-note quilismatic Scandicus are approved too, and count here as different because the plain figure is the reference.',
    '',
    '| Figure | Constrained cases | Same shapes as the plain figure |',
    '| --- | --- | --- |',
    ...[...named]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([kind, n]) => `| ${kind} | ${n.cases} | ${n.same} |`),
    '',
  );
  mkdirSync(output, { recursive: true });
  writeFileSync(
    `${output}/constraints.md`,
    await format(lines.join('\n'), { parser: 'markdown', singleQuote: true }),
  );
  expect({ groups, valid, breaksTested, redundant, regrouped }).toEqual({
    groups: 13029748,
    valid: 124285,
    breaksTested: 322680,
    redundant: 2861,
    regrouped: 150,
  });
});
