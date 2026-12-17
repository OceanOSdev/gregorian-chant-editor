import type {
  ChantDocument,
  ClivisNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertClivis(
  document: ChantDocument,
  clivis: ClivisNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, clivis, boundary);
}
