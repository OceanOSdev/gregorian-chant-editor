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
import { addLedgerLines } from '../ledger-lines';
import { clivisStemLength } from '../neumes/podatus-clivis';
import {
  getInkBounds,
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

/**
 * Pairs of notes whose targets overlap when a part is drawn alone by its
 * approved builder (part-local indexes). The approved Torculus has one:
 * its first and third targets overlap when those notes are close in pitch.
 * Such a pair is the builder's, not a junction's.
 */
function ownOverlaps(drawing: Drawing, index: number): Set<string> {
  const part = drawing.construction.parts[index];
  if (!part) return new Set();
  const alone = drawPart(
    part,
    partPositions(part, drawing.positions),
    0,
    drawing.bottomStaffY,
  );
  const outlines = alone.notes.map(targetOutline);
  const pairs = new Set<string>();
  for (let i = 0; i < outlines.length; i++)
    for (let j = i + 1; j < outlines.length; j++)
      if (convexOverlap(outlines[i] ?? [], outlines[j] ?? []))
        pairs.add(`${i},${j}`);
  return pairs;
}

/**
 * Fails unless every note has exactly one non-empty target, no two targets
 * of the group overlap (except a pair the part's own builder overlaps when
 * the part is drawn alone), and no two parts' ink overlaps with positive
 * area (parts that meet at a join only touch).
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
  const allowed = new Map<number, Set<string>>();
  const outlines = body.notes.map(targetOutline);
  for (const [a, b] of meetingPairs(
    body.notes.map((n) => [n.hitBounds.x, n.hitBounds.x + n.hitBounds.width]),
  )) {
    if (!convexOverlap(outlines[a] ?? [], outlines[b] ?? [])) continue;
    const [i, j] = a < b ? [a, b] : [b, a];
    const part = partOf[i] ?? -1;
    const start = construction.parts[part]?.notes.start ?? 0;
    if (part === partOf[j]) {
      const own = allowed.get(part) ?? ownOverlaps(drawing, part);
      allowed.set(part, own);
      if (own.has(`${i - start},${j - start}`)) continue;
    }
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

/**
 * Obstacle coverage, placement and order for a drawing (ADR 0030, CN-4d):
 * every head first, in note order; then exactly the shafts each part and
 * junction declares, none missing and none duplicated; each left stem's
 * shaft at the stem's column and spanning it (a rising Porrectus's stem
 * down to the preceding head, whose own obstacle covers the rest).
 */
export function checkObstacles({ key, construction, parts, body }: Drawing) {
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
      const head = preceding?.head.bounds;
      if (!head || head.y + head.height < bottom)
        fail(`part ${index}: the preceding head covers the stem's end`);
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
 * the body's painted ink. The kind is a neutral stand-in ('punctum'), so no
 * kind-keyed refinement applies (CN-5A.3 design, section 4.1); sign
 * placement on unnamed groups is CN-5B-3's.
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
        'punctum',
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
