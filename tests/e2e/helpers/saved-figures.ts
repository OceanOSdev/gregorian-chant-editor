import { expect } from '@playwright/test';

// CN-5B-8: the application saves native v11, whose group records store no
// kind (CN-5B-6). Specs written against v10 compared saved records with
// their stored `kind`. They now check the saved file is kind-less v11 and
// compare its figure-shaped projection: each record with the kind of the
// figure its notes form, from the independent contour oracle below, never
// from the application under test. This is the browser counterpart of the
// unit suite's `figureShapedDocument` (CN-3d, CN-3c requirement 1).

interface SavedNote {
  readonly staffPosition: number;
}
interface SavedGroup {
  readonly id: string;
  readonly notes: readonly SavedNote[];
  readonly [field: string]: unknown;
}

/**
 * The named figure a contour forms, or `null`: the 14 kinds of the domain
 * guide, by note count and direction steps (u up, d down, = unison).
 */
export function figureKind(notes: readonly SavedNote[]): string | null {
  const steps = notes
    .slice(1)
    .map((note, index) => {
      const before = notes[index].staffPosition;
      return note.staffPosition > before
        ? 'u'
        : note.staffPosition < before
          ? 'd'
          : '=';
    })
    .join('');
  const kinds: Record<string, string> = {
    '': 'punctum',
    '=': 'bistropha',
    '==': 'tristropha',
    u: 'podatus',
    d: 'clivis',
    ud: 'torculus',
    du: 'porrectus',
    uu: 'scandicus',
    uuu: 'scandicus',
    uuuu: 'scandicus',
    dd: 'climacus',
    ddd: 'climacus',
    dddd: 'climacus',
    udu: 'torculus-resupinus',
    dud: 'porrectus-flexus',
    uud: 'scandicus-flexus',
    ddu: 'climacus-resupinus',
    udd: 'pes-subpunctis',
    uddd: 'pes-subpunctis',
  };
  return kinds[steps] ?? null;
}

/** The saved records as v10 wrote them: each with its figure's `kind`. */
export function figureShaped<Group extends SavedGroup>(
  groups: readonly Group[],
): (Group & { kind: string | null })[] {
  return groups.map((group) => {
    expect(group, `group ${group.id} stores no kind`).not.toHaveProperty(
      'kind',
    );
    return { ...group, kind: figureKind(group.notes) };
  });
}

/** The figure kinds of the saved records, in order. */
export const figureKinds = (groups: readonly SavedGroup[]) =>
  figureShaped(groups).map((group) => group.kind);

/** A saved native file of this build: version 11, every record kind-less. */
export function expectNativeV11(file: unknown): void {
  const value = file as {
    version: number;
    document: { neumes: readonly SavedGroup[] };
  };
  expect(value.version).toBe(11);
  figureShaped(value.document.neumes);
}

/**
 * A saved file's document, comparable across versions: a v11 file's
 * records are figure-shaped (checked kind-less first); a legacy file's
 * records keep their stored kind. For “the score is unchanged” checks
 * across a commit that rewrites a legacy cache as v11.
 */
export function comparableDocument(file: unknown): unknown {
  if (file === null || file === undefined) return file;
  const value = file as {
    version: number;
    document: { neumes: readonly SavedGroup[] };
  };
  return value.version >= 11
    ? { ...value.document, neumes: figureShaped(value.document.neumes) }
    : value.document;
}

/** A whole saved file with its document made comparable (above). */
export function comparableFile(file: unknown): unknown {
  if (file === null || file === undefined) return file;
  return { ...(file as object), document: comparableDocument(file) };
}
