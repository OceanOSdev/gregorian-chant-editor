// The measurement protocol of CN-5B plan section 5.3, shared by the Node and
// browser runners. Plain JavaScript with no imports, so a page can load it.

/** Ten units per code point: deterministic, and the same in every runner. */
export function measureText(text) {
  const count = [...text].length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
}

/** Plain objects for the oversized groups: one unnamed group of n notes. */
export function oversizedDocument(length) {
  // A deterministic walk with steps of up to three, within the staff region.
  let state = length * 2654435761;
  const random = () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
  const pitches = [3];
  while (pitches.length < length) {
    const step = Math.round(random() * 6) - 3;
    pitches.push(Math.min(12, Math.max(-6, (pitches.at(-1) ?? 3) + step)));
  }
  return {
    accidentals: [],
    clefChanges: [],
    divisions: [],
    lyricLanguage: 'la',
    title: `One group of ${length} notes`,
    clef: { type: 'c', staffLine: 3 },
    syllables: [
      { id: 's0', text: 'A', startsAtNeumeId: 'g0', boundaryBefore: 'word' },
    ],
    neumes: [
      {
        id: 'g0',
        notes: pitches.map((staffPosition, n) => ({
          id: `n${n}`,
          staffPosition,
        })),
      },
    ],
  };
}

/**
 * One series: `warmups` discarded calls, then `repetitions` timed calls of
 * `call` (one `layoutChant` of a prepared document), each from the call to
 * its return.
 */
export function series(call, warmups, repetitions, now) {
  for (let i = 0; i < warmups; i++) call();
  const samples = [];
  for (let i = 0; i < repetitions; i++) {
    const start = now();
    call();
    samples.push(now() - start);
  }
  return samples;
}

/**
 * Alternating series (A, B, A, B, …) of every case on every side that can
 * lay it out. `sides` maps a side name to `{ layoutChant, decodeDocument,
 * examples }`; `cases` are `{ name, source? , document?, sides }`.
 */
export function run({ sides, cases, rounds, warmups, repetitions, now }) {
  const results = [];
  for (const testCase of cases) {
    const prepared = {};
    for (const side of testCase.sides) {
      const api = sides[side];
      const document = testCase.source
        ? api.decodeDocument(testCase.source)
        : testCase.document;
      prepared[side] = () => api.layoutChant(document, measureText);
    }
    const samples = Object.fromEntries(testCase.sides.map((s) => [s, []]));
    for (let round = 0; round < rounds; round++)
      for (const side of testCase.sides)
        samples[side].push(series(prepared[side], warmups, repetitions, now));
    results.push({ name: testCase.name, samples });
  }
  return results;
}

const quantile = (sorted, q) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

/** Median, 95th percentile, minimum, count and between-series spread. */
export function summarize(seriesList) {
  const all = seriesList.flat().sort((a, b) => a - b);
  const medians = seriesList.map((s) =>
    quantile(
      [...s].sort((a, b) => a - b),
      0.5,
    ),
  );
  return {
    median: quantile(all, 0.5),
    p95: quantile(all, 0.95),
    min: all[0],
    n: all.length,
    series: seriesList.length,
    seriesSpread: Math.max(...medians) - Math.min(...medians),
  };
}
