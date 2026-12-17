/**
 * Test-only canonical outcome lines and digests for the CN-3 regression pins
 * (docs/plans/cn-3-kind-less-representation.md, sections 7.3 and 8). Not
 * imported by production code.
 *
 * A line is `index|source|operation|outcome`. Every text is written in a
 * fixed field order, with only own properties, so it does not depend on
 * property enumeration order. A kind-bearing value (a figure) is written
 * with its actual stored kind, never a derived one; agreement with
 * `classifyContour` is asserted separately by the tests that use these
 * helpers. A stored group (from CN-3d) is written in the same form with the
 * kind of its derived figure (`groupText`, plan 7.3), so a text crosses the
 * representation switch unchanged.
 */
import type {
  ChantAccidental,
  ChantDocument,
  ChantNote,
  Neume,
  NoteGroup,
} from './chant-document';
import { neumeFigure } from './neume';

const noteFields = [
  'id',
  'staffPosition',
  'form',
  'mora',
  'episema',
  'verticalEpisema',
] as const;

function valueText(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'object' && value !== null)
    return `{${fieldsText(value, [])}}`;
  return String(value);
}

/**
 * `key=value` for each own property: the listed keys in their order, then
 * any other own key in sorted order, except the `nested` keys, which the
 * caller writes itself. An own `undefined` is written; an absent key is not.
 */
function fieldsText(
  value: object,
  order: readonly string[],
  nested: readonly string[] = [],
): string {
  const own = Object.keys(value);
  const extra = own
    .filter((key) => !order.includes(key) && !nested.includes(key))
    .sort();
  return [...order.filter((key) => own.includes(key)), ...extra]
    .map((key) => {
      const field: unknown = Reflect.get(value, key);
      return `${key}=${valueText(field)}`;
    })
    .join(',');
}

/** Texts of frozen notes, which cannot change; inputs share them with results. */
const frozenNoteTexts = new WeakMap<ChantNote, string>();

export function noteText(note: ChantNote): string {
  const cached = frozenNoteTexts.get(note);
  if (cached !== undefined) return cached;
  const text = `(${fieldsText(note, noteFields)})`;
  if (Object.isFrozen(note)) frozenNoteTexts.set(note, text);
  return text;
}

/** Identity, the stored kind, own neume-level fields, then the notes in order. */
export function neumeText(neume: Neume): string {
  return `{${fieldsText(neume, ['id', 'kind', 'liquescence'], ['notes'])}}${neume.notes
    .map(noteText)
    .join('')}`;
}

/**
 * A stored group in the form of `neumeText`: identity, the kind of its
 * derived figure, own neume-level fields, then the notes in order. Throws for
 * a group with no figure (the `unclassifiable` outcome, which has no line) or
 * with an own `kind`, which a group never stores.
 */
export function groupText(group: NoteGroup): string {
  const figure = neumeFigure(group);
  if (!figure || Object.hasOwn(group, 'kind'))
    throw new Error(`groupText: '${group.id}' has no derived figure`);
  const view: Record<string, unknown> = { kind: figure.kind };
  for (const key of Object.keys(group))
    if (key !== 'notes') view[key] = Reflect.get(group, key);
  return `{${fieldsText(view, ['id', 'kind', 'liquescence'])}}${group.notes
    .map(noteText)
    .join('')}`;
}

export function accidentalText(sign: ChantAccidental): string {
  return `<${fieldsText(sign, ['id', 'kind', 'ownerNoteId', 'placement'])}>`;
}

/** The neumes and accidental entities of a document, in document order. */
export function documentText(document: ChantDocument): string {
  return `${document.neumes.map(groupText).join(' ')} # ${document.accidentals
    .map(accidentalText)
    .join(' ')}`;
}

export interface OutcomeLine {
  /** The pin group: a deletion source variant, or a command family. */
  group: string;
  /** The outcome category counted per group, e.g. `unchanged`. */
  category: string;
  line: string;
}

export function outcomeLine(
  group: string,
  index: number,
  source: string,
  operation: string,
  category: string,
  detail = '',
): OutcomeLine {
  return {
    group,
    category,
    line: `${index}|${source}|${operation}|${category}${detail ? `:${detail}` : ''}`,
  };
}

export interface OutcomePin {
  digest: string;
  counts: Record<string, number>;
}

async function sha256(lines: readonly string[]): Promise<string> {
  const bytes = new TextEncoder().encode(`${lines.join('\n')}\n`);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function countsOf(lines: readonly OutcomeLine[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { category } of lines)
    counts[category] = (counts[category] ?? 0) + 1;
  return counts;
}

/**
 * One SHA-256 over the lines of each group, in case order, with the category
 * counts. With more than one group, a `total` holds every count and the
 * SHA-256 of the `group digest` pairs in group order; each line carries its
 * case index, so the group digests already pin the order across groups. A
 * changed digest names its group; dump the lines to find the case.
 */
export async function pinsOf(
  lines: readonly OutcomeLine[],
): Promise<Record<string, OutcomePin>> {
  const groups = new Map<string, OutcomeLine[]>();
  for (const line of lines) {
    const members = groups.get(line.group);
    if (members) members.push(line);
    else groups.set(line.group, [line]);
  }
  const pins: Record<string, OutcomePin> = {};
  const names = [...groups.keys()].sort();
  for (const group of names) {
    const members = groups.get(group) ?? [];
    pins[group] = {
      digest: await sha256(members.map(({ line }) => line)),
      counts: countsOf(members),
    };
  }
  if (names.length > 1)
    pins.total = {
      digest: await sha256(
        names.map((group) => `${group} ${pins[group].digest}`),
      ),
      counts: countsOf(lines),
    };
  return pins;
}

/**
 * Prints the lines of one group, or of every group with `all`, when the
 * `OUTCOME_LINES` environment variable names it. Run the same pin test at two
 * revisions and diff the outputs to find a changed case:
 *
 *     OUTCOME_LINES=podatus/2 npx vitest run <test file> --reporter=verbose > a.txt
 */
export function dumpOutcomeLines(lines: readonly OutcomeLine[]): void {
  const wanted: unknown = import.meta.env.OUTCOME_LINES;
  if (typeof wanted !== 'string' || !wanted) return;
  const selected = lines.filter(
    ({ group }) => wanted === 'all' || group === wanted,
  );
  console.log(selected.map(({ line }) => line).join('\n'));
}
