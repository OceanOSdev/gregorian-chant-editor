import { reconcileAccidentals } from '../domain/accidentals';
import type {
  ChantDocument,
  Neume,
  NoteGroup,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import {
  deriveScoreOrder,
  reanchorScoreOrder,
  hasValidDivisions,
  resolveScoreBoundary,
  semanticIds,
} from '../domain/divisions';
import {
  figureAs,
  groupOfFigure,
  hasGroupCardinality,
  validateGroup,
} from '../domain/neume';

/**
 * Inserts a group that is valid on its own merits (`validateGroup`): it
 * names no figure, so a group whose notes form any valid figure is accepted
 * as that figure. The caller's group object is what is stored. Callers that
 * intend a particular figure check it first (`insertFigure`, entry).
 */
function insertNeumeCandidate(
  document: ChantDocument,
  neume: NoteGroup,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  if (!hasValidDivisions(document) || validateGroup(neume).rejection)
    return document;
  let intent: ScoreInsertionBoundary;
  if (typeof boundary === 'number') {
    if (
      !Number.isInteger(boundary) ||
      boundary < 0 ||
      boundary > document.neumes.length
    )
      return document;
    const beforeNeumeId = document.neumes[boundary]?.id ?? null;
    if (
      document.divisions.some((d) => d.beforeNeumeId === beforeNeumeId) ||
      document.clefChanges.some((c) => c.beforeNeumeId === beforeNeumeId)
    )
      return document;
    intent = { beforeNeumeId, beforeDivisionId: null };
  } else intent = boundary;
  const resolved = resolveScoreBoundary(document, intent);
  if (!resolved) return document;
  const ids = [neume.id, ...neume.notes.map((n) => n.id)];
  const existing = new Set([
    ...semanticIds(document),
    ...document.divisions.map((d) => d.id),
  ]);
  if (
    ids.some(
      (id) => typeof id !== 'string' || !id.trim() || existing.has(id),
    ) ||
    new Set(ids).size !== ids.length
  )
    return document;
  const order = deriveScoreOrder(document);
  if (!order) return document;
  order.splice(resolved.scoreIndex, 0, { type: 'neume', entity: neume });
  return {
    ...document,
    ...reanchorScoreOrder(order),
    neumes: [
      ...document.neumes.slice(0, resolved.neumeIndex),
      neume,
      ...document.neumes.slice(resolved.neumeIndex),
    ],
  };
}

export function insertNeume(
  ...args: Parameters<typeof insertNeumeCandidate>
): ChantDocument {
  return (
    reconcileAccidentals(args[0], insertNeumeCandidate(...args)) ?? args[0]
  );
}

/**
 * The typed insertion wrappers' path. The caller's figure names the intended
 * figure, so notes that form another figure are rejected, never inserted as
 * it (`figureAs`, CN-3a.3). Its stored form is `groupOfFigure` of it: a fresh
 * tuple over the same note objects, without its kind. A figure tuple outside
 * one to five slots is rejected before conversion, which would throw for it
 * (O14). A rejection returns the same document, as `insertNeume` does.
 */
export function insertFigure(
  document: ChantDocument,
  figure: Neume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  if (!hasGroupCardinality(figure)) return document;
  const group = groupOfFigure(figure);
  return figureAs(figure.kind, group)
    ? insertNeume(document, group, boundary)
    : document;
}
