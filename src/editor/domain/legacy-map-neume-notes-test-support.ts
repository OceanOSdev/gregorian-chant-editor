/**
 * Test-only frozen reference: `mapNeumeNotes` as it was at `33cf55e`
 * (`src/editor/domain/neume.ts`), before CN-3a.4 removed it from
 * production. Not imported by production code.
 *
 * It rebuilt a figure's tuple from mapped notes while keeping the stored
 * kind, and so it is the pre-CN-3a.2 path of the figure-preserving
 * commands. The CN-3a.2 characterization tests use it to show what that
 * path did, and the liquescence tests to build a pair over other pitches
 * with its appearance kept. The CN-3a.2 differential that compared it with
 * the seam is retired (its evidence is in the verification record).
 *
 * Transitional, not a permanent test dependency (owner decision O15): CN-3c
 * reassesses its consumers and CN-3e retires it at the latest.
 */
import {
  fourNotes,
  monotonicNotes,
  pesSubpunctisNotes,
  type ChantNote,
  type Neume,
} from './chant-document';

export function legacyMapNeumeNotes(
  neume: Neume,
  map: (note: ChantNote, index: number) => ChantNote,
): Neume | null {
  switch (neume.kind) {
    case 'torculus-resupinus':
    case 'porrectus-flexus':
    case 'scandicus-flexus':
    case 'climacus-resupinus': {
      // Rebuilt without neume fields: none exist on these kinds (ADR 0027).
      const notes = fourNotes(neume.notes.map(map));
      return notes ? { id: neume.id, kind: neume.kind, notes } : null;
    }
    case 'pes-subpunctis': {
      const notes = pesSubpunctisNotes(neume.notes.map(map));
      return notes ? { ...neume, notes } : null;
    }
    case 'scandicus':
    case 'climacus': {
      // Rebuilt without neume fields: none exist on these kinds (ADR 0027).
      const notes = monotonicNotes(neume.notes.map(map));
      return notes ? { id: neume.id, kind: neume.kind, notes } : null;
    }
    case 'punctum':
      return { ...neume, notes: [map(neume.notes[0], 0)] };
    case 'bistropha':
    case 'podatus':
    case 'clivis': {
      // Spread keeps a Podatus/Clivis liquescence (ADR 0027).
      const [a, b] = neume.notes;
      return { ...neume, notes: [map(a, 0), map(b, 1)] };
    }
    case 'tristropha':
    case 'torculus':
    case 'porrectus': {
      const [a, b, c] = neume.notes;
      return { ...neume, notes: [map(a, 0), map(b, 1), map(c, 2)] };
    }
  }
}
