/**
 * CN-5B-2 junction contact sheets, drawn with production geometry
 * (`resolveGroupEngraving`, `buildConstructionBody`, `addLedgerLines`,
 * `verticalObstacles`). See ../README.md. Writes
 * docs/verification/compositional-neume-architecture/cn-5b-2-junction-sheets/.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';
import { it } from 'vitest';
import { corpus } from '../../research/cn-5a/corpus';
import {
  staffPosition,
  type StaffPosition,
} from '../../../src/editor/domain/chant-document';
import {
  addLedgerLines,
  ledgerSpacing,
  ledgerThickness,
} from '../../../src/editor/layout/ledger-lines';
import {
  getInkBounds,
  type InkShape,
  type NeumeGeometry,
} from '../../../src/editor/layout/neumes/shared';
import { buildConstructionBody } from '../../../src/editor/layout/engraving/build-construction-body';
import { verticalObstacles } from '../../../src/editor/layout/engraving/construction-obstacles';
import type {
  OpenEngravingConstruction,
  OpenEngravingPart,
} from '../../../src/editor/layout/engraving/open-engraving-construction';
import { resolveGroupEngraving } from '../../../src/editor/layout/engraving/resolve-group-engraving';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = join(
  root,
  'docs/verification/compositional-neume-architecture/cn-5b-2-junction-sheets',
);

const letters = 'abcdefghijklm';
/** GABC letter for a staff position (`d` is the bottom line, position 0). */
const letter = (p: number) => letters[p + 3] ?? `(${p})`;
const position = (l: string) => letters.indexOf(l) - 3;

const name = (part: OpenEngravingPart) =>
  part.type === 'element' ? part.element : part.construction;

function resolve(pitches: readonly number[]): OpenEngravingConstruction {
  return resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() => ({})),
  });
}

function combinationsOf(
  construction: OpenEngravingConstruction,
  pitches: readonly number[],
): { key: string; junction: string }[] {
  return construction.parts.flatMap((part, index) => {
    const previous = construction.parts[index - 1];
    if (!previous || !part.junction) return [];
    const last = pitches[previous.notes.start + previous.notes.count - 1] ?? 0;
    const first = pitches[part.notes.start] ?? 0;
    const relation = first > last ? 'above' : first < last ? 'below' : 'on';
    return [
      {
        key: `${name(previous)} → ${name(part)}, ${relation}`,
        junction: part.junction,
      },
    ];
  });
}

function* sequences(length: number): Generator<number[]> {
  if (length === 1) return yield [4];
  for (const head of sequences(length - 1))
    for (const step of [-2, -1, 0, 1, 2])
      yield [...head, (head.at(-1) ?? 0) + step];
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function shapeSvg(shape: InkShape, style: string): string {
  return shape.kind === 'rect'
    ? `<rect x="${shape.bounds.x}" y="${shape.bounds.y}" width="${shape.bounds.width}" height="${shape.bounds.height}" ${style}/>`
    : `<path d="${shape.d}" ${style}/>`;
}

interface Cell {
  readonly label: string;
  readonly pitches: readonly number[];
  readonly construction: OpenEngravingConstruction;
}

const bottomStaffY = 120;

/** One drawing: staff, ledgers and ink; with `overlay`, targets and obstacles. */
function drawCell(cell: Cell, leftX: number, overlay: boolean) {
  const positions: StaffPosition[] = cell.pitches.map(staffPosition);
  const body = buildConstructionBody(
    cell.construction,
    positions,
    leftX,
    bottomStaffY,
  );
  const staffed: NeumeGeometry = addLedgerLines(body, positions, bottomStaffY);
  const parts: string[] = [];
  for (const run of staffed.ledgers ?? [])
    for (let k = 0; k < run.count; k++) {
      const ly = run.topY + k * ledgerSpacing;
      parts.push(
        `<rect x="${run.x1}" y="${ly - ledgerThickness / 2}" width="${run.x2 - run.x1}" height="${ledgerThickness}" fill="#444"/>`,
      );
    }
  for (const shape of body.ink) parts.push(shapeSvg(shape, 'fill="#000"'));
  if (overlay) {
    for (const note of body.notes)
      parts.push(
        note.hitShape
          ? shapeSvg(
              note.hitShape,
              'fill="none" stroke="#1f77b4" stroke-width="0.6"',
            )
          : `<rect x="${note.hitBounds.x}" y="${note.hitBounds.y}" width="${note.hitBounds.width}" height="${note.hitBounds.height}" fill="none" stroke="#1f77b4" stroke-width="0.6"/>`,
      );
    const obstacles = verticalObstacles(cell.construction, {
      ...body,
      bounds: getInkBounds(body.ink),
    });
    for (const o of obstacles.slice(body.notes.length))
      parts.push(
        `<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" fill="#d62728"/>`,
      );
  }
  return {
    svg: parts.join(''),
    width: staffed.bounds.x + staffed.bounds.width - leftX,
  };
}

/**
 * A sheet: each cell drawn twice, plain and with targets (blue) and
 * vertical-episema obstacle shafts (red), under its label.
 */
function sheet(title: string, cells: readonly Cell[]): string {
  const rows: string[] = [];
  let y = 40;
  let maxWidth = 600;
  for (const cell of cells) {
    const plain = drawCell(cell, 20, false);
    const marked = drawCell(cell, 60 + plain.width, true);
    const width = 100 + plain.width + marked.width;
    maxWidth = Math.max(maxWidth, width);
    const staff = [0, 2, 4, 6]
      .map((p) => {
        const ly = bottomStaffY - p * 12;
        return `<rect x="0" y="${ly - 0.5}" width="${width}" height="1" fill="#999"/>`;
      })
      .join('');
    rows.push(
      `<g transform="translate(0 ${y})"><text x="4" y="12" font-family="sans-serif" font-size="11">${escape(cell.label)}</text><g transform="translate(0 30)">${staff}${plain.svg}${marked.svg}</g></g>`,
    );
    y += 220;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${maxWidth}" height="${y}" viewBox="0 0 ${maxWidth} ${y}"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="20" font-family="sans-serif" font-size="14" font-weight="bold">${escape(title)}</text>${rows.join('')}</svg>\n`;
}

it('writes the junction contact sheets and the corpus drawings', async () => {
  mkdirSync(join(out, 'corpus'), { recursive: true });
  // The first (shortest) group of each combination, in enumeration order.
  const first = new Map<
    string,
    { key: string; junction: string; cell: Cell }
  >();
  for (let length = 2; length <= 7; length++)
    for (const pitches of sequences(length)) {
      const construction = resolve(pitches);
      if (construction.profile !== 'unnamed-group') continue;
      for (const { key, junction } of combinationsOf(construction, pitches))
        if (!first.has(`${key} ${junction}`))
          first.set(`${key} ${junction}`, {
            key,
            junction,
            cell: {
              label: `${key} — ${junction} — ${pitches.map(letter).join('')}`,
              pitches,
              construction,
            },
          });
    }

  // Corpus: each element of each example as one group, first release.
  const inCorpus = new Map<string, string[]>();
  const corpusIndex: string[] = [];
  for (const example of corpus) {
    const elements = example.reference
      .split(/\s*\/+\s*/)
      .map((element) =>
        element
          .split(/\s+/)
          .flatMap((token) => [...(token.split(':')[1] ?? '')].map(position)),
      )
      .filter((pitches) => pitches.length > 0);
    const cells = elements.map((pitches, index) => {
      const construction = resolve(pitches);
      for (const { key, junction } of combinationsOf(construction, pitches)) {
        const list = inCorpus.get(`${key} ${junction}`) ?? [];
        if (!list.includes(example.id)) list.push(example.id);
        inCorpus.set(`${key} ${junction}`, list);
      }
      return {
        label: `${example.id} element ${index + 1}: ${pitches.map(letter).join('')} — ${construction.profile}: ${construction.parts.map((p) => `${name(p)}${p.junction ? `<${p.junction}>` : ''}`).join(' ')}`,
        pitches,
        construction,
      };
    });
    writeFileSync(
      join(out, 'corpus', `${example.id}.svg`),
      sheet(
        `${example.id}: production geometry, first release (print reference: ${example.reference})`,
        cells,
      ),
    );
    corpusIndex.push(
      `| ${example.id} | \`${example.reference}\` | [svg](corpus/${example.id}.svg) |`,
    );
  }

  const junctions = [
    'diamond-tail',
    'after-diamonds',
    'unison-gap',
    'rising-porrectus',
    'adjacent-column',
  ];
  const index: string[] = [];
  for (const junction of junctions) {
    const cells = [...first.entries()]
      .filter(([, value]) => value.junction === junction)
      .sort(([a], [b]) => a.localeCompare(b));
    writeFileSync(
      join(out, `${junction}.svg`),
      sheet(
        `${junction}: ${cells.length} combinations (production geometry)`,
        cells.map(([, v]) => v.cell),
      ),
    );
    for (const [key, value] of cells)
      index.push(
        `| ${value.key} | ${junction} | \`${value.cell.pitches.map(letter).join('')}\` | ${(inCorpus.get(key) ?? []).join(', ') || '–'} |`,
      );
  }
  // The clear gap, reached only by an injected combination.
  const injected: OpenEngravingConstruction = {
    profile: 'unnamed-group',
    lyricAnchor: 'first-part',
    parts: [
      { notes: { start: 0, count: 2 }, type: 'element', element: 'podatus' },
      {
        notes: { start: 2, count: 2 },
        junction: 'clear-gap',
        type: 'element',
        element: 'clivis',
      },
      {
        notes: { start: 4, count: 1 },
        junction: 'clear-gap',
        type: 'element',
        element: 'punctum',
      },
    ],
  };
  writeFileSync(
    join(out, 'clear-gap.svg'),
    sheet('clear-gap: injected only (no valid group selects it)', [
      {
        label:
          'podatus → clivis, below; clivis → punctum, below — injected — fhdb(-2)',
        pitches: [3, 5, 2, 0, -2],
        construction: injected,
      },
    ]),
  );
  writeFileSync(
    join(out, 'index.generated.md'),
    await format(
      [
        `${first.size} combinations.`,
        '',
        '| Combination | Junction | First group | Corpus elements whose first-release construction has it |',
        '| --- | --- | --- | --- |',
        ...index,
        '',
        '| Corpus example | Print reference | Production drawing |',
        '| --- | --- | --- |',
        ...corpusIndex,
        '',
      ].join('\n'),
      { parser: 'markdown' },
    ),
  );
  if (first.size !== 74) throw new Error(`${first.size} combinations`);
});
