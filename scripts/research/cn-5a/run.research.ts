// CN-5A research runner (see README.md). Run from the repository root:
//
//   npx vitest run --config scripts/research/cn-5a/vitest.config.ts
//
// It resolves every corpus example with every strategy, compares the result
// with the printed reference, checks each strategy over an exhaustive
// enumeration of short contours, and rewrites docs/research/cn-5a/results/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format } from 'prettier';
import { expect, it } from 'vitest';
import { corpus, parseReference, type ParsedReference } from './corpus';
import {
  gregorioGlyphs,
  gregorioVersion,
  type GregorioGlyphs,
} from './gregorio';
import {
  assertCovering,
  directions,
  type GroupConstraints,
  type Part,
  type PartType,
  type Position,
  type Strategy,
} from './model';
import { placeParts, renderRows, type RenderRow } from './render';
import {
  grammar,
  grammarAsFirstReviewed,
  grammarRules,
  grammarWith,
} from './strategies/grammar';
import { longestPrefix } from './strategies/longest-prefix';
import {
  partitionPresets,
  partitionSearch,
} from './strategies/partition-search';

const results = join(process.cwd(), 'docs/research/cn-5a/results');

const strategies: Record<string, Strategy> = {
  'S1 longest-prefix': longestPrefix,
  'S2 search: fewest-figures': partitionSearch(
    partitionPresets['fewest-figures'],
  ),
  'S2 search: avoid-isolated-puncta': partitionSearch(
    partitionPresets['avoid-isolated-puncta'],
  ),
  'S2 search: contour-boundaries': partitionSearch(
    partitionPresets['contour-boundaries'],
  ),
  'S3 grammar': grammar,
};

/** What the strategy is told besides the pitches. */
const modes = ['pitches only', 'with cuts', 'with cuts and forms'] as const;
type Mode = (typeof modes)[number];

function constraintsFor(
  mode: Mode,
  reference: ReturnType<typeof parseReference>,
): GroupConstraints {
  if (mode === 'pitches only') return {};
  if (mode === 'with cuts') return { cuts: reference.cuts };
  return { cuts: reference.cuts, forms: reference.forms };
}

/**
 * Strategies 1 and 2 choose figures, and ChantPad spaces separate figures of
 * one syllable apart, so their figure boundaries are predicted neumatic
 * cuts. Strategy 3 predicts none: it reads a segment as one element.
 */
const predictsCuts = (name: string) => name !== 'S3 grammar';

/**
 * The normalised comparison ignores what a strategy was not told: a virga or
 * quilisma counts as a single square head unless forms were supplied, and a
 * liquescent Podatus always counts as a Podatus. The strict comparison
 * normalises nothing.
 */
function normalised(type: PartType, mode: Mode): PartType {
  if (type === 'lpes') return 'pes';
  if (mode !== 'with cuts and forms' && (type === 'vi' || type === 'q'))
    return 'pu';
  return type;
}

interface Tally {
  readonly matched: number;
  readonly produced: number;
  readonly reference: number;
}

interface Score {
  /** Cuts the strategy predicted itself; null when it predicts none. */
  readonly cuts: Tally | null;
  /** Boundaries between parts that are not neumatic cuts. */
  readonly construction: Tally;
  /** The metric of the first report: any part start against any boundary. */
  readonly anyLevel: Tally;
  readonly normalisedMatched: number;
  readonly strictMatched: number;
  readonly partsReference: number;
  readonly normalisedExact: boolean;
  readonly strictExact: boolean;
}

function tally(got: ReadonlySet<number>, wanted: ReadonlySet<number>): Tally {
  return {
    matched: [...got].filter((start) => wanted.has(start)).length,
    produced: got.size,
    reference: wanted.size,
  };
}

function score(
  produced: readonly Part[],
  figureStarts: readonly number[],
  reference: ReturnType<typeof parseReference>,
  mode: Mode,
  name: string,
): Score {
  const starts = (parts: readonly Part[]) =>
    new Set(parts.map((part) => part.start).filter((start) => start > 0));
  const printedCuts = new Set(reference.cuts.keys());
  const given = mode === 'pitches only' ? new Set<number>() : printedCuts;
  const predicted = new Set(figureStarts);
  const without = (
    all: ReadonlySet<number>,
    ...remove: ReadonlySet<number>[]
  ) =>
    new Set([...all].filter((start) => remove.every((set) => !set.has(start))));
  const matches = (strict: boolean) => {
    const key = (part: Part) =>
      `${part.start}:${part.count}:${strict ? part.type : normalised(part.type, mode)}`;
    const keys = new Set(produced.map(key));
    return reference.parts.filter((part) => keys.has(key(part))).length;
  };
  const normalisedMatched = matches(false);
  const strictMatched = matches(true);
  const sameCount = produced.length === reference.parts.length;
  return {
    cuts: predictsCuts(name) ? tally(predicted, printedCuts) : null,
    construction: tally(
      without(starts(produced), given, predicted),
      without(starts(reference.parts), printedCuts),
    ),
    anyLevel: tally(starts(produced), starts(reference.parts)),
    normalisedMatched,
    strictMatched,
    partsReference: reference.parts.length,
    normalisedExact: sameCount && normalisedMatched === reference.parts.length,
    strictExact: sameCount && strictMatched === reference.parts.length,
  };
}

/** Parts as text: `/` before a given cut, `|` before a predicted one. */
function describe(
  parts: readonly Part[],
  positions: readonly Position[],
  given: ReadonlyMap<number, unknown> = new Map(),
  figureStarts: readonly number[] = [],
) {
  return parts
    .map(
      (part) =>
        `${given.has(part.start) ? '/ ' : figureStarts.includes(part.start) ? '| ' : ''}${part.type}:${positions
          .slice(part.start, part.start + part.count)
          .map((position) => String.fromCharCode(position + 100))
          .join('')}`,
    )
    .join(' ');
}

async function write(name: string, content: string, parser?: string) {
  mkdirSync(join(results, 'svg'), { recursive: true });
  writeFileSync(
    join(results, name),
    parser ? await format(content, { parser, singleQuote: true }) : content,
  );
}

const percent = (part: number, whole: number) =>
  whole === 0 ? '–' : `${Math.round((100 * part) / whole)}%`;

it('evaluates the strategies against the corpus', async () => {
  const version = gregorioVersion();
  const committed = join(results, 'gregorio-glyphs.json');
  const gregorio: Record<string, GregorioGlyphs> = version
    ? Object.fromEntries(
        corpus.map((example) => [
          example.id,
          gregorioGlyphs(example.gabc, version),
        ]),
      )
    : JSON.parse(readFileSync(committed, 'utf8'));
  if (version)
    await write('gregorio-glyphs.json', JSON.stringify(gregorio), 'json');

  const totals = new Map<string, Score[]>();
  const perExample: string[] = [];
  const ruleUse = new Map<string, number>();
  const substitutions = new Set<string>();

  for (const example of corpus) {
    const reference = parseReference(example.reference);
    const { positions } = reference;
    assertCovering(reference.parts, positions.length);
    const rows: string[] = [];
    for (const mode of modes)
      for (const [name, strategy] of Object.entries(strategies)) {
        const constraints = constraintsFor(mode, reference);
        const resolved = strategy(positions, constraints);
        assertCovering(resolved.parts, positions.length);
        // Identical pitches and constraints, identical result.
        expect(strategy(positions, constraints)).toEqual(resolved);
        const figureStarts = predictsCuts(name)
          ? (resolved.figureStarts ?? [])
          : [];
        const result = score(
          resolved.parts,
          figureStarts,
          reference,
          mode,
          name,
        );
        const bucket = `${mode}|${name}`;
        totals.set(bucket, [...(totals.get(bucket) ?? []), result]);
        const shapes = (exact: boolean, matched: number) =>
          exact ? 'exact' : `${matched}/${result.partsReference}`;
        rows.push(
          `| ${mode} | ${name} | ${shapes(result.normalisedExact, result.normalisedMatched)} | ${shapes(result.strictExact, result.strictMatched)} | \`${describe(resolved.parts, positions, constraints.cuts, figureStarts)}\` |`,
        );
        if (name === 'S3 grammar' && mode === 'with cuts and forms')
          for (const part of resolved.parts)
            if (part.rule)
              ruleUse.set(part.rule, (ruleUse.get(part.rule) ?? 0) + 1);
      }
    const glyphs = gregorio[example.id];
    perExample.push(
      [
        `### ${example.id}: ${example.title}`,
        '',
        `Pitches (${positions.length} notes): \`${positions
          .map((position) => String.fromCharCode(position + 100))
          .join(' ')}\`; directions \`${directions(positions)}\`.`,
        '',
        `Source: ${example.source}. Reading confidence: ${example.confidence}. ${example.uncertainty}`,
        '',
        `Evidence for: ${example.features.join('; ')}.`,
        '',
        ...(example.modifiers ? [`Signs: ${example.modifiers}`, ''] : []),
        ...(example.alternativeOf
          ? [`Same pitches as part of ${example.alternativeOf}.`, '']
          : []),
        ...(example.review
          ? [`For independent musical review: ${example.review}`, '']
          : []),
        `Reference: \`${example.reference}\``,
        '',
        glyphs
          ? `Gregorio ${glyphs.version} glyphs for \`${example.gabc}\`: ${glyphs.glyphs.map((glyph) => `${glyph.name} (${glyph.count})`).join(', ')}.`
          : '',
        '',
        '| Given | Strategy | Shapes, normalised | Shapes, strict | Parts (`/` given cut, `\\|` predicted cut) |',
        '| --- | --- | --- | --- | --- |',
        ...rows,
        '',
      ].join('\n'),
    );

    const drawn = (
      label: string,
      strategy: Strategy,
      mode: Mode,
    ): RenderRow => {
      const resolved = strategy(positions, constraintsFor(mode, reference));
      return {
        label,
        parts: resolved.parts,
        cuts: mode === 'pitches only' ? new Map() : reference.cuts,
        // Strategy 3 reports no figure boundaries; 1 and 2 are spaced at theirs.
        figureStarts: strategy === grammar ? [] : resolved.figureStarts,
      };
    };
    const { svg, substituted } = renderRows(
      `${example.id} · ${example.title}`,
      positions,
      [
        {
          label: `Reference constituents (from the print): ${example.reference}`,
          parts: reference.parts,
          cuts: reference.cuts,
        },
        drawn(
          'S3 grammar, given cuts and forms',
          grammar,
          'with cuts and forms',
        ),
        drawn('S3 grammar, pitches only', grammar, 'pitches only'),
        drawn('S1 longest-prefix, pitches only', longestPrefix, 'pitches only'),
        drawn(
          'S2 search (contour-boundaries), pitches only',
          strategies['S2 search: contour-boundaries'],
          'pitches only',
        ),
      ],
    );
    for (const item of substituted) substitutions.add(item);
    await write(`svg/${example.id}.svg`, svg);
    // The grammar's drawing alone, for the print comparisons.
    await write(
      `svg/${example.id}-grammar.svg`,
      renderRows('', positions, [
        { ...drawn('', grammar, 'with cuts and forms') },
      ]).svg,
    );
  }

  const sum = (scores: readonly Score[], pick: (score: Score) => number) =>
    scores.reduce((total, item) => total + pick(item), 0);
  const ratio = (matched: number, whole: number) =>
    `${percent(matched, whole)} (${matched}/${whole})`;
  const summary = [
    '| Given | Strategy | Cut recall | Cut precision | Construction-boundary recall | Construction-boundary precision | Shapes, normalised | Shapes, strict | Examples exact, normalised | Examples exact, strict |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...[...totals].map(([bucket, scores]) => {
      const [mode, name] = bucket.split('|');
      const cut = (pick: (tally: Tally) => number) =>
        sum(scores, (item) => (item.cuts ? pick(item.cuts) : 0));
      const givenCuts = cut((item) => item.reference);
      let recall: string;
      let precision: string;
      if (!predictsCuts(name)) {
        recall = mode === 'pitches only' ? 'not predicted' : 'given';
        precision =
          mode === 'pitches only' ? 'not predicted' : 'given, none added';
      } else if (mode === 'pitches only') {
        recall = ratio(
          cut((item) => item.matched),
          givenCuts,
        );
        precision = ratio(
          cut((item) => item.matched),
          cut((item) => item.produced),
        );
      } else {
        // Every printed cut was given; the strategy can only add wrong ones.
        const added = cut((item) => item.produced);
        recall = 'given';
        precision = `given, ${added} added (${percent(givenCuts, givenCuts + added)})`;
      }
      const construction = (pick: (tally: Tally) => number) =>
        sum(scores, (item) => pick(item.construction));
      return `| ${mode} | ${name} | ${recall} | ${precision} | ${ratio(
        construction((item) => item.matched),
        construction((item) => item.reference),
      )} | ${ratio(
        construction((item) => item.matched),
        construction((item) => item.produced),
      )} | ${sum(scores, (item) => item.normalisedMatched)}/${sum(scores, (item) => item.partsReference)} | ${sum(scores, (item) => item.strictMatched)}/${sum(scores, (item) => item.partsReference)} | ${scores.filter((item) => item.normalisedExact).length}/${scores.length} | ${scores.filter((item) => item.strictExact).length}/${scores.length} |`;
    }),
  ];
  const anyLevel = [
    '| Given | Strategy | Printed boundaries of either kind that a part starts at | Part starts that are at a printed boundary of either kind |',
    '| --- | --- | --- | --- |',
    ...[...totals].map(([bucket, scores]) => {
      const [mode, name] = bucket.split('|');
      const pick = (field: keyof Tally) =>
        sum(scores, (item) => item.anyLevel[field]);
      return `| ${mode} | ${name} | ${ratio(pick('matched'), pick('reference'))} | ${ratio(pick('matched'), pick('produced'))} |`;
    }),
  ];
  // The examples added after the first review, against the grammar that
  // review saw and against the grammar revised in the light of them.
  const added = corpus.filter((example) => /^(VA|OP)-/.test(example.id));
  const heldOut = [
    '| Example | Print | Grammar as first reviewed | Revised grammar |',
    '| --- | --- | --- | --- |',
    ...added.map((example) => {
      const reference = parseReference(example.reference);
      const constraints = constraintsFor('with cuts and forms', reference);
      const cell = (strategy: Strategy) => {
        const { parts } = strategy(reference.positions, constraints);
        const result = score(
          parts,
          [],
          reference,
          'with cuts and forms',
          'S3 grammar',
        );
        return `${result.strictExact ? 'exact' : 'differs'}: \`${describe(parts, reference.positions, constraints.cuts)}\``;
      };
      return `| ${example.id} | \`${example.reference}\` | ${cell(grammarAsFirstReviewed)} | ${cell(grammar)} |`;
    }),
  ];
  // CN-5A.3: what each choice about the less certain rules costs or gains.
  const dispositions: [string, Strategy][] = [
    ['Every rule (the revised grammar)', grammar],
    [
      'G11 only when the third note returns to the first',
      grammarWith({
        porrectusTail: 'level',
        ascentThenOne: true,
        clivisPorrectus: true,
      }),
    ],
    [
      'As above, G12 and G13 replaced by the fallback',
      grammarWith({
        porrectusTail: 'level',
        ascentThenOne: false,
        clivisPorrectus: false,
      }),
    ],
    [
      'No G11, G12 or G13',
      grammarWith({
        porrectusTail: 'never',
        ascentThenOne: false,
        clivisPorrectus: false,
      }),
    ],
  ];
  const dispositionRows = [
    '| Rules in force | Shapes, strict | Examples exact, strict | Examples that differ |',
    '| --- | --- | --- | --- |',
    ...dispositions.map(([label, strategy]) => {
      let matched = 0;
      let whole = 0;
      const differing: string[] = [];
      for (const example of corpus) {
        const reference = parseReference(example.reference);
        const result = score(
          strategy(
            reference.positions,
            constraintsFor('with cuts and forms', reference),
          ).parts,
          [],
          reference,
          'with cuts and forms',
          'S3 grammar',
        );
        matched += result.strictMatched;
        whole += result.partsReference;
        if (!result.strictExact) differing.push(example.id);
      }
      return `| ${label} | ${matched}/${whole} | ${corpus.length - differing.length}/${corpus.length} | ${differing.join(', ')} |`;
    }),
  ];
  const references = corpus.map((example) => parseReference(example.reference));
  const count = (pick: (reference: ParsedReference) => number) =>
    references.reduce((total, reference) => total + pick(reference), 0);
  const ofType = (type: PartType) =>
    count(
      (reference) =>
        reference.parts.filter((part) => part.type === type).length,
    );

  await write(
    'evaluation.md',
    [
      '# CN-5A strategy evaluation (generated)',
      '',
      'Generated by `scripts/research/cn-5a/run.research.ts`. Do not edit; rerun the tool. The [report](../README.md) interprets these numbers.',
      '',
      `Corpus: ${corpus.length} examples, ${count((reference) => reference.positions.length)} notes, ${count((reference) => reference.parts.length)} printed constituents, ${count((reference) => reference.cuts.size)} printed neumatic cuts, ${count((reference) => reference.parts.length - 1 - reference.cuts.size)} printed construction boundaries (boundaries between constituents with no cut).`,
      '',
      '## What is measured',
      '',
      '- **Neumatic cuts.** A cut is space between two elements of one syllable. Strategies 1 and 2 predict a cut wherever they start a new figure, because separate figures of one syllable are spaced apart. Strategy 3 predicts no cuts: it draws the notes between two given cuts as one element. Where cuts are given, recall is not a result; the precision column then counts the wrong cuts a strategy added inside the given elements.',
      '- **Construction boundaries.** A boundary between two constituents with no cut between them. Predicted and given cuts are excluded on the strategy side and printed cuts on the print side. A construction boundary a strategy places where the print has a cut counts against its precision.',
      '- **Shapes, normalised.** A printed constituent is reproduced when a part has the same notes and shape, where a virga or quilisma counts as one square head unless forms were given and a liquescent Podatus counts as a Podatus.',
      '- **Shapes, strict.** The same without those allowances.',
      '- An example is exact when every printed constituent is reproduced and no other part exists. Cuts do not enter the shape comparison.',
      '',
      '## Summary',
      '',
      ...summary,
      '',
      '## Any-level boundaries (the metric of the first report)',
      '',
      'The first version of this report (PR #193 at `d0ef900`, kept in [history](history/evaluation-d0ef900.md)) reported these two columns as “part boundaries found” and “boundaries that are in the print”. They compare every part start with every printed boundary, cut or not. They do not measure cut recovery.',
      '',
      ...anyLevel,
      '',
      '## Examples added after the first review (given cuts and forms)',
      '',
      'Rules G12 and G13 were written after reading VA-2 and VA-6, so the revised grammar’s agreement with those two examples is not a test of it. The middle column is the test: the grammar exactly as first reviewed, on examples it had not seen.',
      '',
      ...heldOut,
      '',
      '## Dispositions of the less certain rules (given cuts and forms)',
      '',
      'For the [design proposal](../design.md#2-default-engraving-grammar): the corpus result under each choice about rules G11, G12 and G13. The corpus is small and three of these examples are the ones the rules were written from, so the table shows what each choice changes, not which is right.',
      '',
      ...dispositionRows,
      '',
      '## Rendering limitations and substitutions',
      '',
      `- Printed constituents no strategy can produce: ${ofType('lpes')} liquescent Podatus. With forms withheld, also ${ofType('vi')} virgae and ${ofType('q')} quilismas. These are the difference between the normalised and strict columns.`,
      `- Drawn by substitution: ${substitutions.size ? [...substitutions].join('; ') : 'nothing'}.`,
      '- A given cut is drawn as 12 units (small) or 24 units (large) of space. Neither width is measured from a print.',
      '- A boundary between two figures that strategy 1 or 2 chose is drawn with ChantPad’s gap between separate neumes of one syllable (6 units, ADR 0026) and marked with a blue tick.',
      '- Accidentals, rhythmic signs, ledger lines and custodes are not drawn.',
      '- Junctions other than the given-cut and figure gaps restate production arithmetic outside the figures it was approved for; none has had visual review.',
      '',
      '## Grammar rules used on the corpus (given cuts and forms)',
      '',
      '| Rule | Parts | Statement |',
      '| --- | --- | --- |',
      ...Object.entries(grammarRules).map(
        ([rule, statement]) =>
          `| ${rule} | ${ruleUse.get(rule) ?? 0} | ${statement} |`,
      ),
      '',
      '## Drawing substitutions',
      '',
      ...(substitutions.size
        ? [...substitutions].map((item) => `- ${item}`)
        : ['None.']),
      '',
      '## Per example',
      '',
      ...perExample,
    ].join('\n'),
    'markdown',
  );
});

it('resolves and draws every short contour', async () => {
  // Every sequence of 1 to 7 notes whose adjacent steps are −2…+2.
  const steps = [-2, -1, 0, 1, 2];
  const lines: string[] = [];
  const ruleGroups = new Map<string, number>();
  let groups = 0;
  let extrapolated = 0;
  let currentFigures = 0;
  const drawFailures = new Map<string, string>();
  const sequence: Position[] = [0];
  const visit = (length: number) => {
    groups += 1;
    for (const [name, strategy] of Object.entries(strategies)) {
      const resolved = strategy(sequence, {});
      assertCovering(resolved.parts, sequence.length);
      // Transposition invariance.
      const moved = strategy(
        sequence.map((position) => position + 3),
        {},
      );
      expect(moved, name).toEqual(resolved);
      if (name !== 'S3 grammar') continue;
      const rules = new Set(resolved.parts.map((part) => part.rule ?? ''));
      for (const rule of rules)
        ruleGroups.set(rule, (ruleGroups.get(rule) ?? 0) + 1);
      if (rules.has('G0')) currentFigures += 1;
      if (rules.has('F')) extrapolated += 1;
      try {
        placeParts(resolved.parts, sequence, new Map(), 200);
      } catch (error) {
        drawFailures.set(
          directions(sequence),
          error instanceof Error ? error.message : String(error),
        );
      }
    }
    if (length === 7) return;
    for (const step of steps) {
      sequence.push(sequence[length - 1] + step);
      visit(length + 1);
      sequence.pop();
    }
  };
  visit(1);
  lines.push(
    '# CN-5A enumeration check (generated)',
    '',
    'Generated by `scripts/research/cn-5a/run.research.ts`. Do not edit; rerun the tool.',
    '',
    `Every pitch sequence of 1 to 7 notes with adjacent steps from −2 to +2: ${groups} groups. Each strategy resolved every group to parts that tile it, with the same result after transposition.`,
    '',
    '## Strategy 3 over the enumeration',
    '',
    `- Groups that are a current figure (rule G0): ${currentFigures}.`,
    `- Groups in which some notes had no sourced rule and took the fallback (rule F): ${extrapolated} (${percent(extrapolated, groups)}).`,
    `- Groups the experimental junctions could not draw: ${drawFailures.size}.`,
    '',
    '| Rule | Groups using it | Statement |',
    '| --- | --- | --- |',
    ...Object.entries(grammarRules).map(
      ([rule, statement]) =>
        `| ${rule} | ${ruleGroups.get(rule) ?? 0} | ${statement} |`,
    ),
    '',
    '## Groups that could not be drawn',
    '',
    ...(drawFailures.size
      ? [...drawFailures]
          .slice(0, 40)
          .map(([contour, message]) => `- \`${contour}\`: ${message}`)
      : ['None.']),
    '',
  );
  await write('enumeration.md', lines.join('\n'), 'markdown');
});
