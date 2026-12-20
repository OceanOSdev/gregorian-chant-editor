import type { Neume } from '../domain/chant-document';

/**
 * The figure kind an editor surface names a group by. Layout draws a group
 * with no figure from CN-5B-3, but the surfaces that describe one (accessible
 * names, announcements, toolbars) are CN-5B-5's, and no production document
 * holds such a group before then. Until then a surface fails loudly here,
 * as layout itself did before CN-5B-3, instead of naming the group wrongly.
 */
export function namedNeumeKind(kind: Neume['kind'] | null): Neume['kind'] {
  if (kind === null)
    throw new Error(
      'A group with no figure has no editor surface before CN-5B-5',
    );
  return kind;
}
