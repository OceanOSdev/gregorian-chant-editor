/**
 * Lays out every bundled example under the approved recipe and under each
 * candidate, and compares the complete layouts with only path `d` strings
 * removed: positions, bounds, anchors, targets, spacing, wrapping, signs,
 * ledgers and lyrics must be identical. Writes nothing.
 */
import { expect, it, vi } from 'vitest';
import { lyricGraphemes } from '../../../src/editor/domain/lyric-alignment';
import { layoutChant } from '../../../src/editor/layout/layout-chant';
import type { MeasureLyricText } from '../../../src/editor/layout/lyric-text-metrics';
import { decodeDocument } from '../../../src/editor/persistence/native-document';
import type * as Production from '../../../src/editor/layout/neumes/porrectus';
import { buildPorrectusVariant, type VariantName } from './candidates';

const state = vi.hoisted(() => ({ variant: 'current' as string }));
vi.mock('../../../src/editor/layout/neumes/porrectus', () => ({
  buildPorrectus: (...args: Parameters<typeof Production.buildPorrectus>) =>
    buildPorrectusVariant(state.variant as VariantName, ...args),
}));

const sources = import.meta.glob<string>(
  '../../../src/editor/examples/*.chant.json',
  { query: '?raw', import: 'default', eager: true },
);

const measure: MeasureLyricText = (text) => {
  const count = lyricGraphemes(text).length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

const withoutPaths = (layout: unknown) =>
  JSON.parse(
    JSON.stringify(layout, (key, value) => (key === 'd' ? '·' : value)),
  );

it.each(['A', 'B', 'C', 'B-eye-3.7'] as const)(
  'candidate %s changes only path strings in every bundled example',
  (variant) => {
    let changedPaths = 0;
    for (const [name, source] of Object.entries(sources)) {
      const document = decodeDocument(source);
      state.variant = 'current';
      const approved = layoutChant(document, measure);
      state.variant = variant;
      const candidate = layoutChant(document, measure);
      expect(withoutPaths(candidate), name).toEqual(withoutPaths(approved));
      if (JSON.stringify(candidate) !== JSON.stringify(approved))
        changedPaths++;
    }
    state.variant = 'current';
    console.log(
      `${variant}: ${changedPaths} of ${Object.keys(sources).length} examples repainted`,
    );
  },
);
