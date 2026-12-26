// Count authored note forms in the GregoBase open-data export. Usage:
//
//   node scripts/research/cn-6a/mine-forms.mjs <gregobase.json.gz>
//     writes the Markdown report to standard output;
//   ... <gregobase.json.gz> --list <text> [--source <id>]
//     lists the elements counted under a row whose name contains <text>.
//
// GABC is a transcription, not a print: a count says what transcribers
// encoded. An "element" is the GABC between two spaces or "/" signs.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseArgs } from 'node:util';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: { list: { type: 'string' }, source: { type: 'string' } },
});
if (positionals.length !== 1) {
  console.error('Usage: mine-forms.mjs <gregobase.json.gz> [--list <text>]');
  process.exit(2);
}
const data = JSON.parse(gunzipSync(readFileSync(positionals[0])).toString());

/** The elements of one syllable. Neume codes after "|" are not music. */
function elements(syllable) {
  const music = syllable
    .split('|')[0]
    .replace(/\[[^\]]*\]|<[^>]*>|\{[^}]*\}/g, '')
    .replace(/[cf]b?[1-5]/g, ' ')
    .replace(/z0|[`,;:]+\d?/g, ' ');
  return music.split(/\/+\d?|\s+/).flatMap((text) => {
    const notes = [];
    let separated = false;
    let accidentalInside = false;
    const token = /(!)|[a-mA-M][xy#]|([a-mA-M])([^a-mA-M!]*)/g;
    for (const [, bang, letter, marks] of text.matchAll(token)) {
      if (bang) separated = true;
      else if (!letter) accidentalInside ||= notes.length > 0;
      else {
        notes.push({
          pitch: letter.toLowerCase().charCodeAt(0),
          diamond: letter < 'a',
          marks,
          separated,
        });
        separated = false;
      }
    }
    return notes.length ? [{ notes, accidentalInside }] : [];
  });
}

const signs = (notes) =>
  notes.slice(1).map((n, i) => Math.sign(n.pitch - notes[i].pitch));

/** The named figures of `classifyContour`, by direction pattern. */
function figure(notes) {
  const s = signs(notes);
  const all = (d) => s.every((x) => x === d);
  if (!s.length) return 'punctum';
  if (s.length === 1) return ['clivis', 'bistropha', 'podatus'][s[0] + 1];
  if (s.length <= 4 && all(1)) return 'scandicus';
  if (s.length <= 4 && all(-1)) return 'climacus';
  if (s.length === 2 && all(0)) return 'tristropha';
  const named = {
    '1,-1': 'torculus',
    '-1,1': 'porrectus',
    '1,-1,-1': 'pes-subpunctis',
    '1,-1,-1,-1': 'pes-subpunctis',
    '1,-1,1': 'torculus-resupinus',
    '-1,1,-1': 'porrectus-flexus',
    '1,1,-1': 'scandicus-flexus',
    '-1,-1,1': 'climacus-resupinus',
  };
  return named[s.join()] ?? null;
}

const has = (note, mark) => note.marks.toLowerCase().includes(mark);
const relation = (a, b) =>
  b.pitch > a.pitch ? 'higher' : b.pitch < a.pitch ? 'lower' : 'the same';

/** The report rows one element counts under. */
function rows({ notes, accidentalInside }) {
  const out = [];
  const kind = figure(notes);
  const last = notes.length - 1;
  const quilismata = notes.flatMap((n, i) => (has(n, 'w') ? [i] : []));
  if (quilismata.length) {
    out.push('A Elements with a quilisma');
    const today =
      quilismata.length === 1 &&
      ((kind === 'podatus' && quilismata[0] === 0) ||
        (kind === 'scandicus' && last === 2 && quilismata[0] === 1));
    out.push(
      today
        ? 'A Of these, can be written today'
        : `A Of these, cannot be written, ${kind ? 'named contour' : 'unnamed contour'}`,
    );
    if (quilismata.length > 1) out.push('A With two or more quilismata');
    if (quilismata.some((i) => quilismata.includes(i + 1)))
      out.push('A With two adjacent quilismata');
  }
  for (const i of quilismata) {
    const [note, next, third, fourth] = notes.slice(i);
    out.push('B Quilismata');
    out.push(
      i === 0
        ? 'B Starts its element'
        : `B Note before is ${relation(note, notes[i - 1])}`,
    );
    if (!next) {
      out.push('B Next note: none in the element');
      continue;
    }
    const up = next.pitch - note.pitch;
    out.push(`B Next note is ${relation(note, next)}`);
    if (up > 0)
      out.push(
        `B Next note is ${up === 1 ? 'one step' : 'two or more steps'} up`,
      );
    if (up <= 0) continue;
    const stem = has(next, 'v') ? 'stem on the next note' : 'no stem';
    if (!third) out.push(`C Nothing follows: ${stem}`);
    else if (third.pitch === next.pitch)
      out.push(`C Same pitch follows: ${stem}`);
    else if (third.pitch > next.pitch) {
      if (!fourth)
        out.push(
          `C One last higher note follows: ${has(third, 'v') ? 'it is a virga' : 'it is plain'}`,
        );
      else {
        out.push('C Higher note follows, then more');
        if (has(fourth, 'w'))
          out.push(
            `C Of these, the next note is a quilisma: ${has(third, 'v') ? 'the higher note is a virga' : 'the higher note is plain'}`,
          );
      }
    } else if (!fourth || fourth.pitch === third.pitch)
      out.push(`C One lower note follows: ${stem}`);
    else if (fourth.pitch > third.pitch) {
      out.push(`C Lower, then higher: ${stem}`);
      const [fifth, sixth] = notes.slice(i + 4);
      const falls = fifth && fifth.pitch < fourth.pitch;
      out.push(
        `C Lower, then higher, then ${
          !falls
            ? 'no fall'
            : sixth && sixth.pitch < fifth.pitch
              ? 'two or more lower notes'
              : 'one lower note'
        }`,
      );
    } else out.push(`C Two or more lower notes follow: ${stem}`);
  }
  notes.forEach((note, i) => {
    if (!note.separated || i === 0) return;
    const before = notes[i - 1];
    if (has(before, 'w')) out.push('D Separation right after a quilisma');
    else if (has(note, 'w')) out.push('D Separation right before a quilisma');
    else
      out.push(
        `D Other separation, next note ${relation(before, note)}${
          note.pitch < before.pitch && before.diamond ? ', after a diamond' : ''
        }`,
      );
  });
  const dots = notes.flatMap((n, i) => (n.marks.includes('.') ? [i] : []));
  if (!kind && dots.length) {
    out.push('E Unnamed contours with a mora');
    if (dots.some((i) => i < last))
      out.push('E Of these, a mora before the final note');
    if (notes[last].marks.includes('..'))
      out.push('E Of these, a mora on the final two notes');
  }
  const small = notes.flatMap((n, i) => (/[~<>]/.test(n.marks) ? [i] : []));
  if (notes.length > 2 && small.length)
    out.push(
      small.every((i) => i === last)
        ? 'E Liquescence in three or more notes, final note only'
        : 'E Liquescence in three or more notes, earlier note',
    );
  if (accidentalInside) out.push('E Accidental after the first note');
  if (
    notes.some(
      (n, i) =>
        i && !n.diamond && notes[i - 1].diamond && n.pitch < notes[i - 1].pitch,
    )
  )
    out.push('E Square directly below a diamond');
  return out;
}

function analyse(sourceId) {
  const counts = new Map();
  const hits = [];
  for (const chant of data.chants) {
    if (sourceId && !chant.sources.some((s) => s.id === sourceId)) continue;
    const gabc = (chant.gabc?.elements ?? [])
      .filter((part) => part.type === 'gabc')
      .map((part) => part.content)
      .join('\n');
    for (const [, syllable] of gabc.matchAll(/\(([^)]*)\)/g))
      for (const element of elements(syllable))
        for (const row of rows(element)) {
          counts.set(row, (counts.get(row) ?? 0) + 1);
          if (options.list && row.includes(options.list))
            hits.push(
              `${chant.id}\t${chant.incipit}\t${chant.sources
                .map((s) => `${s.id}:p.${s.page}`)
                .join(',')}\t(${syllable})`,
            );
        }
  }
  return { counts, hits };
}

if (options.list) {
  const { hits } = analyse(options.source ? Number(options.source) : null);
  console.log(hits.join('\n'));
} else {
  const results = [null, 1, 3].map((id) => analyse(id).counts);
  const headings = {
    A: 'Elements with a quilisma',
    B: 'The notes around a quilisma',
    C: 'What follows a quilisma and its higher next note',
    D: 'Shape separations inside an element (`!`)',
    E: 'Other deferred notation',
  };
  const names = [...new Set(results.flatMap((r) => [...r.keys()]))].sort();
  const lines = [
    '# GregoBase counts of authored forms (generated)',
    '',
    'Generated by `scripts/research/cn-6a/mine-forms.mjs` from the GregoBase open-data export. Do not edit; rerun the tool. These are counts of **transcriptions**, not of prints.',
    '',
    `Export generated ${data.generated}; ${data.chants.length} chants. Rows are in alphabetical order.`,
  ];
  for (const [letter, heading] of Object.entries(headings)) {
    lines.push(
      '',
      `## ${heading}`,
      '',
      '| | All sources | Graduale, Vatican 1908 | Liber Usualis, 1961 |',
      '| --- | --- | --- | --- |',
    );
    for (const name of names.filter((n) => n.startsWith(`${letter} `)))
      lines.push(
        `| ${name.slice(2)} | ${results.map((r) => r.get(name) ?? 0).join(' | ')} |`,
      );
  }
  console.log(lines.join('\n'));
}
