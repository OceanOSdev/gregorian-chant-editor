/**
 * Writes docs/verification/porrectus-refinement/approved-recipes.json: the
 * refined Porrectus recipe (B-eye-3.7, owner-approved) at the ten intervals of
 * the historical record, in its schema, from production geometry. It
 * supersedes the Porrectus entries of
 * docs/verification/climacus-porrectus/specimen-recipes.json, which stay as
 * historical evidence. Equivalence to the reviewed specimen is asserted in
 * specimens.sheets.ts; rerunning this is a design change, not a refresh.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { it } from 'vitest';
import historicalJson from '../../../docs/verification/climacus-porrectus/specimen-recipes.json?raw';
import { staffPosition } from '../../../src/editor/domain/chant-document';
import { buildNeumeBodyGeometry } from '../../../src/editor/layout/neume-geometry';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');

it('writes the refined approved Porrectus record', () => {
  const intervals = (
    JSON.parse(historicalJson) as {
      kind: string;
      intervals: [number, number];
    }[]
  )
    .filter((r) => r.kind === 'Porrectus')
    .map((r) => r.intervals);
  const records = intervals.map(([a, b]) => {
    const g = buildNeumeBodyGeometry(
      'porrectus',
      [0, -a, -a + b].map(staffPosition),
      0,
      0,
    );
    const d = (shape: (typeof g.ink)[number]) =>
      shape.kind === 'path' ? shape.d : '';
    return {
      kind: 'Porrectus',
      intervals: [a, b],
      ink: g.ink.map(d),
      selections: g.notes.map((n) => d(n.head)),
      anchors: g.notes.map((n) => [n.anchorX, n.anchorY]),
      bounds: g.bounds,
      hitBounds: g.notes.map((n) => n.hitBounds),
      lyricAnchorX: g.lyricAnchorX,
      advanceX: g.advanceX,
    };
  });
  writeFileSync(
    join(root, 'docs/verification/porrectus-refinement/approved-recipes.json'),
    `${JSON.stringify(records, null, 2)}\n`,
  );
});
