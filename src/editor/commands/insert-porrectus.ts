import type {
  ChantDocument,
  PorrectusNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertPorrectus(
  document: ChantDocument,
  porrectus: PorrectusNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, porrectus, boundary);
}
