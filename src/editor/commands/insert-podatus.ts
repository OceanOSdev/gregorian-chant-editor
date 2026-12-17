import type {
  ChantDocument,
  PodatusNeume,
  ScoreInsertionBoundary,
} from '../domain/chant-document';
import { insertFigure } from './insert-neume';

export function insertPodatus(
  document: ChantDocument,
  podatus: PodatusNeume,
  boundary: number | ScoreInsertionBoundary,
): ChantDocument {
  return insertFigure(document, podatus, boundary);
}
