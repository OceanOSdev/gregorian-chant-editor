import type {
  ChantDocument,
  PunctumNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertPunctum(
  document: ChantDocument,
  punctum: PunctumNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, punctum, boundary);
}
