// Layout-baseline dump (scripts/verification/README.md).
//
// Copied into each disposable worktree as src/__layout-baseline__.test.ts and
// run there by that revision's Vitest. It reads every bundled example and
// every committed `.chant.json` fixture of that revision, plus v6, v7 and v8
// documents derived from the v5 fixture exactly as the persistence pins
// derive them, decodes each with that revision's reader and lays it out with
// that revision's `layoutChant`, unmeasured and with a deterministic lyric
// measurer. One line per case:
//   <case key> TAB <ok|throw> TAB <SHA-256 of the serialized layout or error>
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';

type Module = Record<string, unknown>;
type Measure = (text: string) => { width: number; boundaries: number[] };

const modules: Record<string, Module> = import.meta.glob(
  [
    './editor/persistence/native-document.ts',
    './editor/layout/layout-chant.ts',
  ],
  { eager: true },
);
const sources: Record<string, string> = import.meta.glob(
  ['./editor/examples/*.chant.json', '../docs/verification/**/*.chant.json'],
  { query: '?raw', import: 'default', eager: true },
);

function exported<T>(name: string): T {
  for (const module of Object.values(modules))
    if (typeof module[name] === 'function') return module[name] as T;
  throw new Error(`No export named ${name}`);
}
const decodeDocument = exported<(text: string) => unknown>('decodeDocument');
const layoutChant =
  exported<(document: unknown, measure?: Measure) => unknown>('layoutChant');

/** Ten units per code point: deterministic and equal in both revisions. */
const measure: Measure = (text) => {
  const count = [...text].length;
  return {
    width: count * 10,
    boundaries: Array.from({ length: count + 1 }, (_, i) => i * 10),
  };
};

/** persistence-baseline-pins.test.ts `laterVersion`, restated. */
function laterVersion(v5: string, version: 6 | 7 | 8): string {
  const payload = JSON.parse(v5);
  payload.version = version;
  const notes = (prefix: string, positions: number[]) =>
    positions.map((p, i) => ({ id: `${prefix}-${i}`, staffPosition: p }));
  const added: unknown[] = [
    { id: 'bis', kind: 'bistropha', notes: notes('bis', [3, 3]) },
    { id: 'tris', kind: 'tristropha', notes: notes('tris', [2, 2, 2]) },
  ];
  if (version >= 7)
    added.push({
      id: 'ps',
      kind: 'pes-subpunctis',
      notes: notes('ps', [1, 4, 3, 2, 1]),
    });
  if (version >= 8)
    added.push(
      { id: 'sc4', kind: 'scandicus', notes: notes('sc4', [0, 1, 2, 3]) },
      { id: 'cl5', kind: 'climacus', notes: notes('cl5', [6, 5, 4, 3, 2]) },
    );
  payload.document.neumes.push(...added);
  return JSON.stringify(payload, null, 2);
}

const hash = (text: string) =>
  createHash('sha256').update(text).digest('hex').slice(0, 16);

it('dumps the layout of every document', () => {
  const documents = new Map(Object.entries(sources));
  const v5 =
    sources['../docs/verification/b-accidentals/laetatus-torculus.chant.json'];
  if (!v5) throw new Error('The v5 fixture is missing');
  for (const version of [6, 7, 8] as const)
    documents.set(`derived-v${version}`, laterVersion(v5, version));
  const lines: string[] = [];
  for (const [name, source] of [...documents].sort(([a], [b]) =>
    a.localeCompare(b),
  ))
    for (const [mode, measurer] of [
      ['unmeasured', undefined],
      ['measured', measure],
    ] as const) {
      const key = `${name}|${mode}`;
      try {
        const layout = layoutChant(decodeDocument(source), measurer);
        lines.push(`${key}\tok\t${hash(JSON.stringify(layout))}`);
      } catch (error) {
        lines.push(`${key}\tthrow\t${hash(String(error))}`);
      }
    }
  const out = process.env.LAYOUT_BASELINE_OUT;
  if (!out) throw new Error('LAYOUT_BASELINE_OUT is not set');
  writeFileSync(out, `${lines.join('\n')}\n`);
});
