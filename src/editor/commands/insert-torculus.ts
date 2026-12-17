import type {
  ChantDocument,
  TorculusNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertTorculus(
  document: ChantDocument,
  torculus: TorculusNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, torculus, boundary);
}
