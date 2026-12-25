/**
 * Every bundled example and every committed `.chant.json` fixture under
 * docs/verification (the documents `layout-baseline.mjs` lays out), measured
 * and unmeasured, under both recipes: each refined layout must equal the
 * superseded layout except for Porrectus path pairs of one recipe call.
 */
import { expect, it } from 'vitest';
import { lyricGraphemes } from '../../../../src/editor/domain/lyric-alignment';
import { layoutChant } from '../../../../src/editor/layout/layout-chant';
import type { MeasureLyricText } from '../../../../src/editor/layout/lyric-text-metrics';
import { decodeDocument } from '../../../../src/editor/persistence/native-document';
import { attributable, attribution, returnOld } from './state';

const examples = import.meta.glob<string>(
  '../../../../src/editor/examples/*.chant.json',
  { query: '?raw', import: 'default', eager: true },
);
const fixtures = import.meta.glob<string>(
  '../../../../docs/verification/**/*.chant.json',
  { query: '?raw', import: 'default', eager: true },
);

const measure: MeasureLyricText = (text) => {
  const count = lyricGraphemes(text).length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

function attribute(sources: Record<string, string>) {
  const state = attribution();
  let documents = 0;
  let rejected = 0;
  for (const [name, source] of Object.entries(sources)) {
    let document: ReturnType<typeof decodeDocument>;
    try {
      document = decodeDocument(source);
    } catch {
      rejected++; // Rejected by the reader under either recipe.
      continue;
    }
    documents++;
    for (const measured of [true, false]) {
      const layout = () =>
        JSON.stringify(
          measured ? layoutChant(document, measure) : layoutChant(document),
        );
      state.mode = 'old';
      const old = layout();
      state.mode = 'new';
      const next = layout();
      state.mode = returnOld ? 'old' : 'new';
      state.lines++;
      if (old !== next) state.changed++;
      expect(
        attributable(JSON.parse(old), JSON.parse(next)),
        `${name} ${measured ? 'measured' : 'unmeasured'}`,
      ).toBe(true);
    }
  }
  return { documents, rejected };
}

it('refined bundled layouts differ only in Porrectus paths', () => {
  expect(attribute(examples)).toEqual({ documents: 11, rejected: 0 });
});

it('refined fixture layouts differ only in Porrectus paths', () => {
  const { documents } = attribute(fixtures);
  expect(documents).toBeGreaterThan(100);
});
