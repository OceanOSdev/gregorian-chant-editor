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
import { extendedScandicusElements } from './engraving/extended-scandicus-partition';
import { clivisStemLength } from './neumes/podatus-clivis';
import { geometryBounds, ledgerStrokesNear } from './ledger-lines';

function overlaps(a: LayoutBounds, b: LayoutBounds, clearance = 2): boolean {
  return (
    a.x < b.x + b.width + clearance &&
    a.x + a.width + clearance > b.x &&
    a.y < b.y + b.height + clearance &&
    a.y + a.height + clearance > b.y
  );
}

/** Derived signs use conservative occupied rectangles, including ribbons/stems. */
export function addNoteModifiers(
  geometry: NeumeGeometry,
  modifiers: readonly NoteModifiers[],
  bottomStaffY: number,
  geometryKind: GeometryKind,
): NeumeGeometry {
  if (!modifiers.some((n) => n.mora || n.episema || n.verticalEpisema))
    return geometry;
  // Liquescent figures (ADR 0027) mark only their first note and follow their
  // semantic kind's mora rules; their vertical obstacles are figure-specific.
  const kind = semanticGeometryKind(geometryKind);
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
  geometry.notes.forEach((note, index) => {
    if (!modifiers[index]?.episema) return;
    for (const distance of [16, 22, 28, 34, 40, Infinity]) {
      const candidates = [
        {
          x: note.anchorX - 6,
          y:
            distance === Infinity
              ? Math.min(geometry.bounds.y - 16, bottomStaffY - 88)
              : note.anchorY - distance,
          width: 12,
          height: 2,
        },
        {
          x: note.anchorX - 6,
          y:
            distance === Infinity
              ? Math.max(
                  geometry.bounds.y + geometry.bounds.height + 14,
                  bottomStaffY + 16,
                )
              : note.anchorY + distance - 2,
          width: 12,
          height: 2,
        },
      ];
      const bounds = candidates.find(clear);
      if (bounds) {
        const sign: InkShape = { kind: 'rect', bounds, radius: 0 };
        signs.push(sign);
        noteSigns[index].push(sign);
        break;
      }
    }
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
    if (x !== undefined)
      marked.forEach((index, i) => append(index, dot(x, rows[i])));
  } else if (marked.length === 1) {
    const index = marked[0];
    const note = geometry.notes[index];
    // Lower Podatus singles use the same adjacent-ascent exception as the
    // lower member of the compound sign. Clivis first singles stay left of
    // the final note's dot position, as in Gregorio's shifted single sign.
    const below =
      kind === 'podatus' && index === 0 && position(1) - position(0) === 1;
    const y = row(
      index,
      below ||
        kind === 'torculus' ||
        kind === 'climacus' ||
        kind === 'pes-subpunctis',
    );
    const initialX =
      kind === 'porrectus' || kind === 'torculus-resupinus'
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
      kind === 'clivis' && index === 0
        ? ![...geometry.notes.map((n) => n.head), ...signs].some((s) =>
            overlaps(bounds, s.bounds),
          ) &&
          clearOfLedgers(bounds) &&
          bounds.x >= geometry.notes[0].anchorX + 9 &&
          ![0, 2, 4, 6].some(
            (p) => Math.abs(bounds.y + 2 - (bottomStaffY - p * 12)) < 3,
          )
        : clear(bounds);
    const x = columns.find((x) => singleClear(dot(x, y)));
    if (x !== undefined) append(index, dot(x, y));
  }
  // Resolve vertical signs last so horizontal episemata and mora retain their
  // established geometry. Compound occupied boxes include empty apertures;
  // use the same head regions and the recipes' narrow shafts for this pass.
  const obstacles = verticalObstacles(
    { ...geometry, bounds: inkBounds },
    geometryKind,
  );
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
    // Every placement that the ordinary rule finds is unchanged.
    const bounds =
      candidates.find((candidate) => placeable(candidate, false)) ??
      (isCompoundDirectionalKind(kind) ||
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

/** Conservative head/shaft partitions of the existing contour recipes. */
function verticalObstacles(
  geometry: NeumeGeometry,
  kind: GeometryKind,
): LayoutBounds[] {
  const heads = geometry.notes.map((note) => note.head.bounds);
  const obstacles = [...heads];
  const addShaft = (x: number, top: number, bottom: number) => {
    if (bottom > top)
      obstacles.push({ x, y: top, width: 1.5, height: bottom - top });
  };
  const first = geometry.notes[0];
  const bottom = geometry.bounds.y + geometry.bounds.height;
  if (kind === 'epiphonus') {
    // The constituent regions already include the right stroke and terminal.
  } else if (kind === 'cephalicus') {
    // Left stem below the head; the right stroke lies inside the terminal region.
    addShaft(first.x, first.anchorY, bottom);
  } else if (kind === 'augmentative-pes') {
    // The upper region already includes its tail and left connector.
  } else if (kind === 'punctum') {
    // An authored virga alone adds a descending right queue.
    if (bottom > first.head.bounds.y + first.head.bounds.height)
      addShaft(first.x + first.width - 1.5, first.anchorY, bottom);
  } else if (kind === 'climacus' || kind === 'climacus-resupinus') {
    // Climacus resupinus adds only a detached Punctum: no further shaft.
    addShaft(first.x + first.width - 1.5, first.anchorY, first.anchorY + 27);
  } else if (kind === 'scandicus' && geometry.notes.length > 3) {
    // Only each staircase Podatus is joined (right stem); elements are not
    // connected to each other, so no shaft is assumed between them.
    for (const indexes of extendedScandicusElements(geometry.notes.length)) {
      const [lower, upper] = indexes.map((index) => geometry.notes[index]);
      if (lower && upper)
        addShaft(lower.x + lower.width - 1.5, upper.anchorY, lower.anchorY);
    }
  } else if (kind === 'scandicus-flexus') {
    // Pes + Clivis (ADR 0025): the Podatus right join, then the Clivis left
    // stem and its right join to the final note.
    const [lower, upper, top, last] = geometry.notes;
    if (lower && upper && top && last) {
      addShaft(lower.x + lower.width - 1.5, upper.anchorY, lower.anchorY);
      const distance = Math.round((last.anchorY - top.anchorY) / 12);
      addShaft(top.x, top.anchorY, top.anchorY + clivisStemLength(distance));
      addShaft(last.x, top.anchorY, last.anchorY);
    }
  } else if (kind === 'pes-subpunctis') {
    // Only the Podatus is joined; the descending diamonds are detached.
    const apex = geometry.notes[1];
    addShaft(first.x + first.width - 1.5, apex.anchorY, first.anchorY);
  } else {
    // Torculus resupinus: the Porrectus stem joins the leading Punctum.
    const stroke = kind === 'torculus-resupinus' ? 1 : 0;
    if (
      kind === 'clivis' ||
      kind === 'porrectus' ||
      kind === 'porrectus-flexus'
    )
      addShaft(geometry.bounds.x, first.anchorY, bottom);
    if (stroke)
      addShaft(
        geometry.notes[1].head.bounds.x,
        geometry.notes[1].anchorY,
        first.anchorY,
      );
    for (let index = 1; index < geometry.notes.length; index++) {
      const previous = geometry.notes[index - 1];
      const current = geometry.notes[index];
      const ascending = current.anchorY < previous.anchorY;
      // Porrectus's first connection is the ribbon, already covered by its
      // two constituent regions. Its final ascent uses the usual right join.
      if ((kind === 'porrectus' || kind === 'porrectus-flexus') && index === 1)
        continue;
      if (stroke && index <= 2) continue;
      const x = ascending ? previous.x + previous.width - 1.5 : current.x;
      addShaft(
        x,
        Math.min(previous.anchorY, current.anchorY),
        Math.max(previous.anchorY, current.anchorY),
      );
    }
  }
  return obstacles;
}
