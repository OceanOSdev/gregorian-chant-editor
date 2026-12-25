/**
 * Candidate outlines over porrectus_ideal_2.webp, registered at the
 * reference's measured scale (1.9447 px per unit; first-pitch origin at
 * 24.62, 34.26 px), all at (a,b)=(2,1). Writes
 * docs/verification/porrectus-refinement/specimens/reference-overlay.svg.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { it } from 'vitest';
import { staffPosition } from '../../../src/editor/domain/chant-document';
import { buildPorrectusVariant, type VariantName } from './candidates';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const dir = join(root, 'docs/verification/porrectus-refinement');

const colours: [VariantName, string][] = [
  ['current', '#d62728'],
  ['B', '#1f77b4'],
  ['C', '#2ca02c'],
];

it('writes the reference overlay', () => {
  const png = execFileSync('convert', [
    join(dir, 'porrectus_ideal_2.webp'),
    '-strip',
    'png:-',
  ]);
  const href = `data:image/png;base64,${png.toString('base64')}`;
  const scale = 1.9447;
  const zoom = 6;
  const positions = [5, 3, 4].map(staffPosition);
  const outlines = colours.map(([variant, colour]) => {
    const g = buildPorrectusVariant(variant, positions, 0, 60);
    const shape = g.ink[0];
    if (shape?.kind !== 'path') throw new Error('Expected path');
    // Local origin is the first pitch at (0, 0); the builder put it at y=0.
    return `<path d="${shape.d}" fill="none" stroke="${colour}" stroke-width="${0.9 / scale}" transform="translate(${24.62} ${34.26}) scale(${scale}) translate(0 ${-(60 - 5 * 12)})"/>`;
  });
  const legend = colours
    .map(
      ([variant, colour], i) =>
        `<text x="${4}" y="${126 + i * 6}" font-size="5" fill="${colour}" font-family="system-ui, sans-serif">${variant === 'current' ? 'current (approved)' : variant}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${134 * zoom}" height="${146 * zoom}" viewBox="0 0 134 146"><rect width="100%" height="100%" fill="#fff"/><image href="${href}" width="134" height="120" image-rendering="pixelated" opacity="0.55"/>${outlines.join('')}${legend}</svg>`;
  writeFileSync(join(dir, 'specimens/reference-overlay.svg'), svg);
});
