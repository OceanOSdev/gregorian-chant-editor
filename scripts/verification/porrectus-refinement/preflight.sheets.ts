/**
 * Preflight measurements for the selected candidate (B-eye-3.7): where the
 * painted ribbon lies relative to the first nominal anchor (6, 0), compared
 * with the approved recipe. Writes
 * docs/verification/porrectus-refinement/specimens/first-anchor.tsv.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { it } from 'vitest';
import { staffPosition } from '../../../src/editor/domain/chant-document';
import { buildPorrectusVariant, type VariantName } from './candidates';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');

/** Sampled outline points of an absolute M/L/H/V/C/Q/Z path. */
function outline(d: string): [number, number][] {
  const t = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const out: [number, number][] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  let cmd = '';
  const n = () => Number(t[i++]);
  while (i < t.length) {
    if (/^[A-Za-z]$/.test(t[i] ?? '')) cmd = t[i++] ?? '';
    if (cmd === 'M' || cmd === 'L') [x, y] = [n(), n()];
    else if (cmd === 'H') x = n();
    else if (cmd === 'V') y = n();
    else if (cmd === 'C' || cmd === 'Q') {
      const p =
        cmd === 'C'
          ? [x, y, n(), n(), n(), n(), n(), n()]
          : [x, y, n(), n(), n(), n()];
      for (let k = 1; k <= 400; k++) {
        const s = k / 400;
        const m = 1 - s;
        out.push(
          cmd === 'C'
            ? [
                m ** 3 * p[0] +
                  3 * m * m * s * p[2] +
                  3 * m * s * s * p[4] +
                  s ** 3 * p[6],
                m ** 3 * p[1] +
                  3 * m * m * s * p[3] +
                  3 * m * s * s * p[5] +
                  s ** 3 * p[7],
              ]
            : [
                m * m * p[0] + 2 * m * s * p[2] + s * s * p[4],
                m * m * p[1] + 2 * m * s * p[3] + s * s * p[5],
              ],
        );
      }
      [x, y] = cmd === 'C' ? [p[6], p[7]] : [p[4], p[5]];
      continue;
    }
    out.push([x, y]);
  }
  return out;
}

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

it('measures the ribbon against the first nominal anchor', () => {
  const rows = [
    'variant\ta\tb\ttopAt6\tbottomAt6\tinkedCellAt6\tinkedCellAt3\tcellInkFraction',
  ];
  for (const variant of ['current', 'B-eye-3.7'] as VariantName[])
    for (const a of [1, 2, 3, 4, 5, 6, 8])
      for (const b of [1, 2]) {
        const g = buildPorrectusVariant(
          variant,
          [4, 4 - a, 4 - a + b].map(staffPosition),
          0,
          0,
        );
        const shape = g.ink[0];
        if (shape?.kind !== 'path') throw new Error('Expected path');
        const pts = outline(shape.d);
        const y0 = g.notes[0]?.anchorY ?? 0;
        // Vertical ink coverage of the nominal pitch cell (y0±6) at a column.
        const covered = (x: number) => {
          const c = crossing(pts, x);
          return Math.max(
            0,
            Math.min(c.bottom, y0 + 6) - Math.max(c.top, y0 - 6),
          );
        };
        // Fraction of the 12×12 nominal cell (x 0…12) that is inked.
        let area = 0;
        for (let x = 0.05; x < 12; x += 0.1) area += covered(x) * 0.1;
        const at6 = crossing(pts, 6);
        rows.push(
          [
            variant,
            a,
            b,
            (at6.top - y0).toFixed(2),
            (at6.bottom - y0).toFixed(2),
            covered(6).toFixed(2),
            covered(3).toFixed(2),
            (area / 144).toFixed(2),
          ].join('\t'),
        );
      }
  writeFileSync(
    join(
      root,
      'docs/verification/porrectus-refinement/specimens/first-anchor.tsv',
    ),
    `${rows.join('\n')}\n`,
  );
});
