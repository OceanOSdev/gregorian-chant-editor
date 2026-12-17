import type {
  ChantDocument,
  ClimacusNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertClimacus(
  document: ChantDocument,
  climacus: ClimacusNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, climacus, boundary);
}
