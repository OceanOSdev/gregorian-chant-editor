// Long-group timing bundle entry (scripts/verification/README.md).
//
// Copied into the measured revision's disposable worktree as
// src/__long-group-timing__.ts and built there, with the activation module
// substituted (open groups enabled), into one ES module: optimized, or
// served unbundled by a Vite development server.
import { decodeDocument } from './editor/persistence/native-document';
import { layoutChant } from './editor/layout/layout-chant';
import {
  boundaryAfter,
  previewNoteEntry,
} from './editor/interaction/incremental-note-entry';
import { resolveGroupEngraving } from './editor/layout/engraving/resolve-group-engraving';
import { validateGroup } from './editor/domain/neume';
import source from './editor/examples/Dies-Irae.chant.json?raw';

export {
  boundaryAfter,
  decodeDocument,
  layoutChant,
  previewNoteEntry,
  resolveGroupEngraving,
  source,
  validateGroup,
};
