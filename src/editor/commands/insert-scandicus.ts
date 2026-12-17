import type {
  ChantDocument,
  ScandicusNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertScandicus(
  document: ChantDocument,
  scandicus: ScandicusNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, scandicus, boundary);
}
