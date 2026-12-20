// Layout-timing bundle entry (scripts/verification/README.md).
//
// Copied into each revision's disposable worktree as
// src/__layout-timing__.ts and built there, by that revision's code, into
// one optimized ES module. It uses only names every compared revision has.
import { decodeDocument } from './editor/persistence/native-document';
import { layoutChant } from './editor/layout/layout-chant';

export { decodeDocument, layoutChant };

/** Every bundled example's source, by file name. */
export const examples: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('./editor/examples/*.chant.json', {
      query: '?raw',
      import: 'default',
      eager: true,
    }),
  ).map(([path, source]) => [path.replace(/^.*\//, ''), source]),
);
