// The one quantity, shared by the Node runner and the page: one uncached
// `computeStructuralEditAvailability` (the split and merge dry runs) for
// the middle note of a long group of `length` notes in Dies Irae, the
// CN-5B-7 long-group document. Preparation is outside the timed call.
import { series } from '../layout-timing/protocol.mjs';
import {
  longGroupId,
  withLongGroup,
} from '../long-group-timing/long-group.mjs';

export function availabilitySeries(api, length, warmups, repetitions, now) {
  const document = withLongGroup(api.decodeDocument(api.source), length);
  const noteId = `${longGroupId}-${Math.floor(length / 2)}`;
  const check = api.computeStructuralEditAvailability(document, noteId);
  if (!check?.split || !check.merge)
    throw new Error(`No split and merge at ${length}`);
  return series(
    () => api.computeStructuralEditAvailability(document, noteId),
    warmups,
    repetitions,
    now,
  );
}
