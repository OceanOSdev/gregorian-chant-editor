// `exactLine` builds each pinned case under both recipes and requires the
// refined line to differ from the superseded line only in Porrectus path
// pairs of one recipe call. It returns the refined line (the current pins),
// or with ATTRIBUTION_RETURN=old the superseded line (master's pins).
import * as real from '../../../../src/editor/layout/geometry-cases-test-support';
import { attributable, attribution, returnOld } from './state';

export * from '../../../../src/editor/layout/geometry-cases-test-support';

export function exactLine(key: string, build: () => unknown): string {
  const state = attribution();
  state.mode = 'old';
  const old = real.exactLine(key, build);
  state.mode = 'new';
  const next = real.exactLine(key, build);
  state.mode = returnOld ? 'old' : 'new';
  state.lines++;
  if (old !== next) state.changed++;
  const tab = (line: string) => line.indexOf('\t');
  const json = (line: string) =>
    JSON.parse(line.slice(tab(line) + 1)) as unknown;
  if (
    old !== next &&
    (old.includes('\tthrow\t') ||
      next.includes('\tthrow\t') ||
      !attributable(json(old), json(next)))
  )
    throw new Error(
      `Attribution failed for ${key}: a difference is not a Porrectus path`,
    );
  return returnOld ? old : next;
}
