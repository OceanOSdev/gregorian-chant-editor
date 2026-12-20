// Search the GregoBase open-data export for passages that could test a
// CN-5A grammar rule. Usage:
//
//   node scripts/research/cn-5a/mine-gregobase.mjs <gregobase.json.gz>
//     writes the Markdown report committed as
//     docs/research/cn-5a/results/gregobase-mining.md to standard output;
//   ... <gregobase.json.gz> --list <pattern letter> [--source <id>]
//     lists the matching elements (chant id, incipit, source pages, GABC).
//
// The export is https://gregobase.net/downloads/gregobase.json.gz (CC0).
// GABC is a transcription, not a print: a hit is a candidate to check on
// the printed page, never evidence by itself. Where every note of a hit is
// a plain square, the GABC says nothing about how the print draws it.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { list: { type: 'string' }, source: { type: 'string' } },
});
if (positionals.length !== 1) {
  console.error(
    'Usage: node scripts/research/cn-5a/mine-gregobase.mjs <gregobase.json.gz> [--list <pattern>] [--source <id>]',
  );
  process.exit(2);
}
const data = JSON.parse(gunzipSync(readFileSync(positionals[0])).toString());

/** One element (the notes between two neumatic cuts) as note records. */
function parseElement(text) {
  const notes = [];
  let accidentalInside = false;
  for (const match of text.matchAll(/([a-mA-M])([^a-mA-M]*)/g)) {
    const letter = match[1];
    const marks = match[2];
    if (/^[xy#]/.test(marks)) {
      if (notes.length > 0) accidentalInside = true;
      continue;
    }
    notes.push({
      position: letter.toLowerCase().charCodeAt(0) - 100,
      diamond: letter !== letter.toLowerCase(),
      marks,
    });
  }
  return { notes, accidentalInside, text };
}

/** The elements of one syllable's music. */
function parseSyllable(music) {
  const cleaned = music
    .replace(/\[[^\]]*\]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[cf]b?[1-5]/g, ' ')
    .replace(/z0|[`,;:]+\d?/g, ' ');
  return cleaned
    .split(/\/+\d?|\s+/)
    .filter((element) => /[a-mA-M]/.test(element))
    .map(parseElement);
}

const squares = (notes) => notes.every((note) => !note.diamond);
const step = (notes, index) =>
  Math.sign(notes[index + 1].position - notes[index].position);

/** Each pattern: does this element contain it? */
const patterns = {
  'A ascending element of six or more notes': ({ notes }) =>
    notes.length >= 6 &&
    squares(notes) &&
    notes.every((_, index) => index === 0 || step(notes, index - 1) > 0),
  'B four or more ascending notes, then one descending note (G12)': ({
    notes,
  }) => {
    for (let start = 0; start + 4 < notes.length; start++) {
      if (start > 0 && step(notes, start - 1) > 0) continue;
      let apex = start;
      while (apex + 1 < notes.length && step(notes, apex) > 0) apex++;
      if (apex - start < 3 || apex + 1 >= notes.length) continue;
      if (step(notes, apex) >= 0 || notes[apex + 1].diamond) continue;
      if (apex + 2 < notes.length && step(notes, apex + 1) < 0) continue;
      if (squares(notes.slice(start, apex + 2))) return true;
    }
    return false;
  },
  'C Porrectus followed by two or more descending diamonds (G11)': ({
    notes,
  }) => {
    for (let index = 0; index + 4 < notes.length; index++)
      if (
        squares(notes.slice(index, index + 3)) &&
        step(notes, index) < 0 &&
        step(notes, index + 1) > 0 &&
        notes[index + 3].diamond &&
        notes[index + 4].diamond &&
        step(notes, index + 2) < 0 &&
        step(notes, index + 3) < 0 &&
        (index === 0 || step(notes, index - 1) <= 0)
      )
        return true;
    return false;
  },
  'D down-up-down inside a longer element (G13)': ({ notes }) => {
    if (notes.length < 5) return false;
    for (let index = 0; index + 3 < notes.length; index++)
      if (
        squares(notes.slice(index, index + 4)) &&
        step(notes, index) < 0 &&
        step(notes, index + 1) > 0 &&
        step(notes, index + 2) < 0 &&
        (index === 0 || step(notes, index - 1) <= 0) &&
        (index + 4 >= notes.length || step(notes, index + 3) >= 0)
      )
        return true;
    return false;
  },
  'E three or five ascending notes, then two or more diamonds (G10)': ({
    notes,
  }) => {
    for (let start = 0; start + 4 < notes.length; start++) {
      if (start > 0 && step(notes, start - 1) > 0) continue;
      let apex = start;
      while (
        apex + 1 < notes.length &&
        step(notes, apex) > 0 &&
        !notes[apex + 1].diamond
      )
        apex++;
      const ascending = apex - start + 1;
      if (ascending < 3 || ascending % 2 === 0) continue;
      if (
        apex + 2 < notes.length &&
        notes[apex + 1].diamond &&
        notes[apex + 2].diamond &&
        step(notes, apex) < 0 &&
        step(notes, apex + 1) < 0 &&
        squares(notes.slice(start, apex + 1))
      )
        return true;
    }
    return false;
  },
  'F accidental after the first note of an element': (element) =>
    element.accidentalInside,
  'G mora, episema or ictus on an interior note of an element of four or more notes':
    ({ notes }) =>
      notes.length >= 4 &&
      notes.slice(0, -1).some((note) => /[._']/.test(note.marks)),
};

/** The four books compared: GregoBase source id and a short name. */
const books = [
  [null, 'All sources'],
  [1, 'Graduale Romanum, Vatican 1908'],
  [3, 'Liber Usualis, Solesmes 1961'],
  [14, 'Graduale O.P., Dominican 1950'],
  [11, 'Antiphonarium O.P., Dominican 1933'],
];

/**
 * The shapes an element's GABC encodes: `s` square, `d` diamond, with `v`
 * (stem), `w` (quilisma), `o` (oriscus) and `~` (liquescent) kept, and `!`
 * where the transcriber separated two shapes. Rhythmic signs are dropped.
 */
function signature(text) {
  return text
    .replace(/[a-m]/g, 's')
    .replace(/[A-M]/g, 'd')
    .replace(/[^sdvwo~!]/g, '');
}

/**
 * Down, up, then two or more diamonds, from the start of an element: is the
 * turn encoded as a Porrectus with diamonds or, with a stem on the third
 * note, as a Clivis and a Climacus? Split by where the third note lies
 * relative to the first.
 */
function turnThenDiamonds(text) {
  const match = /^([a-m])([a-m])([a-m])(v?)[A-M]{2,}/.exec(text);
  if (!match) return null;
  const [first, second, third] = [1, 2, 3].map((group) =>
    match[group].charCodeAt(0),
  );
  if (second >= first || third <= second) return null;
  const where =
    third === first ? 'level with' : third > first ? 'above' : 'below';
  return `${where}|${match[4] ? 'clivis' : 'porrectus'}`;
}

/** Exactly four ascending squares and one lower: how is it encoded? */
function fourUpOneDown(text) {
  if (!/^[a-m!]+$/.test(text)) return null;
  const notes = [...text.replaceAll('!', '')].map((letter) =>
    letter.charCodeAt(0),
  );
  if (notes.length !== 5 || notes[4] >= notes[3]) return null;
  for (let index = 0; index < 3; index++)
    if (notes[index] >= notes[index + 1]) return null;
  return signature(text);
}

function analyse(sourceId, list) {
  const stats = {
    elements: 0,
    longest: 0,
    overFive: 0,
    counts: new Map(),
    signatures: new Map(),
    turns: new Map(),
    fourUp: new Map(),
    hits: [],
  };
  const add = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  for (const chant of data.chants) {
    if (sourceId && !chant.sources.some((source) => source.id === sourceId))
      continue;
    const gabc =
      chant.gabc?.elements
        ?.filter((part) => part.type === 'gabc')
        .map((part) => part.content)
        .join('\n') ?? '';
    for (const syllable of gabc.matchAll(/\(([^)]*)\)/g))
      for (const element of parseSyllable(syllable[1])) {
        const size = element.notes.length;
        stats.elements += 1;
        stats.longest = Math.max(stats.longest, size);
        if (size > 5) stats.overFive += 1;
        const turn = turnThenDiamonds(element.text);
        if (turn) add(stats.turns, turn);
        const fourUp = fourUpOneDown(element.text);
        if (fourUp) add(stats.fourUp, fourUp);
        for (const [name, test] of Object.entries(patterns)) {
          if (!test(element)) continue;
          add(stats.counts, name);
          if (size <= 7) {
            const tally = stats.signatures.get(name) ?? new Map();
            add(tally, signature(element.text));
            stats.signatures.set(name, tally);
          }
          if (list && name.startsWith(list))
            stats.hits.push(
              `${chant.id}\t${chant.incipit}\t${chant.sources
                .map((source) => `${source.id}:p.${source.page}`)
                .join(',')}\t${element.text}`,
            );
        }
      }
  }
  return stats;
}

if (options.list) {
  const { hits } = analyse(
    options.source ? Number(options.source) : null,
    options.list,
  );
  console.log(hits.join('\n'));
} else {
  const results = books.map(([id]) => analyse(id, null));
  const row = (cells) => `| ${cells.join(' | ')} |`;
  const table = (header, rows) =>
    [row(header), row(header.map(() => '---')), ...rows.map(row)].join('\n');
  const names = books.map(([, name]) => name);
  const top = (map, limit) =>
    [...(map ?? [])]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, limit)
      .map(([key, count]) => `\`${key}\` ${count}`)
      .join(', ') || '–';
  const turnRows = ['level with', 'above', 'below'].map((where) => [
    `Third note ${where} the first`,
    ...results.map(
      (stats) =>
        `${stats.turns.get(`${where}|porrectus`) ?? 0} / ${stats.turns.get(`${where}|clivis`) ?? 0}`,
    ),
  ]);
  console.log(
    [
      '# GregoBase pattern counts (generated)',
      '',
      'Generated by `scripts/research/cn-5a/mine-gregobase.mjs` from the GregoBase open-data export. Do not edit; rerun the tool. The [corpus notes](../corpus.md#corpus-extension) say how these counts may and may not be used.',
      '',
      `Export generated ${data.generated}; ${data.chants.length} chants.`,
      '',
      'These are counts of **transcriptions**, not of prints. An “element” is the GABC between two spaces or `/` signs of one syllable. A count says how often transcribers encoded a pattern, in books whose transcriptions were not checked here except for the corpus examples.',
      '',
      '## Elements',
      '',
      table(
        ['', ...names],
        [
          ['Elements', ...results.map((stats) => stats.elements)],
          ['Longer than five notes', ...results.map((stats) => stats.overFive)],
          ['Longest (notes)', ...results.map((stats) => stats.longest)],
        ],
      ),
      '',
      '## Elements containing each pattern',
      '',
      table(
        ['Pattern', ...names],
        Object.keys(patterns).map((name) => [
          name,
          ...results.map((stats) => stats.counts.get(name) ?? 0),
        ]),
      ),
      '',
      '## How the patterns are encoded',
      '',
      'The commonest encodings among matching elements of at most seven notes: `s` a square note, `d` a diamond, `v` a stem, `w` a quilisma, `~` a liquescent, `!` a separation between two shapes written by the transcriber.',
      '',
      table(
        ['Pattern', ...names.slice(1)],
        Object.keys(patterns)
          .filter((name) => /^[A-E]/.test(name))
          .map((name) => [
            name,
            ...results
              .slice(1)
              .map((stats) => top(stats.signatures.get(name), 4)),
          ]),
      ),
      '',
      '## Down, up, then two or more diamonds',
      '',
      'Elements that begin down, up and continue with at least two diamonds. Each cell is “Porrectus and diamonds / Clivis and stemmed Climacus” (the second when the third note carries a stem in the GABC).',
      '',
      table(['', ...names], turnRows),
      '',
      '## Exactly four ascending notes and one lower',
      '',
      table(
        ['', ...names],
        [['Encodings', ...results.map((stats) => top(stats.fourUp, 3))]],
      ),
      '',
    ].join('\n'),
  );
}
