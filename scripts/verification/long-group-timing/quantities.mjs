// The library-level CN-5B-7 quantities (CN-5B plan, section 5.2), shared by
// the Node runner and the timing page. `api` is the timing bundle
// (entry.ts). Preparation (decoding, building the document, the layout a
// preview reads) is outside every timed call.
import { measureText, series } from '../layout-timing/protocol.mjs';
import {
  longGroupId,
  pitchAt,
  positionsOf,
  withLongGroup,
} from './long-group.mjs';

const decoded = new WeakMap();
function example(api) {
  if (!decoded.has(api)) decoded.set(api, api.decodeDocument(api.source));
  return decoded.get(api);
}

/** Layout: one `layoutChant` of the example with a group of `length`. */
export function layoutSeries(api, length, warmups, repetitions, now) {
  const document = withLongGroup(example(api), length);
  return series(
    () => api.layoutChant(document, measureText),
    warmups,
    repetitions,
    now,
  );
}

/**
 * Candidate preview: one `previewNoteEntry` call (placement, evaluation and
 * the candidate's geometry) for the note that brings the group from
 * `length - 1` to `length` notes, Note entry appending to it with the
 * keyboard. The candidate must be accepted, so a refused one fails.
 */
export function previewSeries(api, length, warmups, repetitions, now) {
  const document = withLongGroup(example(api), length - 1);
  const layout = api.layoutChant(document, measureText);
  const entry = {
    authority: {},
    groupId: longGroupId,
    nextGroup: false,
    boundary: api.boundaryAfter(document, longGroupId),
    pitch: pitchAt(length - 1),
  };
  const check = api.previewNoteEntry(document, layout, entry, false);
  if (!check?.geometry || check.message)
    throw new Error(
      `No accepted candidate at ${length}: ${check?.message ?? 'no placement'}`,
    );
  if (check.geometry.notes.length !== length)
    throw new Error(`The candidate has ${check.geometry.notes.length} notes.`);
  return series(
    () => api.previewNoteEntry(document, layout, entry, false),
    warmups,
    repetitions,
    now,
  );
}

/**
 * Resolution (diagnostic): one `resolveGroupEngraving` of an unnamed
 * contour of `length` notes, with no document; 1,000 notes is a
 * measurement only, never a document group.
 */
export function resolutionSeries(api, length, warmups, repetitions, now) {
  const positions = positionsOf(length);
  const request = { positions, appearance: positions.map(() => ({})) };
  return series(
    () => api.resolveGroupEngraving(request),
    warmups,
    repetitions,
    now,
  );
}

export const quantities = {
  layout: layoutSeries,
  preview: previewSeries,
  resolution: resolutionSeries,
};
