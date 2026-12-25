/**
 * The bundled examples under both recipes: each refined layout must equal the
 * approved layout except for Porrectus path pairs of one recipe call.
 */
import { expect, it } from 'vitest';
import { lyricGraphemes } from '../../../../src/editor/domain/lyric-alignment';
import { layoutChant } from '../../../../src/editor/layout/layout-chant';
import type { MeasureLyricText } from '../../../../src/editor/layout/lyric-text-metrics';
import { decodeDocument } from '../../../../src/editor/persistence/native-document';
import { attributable, attribution, returnOld } from './state';

const sources = import.meta.glob<string>(
  '../../../../src/editor/examples/*.chant.json',
  { query: '?raw', import: 'default', eager: true },
);

const measure: MeasureLyricText = (text) => {
  const count = lyricGraphemes(text).length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

it('refined bundled layouts differ only in Porrectus paths', () => {
  const state = attribution();
  expect(Object.keys(sources)).toHaveLength(11);
  for (const [name, source] of Object.entries(sources)) {
    const document = decodeDocument(source);
    state.mode = 'old';
    const old = JSON.stringify(layoutChant(document, measure));
    state.mode = 'new';
    const next = JSON.stringify(layoutChant(document, measure));
    state.mode = returnOld ? 'old' : 'new';
    state.lines++;
    if (old !== next) state.changed++;
    expect(attributable(JSON.parse(old), JSON.parse(next)), name).toBe(true);
  }
});
