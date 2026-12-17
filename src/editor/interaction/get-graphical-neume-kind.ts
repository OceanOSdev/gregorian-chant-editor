import type { GraphicalNeumeKind } from '../layout/layout-chant';
import type { EditorTool } from '../state/editor-tool';

/**
 * Explicitly whitelists graphical kinds; semantic union membership alone does
 * not make a neume available to placement tools.
 */
export function getGraphicalNeumeKind(
  tool: EditorTool,
): GraphicalNeumeKind | null {
  switch (tool.kind) {
    case 'note-entry':
    case 'place-clef':
    case 'place-division':
    case 'select':
      return null;
    case 'place-pes-subbipunctis':
      return 'pes-subbipunctis';
    case 'place-pes-subtripunctis':
      return 'pes-subtripunctis';
    case 'place-bistropha':
      return 'bistropha';
    case 'place-tristropha':
      return 'tristropha';
    case 'place-punctum':
      return 'punctum';
    case 'place-podatus':
      return 'podatus';
    case 'place-clivis':
      return 'clivis';
    case 'place-epiphonus':
      return 'epiphonus';
    case 'place-augmentative-pes':
      return 'augmentative-pes';
    case 'place-cephalicus':
      return 'cephalicus';
    case 'place-scandicus':
      return 'scandicus';
    case 'place-scandicus-4':
      return 'scandicus-4';
    case 'place-scandicus-5':
      return 'scandicus-5';
    case 'place-climacus':
      return 'climacus';
    case 'place-climacus-4':
      return 'climacus-4';
    case 'place-climacus-5':
      return 'climacus-5';
    case 'place-porrectus':
      return 'porrectus';
    case 'place-torculus':
      return 'torculus';
    case 'place-torculus-resupinus':
      return 'torculus-resupinus';
    case 'place-porrectus-flexus':
      return 'porrectus-flexus';
    case 'place-scandicus-flexus':
      return 'scandicus-flexus';
    case 'place-climacus-resupinus':
      return 'climacus-resupinus';
  }
}
