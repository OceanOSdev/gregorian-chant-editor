import { clivisStemLength } from '../neumes/podatus-clivis';
import type {
  LayoutBounds,
  NeumeGeometry,
  NoteGeometry,
} from '../neumes/shared';
import type { Junction } from './engraving-construction';
import { stepsBetween } from './junction-primitives';
import type {
  GeneralJunction,
  OpenEngravingConstruction,
  OpenEngravingPart,
} from './open-engraving-construction';

type Shaft = (x: number, top: number, bottom: number) => void;

/**
 * Vertical-episema obstacles of a resolved construction (ADR 0030; CN-4
 * plan, CN-4d). They are conservative collision partitions, not painted ink:
 * compound ink boxes include empty apertures, so every head and a narrow
 * shaft for each join stand in for them. The list is every head, then each
 * part's shafts in part order, a later part's junction before the part.
 * `geometry` is the body, with `bounds` its ink bounds.
 */
export function verticalObstacles(
  construction: OpenEngravingConstruction,
  geometry: NeumeGeometry,
): LayoutBounds[] {
  const obstacles = geometry.notes.map((note) => note.head.bounds);
  const shaft: Shaft = (x, top, bottom) => {
    if (bottom > top)
      obstacles.push({ x, y: top, width: 1.5, height: bottom - top });
  };
  for (const part of construction.parts) {
    const { start, count } = part.notes;
    const notes = geometry.notes.slice(start, start + count);
    if (part.junction)
      junctionShafts(
        part.junction,
        part,
        geometry.notes[start - 1],
        notes,
        shaft,
      );
    partShafts(part, notes, geometry, shaft);
  }
  return obstacles;
}

/** The join between adjacent notes: the lower note's right edge, ascending. */
function join(shaft: Shaft, previous: NoteGeometry, current: NoteGeometry) {
  const ascending = current.anchorY < previous.anchorY;
  shaft(
    ascending ? previous.x + previous.width - 1.5 : current.x,
    Math.min(previous.anchorY, current.anchorY),
    Math.max(previous.anchorY, current.anchorY),
  );
}

function chain(shaft: Shaft, notes: readonly NoteGeometry[]) {
  for (let index = 1; index < notes.length; index++)
    join(shaft, notes[index - 1], notes[index]);
}

/**
 * A part's own shafts. A left stem that begins the neume runs from the first
 * note to the bottom of the neume's ink; a later part's left stem belongs to
 * its junction.
 */
function partShafts(
  part: OpenEngravingPart,
  notes: readonly NoteGeometry[],
  geometry: NeumeGeometry,
  shaft: Shaft,
) {
  const [first] = notes;
  const bottom = geometry.bounds.y + geometry.bounds.height;
  const leftStem = () => {
    if (!part.junction) shaft(geometry.bounds.x, first.anchorY, bottom);
  };
  if (part.type === 'element') {
    switch (part.element) {
      case 'punctum':
      case 'diamond-tail':
        // Detached heads and diamonds: no join.
        return;
      case 'podatus':
        return join(shaft, notes[0], notes[1]);
      case 'clivis':
        leftStem();
        return join(shaft, notes[0], notes[1]);
      case 'porrectus':
        // The ribbon is covered by its two heads; the final ascent joins.
        leftStem();
        return join(shaft, notes[1], notes[2]);
      case 'climacus':
        return shaft(
          first.x + first.width - 1.5,
          first.anchorY,
          first.anchorY + 27,
        );
    }
  }
  switch (part.construction) {
    case 'scandicus-fitted':
    case 'torculus':
    case 'quilismatic-podatus':
    case 'quilismatic-scandicus':
      return chain(shaft, notes);
    case 'porrectus-flexus':
      leftStem();
      return chain(shaft, notes.slice(1));
    case 'authored-virga':
      // The descending right queue.
      return shaft(first.x + first.width - 1.5, first.anchorY, bottom);
    case 'cephalicus':
      // The left stem below the head; the right stroke lies in the terminal.
      return shaft(first.x, first.anchorY, bottom);
    case 'authored-inclinatum':
    case 'epiphonus':
    case 'augmentative-pes':
      // The heads already include every stroke.
      return;
    default: {
      // A new construction must state its obstacles here.
      const unhandled: never = part.construction;
      throw new Error(`Unhandled construction: ${String(unhandled)}`);
    }
  }
}

/**
 * The left stem a later part draws below its first head, at its own length:
 * a Clivis's, or a Porrectus's by its first interval. Other parts have none.
 */
function ownLeftStem(
  part: OpenEngravingPart,
  notes: readonly NoteGeometry[],
  shaft: Shaft,
) {
  if (
    part.type !== 'element' ||
    (part.element !== 'clivis' && part.element !== 'porrectus')
  )
    return;
  const [first, second] = notes;
  shaft(
    first.x,
    first.anchorY,
    first.anchorY + clivisStemLength(stepsBetween(first, second)),
  );
}

/** The shafts a junction owns, between the preceding note and its part. */
function junctionShafts(
  junction: Junction | GeneralJunction,
  part: OpenEngravingPart,
  preceding: NoteGeometry,
  notes: readonly NoteGeometry[],
  shaft: Shaft,
) {
  const [first] = notes;
  switch (junction) {
    case 'scandicus-adjacent-pes':
      // The partition keeps a join from the Punctum to the Podatus.
      return join(shaft, preceding, first);
    case 'flexus-column':
      // The Clivis left stem, at its own length.
      return ownLeftStem(part, notes, shaft);
    case 'resupinus-stem':
    case 'rising-porrectus':
      // The Porrectus left stem, down to the preceding head.
      return shaft(first.head.bounds.x, first.anchorY, preceding.anchorY);
    case 'adjacent-column':
    case 'after-diamonds':
    case 'unison-gap':
    case 'clear-gap':
      // Not joined; the joined part's own left stem, if it has one.
      return ownLeftStem(part, notes, shaft);
    case 'diamond-tail':
      // Detached diamonds: no join, no stem.
      return;
    case 'staircase-column':
    case 'subpunctis-tail':
    case 'resupinus-gap':
    case 'repeated-head':
      // Parts that are not joined.
      return;
    default: {
      const unhandled: never = junction;
      throw new Error(`Unhandled junction: ${String(unhandled)}`);
    }
  }
}
