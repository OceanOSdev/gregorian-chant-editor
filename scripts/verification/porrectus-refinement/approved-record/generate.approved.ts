/**
 * Writes docs/verification/porrectus-refinement/approved-recipes.json: the
 * refined Porrectus recipe (B-eye-3.7, owner-approved) at the ten intervals of
 * the historical record, in its schema, from production geometry. It
 * supersedes the Porrectus entries of
 * docs/verification/climacus-porrectus/specimen-recipes.json, which stay as
 * historical evidence. Equivalence to the reviewed specimen is asserted in
 * specimens.sheets.ts; rerunning this is a design change, not a refresh.
 *
 * Deliberately separate from the specimen suite: it runs only through its own
 * config and only with APPROVE_PORRECTUS_RECORD=1 (see the README). Output is
 * formatted with the repository's Prettier configuration.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { it } from 'vitest';
import historicalJson from '../../../../docs/verification/climacus-porrectus/specimen-recipes.json?raw';
import { staffPosition } from '../../../../src/editor/domain/chant-document';
import { buildNeumeBodyGeometry } from '../../../../src/editor/layout/neume-geometry';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const target = join(
  root,
  'docs/verification/porrectus-refinement/approved-recipes.json',
);

it('writes the refined approved Porrectus record', async () => {
  if (process.env.APPROVE_PORRECTUS_RECORD !== '1')
    throw new Error(
      'Refusing to rewrite the approved Porrectus record: set APPROVE_PORRECTUS_RECORD=1 to change approved geometry deliberately.',
    );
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
  const options = await resolveConfig(target);
  writeFileSync(
    target,
    await format(JSON.stringify(records, null, 2), {
      ...options,
      filepath: target,
    }),
  );
});
