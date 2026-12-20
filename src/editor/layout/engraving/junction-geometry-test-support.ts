/**
 * Test support for CN-5B-2 junction geometry: drawing unnamed
 * constructions part by part, and the checks the milestone's gate asks of
 * every drawing (one target per note, no overlapping targets, no
 * overlapping ink between parts, obstacle coverage and placement, and a
 * vertical episema that does not touch painted ink).
 */
import { expect } from 'vitest';
import {
  staffPosition,
  type NoteAppearance,
  type StaffPosition,
} from '../../domain/chant-document';
import { classifyContour } from '../../domain/classify-contour';
import { addLedgerLines } from '../ledger-lines';
import { clivisStemLength } from '../neumes/podatus-clivis';
import {
  getInkBounds,
  type GeometryKind,
  type InkShape,
  type LayoutBounds,
  type NeumeGeometry,
  type NoteGeometry,
} from '../neumes/shared';
import { addNoteModifiers } from '../note-modifiers';
import {
  buildConstructionBody,
  buildConstructionParts,
} from './build-construction-body';
import { verticalObstacles } from './construction-obstacles';
import { drawPart, partPositions } from './draw-part';
import type {
  OpenEngravingConstruction,
  OpenEngravingPart,
} from './open-engraving-construction';
import { partName } from './open-engraving-test-support';
import { resolveGroupEngraving } from './resolve-group-engraving';

export interface Drawing {
  readonly key: string;
  readonly construction: OpenEngravingConstruction;
  readonly positions: readonly StaffPosition[];
  readonly parts: readonly NeumeGeometry[];
  readonly body: NeumeGeometry;
  readonly bottomStaffY: number;
}

export function drawConstruction(
  construction: OpenEngravingConstruction,
  pitches: readonly number[],
  key: string,
  leftX = 50,
  bottomStaffY = 140,
): Drawing {
  const positions = pitches.map(staffPosition);
  return {
    key,
    construction,
    positions,
    parts: buildConstructionParts(construction, positions, leftX, bottomStaffY),
    body: buildConstructionBody(construction, positions, leftX, bottomStaffY),
    bottomStaffY,
  };
}

/** Resolves a group through the single entry point, then draws it. */
export function drawGroup(
  pitches: readonly number[],
  key = pitches.join(','),
  leftX = 50,
  bottomStaffY = 140,
): Drawing {
  const construction = resolveGroupEngraving({
    positions: pitches.map(staffPosition),
    appearance: pitches.map(() => ({})),
  });
  return drawConstruction(construction, pitches, key, leftX, bottomStaffY);
}

type Point = readonly [number, number];

/** The four corners of a rectangle, clockwise in screen coordinates. */
function corners({ x, y, width, height }: LayoutBounds): Point[] {
  return [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
}

/**
 * A path's outline, flattened: `M`, `L`, `H`, `V`, `C`, `Q` and `Z` with
 * absolute coordinates, as every recipe writes them. Curves become 16
 * segments each. Returns one ring per subpath.
 */
export function flatten(d: string): Point[][] {
  const tokens = d.match(/[MLHVCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const rings: Point[][] = [];
  let ring: Point[] = [];
  let at: Point = [0, 0];
  let index = 0;
  let command = '';
  const number = () => {
    const value = Number(tokens[index++]);
    if (!Number.isFinite(value)) throw new Error(`Bad path: ${d}`);
    return value;
  };
  const point = (): Point => [number(), number()];
  while (index < tokens.length) {
    const token = tokens[index] ?? '';
    if (/[MLHVCQZ]/.test(token)) {
      command = token;
      index++;
      if (command === 'Z') {
        if (ring.length) rings.push(ring);
        ring = [];
      }
      continue;
    }
    switch (command) {
      case 'M':
        if (ring.length) rings.push(ring);
        at = point();
        ring = [at];
        command = 'L';
        break;
      case 'L':
        at = point();
        ring.push(at);
        break;
      case 'H':
        at = [number(), at[1]];
        ring.push(at);
        break;
      case 'V':
        at = [at[0], number()];
        ring.push(at);
        break;
      case 'C': {
        const [a, b, c] = [point(), point(), point()];
        const from = at;
        for (let step = 1; step <= 16; step++) {
          const t = step / 16;
          const s = 1 - t;
          ring.push([
            s ** 3 * from[0] +
              3 * s * s * t * a[0] +
              3 * s * t * t * b[0] +
              t ** 3 * c[0],
            s ** 3 * from[1] +
              3 * s * s * t * a[1] +
              3 * s * t * t * b[1] +
              t ** 3 * c[1],
          ]);
        }
        at = c;
        break;
      }
      case 'Q': {
        const [a, c] = [point(), point()];
        const from = at;
        for (let step = 1; step <= 16; step++) {
          const t = step / 16;
          const s = 1 - t;
          ring.push([
            s * s * from[0] + 2 * s * t * a[0] + t * t * c[0],
            s * s * from[1] + 2 * s * t * a[1] + t * t * c[1],
          ]);
        }
        at = c;
        break;
      }
      default:
        throw new Error(`Unsupported path command ${command} in ${d}`);
    }
  }
  if (ring.length) rings.push(ring);
  return rings;
}

function rings(shape: InkShape): Point[][] {
  return shape.kind === 'rect' ? [corners(shape.bounds)] : flatten(shape.d);
}

function inside([px, py]: Point, ring: readonly Point[]): boolean {
  let winding = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i] ?? [0, 0];
    const [bx, by] = ring[(i + 1) % ring.length] ?? [0, 0];
    const cross = (bx - ax) * (py - ay) - (px - ax) * (by - ay);
    if (ay <= py && by > py && cross > 0) winding++;
    else if (ay > py && by <= py && cross < 0) winding--;
  }
  return winding !== 0;
}

function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const orient = (p: Point, q: Point, r: Point) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const [d1, d2, d3, d4] = [
    orient(c, d, a),
    orient(c, d, b),
    orient(a, b, c),
    orient(a, b, d),
  ];
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * Whether a rectangle touches a painted shape: a corner inside the shape, a
 * vertex of the outline inside the rectangle, or crossing edges.
 */
export function touchesInk(bounds: LayoutBounds, shape: InkShape): boolean {
  const box = shape.bounds;
  if (
    bounds.x > box.x + box.width ||
    bounds.x + bounds.width < box.x ||
    bounds.y > box.y + box.height ||
    bounds.y + bounds.height < box.y
  )
    return false;
  const square = corners(bounds);
  return rings(shape).some(
    (ring) =>
      square.some((corner) => inside(corner, ring)) ||
      ring.some(
        ([px, py]) =>
          px >= bounds.x &&
          px <= bounds.x + bounds.width &&
          py >= bounds.y &&
          py <= bounds.y + bounds.height,
      ) ||
      ring.some((a, i) => {
        const b = ring[(i + 1) % ring.length] ?? a;
        return square.some((c, j) =>
          segmentsCross(a, b, c, square[(j + 1) % 4] ?? c),
        );
      }),
  );
}

/** A target's convex outline: its pointer shape when it has one. */
function targetOutline(note: NoteGeometry): Point[] {
  const shape = note.hitShape;
  if (!shape) return corners(note.hitBounds);
  const [ring] = rings(shape);
  if (!ring) throw new Error('An empty pointer shape');
  return ring;
}

/**
 * Whether two convex outlines overlap with positive area (separating axis);
 * outlines that only share an edge or a point do not.
 */
export function convexOverlap(a: readonly Point[], b: readonly Point[]) {
  for (const polygon of [a, b])
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i] ?? [0, 0];
      const q = polygon[(i + 1) % polygon.length] ?? p;
      const axis: Point = [q[1] - p[1], p[0] - q[0]];
      if (axis[0] === 0 && axis[1] === 0) continue;
      const project = (points: readonly Point[]) =>
        points.map(([x, y]) => x * axis[0] + y * axis[1]);
      const [pa, pb] = [project(a), project(b)];
      const scale = Math.hypot(axis[0], axis[1]);
      if (
        Math.min(Math.max(...pa), Math.max(...pb)) -
          Math.max(Math.min(...pa), Math.min(...pb)) <=
        1e-6 * scale
      )
        return false;
    }
  return true;
}

function boxesOverlap(a: LayoutBounds, b: LayoutBounds): boolean {
  return (
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1e-6 &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1e-6
  );
}

/** Pairs of indexes whose intervals `[low, high]` meet, by a sweep. */
function* meetingPairs(
  spans: readonly (readonly [number, number])[],
): Generator<readonly [number, number]> {
  const order = spans.map((_, index) => index);
  order.sort((i, j) => (spans[i]?.[0] ?? 0) - (spans[j]?.[0] ?? 0));
  const open: number[] = [];
  for (const index of order) {
    const [low] = spans[index] ?? [0, 0];
    for (let k = open.length - 1; k >= 0; k--)
      if ((spans[open[k] ?? 0]?.[1] ?? 0) < low) open.splice(k, 1);
    for (const other of open) yield [other, index];
    open.push(index);
  }
}

/** The area two rectangles share (0 when they only touch or are apart). */
function sharedArea(a: LayoutBounds, b: LayoutBounds): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return width > 0 && height > 0 ? width * height : 0;
}

/**
 * The Torculus pairs the approved builder overlaps when drawn alone, found
 * by enumerating its intervals (1 to 12 steps up and down): its first and
 * third targets when the third note is within a step of the first (the
 * exception the CN-5B-2 review authorized), and its first and second
 * targets for the one contour up two, down one (found while narrowing the
 * exception; accepted by the owner at the review of `ab07c7b`).
 */
export const approvedTorculusOverlaps: readonly (readonly [number, number])[] =
  [
    [0, 2],
    [0, 1],
  ];

/**
 * The only exception to the zero-overlap criterion (CN-5B plan, section
 * 10, as amended in CN-5B-2 review): an existing overlap of the approved
 * Torculus's own targets. A composed pair qualifies only if it is one of
 * `approvedTorculusOverlaps` in a Torculus part, both targets are
 * rectangles, the same pair overlaps when the part is drawn alone by its
 * approved builder, and the composed overlap is no larger than that
 * standalone overlap. Every other overlap, within a part or across parts,
 * remains a failure.
 */
export function isAuthorizedTorculusOverlap(
  drawing: Drawing,
  partIndex: number,
  first: number,
  second: number,
): boolean {
  const part = drawing.construction.parts[partIndex];
  if (!part || partName(part) !== 'torculus') return false;
  const [i, j] = [first - part.notes.start, second - part.notes.start];
  if (!approvedTorculusOverlaps.some(([a, b]) => a === i && b === j))
    return false;
  const [a, b] = [drawing.body.notes[first], drawing.body.notes[second]];
  if (!a || !b || a.hitShape || b.hitShape) return false;
  const alone = drawPart(
    part,
    partPositions(part, drawing.positions),
    0,
    drawing.bottomStaffY,
  );
  const [aloneA, aloneB] = [alone.notes[i], alone.notes[j]];
  if (!aloneA || !aloneB || aloneA.hitShape || aloneB.hitShape) return false;
  const standalone = sharedArea(aloneA.hitBounds, aloneB.hitBounds);
  return standalone > 0 && sharedArea(a.hitBounds, b.hitBounds) <= standalone;
}

/**
 * Fails unless every note has exactly one non-empty target, no two targets
 * of the group overlap (the only exception is
 * `isAuthorizedTorculusOverlap`), and no two parts' ink overlaps with
 * positive area (parts that meet at a join only touch).
 */
export function checkTargetsAndInk(drawing: Drawing) {
  const { key, positions, parts, body, construction } = drawing;
  const fail = (message: string) => expect.unreachable(`${key}: ${message}`);
  if (body.notes.length !== positions.length) fail('one note per pitch');
  body.notes.forEach((note, index) => {
    if (!(note.hitBounds.width > 0 && note.hitBounds.height > 0))
      fail(`note ${index} has an empty target`);
  });
  const partOf = construction.parts.flatMap((part, index) =>
    Array.from({ length: part.notes.count }, () => index),
  );
  const outlines = body.notes.map(targetOutline);
  for (const [a, b] of meetingPairs(
    body.notes.map((n) => [n.hitBounds.x, n.hitBounds.x + n.hitBounds.width]),
  )) {
    if (!convexOverlap(outlines[a] ?? [], outlines[b] ?? [])) continue;
    const [i, j] = a < b ? [a, b] : [b, a];
    const part = partOf[i] ?? -1;
    if (part === partOf[j] && isAuthorizedTorculusOverlap(drawing, part, i, j))
      continue;
    fail(`targets of notes ${i} and ${j} overlap`);
  }
  const boxes = parts.map((part) => getInkBounds(part.ink));
  for (const [i, j] of meetingPairs(
    boxes.map((box) => [box.x, box.x + box.width]),
  ))
    if (boxesOverlap(boxes[i] ?? boxes[0], boxes[j] ?? boxes[0]))
      fail(`ink of parts ${i} and ${j} overlaps`);
}

/** The bottom of a part's drawn left stem: its `V… H<left> Z` closing run. */
export function stemBottom(part: NeumeGeometry): number {
  const [ink] = part.ink;
  const match =
    ink?.kind === 'path' && /V(-?[\d.]+) H(-?[\d.]+) Z$/.exec(ink.d);
  if (!match) throw new Error('No left stem in this part');
  return Number(match[1]);
}

/** The top of a part's drawn left stem: its path's starting point. */
export function stemTop(part: NeumeGeometry): number {
  const [ink] = part.ink;
  const match = ink?.kind === 'path' && /^M(-?[\d.]+),(-?[\d.]+)/.exec(ink.d);
  if (!match) throw new Error('No left stem in this part');
  return Number(match[2]);
}

const hasLeftStem = (part: OpenEngravingPart) =>
  part.type === 'element' &&
  (part.element === 'clivis' || part.element === 'porrectus');

/** Shafts each part declares (partShafts), by its drawn name. */
function ownShafts(part: OpenEngravingPart): number {
  switch (partName(part)) {
    case 'podatus':
    case 'climacus':
      return 1;
    case 'clivis':
    case 'porrectus':
    case 'torculus':
      return 2;
    default:
      return 0;
  }
}

/** The parts of `rect` that no rectangle of `cover` covers. */
export function uncovered(
  rect: LayoutBounds,
  cover: readonly LayoutBounds[],
): LayoutBounds[] {
  const xs = [rect.x, rect.x + rect.width];
  const ys = [rect.y, rect.y + rect.height];
  for (const c of cover) {
    xs.push(c.x, c.x + c.width);
    ys.push(c.y, c.y + c.height);
  }
  const cut = (values: number[], low: number, high: number) =>
    [...new Set(values)]
      .filter((v) => v >= low && v <= high)
      .sort((a, b) => a - b);
  const [cx, cy] = [
    cut(xs, rect.x, rect.x + rect.width),
    cut(ys, rect.y, rect.y + rect.height),
  ];
  const cells: LayoutBounds[] = [];
  for (let i = 0; i + 1 < cx.length; i++)
    for (let j = 0; j + 1 < cy.length; j++) {
      const [x0, x1, y0, y1] = [
        cx[i] ?? 0,
        cx[i + 1] ?? 0,
        cy[j] ?? 0,
        cy[j + 1] ?? 0,
      ];
      const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
      if (
        !cover.some(
          (c) =>
            mx > c.x && mx < c.x + c.width && my > c.y && my < c.y + c.height,
        )
      )
        cells.push({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
    }
  return cells;
}

export interface RisingStem {
  readonly part: number;
  /** The lengthened stem's ink: the shaft's column, stroke top to bottom. */
  readonly stem: LayoutBounds;
  /** Its final portion, from the preceding head's centre to its underside. */
  readonly final: LayoutBounds;
  /** The preceding (lower) head. */
  readonly preceding: LayoutBounds;
  /** The parts of the stem that no declared obstacle covers. */
  readonly exposed: readonly LayoutBounds[];
}

/** Each rising Porrectus's stem, and what the obstacles leave of it. */
export function risingStems({
  construction,
  parts,
  body,
}: Drawing): RisingStem[] {
  const obstacles = verticalObstacles(construction, {
    ...body,
    bounds: getInkBounds(body.ink),
  });
  return construction.parts.flatMap((part, index) => {
    const geometry = parts[index];
    const first = body.notes[part.notes.start];
    const preceding = body.notes[part.notes.start - 1];
    if (
      part.junction !== 'rising-porrectus' ||
      !geometry ||
      !first ||
      !preceding
    )
      return [];
    const shaft = obstacles
      .slice(body.notes.length)
      .find((s) => s.x === geometry.bounds.x && s.y === first.anchorY);
    if (!shaft) throw new Error(`part ${index} has no rising shaft`);
    const bottom = stemBottom(geometry);
    const top = stemTop(geometry);
    const stem = {
      x: shaft.x,
      y: top,
      width: shaft.width,
      height: bottom - top,
    };
    return [
      {
        part: index,
        stem,
        final: {
          x: shaft.x,
          y: preceding.anchorY,
          width: shaft.width,
          height: bottom - preceding.anchorY,
        },
        preceding: preceding.head.bounds,
        exposed: uncovered(stem, obstacles),
      },
    ];
  });
}

/**
 * Obstacle coverage, placement and order for a drawing (ADR 0030, CN-4d):
 * every head first, in note order; then exactly the shafts each part and
 * junction declares, none missing and none duplicated; each left stem's
 * shaft at the stem's column and spanning it. A rising Porrectus's shaft,
 * like its ancestor `resupinus-stem`'s, ends at the preceding head's
 * centre: the stem's final portion (to that head's underside) stands beside
 * the head, at its right edge, and is covered only where the Porrectus's
 * own first-head obstacle happens to reach it. So geometric coverage of the
 * stem is not claimed: what is checked is that nothing but (part of) that
 * final portion is ever exposed. Sufficient clearance for sign placement is
 * checked separately (`checkRisingClearance`).
 */
export function checkObstacles(drawing: Drawing) {
  const { key, construction, parts, body } = drawing;
  const fail = (message: string) => expect.unreachable(`${key}: ${message}`);
  const ink = getInkBounds(body.ink);
  const obstacles = verticalObstacles(construction, { ...body, bounds: ink });
  const heads = body.notes.map((note) => note.head.bounds);
  if (
    JSON.stringify(obstacles.slice(0, heads.length)) !== JSON.stringify(heads)
  )
    fail('heads come first, in note order');
  const shafts = obstacles.slice(heads.length);
  // A later part's left stem is declared by its junction instead of the
  // part (a rising Porrectus's lengthened one included), so the count per
  // part does not depend on its junction.
  const expected = construction.parts.reduce(
    (sum, part) => sum + ownShafts(part),
    0,
  );
  if (shafts.length !== expected)
    fail(`${shafts.length} shafts, expected ${expected}`);
  for (const rising of risingStems(drawing)) {
    const { final, preceding, exposed } = rising;
    // The final portion stands at the preceding head's right edge, within
    // its height: beside it, not through it.
    if (
      final.x !== preceding.x + preceding.width ||
      final.y < preceding.y ||
      final.y + final.height > preceding.y + preceding.height
    )
      fail(`part ${rising.part}: the stem's end stands beside the head`);
    for (const cell of exposed)
      if (
        cell.x < final.x ||
        cell.x + cell.width > final.x + final.width ||
        cell.y < final.y ||
        cell.y + cell.height > final.y + final.height
      )
        fail(`part ${rising.part}: stem exposed outside its final portion`);
  }
  construction.parts.forEach((part, index) => {
    const geometry = parts[index];
    const first = body.notes[part.notes.start];
    if (!geometry || !first || !hasLeftStem(part)) return;
    const bottom = stemBottom(geometry);
    const shaft = shafts.find(
      (s) => s.x === geometry.bounds.x && s.y === first.anchorY,
    );
    if (!shaft) return fail(`part ${index} has no left-stem shaft`);
    const reach = shaft.y + shaft.height;
    if (part.junction === 'rising-porrectus') {
      const preceding = body.notes[part.notes.start - 1];
      if (!preceding || reach !== preceding.anchorY)
        fail(`part ${index}: the rising stem's shaft ends at the head`);
    } else if (reach < bottom) fail(`part ${index}: shaft short of its stem`);
    if (part.junction && part.type === 'element') {
      const stem = clivisStemLength(
        Math.round(
          ((body.notes[part.notes.start + 1]?.anchorY ?? 0) - first.anchorY) /
            12,
        ),
      );
      if (
        part.junction !== 'rising-porrectus' &&
        reach !== first.anchorY + stem
      )
        fail(`part ${index}: a later stem's shaft has its own length`);
    }
  });
}

/**
 * Places a vertical episema on each note in turn, through production sign
 * placement with the construction's obstacles, and fails if a tick touches
 * the body's painted ink. Sign placement uses the group's figure key, or
 * none for an unnamed group: the figure-optional policy of CN-5B-3
 * (CN-5A.3 design, section 4.1). CN-5B-2 used a neutral 'punctum' here.
 */
export function checkVerticalEpisemata(
  { key, construction, positions, body, bottomStaffY }: Drawing,
  notes: readonly number[] = positions.map((_, index) => index),
) {
  const staffed = addLedgerLines(body, positions, bottomStaffY);
  for (const index of notes) {
    const marks: NoteAppearance[] = positions.map((_, i) =>
      i === index ? { verticalEpisema: true } : {},
    );
    let signed: NeumeGeometry;
    try {
      signed = addNoteModifiers(
        staffed,
        marks,
        bottomStaffY,
        figureKey(positions),
        construction,
      );
    } catch (error) {
      return expect.unreachable(`${key}: note ${index}: ${String(error)}`);
    }
    const tick = signed.ink.at(-1);
    if (!tick || tick.kind !== 'rect' || !tick.rasterization)
      return expect.unreachable(`${key}: note ${index}: no tick`);
    const touched = staffed.ink.findIndex((shape) =>
      touchesInk(tick.bounds, shape),
    );
    if (touched >= 0)
      expect.unreachable(`${key}: note ${index}: tick touches ink ${touched}`);
  }
}

/** A drawn group's figure key, or null when it has none (CN-5B-3). */
function figureKey(positions: readonly StaffPosition[]): GeometryKind | null {
  return classifyContour(positions.map((staffPosition) => ({ staffPosition })));
}

/** Production's vertical-episema clearance (`overlaps` in note-modifiers). */
const signClearance = 2;

/**
 * The vertical-episema candidates production tries for a note, mirrored
 * from `addNoteModifiers` (below then above; columns 0, −9, 9, −15, 15;
 * distances 10 to 30). `checkRisingClearance` confirms every placed tick
 * is one of them, so the mirror cannot drift silently.
 */
export function episemaCandidates(note: NoteGeometry): LayoutBounds[] {
  const candidates: LayoutBounds[] = [];
  for (const below of [true, false])
    for (const offsetX of [0, -9, 9, -15, 15])
      for (const distance of [10, 14, 18, 22, 26, 30])
        candidates.push({
          x: note.anchorX + offsetX - 0.75,
          y: note.anchorY + (below ? distance : -distance - 7),
          width: 1.5,
          height: 7,
        });
  return candidates;
}

function near(a: LayoutBounds, b: LayoutBounds, clearance: number): boolean {
  return (
    a.x < b.x + b.width + clearance &&
    a.x + a.width + clearance > b.x &&
    a.y < b.y + b.height + clearance &&
    a.y + a.height + clearance > b.y
  );
}

/**
 * Production's same-column rule, mirrored from `addNoteModifiers`: a tick
 * never passes another head within 7 units of its note's column. Ledger,
 * staff-line and sign rules are left out, so a candidate this admits may
 * still be refused: the check that uses it is conservative.
 */
function inOwnColumn(
  notes: readonly NoteGeometry[],
  index: number,
  candidate: LayoutBounds,
): boolean {
  const note = notes[index];
  if (!note) return false;
  return notes.every((other, otherIndex) => {
    if (otherIndex === index || Math.abs(other.anchorX - note.anchorX) > 7)
      return true;
    return other.anchorY > note.anchorY
      ? candidate.y + candidate.height <= other.head.bounds.y - 2
      : candidate.y >= other.head.bounds.y + other.head.bounds.height + 2;
  });
}

/** Gap between two rectangles (0 when they touch or overlap). */
export function gapBetween(a: LayoutBounds, b: LayoutBounds): number {
  const dx = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const dy = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  return Math.hypot(dx, dy);
}

/**
 * Sign-placement clearance around each rising Porrectus's stem, separate
 * from geometric coverage:
 *
 * - No candidate of any note that production's obstacle and same-column
 *   rules admit comes within production's clearance of an exposed part of
 *   the stem. The exposed portion therefore never changes which candidate
 *   is chosen: placement is what it would be were it declared.
 * - With a vertical episema on each note in turn, and on every note at
 *   once, the placed ticks are production candidates, and each keeps at
 *   least production's clearance from the whole stem (final portion
 *   included) and touches no painted ink.
 *
 * Returns the smallest gap from a placed tick to the stem.
 */
export function checkRisingClearance(drawing: Drawing): number {
  const { key, construction, positions, body, bottomStaffY } = drawing;
  const fail = (message: string) => expect.unreachable(`${key}: ${message}`);
  const stems = risingStems(drawing);
  const obstacles = verticalObstacles(construction, {
    ...body,
    bounds: getInkBounds(body.ink),
  });
  for (const { part, exposed } of stems)
    body.notes.forEach((note, index) => {
      for (const candidate of episemaCandidates(note))
        if (
          exposed.some((cell) => near(candidate, cell, signClearance)) &&
          !obstacles.some((o) => near(candidate, o, signClearance)) &&
          inOwnColumn(body.notes, index, candidate)
        )
          fail(
            `part ${part}: note ${index}'s candidate ${JSON.stringify(candidate)} is decided by the exposed stem`,
          );
    });
  const staffed = addLedgerLines(body, positions, bottomStaffY);
  const markings: NoteAppearance[][] = [
    ...positions.map((_, index) =>
      positions.map((__, i): NoteAppearance =>
        i === index ? { verticalEpisema: true } : {},
      ),
    ),
    positions.map((): NoteAppearance => ({ verticalEpisema: true })),
  ];
  let smallest = Infinity;
  markings.forEach((marks, m) => {
    let signed: NeumeGeometry;
    try {
      signed = addNoteModifiers(
        staffed,
        marks,
        bottomStaffY,
        figureKey(positions),
        construction,
      );
    } catch (error) {
      return fail(`marking ${m}: ${String(error)}`);
    }
    const ticks = signed.ink.slice(staffed.ink.length);
    ticks.forEach((tick) => {
      const owner = signed.notes.findIndex(
        (note, index) =>
          marks[index]?.verticalEpisema &&
          episemaCandidates(note).some(
            (c) => JSON.stringify(c) === JSON.stringify(tick.bounds),
          ),
      );
      if (owner < 0) fail(`marking ${m}: a tick that is not a candidate`);
      if (staffed.ink.some((shape) => touchesInk(tick.bounds, shape)))
        fail(`marking ${m}: a tick touches ink`);
      for (const { part, stem } of stems) {
        const gap = gapBetween(tick.bounds, stem);
        smallest = Math.min(smallest, gap);
        if (gap < signClearance)
          fail(`marking ${m}: a tick within ${gap} of part ${part}'s stem`);
      }
    });
  });
  return smallest;
}
