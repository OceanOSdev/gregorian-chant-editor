import type {
  NoteAppearance,
  StaffPosition,
} from '../../domain/chant-document';
import { classifyContour } from '../../domain/classify-contour';
import {
  liquescentFigureFor,
  type NeumeLiquescence,
} from '../../domain/liquescence';
import type { GeometryKind } from '../neumes/shared';
import type { OpenEngravingConstruction } from './open-engraving-construction';
import {
  checkRequestShape,
  OpenEngravingRequestError,
  resolveOpenEngraving,
  resolveOpenEngravingTraced,
  type ResolutionWithProvenance,
} from './resolve-open-engraving';
import { resolveEngraving, type EngravingRequest } from './resolve-engraving';

/**
 * The single resolution entry point for any valid group (CN-5B plan,
 * CN-5B-1). A named figure resolves through today's `resolveEngraving`,
 * unchanged (design, section 2.3, step 1, rule G0); every other group through
 * the open procedure. Geometry resolves every group through it (CN-5B-3).
 */

/** What resolution of a group reads. It has no ID and no length bound. */
export interface GroupEngravingRequest {
  readonly positions: readonly StaffPosition[];
  readonly appearance: readonly NoteAppearance[];
  readonly liquescence?: NeumeLiquescence;
  /**
   * The group's figure key, when the caller already holds its figure (a
   * document group's derived figure, or a palette or preview figure). It
   * goes to `resolveEngraving` unchanged (rule G0), exactly as before
   * CN-5B-3; `liquescence` is then already part of the key and is not read.
   */
  readonly figure?: GeometryKind;
}

/**
 * The construction of a valid group. For a named figure this is exactly
 * what `resolveEngraving` returns for its figure key, with the same guards
 * and the same assumption that the figure is valid. For any other group the
 * contract of `resolveOpenEngravingTraced` applies, and liquescence is
 * rejected. Liquescence the named figure cannot carry is rejected too.
 */
export function resolveGroupEngraving(
  request: GroupEngravingRequest,
): OpenEngravingConstruction {
  const figure = request.figure ?? namedFigure(request);
  return figure
    ? resolveEngraving(engravingRequest(figure, request))
    : resolveOpenEngraving(request);
}

/** `resolveGroupEngraving` with each part's provenance (design, 2.7). */
export function resolveGroupEngravingTraced(
  request: GroupEngravingRequest,
): ResolutionWithProvenance {
  const figure = request.figure ?? namedFigure(request);
  if (!figure) return resolveOpenEngravingTraced(request);
  const construction = resolveEngraving(engravingRequest(figure, request));
  return {
    construction,
    provenance: construction.parts.map(() => ({ rule: 'G0' })),
  };
}

function engravingRequest(
  figure: GeometryKind,
  { positions, appearance }: GroupEngravingRequest,
): EngravingRequest {
  return { figure, positions, appearance };
}

/** The figure key of a named contour, or null for an unnamed group. */
function namedFigure(request: GroupEngravingRequest): GeometryKind | null {
  checkRequestShape(request);
  const { positions, liquescence } = request;
  const kind = classifyContour(
    positions.map((staffPosition) => ({ staffPosition })),
  );
  if (liquescence === undefined) return kind;
  const figure = kind && liquescentFigureFor(kind, liquescence);
  if (!figure) throw new OpenEngravingRequestError('liquescent');
  return figure;
}
