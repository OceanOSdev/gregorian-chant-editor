import { staffPosition } from '../../../src/editor/domain/chant-document';
import { intraSyllableInkGap } from '../../../src/editor/layout/horizontal-system-composition';
import { buildVirga } from '../../../src/editor/layout/neumes/authored-forms';
import { buildClimacus } from '../../../src/editor/layout/neumes/climacus';
import { buildPorrectusFlexus } from '../../../src/editor/layout/neumes/compound-directional';
import {
  buildDiamondTail,
  descendingDiamondCenters,
} from '../../../src/editor/layout/neumes/diamonds';
import { buildLiquescent } from '../../../src/editor/layout/neumes/liquescent';
import { buildPodatusOrClivis } from '../../../src/editor/layout/neumes/podatus-clivis';
import { buildPorrectus } from '../../../src/editor/layout/neumes/porrectus';
import { buildPunctum } from '../../../src/editor/layout/neumes/punctum';
import { buildScandicusOrTorculus } from '../../../src/editor/layout/neumes/scandicus-torculus';
import {
  engravingStaffStep,
  geometryContext,
  getInkBounds,
  type InkShape,
  type NoteGeometry,
} from '../../../src/editor/layout/neumes/shared';
import type { CutSize, Part, Position } from './model';

/**
 * Experimental engraving of a resolved group (CN-5A part 3).
 *
 * Every part is drawn by its production builder, unchanged. What is
 * experimental is how a part is placed against the part before it: the
 * junction. Each junction below restates one production junction's
 * arithmetic outside the figure it was written for, or is new. The report
 * (docs/research/cn-5a/README.md, “Junctions”) says which is which.
 *
 * Only ink is produced. Pointer targets, signs, ledgers and lyric anchors
 * are out of scope here.
 */
export type ExperimentalJunction =
  /** New: authored neumatic cut, 12 (small) or 24 (large) units of space. */
  | 'cut'
  /**
   * A boundary between two figures that strategy 1 or 2 chose: the two are
   * separate neumes of one syllable, spaced by production's ink gap for
   * those (ADR 0026), never joined.
   */
  | 'figure'
  /** `repeated-head` restated: the next head 18 units after the last head. */
  | 'unison'
  /** `resupinus-gap` restated: last diamond centre + 7 + 6. */
  | 'after-diamonds'
  /**
   * `resupinus-stem` restated: Porrectus one column on, its left stem
   * lengthened to the underside of the preceding head. Applied after any
   * square part that ends below the stroke's first note (CN-5A.3).
   */
  | 'punctum-porrectus'
  /** `subpunctis-tail` restated in the frame of the preceding column. */
  | 'tail'
  /** `staircase-column` / `flexus-column` restated: the next 12-unit column. */
  | 'column';

interface Drawn {
  readonly notes: readonly NoteGeometry[];
  readonly ink: readonly InkShape[];
}

export interface PlacedPart extends Drawn {
  readonly part: Part;
  readonly junction: ExperimentalJunction | null;
  /** Capabilities the drawing substituted for (see the report). */
  readonly substituted?: string;
}

const cutSpace: Record<CutSize, number> = { small: 12, large: 24 };

function pitches(part: Part, positions: readonly Position[]) {
  return positions
    .slice(part.start, part.start + part.count)
    .map(staffPosition);
}

function diamonds(
  columnX: number,
  apex: Position,
  tail: readonly Position[],
  bottomStaffY: number,
): Drawn {
  const apexPosition = staffPosition(apex);
  const { x, y, move, shape } = geometryContext(
    [apexPosition],
    columnX,
    bottomStaffY,
  );
  const centers = descendingDiamondCenters(
    apexPosition,
    apexPosition,
    tail.map(staffPosition),
  );
  const cut = (12 + centers[0][0] - 7) / 2;
  const notes = buildDiamondTail(centers, cut, x, y, move, shape);
  return { notes, ink: notes.map((note) => note.head) };
}

function drawAt(
  part: Part,
  positions: readonly Position[],
  x: number,
  bottomStaffY: number,
): Drawn & { substituted?: string } {
  const own = pitches(part, positions);
  switch (part.type) {
    case 'pu':
      return buildPunctum(own, x, bottomStaffY);
    case 'q':
      return {
        ...buildPunctum(own, x, bottomStaffY),
        substituted: 'standalone quilisma head (drawn as a Punctum)',
      };
    case 'vi':
      return buildVirga(own, x, bottomStaffY);
    case 'pes':
      return buildPodatusOrClivis('podatus', own, x, bottomStaffY);
    case 'lpes':
      return buildLiquescent('epiphonus', own, x, bottomStaffY);
    case 'cl':
      return buildPodatusOrClivis('clivis', own, x, bottomStaffY);
    case 'tor':
      return buildScandicusOrTorculus('torculus', own, x, bottomStaffY);
    case 'sc':
      return buildScandicusOrTorculus('scandicus', own, x, bottomStaffY);
    case 'por':
      return buildPorrectus(own, x, bottomStaffY);
    case 'pf':
      return buildPorrectusFlexus(own, x, bottomStaffY);
    case 'cli': {
      if (part.count <= 5) return buildClimacus(own, x, bottomStaffY);
      // `buildClimacus` stops at four diamonds; its diamond spacing does not.
      const head = buildClimacus(own.slice(0, 3), x, bottomStaffY);
      const tail = diamonds(
        x,
        positions[part.start],
        positions.slice(part.start + 1, part.start + part.count),
        bottomStaffY,
      );
      return {
        notes: [head.notes[0], ...tail.notes],
        ink: [head.ink[0], ...tail.ink],
        substituted: 'Climacus beyond four diamonds (tail spacing extended)',
      };
    }
    case 'tail':
      throw new Error('A diamond tail is placed by its junction');
  }
}

/** Place every part of a resolved group, left to right, from x = 0. */
export function placeParts(
  parts: readonly Part[],
  positions: readonly Position[],
  cuts: ReadonlyMap<number, CutSize>,
  bottomStaffY: number,
  figureStarts: readonly number[] = [],
): PlacedPart[] {
  const placed: PlacedPart[] = [];
  for (const part of parts) {
    const before = placed.at(-1);
    if (!before) {
      placed.push({
        part,
        junction: null,
        ...drawAt(part, positions, 0, bottomStaffY),
      });
      continue;
    }
    const bounds = getInkBounds(before.ink);
    const right = bounds.x + bounds.width;
    const last = before.notes.at(-1);
    if (!last) throw new Error('A part has at least one note');
    const lastPitch = positions[part.start - 1];
    const afterDiamonds =
      before.part.type === 'tail' || before.part.type === 'cli';
    const cut = cuts.get(part.start);
    const figure = figureStarts.includes(part.start);
    if (part.type === 'tail') {
      if (cut || figure || afterDiamonds)
        throw new Error('A diamond tail follows a square part directly');
      placed.push({
        part,
        junction: 'tail',
        ...diamonds(
          right - 12,
          lastPitch,
          positions.slice(part.start, part.start + part.count),
          bottomStaffY,
        ),
      });
      continue;
    }
    const first = positions[part.start];
    let junction: ExperimentalJunction;
    let x: number;
    if (cut) {
      junction = 'cut';
      x = right + cutSpace[cut];
    } else if (figure) {
      junction = 'figure';
      x = right + intraSyllableInkGap;
    } else if (afterDiamonds) {
      junction = 'after-diamonds';
      x = last.anchorX + 7 + 6;
    } else if (first === lastPitch) {
      junction = 'unison';
      x = right + 6;
    } else if (part.type === 'por' && first > lastPitch) {
      // CN-5A.3: any square part that ends below the stroke, not only a
      // Punctum. With a Punctum before it this is `resupinus-stem` exactly.
      junction = 'punctum-porrectus';
      x = right;
      const rise = (first - lastPitch) * engravingStaffStep;
      placed.push({
        part,
        junction,
        ...buildPorrectus(pitches(part, positions), x, bottomStaffY, rise + 6),
      });
      continue;
    } else {
      junction = 'column';
      x = right;
    }
    placed.push({
      part,
      junction,
      ...drawAt(part, positions, x, bottomStaffY),
    });
  }
  return placed;
}

const staffGap = 2 * engravingStaffStep;

function inkSvg(shape: InkShape): string {
  if (shape.kind === 'path') return `<path d="${shape.d}"/>`;
  const { x, y, width, height } = shape.bounds;
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${shape.radius}"/>`;
}

export interface RenderRow {
  readonly label: string;
  readonly parts: readonly Part[];
  readonly cuts: ReadonlyMap<number, CutSize>;
  /** Figure boundaries the strategy itself spaces apart (strategies 1, 2). */
  readonly figureStarts?: readonly number[];
  /** This row's own pitches, where a sheet shows different groups. */
  readonly positions?: readonly Position[];
}

/**
 * One SVG: a staff per row, the group drawn on it, and a tick under the
 * start of each part: long and red at the first note and at a given cut,
 * medium and blue where the strategy itself starts a separately spaced
 * figure, short and grey at a boundary inside a construction.
 */
export function renderRows(
  title: string,
  positions: readonly Position[],
  rows: readonly RenderRow[],
): { svg: string; substituted: string[] } {
  const rowHeight = 230;
  const left = 30;
  const substituted = new Set<string>();
  // Room for the title and labels at roughly 7 units per character.
  let width =
    2 * left +
    7 * Math.max(title.length, ...rows.map((row) => row.label.length));
  const body = rows.map((row, index) => {
    const top = 34 + index * rowHeight;
    const bottomStaffY = top + 78 + 3 * staffGap;
    const placed = placeParts(
      row.parts,
      row.positions ?? positions,
      row.cuts,
      bottomStaffY,
      row.figureStarts,
    );
    for (const part of placed)
      if (part.substituted) substituted.add(part.substituted);
    const ink = placed.flatMap((part) => part.ink);
    const bounds = getInkBounds(ink);
    width = Math.max(width, bounds.x + bounds.width + 2 * left);
    const ticks = placed
      .map((part) => {
        const x = getInkBounds(part.ink).x;
        const long = part.junction === 'cut' || part.junction === null;
        const figure = part.junction === 'figure';
        return `<line x1="${x}" x2="${x}" y1="${bottomStaffY + 52}" y2="${bottomStaffY + (long ? 68 : figure ? 64 : 60)}" stroke="${long ? '#b00020' : figure ? '#1f5fbf' : '#5a6b7b'}" stroke-width="1.5"/>`;
      })
      .join('');
    return { top, bottomStaffY, ink: ink.map(inkSvg).join(''), ticks, row };
  });
  const height = 34 + rows.length * rowHeight;
  const rowsSvg = body
    .map(({ top, bottomStaffY, ink, ticks, row }) => {
      const lines = [0, 1, 2, 3]
        .map(
          (line) =>
            `<line x1="0" x2="${width - 2 * left}" y1="${bottomStaffY - line * staffGap}" y2="${bottomStaffY - line * staffGap}" stroke="#444" stroke-width="1"/>`,
        )
        .join('');
      return `<text x="${left}" y="${top + 12}" font-size="12" fill="#222">${escapeXml(row.label)}</text><g transform="translate(${left} 0)">${lines}<g fill="#000">${ink}</g>${ticks}</g>`;
    })
    .join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="sans-serif">
<rect width="100%" height="100%" fill="#fff"/>
<text x="${left}" y="18" font-size="13" font-weight="bold" fill="#000">${escapeXml(title)}</text>
${rowsSvg}
</svg>
`;
  return { svg, substituted: [...substituted] };
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
