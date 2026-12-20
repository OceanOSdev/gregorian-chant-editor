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
import { corpus, parseReference } from './corpus';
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
import { grammar, grammarRules } from './strategies/grammar';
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
 * Shapes a strategy cannot produce are compared by their note span and
 * nearest shape: a virga or quilisma counts as a single square head unless
 * forms were supplied, and a liquescent Podatus always counts as a Podatus.
 */
function comparable(type: PartType, mode: Mode): PartType {
  if (type === 'lpes') return 'pes';
  if (mode !== 'with cuts and forms' && (type === 'vi' || type === 'q'))
    return 'pu';
  return type;
}

interface Score {
  readonly boundariesMatched: number;
  readonly boundariesReference: number;
  readonly boundariesProduced: number;
  readonly partsMatched: number;
  readonly partsReference: number;
  readonly exact: boolean;
}

function score(
  produced: readonly Part[],
  reference: readonly Part[],
  mode: Mode,
): Score {
  const starts = (parts: readonly Part[]) =>
    new Set(parts.map((part) => part.start).filter((start) => start > 0));
  const wanted = starts(reference);
  const got = starts(produced);
  const key = (part: Part) =>
    `${part.start}:${part.count}:${comparable(part.type, mode)}`;
  const producedKeys = new Set(produced.map(key));
  const partsMatched = reference.filter((part) =>
    producedKeys.has(key(part)),
  ).length;
  return {
    boundariesMatched: [...got].filter((start) => wanted.has(start)).length,
    boundariesReference: wanted.size,
    boundariesProduced: got.size,
    partsMatched,
    partsReference: reference.length,
    exact:
      partsMatched === reference.length && produced.length === reference.length,
  };
}

function describe(parts: readonly Part[], positions: readonly Position[]) {
  return parts
    .map(
      (part) =>
        `${part.type}:${positions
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
        const result = score(resolved.parts, reference.parts, mode);
        const bucket = `${mode}|${name}`;
        totals.set(bucket, [...(totals.get(bucket) ?? []), result]);
        rows.push(
          `| ${mode} | ${name} | ${result.exact ? 'exact' : `${result.partsMatched}/${result.partsReference} parts`} | \`${describe(resolved.parts, positions)}\` |`,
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
        `Reference: \`${example.reference}\``,
        '',
        glyphs
          ? `Gregorio ${glyphs.version} glyphs for \`${example.gabc}\`: ${glyphs.glyphs.map((glyph) => `${glyph.name} (${glyph.count})`).join(', ')}.`
          : '',
        '',
        '| Given | Strategy | Result | Parts |',
        '| --- | --- | --- | --- |',
        ...rows,
        '',
      ].join('\n'),
    );

    const drawn = (
      label: string,
      strategy: Strategy,
      mode: Mode,
    ): RenderRow => ({
      label,
      parts: strategy(positions, constraintsFor(mode, reference)).parts,
      cuts: mode === 'pitches only' ? new Map() : reference.cuts,
    });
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

  const summary = [
    '| Given | Strategy | Part boundaries found | Boundaries that are in the print | Parts reproduced | Examples exact |',
    '| --- | --- | --- | --- | --- | --- |',
    ...[...totals].map(([bucket, scores]) => {
      const [mode, name] = bucket.split('|');
      const sum = (pick: (score: Score) => number) =>
        scores.reduce((total, item) => total + pick(item), 0);
      return `| ${mode} | ${name} | ${percent(
        sum((item) => item.boundariesMatched),
        sum((item) => item.boundariesReference),
      )} | ${percent(
        sum((item) => item.boundariesMatched),
        sum((item) => item.boundariesProduced),
      )} | ${sum((item) => item.partsMatched)}/${sum((item) => item.partsReference)} | ${scores.filter((item) => item.exact).length}/${scores.length} |`;
    }),
  ];

  await write(
    'evaluation.md',
    [
      '# CN-5A strategy evaluation (generated)',
      '',
      'Generated by `scripts/research/cn-5a/run.research.ts`. Do not edit; rerun the tool. The [report](../README.md) interprets these numbers.',
      '',
      `Corpus: ${corpus.length} examples, ${corpus.reduce((total, example) => total + parseReference(example.reference).positions.length, 0)} notes, ${corpus.reduce((total, example) => total + parseReference(example.reference).parts.length, 0)} printed constituents.`,
      '',
      '“Part boundaries found” is recall against the printed constituent boundaries (cuts included); “boundaries that are in the print” is precision. A part is reproduced when its notes and shape both match. A virga or quilisma counts as one square head unless forms were given; a liquescent Podatus counts as a Podatus.',
      '',
      '## Summary',
      '',
      ...summary,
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
      if ([...rules].some((rule) => rule.endsWith('?'))) extrapolated += 1;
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
    `- Groups that needed an extrapolated rule (a name ending in \`?\`): ${extrapolated} (${percent(extrapolated, groups)}).`,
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
