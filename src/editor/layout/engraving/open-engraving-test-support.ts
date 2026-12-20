/**
 * Test support for CN-5B-1 resolution: the invariants every resolution must
 * satisfy (CN-5B plan, CN-5B-1 gate), checked on every resolution a test
 * performs through `resolveChecked`, and an independent statement of the
 * junction selection table (CN-5A.3 design, section 3.4).
 */
import { expect } from 'vitest';
import {
  staffPosition,
  type NoteAppearance,
  type StaffPosition,
} from '../../domain/chant-document';
import type {
  GeneralJunction,
  OpenEngravingConstruction,
  OpenEngravingPart,
} from './open-engraving-construction';
import {
  resolveGroupEngravingTraced,
  type GroupEngravingRequest,
} from './resolve-group-engraving';
import type {
  PartName,
  PartRelation,
  ResolutionWithProvenance,
} from './resolve-open-engraving';

export const partName = (part: OpenEngravingPart): PartName =>
  part.type === 'element' ? part.element : part.construction;

/** A readable construction: `name[start+count]<junction>`, then the anchor. */
export function shapeOf({
  parts,
  lyricAnchor,
}: OpenEngravingConstruction): string {
  return [
    ...parts.map(
      (part) =>
        `${partName(part)}[${part.notes.start}+${part.notes.count}]` +
        (part.junction ? `<${part.junction}>` : ''),
    ),
    ...(lyricAnchor === 'centre-of-heads' ? ['@centre'] : []),
  ].join(' ');
}

export const plain = (count: number): NoteAppearance[] =>
  Array.from({ length: count }, () => ({}));

export function request(
  pitches: readonly number[],
  appearance: readonly NoteAppearance[] = plain(pitches.length),
): GroupEngravingRequest {
  return { positions: pitches.map(staffPosition), appearance };
}

/**
 * The design's selection table (section 3.4), restated as data: the first
 * row whose condition holds gives the junction. Row 1's Porrectus case
 * belongs to the withheld rule G11a and is left out.
 */
const selectionTable: readonly (readonly [
  (previous: PartName, next: PartName, relation: PartRelation) => boolean,
  GeneralJunction,
])[] = [
  [(p, n) => n === 'diamond-tail' && ['podatus'].includes(p), 'diamond-tail'],
  [(p) => ['climacus', 'diamond-tail'].includes(p), 'after-diamonds'],
  [(_, __, r) => r === 'on', 'unison-gap'],
  [(_, n, r) => n === 'porrectus' && r === 'above', 'rising-porrectus'],
  [(_, __, r) => r === 'above', 'adjacent-column'],
  [() => true, 'clear-gap'],
];

export function expectedJunction(
  previous: PartName,
  next: PartName,
  relation: PartRelation,
): GeneralJunction {
  const row = selectionTable.find(([when]) => when(previous, next, relation));
  if (!row) throw new Error('The selection table is not total');
  return row[1];
}

export function relation(next: number, last: number): PartRelation {
  return next > last ? 'above' : next < last ? 'below' : 'on';
}

function at(positions: readonly StaffPosition[], index: number): number {
  const position = positions[index];
  if (position === undefined) throw new Error(`No note ${index}`);
  return position;
}

/**
 * Fails unless the resolution satisfies the gate's invariants: the parts tile
 * the notes in order with no gap or overlap (so none is nested); only the
 * first part lacks a junction; one provenance entry per part; no part starts
 * below the last note of the part before it except a diamond tail; and, for
 * an unnamed group, every junction is the selection table's, none is the
 * clear gap, the profile is the one unnamed value, the anchor is the first
 * part's and no part claims G0. A named figure's parts all claim G0.
 */
export function checkInvariants(
  { positions }: GroupEngravingRequest,
  { construction, provenance }: ResolutionWithProvenance,
  key: string,
): void {
  const fail = (message: string) =>
    expect.unreachable(`${key}: ${message}: ${shapeOf(construction)}`);
  const { parts } = construction;
  if (provenance.length !== parts.length) fail('provenance per part');
  const unnamed = construction.profile === 'unnamed-group';
  if (unnamed && construction.lyricAnchor !== 'first-part')
    fail('unnamed anchor');
  let next = 0;
  parts.forEach((part, index) => {
    const { start, count } = part.notes;
    if (start !== next || count < 1) fail(`part ${index} does not tile`);
    next = start + count;
    if ((part.junction === undefined) !== (index === 0))
      fail(`part ${index} junction presence`);
    const rule = provenance[index]?.rule;
    if (unnamed === (rule === 'G0')) fail(`part ${index} provenance ${rule}`);
    const previous = parts[index - 1];
    if (!previous) return;
    const name = partName(part);
    const last = at(positions, previous.notes.start + previous.notes.count - 1);
    const placed = relation(at(positions, start), last);
    if (placed === 'below' && name !== 'diamond-tail')
      fail(`part ${index} starts below`);
    if (!unnamed) return;
    if (part.junction === 'clear-gap') fail('clear gap');
    if (part.junction !== expectedJunction(partName(previous), name, placed))
      fail(`part ${index} junction`);
  });
  if (next !== positions.length) fail('parts do not cover the notes');
}

const transpositions = [-9, 13];

/**
 * Resolves through the single entry point and checks the invariants, the
 * result on repetition and after transposition. Every resolution in the
 * CN-5B-1 suites goes through here.
 */
export function resolveChecked(
  input: GroupEngravingRequest,
  key = input.positions.join(','),
): ResolutionWithProvenance {
  const result = resolveGroupEngravingTraced(input);
  checkInvariants(input, result, key);
  const exact = JSON.stringify(result);
  const again = JSON.stringify(resolveGroupEngravingTraced(input));
  if (again !== exact) expect(again, `${key}: repetition`).toBe(exact);
  for (const shift of transpositions) {
    const moved = JSON.stringify(
      resolveGroupEngravingTraced({
        ...input,
        positions: input.positions.map((p) => staffPosition(p + shift)),
      }),
    );
    if (moved !== exact) expect(moved, `${key}: shifted ${shift}`).toBe(exact);
  }
  return result;
}

/** A deterministic generator (mulberry32) for seeded cases. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in `[low, high]` from a generator. */
export function between(next: () => number, low: number, high: number) {
  return low + Math.floor(next() * (high - low + 1));
}
