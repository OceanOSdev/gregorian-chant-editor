/**
 * Porrectus refinement specimens (design review only; see ../README.md and
 * docs/verification/porrectus-refinement/README.md). The production Porrectus
 * recipe is replaced, for this run only, by an experimental variant, so the
 * unchanged production pipeline (`buildNeumeGeometry`: resolution, junctions,
 * ledgers, signs, accidentals) draws every candidate. Writes SVG sheets and
 * metrics to docs/verification/porrectus-refinement/specimens/.
 */
import historicalJson from '../../../docs/verification/climacus-porrectus/specimen-recipes.json?raw';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it, vi } from 'vitest';
import {
  staffPosition,
  type NoteAppearance,
} from '../../../src/editor/domain/chant-document';
import {
  ledgerSpacing,
  ledgerThickness,
} from '../../../src/editor/layout/ledger-lines';
import {
  buildNeumeGeometry,
  type GeometryKind,
} from '../../../src/editor/layout/neume-geometry';
import type {
  InkShape,
  LayoutBounds,
  NeumeGeometry,
} from '../../../src/editor/layout/neumes/shared';
import { verticalObstacles } from '../../../src/editor/layout/engraving/construction-obstacles';
import { resolveGroupEngraving } from '../../../src/editor/layout/engraving/resolve-group-engraving';
import type * as Production from '../../../src/editor/layout/neumes/porrectus';
import {
  buildPorrectusVariant,
  eyeVariants,
  variantNames,
  type VariantName,
} from './candidates';

const state = vi.hoisted(() => ({ variant: 'current' as string }));
vi.mock('../../../src/editor/layout/neumes/porrectus', () => ({
  buildPorrectus: (...args: Parameters<typeof Production.buildPorrectus>) =>
    buildPorrectusVariant(state.variant as VariantName, ...args),
}));

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const out = join(root, 'docs/verification/porrectus-refinement/specimens');

const labels: Record<VariantName, string> = {
  current: 'Current (approved)',
  A: 'A · gentle concave',
  B: 'B · reference sweep',
  C: 'C · weight-normalised',
  'B-eye-3.7': 'B · eye ≈3.7',
};

/** Every variant, including the eye-height alternative of B. */
const allVariants: readonly VariantName[] = [...variantNames, 'B-eye-3.7'];

// ------------------------------------------------------------ path extrema

/** Closed sampled polylines of an absolute path (M L H V C Q Z). */
function pathPoints(d: string): [number, number][] {
  const tokens = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  const xs: number[] = [];
  const ys: number[] = [];
  const add = (x: number, y: number) => {
    xs.push(x);
    ys.push(y);
  };
  void sx;
  void sy;
  const num = () => Number(tokens[i++]);
  let cmd = '';
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i] ?? '')) cmd = tokens[i++] ?? '';
    switch (cmd) {
      case 'M':
        cx = num();
        cy = num();
        sx = cx;
        sy = cy;
        add(cx, cy);
        break;
      case 'L':
        cx = num();
        cy = num();
        add(cx, cy);
        break;
      case 'H':
        cx = num();
        add(cx, cy);
        break;
      case 'V':
        cy = num();
        add(cx, cy);
        break;
      case 'C': {
        const p = [cx, cy, num(), num(), num(), num(), num(), num()];
        for (let k = 1; k <= 200; k++) {
          const t = k / 200;
          const m = 1 - t;
          add(
            m ** 3 * p[0] +
              3 * m * m * t * p[2] +
              3 * m * t * t * p[4] +
              t ** 3 * p[6],
            m ** 3 * p[1] +
              3 * m * m * t * p[3] +
              3 * m * t * t * p[5] +
              t ** 3 * p[7],
          );
        }
        cx = p[6];
        cy = p[7];
        break;
      }
      case 'Q': {
        const p = [cx, cy, num(), num(), num(), num()];
        for (let k = 1; k <= 200; k++) {
          const t = k / 200;
          const m = 1 - t;
          add(
            m * m * p[0] + 2 * m * t * p[2] + t * t * p[4],
            m * m * p[1] + 2 * m * t * p[3] + t * t * p[5],
          );
        }
        cx = p[4];
        cy = p[5];
        break;
      }
      case 'Z':
      case 'z':
        cx = sx;
        cy = sy;
        break;
      default:
        throw new Error(`Unsupported path command ${cmd}`);
    }
  }
  return xs.map((x, k) => [x, ys[k] ?? 0]);
}

/** Exact-enough extrema of an absolute path, by sampling. */
function pathExtent(d: string): LayoutBounds {
  const points = pathPoints(d);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Top and bottom of the outline where it crosses the vertical line at x. */
function crossing(points: readonly [number, number][], x: number) {
  const ys: number[] = [];
  for (let k = 0; k < points.length; k++) {
    const p = points[k];
    const q = points[(k + 1) % points.length];
    if (!p || !q || p[0] === q[0]) continue;
    if ((p[0] - x) * (q[0] - x) <= 0)
      ys.push(p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
  }
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
}

/**
 * Ribbon weight at fractions of its run 1.5…z: vertical thickness and
 * normal thickness (vertical × cos of the centreline's angle).
 */
function ribbonWeight(d: string, z: number, f: number) {
  const points = pathPoints(d);
  const x = 1.5 + (z - 1.5) * f;
  const here = crossing(points, x);
  const before = crossing(points, x - 0.5);
  const after = crossing(points, x + 0.5);
  const slope = (after.top + after.bottom - before.top - before.bottom) / 2 / 1;
  const vertical = here.bottom - here.top;
  return {
    vertical: Number(vertical.toFixed(2)),
    normal: Number((vertical / Math.hypot(1, slope)).toFixed(2)),
  };
}

/**
 * Eye height of an ordinary Porrectus: at the middle of the eye (between the
 * terminal's left edge z and the right return's inner edge W−1.5), the gap
 * between the terminal underside and the ribbon's upper edge below it.
 */
function eyeHeight(g: NeumeGeometry): number {
  const terminal = g.notes[2]?.head;
  const inkShape = g.ink[0];
  if (terminal?.kind !== 'path' || inkShape?.kind !== 'path')
    throw new Error('Expected paths');
  const z = terminal.bounds.x;
  const x = z + (terminal.bounds.width - 1.5) / 2;
  const points = pathPoints(inkShape.d);
  const ys: number[] = [];
  for (let k = 0; k < points.length; k++) {
    const p = points[k];
    const q = points[(k + 1) % points.length];
    if (!p || !q || p[0] === q[0]) continue;
    if ((p[0] - x) * (q[0] - x) <= 0)
      ys.push(p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
  }
  ys.sort((m, n) => m - n);
  // Crown, underside, eye bottom, toe.
  const underside = ys[1];
  const bottom = ys[2];
  if (underside === undefined || bottom === undefined)
    throw new Error('Expected an eye');
  return bottom - underside;
}

function boundsDelta(declared: LayoutBounds, actual: LayoutBounds) {
  return Math.max(
    Math.abs(declared.x - actual.x),
    Math.abs(declared.y - actual.y),
    Math.abs(declared.x + declared.width - actual.x - actual.width),
    Math.abs(declared.y + declared.height - actual.y - actual.height),
  );
}

// --------------------------------------------------------------- drawing

const bottomStaffY = 0;
const staffLines = [0, 1, 2, 3].map((k) => bottomStaffY - k * ledgerSpacing);

function shapeSvg(shape: InkShape, style: string): string {
  if (shape.kind === 'rect') {
    const { x, y, width, height } = shape.bounds;
    return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${shape.radius}" ${style}/>`;
  }
  return `<path d="${shape.d}" ${style}/>`;
}

const rect = (b: LayoutBounds, style: string) =>
  `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" ${style}/>`;

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

interface Specimen {
  readonly label: string;
  readonly kind: GeometryKind | null;
  readonly pitches: readonly number[];
  readonly marks?: readonly NoteAppearance[];
  readonly flat?: boolean;
}

function build(s: Specimen, leftX: number): NeumeGeometry {
  return buildNeumeGeometry(
    s.kind,
    s.pitches.map(staffPosition),
    leftX,
    bottomStaffY,
    s.marks ?? [],
    s.flat
      ? [{ kind: 'flat', staffPosition: s.pitches[0] ?? 0, noteIndex: null }]
      : [],
  );
}

/** The resolved construction's parts, to confirm what each specimen draws. */
function partNames(s: Specimen): string {
  const construction = resolveGroupEngraving({
    ...(s.kind ? { figure: s.kind } : {}),
    positions: s.pitches.map(staffPosition),
    appearance: s.marks ?? s.pitches.map(() => ({})),
  });
  return construction.parts
    .map((part) => (part.type === 'element' ? part.element : part.construction))
    .join(' + ');
}

function neumeSvg(g: NeumeGeometry, ink = '#000'): string {
  const parts: string[] = [];
  for (const run of g.ledgers ?? [])
    for (let k = 0; k < run.count; k++)
      parts.push(
        rect(
          {
            x: run.x1,
            y: run.topY + k * ledgerSpacing - ledgerThickness / 2,
            width: run.x2 - run.x1,
            height: ledgerThickness,
          },
          'fill="#000"',
        ),
      );
  for (const shape of g.ink) parts.push(shapeSvg(shape, `fill="${ink}"`));
  return parts.join('');
}

const noteColours = ['#d62728', '#1f77b4', '#2ca02c', '#9467bd'];

/** Vertical-sign obstacles (the conservative collision partition), pale. */
function obstaclesSvg(s: Specimen, g: NeumeGeometry): string {
  const construction = resolveGroupEngraving({
    ...(s.kind ? { figure: s.kind } : {}),
    positions: s.pitches.map(staffPosition),
    appearance: s.marks ?? s.pitches.map(() => ({})),
  });
  return verticalObstacles(construction, g)
    .map((o) => rect(o, 'fill="#ffe2c4" stroke="none"'))
    .join('');
}

/** Selection contours (solid), hit targets (dashed), anchors, ink bounds. */
function overlaySvg(g: NeumeGeometry): string {
  const parts: string[] = [];
  g.notes.forEach((n, i) => {
    const colour = noteColours[i % noteColours.length];
    parts.push(
      shapeSvg(n.head, `fill="none" stroke="${colour}" stroke-width="0.5"`),
    );
    parts.push(
      rect(
        n.hitBounds,
        `fill="none" stroke="${colour}" stroke-width="0.35" stroke-dasharray="1.5 1.5"`,
      ),
    );
    parts.push(
      `<circle cx="${n.anchorX}" cy="${n.anchorY}" r="1" fill="${colour}"/>`,
    );
  });
  parts.push(
    rect(
      g.bounds,
      'fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="0.6 0.9"',
    ),
  );
  return parts.join('');
}

function staff(x1: number, x2: number, dy: number): string {
  return staffLines
    .map((y) =>
      rect(
        {
          x: x1,
          y: y + dy - ledgerThickness / 2,
          width: x2 - x1,
          height: ledgerThickness,
        },
        'fill="#000"',
      ),
    )
    .join('');
}

const font = 'font-family="system-ui, sans-serif"';

/**
 * Grid sheet: one row per specimen, one column per variant. Each cell,
 * staff included, is drawn at the same uniform scale; row heights fit the
 * tallest variant of their specimen.
 */
function enlargedSheet(
  title: string,
  specimens: readonly Specimen[],
  scale: number,
  overlay: boolean,
  columns: readonly VariantName[] = variantNames,
  note: (s: Specimen) => string = partNames,
): string {
  const cellUnits = 112;
  const labelWidth = 170;
  const head = 30;
  const cellWidth = cellUnits * scale;
  const topLine = -3 * ledgerSpacing;
  const parts: string[] = [];
  let top = head;
  for (const s of specimens) {
    const drawn = columns.map((variant) => {
      state.variant = variant;
      return build(s, 0);
    });
    const minY = Math.min(topLine - 6, ...drawn.map((g) => g.bounds.y)) - 6;
    const maxY =
      Math.max(6, ...drawn.map((g) => g.bounds.y + g.bounds.height)) + 6;
    const rowHeight = Math.max((maxY - minY) * scale, 70);
    parts.push(
      `<text x="6" y="${top + 18}" font-size="12" ${font}>${escape(s.label)}</text>`,
      `<text x="6" y="${top + 34}" font-size="10" fill="#555" ${font}>positions ${escape(s.pitches.join(' '))}</text>`,
      `<text x="6" y="${top + 48}" font-size="9" fill="#555" ${font}>${escape(note(s))}</text>`,
    );
    drawn.forEach((g, col) => {
      const width = g.bounds.x + g.bounds.width;
      const offset = (cellUnits - width) / 2;
      const x0 = labelWidth + col * cellWidth;
      parts.push(
        `<g transform="translate(${x0} ${top}) scale(${scale}) translate(0 ${-minY})">`,
        staff(2, cellUnits - 2, 0),
        `<g transform="translate(${offset} 0)">`,
        overlay ? obstaclesSvg(s, g) : '',
        neumeSvg(g, overlay ? '#555' : '#000'),
        overlay ? overlaySvg(g) : '',
        '</g></g>',
      );
    });
    parts.push(
      `<line x1="0" x2="${labelWidth + columns.length * cellWidth}" y1="${top + rowHeight}" y2="${top + rowHeight}" stroke="#ddd"/>`,
    );
    top += rowHeight;
  }
  const header = columns
    .map(
      (variant, col) =>
        `<text x="${labelWidth + col * cellWidth + cellWidth / 2}" y="20" font-size="14" font-weight="600" text-anchor="middle" ${font}>${labels[variant]}</text>`,
    )
    .join('');
  const width = labelWidth + columns.length * cellWidth;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${top}" viewBox="0 0 ${width} ${top}"><title>${escape(title)}</title><rect width="100%" height="100%" fill="#fff"/>${header}${parts.join('')}</svg>`;
}

/** Normal-size lines: the same melody once per variant, at `scale`. */
function lineSheet(
  title: string,
  line: readonly Specimen[],
  scale: number,
  rows: readonly VariantName[] = variantNames,
): string {
  const rowUnits = 120;
  const labelUnits = 150;
  const parts: string[] = [];
  let widthUnits = 0;
  rows.forEach((variant, row) => {
    state.variant = variant;
    const dy = row * rowUnits + 40 + 3 * ledgerSpacing;
    let x = labelUnits;
    const neumes: string[] = [];
    for (const s of line) {
      const g = build(s, x);
      neumes.push(neumeSvg(g));
      x = g.bounds.x + g.advanceX - 8; // a touch tighter than the bare gap
    }
    widthUnits = Math.max(widthUnits, x);
    parts.push(
      `<text x="6" y="${dy - 26}" font-size="11" ${font}>${labels[variant]}</text>`,
      `<g transform="translate(0 ${dy})">`,
      staff(labelUnits - 16, x, 0),
      neumes.join(''),
      '</g>',
    );
  });
  const heightUnits = rows.length * rowUnits + 20;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthUnits * scale}" height="${heightUnits * scale}" viewBox="0 0 ${widthUnits} ${heightUnits}"><title>${escape(title)}</title><rect width="100%" height="100%" fill="#fff"/>${parts.join('')}</svg>`;
}

// ------------------------------------------------------------- specimens

/** An ordinary Porrectus by its intervals: first, first−a, first−a+b. */
const porrectus = (
  a: number,
  b: number,
  first: number,
  note = '',
): Specimen => ({
  label: `Porrectus (${a},${b})${note ? ` ${note}` : ''}`,
  kind: 'porrectus',
  pitches: [first, first - a, first - a + b],
});

const isolated: readonly Specimen[] = [
  porrectus(1, 1, 5, '· adjacent, 1st = 3rd'),
  porrectus(2, 1, 5, '· reference case'),
  porrectus(1, 2, 4, '· 3rd above 1st'),
  porrectus(2, 2, 5, '· 1st = 3rd'),
  porrectus(3, 1, 5, '· 3rd well below 1st'),
  porrectus(1, 3, 3, '· 3rd well above 1st'),
  porrectus(3, 3, 6, '· 1st = 3rd'),
  porrectus(4, 2, 6),
  porrectus(2, 4, 3),
  porrectus(5, 5, 6, '· wide, extrapolated'),
  porrectus(6, 2, 4, '· wide, ledger below'),
  porrectus(7, 7, 8, '· very wide, ledger above'),
];

const contexts: readonly Specimen[] = [
  {
    label: 'Porrectus flexus, step down',
    kind: 'porrectus-flexus',
    pitches: [5, 3, 4, 3],
  },
  {
    label: 'Porrectus flexus, skip down',
    kind: 'porrectus-flexus',
    pitches: [5, 2, 4, 1],
  },
  {
    label: 'Torculus resupinus (adjacent)',
    kind: 'torculus-resupinus',
    pitches: [2, 3, 2, 3],
  },
  {
    label: 'Torculus resupinus (wide)',
    kind: 'torculus-resupinus',
    pitches: [1, 5, 2, 4],
  },
  {
    label: 'Open group: Clivis, Clivis, rising Porrectus',
    kind: null,
    pitches: [8, 6, 7, 5, 6, 4, 5],
  },
  {
    label: 'Open group: Porrectus, rising Porrectus',
    kind: null,
    pitches: [5, 2, 3, 4, 2, 3],
  },
  {
    label: 'Open group: Porrectus mid-group, then Clivis',
    kind: null,
    pitches: [3, 4, 1, 2, 3, 0],
  },
  {
    label: 'Open group: Porrectus mid-group, then Torculus',
    kind: null,
    pitches: [3, 4, 1, 2, 3, 4, 1],
  },
  {
    label: 'Open group: wide rising Porrectus',
    kind: null,
    pitches: [1, 6, 1, 5, 5],
  },
  {
    label: 'Open group: steep rising Porrectus, short stem',
    kind: null,
    pitches: [3, 4, -2, 2, 2],
  },
];

const signs: readonly Specimen[] = [
  {
    label: 'Mora on 3rd',
    kind: 'porrectus',
    pitches: [5, 3, 4],
    marks: [{}, {}, { mora: 1 }],
  },
  {
    label: 'Mora on 2nd and 3rd',
    kind: 'porrectus',
    pitches: [5, 3, 4],
    marks: [{}, { mora: 1 }, { mora: 1 }],
  },
  {
    label: 'Horizontal episema on 1st, 2nd',
    kind: 'porrectus',
    pitches: [5, 3, 4],
    marks: [{ episema: true }, { episema: true }, {}],
  },
  {
    label: 'Vertical episema on each',
    kind: 'porrectus',
    pitches: [5, 3, 4],
    marks: [
      { verticalEpisema: true },
      { verticalEpisema: true },
      { verticalEpisema: true },
    ],
  },
  {
    label: 'Vertical episema on 2nd, wide',
    kind: 'porrectus',
    pitches: [6, 2, 5],
    marks: [{}, { verticalEpisema: true }, {}],
  },
  {
    label: 'Flat before; ledgers above',
    kind: 'porrectus',
    pitches: [8, 6, 7],
    flat: true,
  },
];

const line: readonly Specimen[] = [
  { label: '', kind: 'punctum', pitches: [3] },
  { label: '', kind: 'clivis', pitches: [5, 4] },
  { label: '', kind: 'porrectus', pitches: [5, 3, 4] },
  { label: '', kind: 'punctum', pitches: [3] },
  { label: '', kind: 'podatus', pitches: [2, 4] },
  { label: '', kind: 'porrectus', pitches: [4, 3, 4] },
  { label: '', kind: 'torculus', pitches: [3, 5, 4] },
  {
    label: '',
    kind: 'porrectus',
    pitches: [6, 3, 5],
    marks: [{}, {}, { mora: 1 }],
  },
  { label: '', kind: 'torculus-resupinus', pitches: [2, 4, 2, 3] },
  { label: '', kind: 'porrectus-flexus', pitches: [5, 3, 4, 3] },
  { label: '', kind: null, pitches: [8, 6, 7, 5, 6, 4, 5] },
  { label: '', kind: null, pitches: [5, 2, 3, 4, 2, 3] },
  { label: '', kind: 'porrectus', pitches: [5, 2, 6] },
  { label: '', kind: 'clivis', pitches: [4, 3] },
  {
    label: '',
    kind: 'porrectus',
    pitches: [4, 2, 4],
    marks: [{ episema: true }, { episema: true }, {}],
  },
  { label: '', kind: 'punctum', pitches: [3], marks: [{ mora: 1 }] },
];

// ----------------------------------------------------------------- tests

// The replica was checked equal (toEqual, 1,024 cases) to master's
// production recipe at 4bf6624 before production changed (commit 5cc1a1f).
// It is now checked against the historical approved record instead.
it('the `current` variant reproduces the historical approved Porrectus record', () => {
  const approved = (
    JSON.parse(historicalJson) as {
      kind: string;
      intervals: [number, number];
      ink: string[];
      selections: string[];
    }[]
  ).filter((r) => r.kind === 'Porrectus');
  expect(approved).toHaveLength(10);
  for (const r of approved) {
    const [a, b] = r.intervals;
    const g = buildPorrectusVariant(
      'current',
      [0, -a, -a + b].map(staffPosition),
      0,
      0,
    );
    const paths = [...g.ink, ...g.notes.map((n) => n.head)].map((shape) =>
      shape.kind === 'path' ? shape.d : '',
    );
    paths.forEach((d, i) =>
      expectClose(d, [...r.ink, ...r.selections][i] ?? '', 1e-10),
    );
  }
});

/** Same commands; every number within `tolerance`. */
function expectClose(actual: string, expected: string, tolerance: number) {
  const tokens = (d: string) =>
    d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const x = tokens(actual);
  const y = tokens(expected);
  expect(x).toHaveLength(y.length);
  x.forEach((token, i) => {
    if (/^[A-Za-z]$/.test(token)) expect(token).toBe(y[i]);
    else
      expect(Math.abs(Number(token) - Number(y[i]))).toBeLessThanOrEqual(
        tolerance,
      );
  });
}

// Preflight 4: production uses exact expressions; the specimen writer rounds
// to three decimals. Every coordinate agrees within half a thousandth, so
// every point of every curve does too (Bézier points are convex
// combinations of their controls).
it('production equals the selected specimen (B-eye-3.7) within rounding', async () => {
  const actual = await vi.importActual<typeof Production>(
    '../../../src/editor/layout/neumes/porrectus',
  );
  let compared = 0;
  for (let a = 1; a <= 8; a++)
    for (let b = 1; b <= 8; b++)
      for (const first of [-3, 0, 4, 9])
        for (const stem of [undefined, 18, 30, 66]) {
          const p = [first, first - a, first - a + b].map(staffPosition);
          const specimen = buildPorrectusVariant('B-eye-3.7', p, 37, 140, stem);
          const production = actual.buildPorrectus(p, 37, 140, stem);
          const paths = (g: NeumeGeometry) =>
            [...g.ink, ...g.notes.map((n) => n.head)].map((shape) =>
              shape.kind === 'path' ? shape.d : '',
            );
          const expected = paths(specimen);
          paths(production).forEach((d, i) =>
            expectClose(d, expected[i] ?? '', 0.0005 + 1e-9),
          );
          const strip = (g: NeumeGeometry) =>
            JSON.stringify(g, (key, value) => (key === 'd' ? '' : value));
          expect(strip(production)).toBe(strip(specimen));
          compared++;
        }
  expect(compared).toBe(1024);
});

it('every variant keeps every non-paint output of the approved recipe', async () => {
  const actual = await vi.importActual<typeof Production>(
    '../../../src/editor/layout/neumes/porrectus',
  );
  const strip = (g: NeumeGeometry) => ({
    bounds: g.bounds,
    advanceX: g.advanceX,
    lyricAnchorX: g.lyricAnchorX,
    ink: g.ink.map((s) => s.bounds),
    notes: g.notes.map((n) => ({
      anchor: [n.anchorX, n.anchorY],
      box: [n.x, n.y, n.width, n.height],
      head: n.head.bounds,
      hit: n.hitBounds,
    })),
  });
  for (const variant of allVariants)
    for (let a = 1; a <= 8; a++)
      for (let b = 1; b <= 8; b++)
        for (const stem of [undefined, 18, 30]) {
          const p = [4, 4 - a, 4 - a + b].map(staffPosition);
          expect(
            strip(buildPorrectusVariant(variant, p, 0, 140, stem)),
          ).toEqual(strip(actual.buildPorrectus(p, 0, 140, stem)));
        }
});

it('writes the specimen sheets and contour metrics', () => {
  mkdirSync(out, { recursive: true });
  // Declared bounds against measured path extrema, per variant.
  const metrics: Record<string, unknown> = {};
  for (const variant of allVariants) {
    let worstInk = 0;
    let worstRegion = 0;
    const rows: unknown[] = [];
    for (let a = 1; a <= 8; a++)
      for (let b = 1; b <= 8; b++)
        for (const stem of [undefined, 18]) {
          const p = [4, 4 - a, 4 - a + b].map(staffPosition);
          const g = buildPorrectusVariant(variant, p, 0, 0, stem);
          const inkShape = g.ink[0];
          if (inkShape?.kind !== 'path') throw new Error('Expected path ink');
          const inkDelta = boundsDelta(inkShape.bounds, pathExtent(inkShape.d));
          const regionDeltas = g.notes.map((n) =>
            n.head.kind === 'path'
              ? boundsDelta(n.head.bounds, pathExtent(n.head.d))
              : 0,
          );
          worstInk = Math.max(worstInk, inkDelta);
          worstRegion = Math.max(worstRegion, ...regionDeltas);
          if (inkDelta > 0.01 || regionDeltas.some((d) => d > 0.01))
            rows.push({ a, b, stem: stem ?? 'own', inkDelta, regionDeltas });
        }
    metrics[variant] = {
      worstInkBoundsDelta: Number(worstInk.toFixed(4)),
      worstRegionBoundsDelta: Number(worstRegion.toFixed(4)),
      casesOverTolerance: rows,
    };
  }
  writeFileSync(
    join(out, 'bounds-metrics.json'),
    `${JSON.stringify(metrics, null, 2)}\n`,
  );

  // Ribbon weight across first intervals (b=2), at 15%, 50% and 85% of the
  // run, plus the shoulder (lower edge at the stem).
  const weights: string[] = [
    'variant\ta\tshoulder\tv15\tn15\tv50\tn50\tv85\tn85',
  ];
  for (const variant of variantNames)
    for (let a = 1; a <= 8; a++) {
      const p = [4, 4 - a, 4 - a + 2].map(staffPosition);
      const g = buildPorrectusVariant(variant, p, 0, 0);
      const first = g.notes[0]?.head;
      const inkShape = g.ink[0];
      if (first?.kind !== 'path' || inkShape?.kind !== 'path')
        throw new Error('Expected paths');
      const z = first.bounds.width;
      const shoulder =
        crossing(pathPoints(first.d), 0.75).bottom - g.notes[0].anchorY;
      const cells = [0.15, 0.5, 0.85].flatMap((f) => {
        const w = ribbonWeight(first.d, z, f);
        return [w.vertical, w.normal];
      });
      weights.push([variant, a, shoulder.toFixed(2), ...cells].join('\t'));
    }
  writeFileSync(join(out, 'ribbon-weights.tsv'), `${weights.join('\n')}\n`);

  // Eye heights (units) of B and its 3.7 alternative across intervals.
  const eyes: string[] = ['variant\ta\tb=1\tb=2\tb=3\tb=4'];
  for (const variant of ['current', ...eyeVariants] as const)
    for (let a = 1; a <= 6; a++)
      eyes.push(
        [
          variant,
          a,
          ...[1, 2, 3, 4].map((b) =>
            eyeHeight(
              buildPorrectusVariant(
                variant,
                [4, 4 - a, 4 - a + b].map(staffPosition),
                0,
                0,
              ),
            ).toFixed(2),
          ),
        ].join('\t'),
      );
  writeFileSync(join(out, 'eye-heights.tsv'), `${eyes.join('\n')}\n`);
  const eyeNote = (s: Specimen) =>
    s.kind === 'porrectus'
      ? eyeVariants
          .map(
            (variant) =>
              `${labels[variant]}: eye ${eyeHeight(
                buildPorrectusVariant(
                  variant,
                  s.pitches.map(staffPosition),
                  0,
                  0,
                ),
              ).toFixed(2)}`,
          )
          .join(' · ')
      : partNames(s);
  const eyeSpecimens: readonly Specimen[] = [
    porrectus(2, 1, 5, '· reference case'),
    porrectus(1, 1, 5),
    porrectus(1, 2, 4),
    porrectus(3, 2, 6),
    porrectus(2, 4, 3),
    porrectus(5, 5, 6),
    contexts[0],
    contexts[2],
    contexts[6],
  ].filter((s): s is Specimen => s !== undefined);

  const sheets: [string, string][] = [
    [
      'eye-height-enlarged.svg',
      enlargedSheet(
        'Candidate B eye ≈3.4 against ≈3.7, enlarged ×8',
        eyeSpecimens,
        8,
        false,
        eyeVariants,
        eyeNote,
      ),
    ],
    [
      'eye-height-normal-line-1x.svg',
      lineSheet('Eye ≈3.4 against ≈3.7, 1 px per unit', line, 1, eyeVariants),
    ],
    [
      'eye-height-normal-line-2x.svg',
      lineSheet('Eye ≈3.4 against ≈3.7, DPR 2', line, 2, eyeVariants),
    ],
    [
      'enlarged-isolated.svg',
      enlargedSheet('Porrectus intervals, enlarged ×4', isolated, 4, false),
    ],
    [
      'enlarged-isolated-overlay.svg',
      enlargedSheet(
        'Porrectus intervals, selection contours and targets ×4',
        isolated,
        4,
        true,
      ),
    ],
    [
      'enlarged-contexts.svg',
      enlargedSheet(
        'Porrectus in compound and open groups ×3',
        contexts,
        3,
        false,
      ),
    ],
    [
      'enlarged-contexts-overlay.svg',
      enlargedSheet(
        'Compound and open groups, contours and targets ×3',
        contexts,
        3,
        true,
      ),
    ],
    [
      'enlarged-signs.svg',
      enlargedSheet(
        'Rhythmic signs, accidentals and ledgers ×3',
        signs,
        3,
        false,
      ),
    ],
    ['normal-line-1x.svg', lineSheet('Normal size, 1 px per unit', line, 1)],
    [
      'normal-line-2x.svg',
      lineSheet('Normal size, 2 px per unit (DPR 2)', line, 2),
    ],
    [
      'grid-normal.svg',
      enlargedSheet(
        'All specimens at ×1.5',
        [...isolated, ...contexts, ...signs],
        1.5,
        false,
      ),
    ],
  ];
  for (const [name, svg] of sheets) writeFileSync(join(out, name), svg);
  state.variant = 'current';
});
