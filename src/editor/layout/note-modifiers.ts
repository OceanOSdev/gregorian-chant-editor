import {
  isCompoundDirectionalKind,
  type NoteModifiers,
} from '../domain/chant-document';
import {
  getInkBounds,
  interNeumeInkGap,
  semanticGeometryKind,
  type GeometryKind,
  type InkShape,
  type LayoutBounds,
  type NeumeGeometry,
} from './neumes/shared';
import type { OpenEngravingConstruction } from './engraving/open-engraving-construction';
import { verticalObstacles } from './engraving/construction-obstacles';
import { geometryBounds, ledgerStrokesNear } from './ledger-lines';

function overlaps(a: LayoutBounds, b: LayoutBounds, clearance = 2): boolean {
  return (
    a.x < b.x + b.width + clearance &&
    a.x + a.width + clearance > b.x &&
    a.y < b.y + b.height + clearance &&
    a.y + a.height + clearance > b.y
  );
}

/**
 * The kind whose refinements govern a note's signs, and the note's index
 * within it. A named figure's notes take its semantic kind and their own
 * index, exactly as before CN-5B-3. A note of an unnamed group takes the
 * name of its part, indexed within that part, so the kind-keyed
 * refinements apply where the part is the element or construction they
 * were written for (CN-5A.3 design, section 4.1). Any other part (a
 * Punctum, a diamond tail) has none, and so takes the general rule.
 */
interface SignRefinement {
  readonly kind: GeometryKind | null;
  readonly index: number;
}

function signRefinement(
  kind: GeometryKind | null,
  construction: OpenEngravingConstruction,
  index: number,
): SignRefinement {
  if (kind) return { kind, index };
  const part = construction.parts.find(
    ({ notes }) => index >= notes.start && index < notes.start + notes.count,
  );
  if (!part) throw new Error(`Note ${index} lies in no part`);
  const name = part.type === 'element' ? part.element : part.construction;
  return {
    kind: refinedKinds.find((refined) => refined === name) ?? null,
    index: index - part.notes.start,
  };
}

/**
 * Step between the outer horizontal-episema rows, as between the distances
 * from the note: a 2-unit stroke and twice the 2-unit clearance of `clear`.
 */
const outerEpisemaRowStep = 6;

/** The kinds that have a sign refinement below. */
const refinedKinds = [
  'podatus',
  'clivis',
  'torculus',
  'climacus',
  'porrectus',
  'torculus-resupinus',
  'pes-subpunctis',
] as const satisfies readonly GeometryKind[];

/**
 * Derived signs use conservative occupied rectangles, including ribbons/stems.
 * `geometryKind` is the figure key, or null for an unnamed group.
 */
export function addNoteModifiers(
  geometry: NeumeGeometry,
  modifiers: readonly NoteModifiers[],
  bottomStaffY: number,
  geometryKind: GeometryKind | null,
  construction: OpenEngravingConstruction,
): NeumeGeometry {
  if (!modifiers.some((n) => n.mora || n.episema || n.verticalEpisema))
    return geometry;
  // Liquescent figures (ADR 0027) mark only their first note and follow their
  // semantic kind's mora rules; their vertical obstacles are figure-specific.
  const kind = geometryKind && semanticGeometryKind(geometryKind);
  const ink = [...geometry.ink];
  // Body ink alone seeds sign columns and edges; ledger strokes are separate
  // analytic obstacles (Stage 11A), never their whole run envelope.
  const inkBounds = getInkBounds(geometry.ink);
  const ledgers = geometry.ledgers ?? [];
  const clearOfLedgers = (bounds: LayoutBounds) =>
    !ledgerStrokesNear(ledgers, bounds, 2).length;
  const signs: InkShape[] = [];
  const noteSigns: InkShape[][] = geometry.notes.map(() => []);
  const clear = (bounds: LayoutBounds) =>
    ![...ink, ...signs].some((part) => overlaps(bounds, part.bounds)) &&
    clearOfLedgers(bounds) &&
    ![0, 2, 4, 6].some((position) => {
      const lineY = bottomStaffY - position * 12;
      return bounds.y < lineY + 1 && bounds.y + bounds.height > lineY - 1;
    });
  // Prefer above, then below. Keep separate strokes rather than imply an unsafe bridge.
  // Each row is a pair (above, below), tried in order: five distances from
  // the note, then the outer pair beyond the body (design section 4.1).
  const outerAbove = Math.min(geometry.bounds.y - 16, bottomStaffY - 88);
  const outerBelow = Math.max(
    geometry.bounds.y + geometry.bounds.height + 14,
    bottomStaffY + 16,
  );
  geometry.notes.forEach((note, index) => {
    if (!modifiers[index]?.episema) return;
    const pair = (above: number, below: number) =>
      [above, below]
        .map((y) => ({ x: note.anchorX - 6, y, width: 12, height: 2 }))
        .find(clear);
    let bounds: LayoutBounds | undefined;
    for (const distance of [16, 22, 28, 34, 40]) {
      bounds = pair(note.anchorY - distance, note.anchorY + distance - 2);
      if (bounds) break;
    }
    bounds ??= pair(outerAbove, outerBelow);
    // Further pairs outward, for unnamed groups only and only once every
    // candidate above fails (CN-5B-4 preflight; design section 4.1 as
    // refined). No outer row can meet the body, a ledger or a staff line,
    // so only episemata already placed can block one. With `clear`'s 2-unit
    // clearance, an episema blocks a row only if the two are less than 14
    // units apart horizontally and 4 vertically. So each blocks at most two
    // rows of this 6-unit ladder, and among 2N + 1 rows one is free of the N
    // placed so far. That bound holds for any geometry. An unnamed
    // construction gives a tighter one: at most three earlier episemata lie
    // within 14 units, so row 6 is the furthest (record, section 2).
    for (let k = 1; !bounds && kind === null && k <= 2 * signs.length; k++)
      bounds = pair(
        outerAbove - outerEpisemaRowStep * k,
        outerBelow + outerEpisemaRowStep * k,
      );
    if (!bounds)
      throw new Error(
        `Invariant: no horizontal episema placement for note ${index}`,
      );
    const sign: InkShape = { kind: 'rect', bounds, radius: 0 };
    signs.push(sign);
    noteSigns[index].push(sign);
  });
  const marked = geometry.notes.flatMap((_, index) =>
    modifiers[index]?.mora ? [index] : [],
  );
  const right = inkBounds.x + inkBounds.width;
  const position = (index: number) =>
    Math.round((bottomStaffY - geometry.notes[index].anchorY) / 12);
  const row = (index: number, below: boolean) =>
    geometry.notes[index].anchorY +
    (position(index) % 2 === 0 ? (below ? 12 : -12) : 0);
  const dot = (x: number, y: number): LayoutBounds => ({
    x,
    y: y - 2,
    width: 4,
    height: 4,
  });
  const append = (index: number, bounds: LayoutBounds) => {
    const sign: InkShape = { kind: 'rect', bounds, radius: 2 };
    signs.push(sign);
    noteSigns[index].push(sign);
  };
  // Invariants, not validity rules (CN-5B-4 preflight): no named figure's
  // mora scope marks more than two notes, and an unnamed group marks only
  // its final note (design section 4.2). A mark is never dropped silently.
  if (marked.length > 2)
    throw new Error(
      `Invariant: ${marked.length} mora marks in one group; at most two are placed`,
    );
  // Mora columns cannot run out: the largest candidate lies at least 3 units
  // right of the body's ink and of every sign placed so far, beyond `clear`'s
  // 2-unit clearance, and `row` puts each dot on a space, 12 units from any
  // staff line or ledger stroke. The throws below guard that argument.
  if (marked.length === 2) {
    // Gregorio's auctum duplex: sort the two affected pitches, put an
    // adjacent lower line's dot below, and paint both in one trailing column.
    // The common x is resolved for the pair, never as two independent counts.
    const [a, b] = marked;
    const lower = position(a) < position(b) ? a : b;
    const adjacent = Math.abs(position(a) - position(b)) === 1;
    const rows = marked.map((i) => row(i, i === lower && adjacent));
    const columns = [
      right + 3,
      ...signs.map((s) => s.bounds.x + s.bounds.width + 3),
    ]
      .filter((x) => x >= right + 3)
      .sort((a, b) => a - b);
    const x = columns.find((x) => rows.every((y) => clear(dot(x, y))));
    if (x === undefined)
      throw new Error('Invariant: no mora column for the marked pair');
    marked.forEach((index, i) => append(index, dot(x, rows[i])));
  } else if (marked.length === 1) {
    const index = marked[0];
    const note = geometry.notes[index];
    const refined = signRefinement(kind, construction, index);
    // Lower Podatus singles use the same adjacent-ascent exception as the
    // lower member of the compound sign. Clivis first singles stay left of
    // the final note's dot position, as in Gregorio's shifted single sign.
    const below =
      refined.kind === 'podatus' &&
      refined.index === 0 &&
      position(index + 1) - position(index) === 1;
    const y = row(
      index,
      below ||
        refined.kind === 'torculus' ||
        refined.kind === 'climacus' ||
        refined.kind === 'pes-subpunctis',
    );
    const initialX =
      refined.kind === 'porrectus' || refined.kind === 'torculus-resupinus'
        ? right + 3
        : note.anchorX + 11;
    const columns = [
      initialX,
      right + 3,
      ...signs.map((s) => s.bounds.x + s.bounds.width + 3),
    ]
      .filter((x) => x >= initialX)
      .sort((a, b) => a - b);
    // Clivis ink is one compound path whose occupied rectangle includes the
    // empty area to the right of its upper head. Heads plus the left stem/
    // connector give a conservative collision partition for this single case.
    const singleClear = (bounds: LayoutBounds) =>
      refined.kind === 'clivis' && refined.index === 0
        ? ![...geometry.notes.map((n) => n.head), ...signs].some((s) =>
            overlaps(bounds, s.bounds),
          ) &&
          clearOfLedgers(bounds) &&
          bounds.x >= note.anchorX + 9 &&
          ![0, 2, 4, 6].some(
            (p) => Math.abs(bounds.y + 2 - (bottomStaffY - p * 12)) < 3,
          )
        : clear(bounds);
    const x = columns.find((x) => singleClear(dot(x, y)));
    if (x === undefined)
      throw new Error(`Invariant: no mora column for note ${index}`);
    append(index, dot(x, y));
  }
  // Resolve vertical signs last so horizontal episemata and mora retain their
  // established geometry. Compound occupied boxes include empty apertures;
  // the construction's heads and narrow shafts stand in for them.
  const obstacles = verticalObstacles(construction, {
    ...geometry,
    bounds: inkBounds,
  });
  const verticalClear = (bounds: LayoutBounds, leftOfInk = false) =>
    (leftOfInk || bounds.x >= inkBounds.x) &&
    ![...obstacles, ...signs.map((sign) => sign.bounds)].some((part) =>
      overlaps(bounds, part),
    ) &&
    clearOfLedgers(bounds) &&
    ![0, 2, 4, 6].some((position) => {
      const lineY = bottomStaffY - position * 12;
      // The staff stroke does not scale with the SVG. Four layout units
      // keep ordinary narrow-view ticks visually separate from its raster ink.
      return bounds.y < lineY + 4 && bounds.y + bounds.height > lineY - 4;
    });
  geometry.notes.forEach((note, index) => {
    if (!modifiers[index]?.verticalEpisema) return;
    const candidates: LayoutBounds[] = [];
    for (const below of [true, false]) {
      for (const offsetX of [0, -9, 9, -15, 15]) {
        for (const distance of [10, 14, 18, 22, 26, 30]) {
          candidates.push({
            x: note.anchorX + offsetX - 0.75,
            y: note.anchorY + (below ? distance : -distance - 7),
            width: 1.5,
            height: 7,
          });
        }
      }
    }
    // Never move an upper tick past a lower constituent in the same column
    // (or vice versa): clear ink alone would visually assign it to that note.
    const placeable = (candidate: LayoutBounds, leftOfInk: boolean) =>
      verticalClear(candidate, leftOfInk) &&
      geometry.notes.every((other, otherIndex) => {
        if (otherIndex === index || Math.abs(other.anchorX - note.anchorX) > 7)
          return true;
        return other.anchorY > note.anchorY
          ? candidate.y + candidate.height <= other.head.bounds.y - 2
          : candidate.y >= other.head.bounds.y + other.head.bounds.height + 2;
      });
    // Compound figures and five-note Scandicus (ADR 0025) can crowd a column; only when
    // no ordinary candidate fits may a tick sit left of the neume's ink.
    // Every placement that the ordinary rule finds is unchanged. A group
    // with no figure is a compound of parts and takes the same fallback
    // (CN-5B-3; design section 4.1 as amended, approved by the owner):
    // without it, both episemata on every note of some crowded groups find
    // no place.
    const bounds =
      candidates.find((candidate) => placeable(candidate, false)) ??
      (kind === null ||
      isCompoundDirectionalKind(kind) ||
      (kind === 'scandicus' && geometry.notes.length === 5)
        ? candidates.find((candidate) => placeable(candidate, true))
        : undefined);
    if (!bounds)
      throw new Error('No local vertical episema placement for this geometry');
    const sign: InkShape = {
      kind: 'rect',
      bounds,
      radius: 0,
      rasterization: 'vertical-episema',
    };
    signs.push(sign);
    noteSigns[index].push(sign);
  });
  ink.push(...signs);
  const bounds = geometryBounds(ink, ledgers);
  return {
    ...geometry,
    notes: geometry.notes.map((note, index) =>
      noteSigns[index].length
        ? {
            ...note,
            modifierBounds: getInkBounds(noteSigns[index]),
          }
        : note,
    ),
    ink,
    bounds,
    advanceX: bounds.width + interNeumeInkGap,
  };
}
