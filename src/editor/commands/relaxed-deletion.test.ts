import { beforeAll, describe, expect, it } from 'vitest';
import {
  staffPosition,
  type ChantAccidental,
  type ChantNote,
  type NoteForm,
} from '../domain/chant-document';
import { isValidNeume } from '../domain/neume';
import { kindOf } from '../domain/neume-test-support';
import { inSwitchState } from '../domain/open-groups-test-support';
import {
  canonicalJson,
  deepFreeze,
  documentOf,
  pitchWindow,
  sign,
  uncheckedNeume,
} from './structural-neume-test-support';

// CN-5B-4: the directional-to-repeated deletion rejection is removed
// (ADR 0031 decision 5, amending ADR 0022), unconditionally. Exhaustive over
// every Torculus and Porrectus with equal outer notes in the CN-1b pitch
// window and every combination of marks and forms on its three notes. The
// oracle restates the decision: the middle-note deletion succeeds exactly
// when the two survivors are a valid Bistropha, which carries no form and
// no mora (ADR 0022); the group and survivors keep their IDs, order and
// marks; otherwise the document is returned unchanged. Both switch states
// give the same outcome.

type Deletion = typeof import('./delete-note') &
  typeof import('../state/document-history') &
  typeof import('../domain/accidentals');
const load = async () => ({
  ...(await import('./delete-note')),
  ...(await import('../state/document-history')),
  ...(await import('../domain/accidentals')),
});
let off: Deletion;
let on: Deletion;
beforeAll(async () => {
  off = await inSwitchState(false, load);
  on = await inSwitchState(true, load);
});

/** Every subset of the three marks, crossed with no form or each form. */
const appearances: readonly Partial<ChantNote>[] = (() => {
  const result: Partial<ChantNote>[] = [];
  for (const form of [undefined, 'virga', 'inclinatum', 'quilisma'] as const)
    for (let bits = 0; bits < 8; bits++)
      result.push({
        ...(form ? { form: form satisfies NoteForm } : {}),
        ...(bits & 1 ? { mora: 1 as const } : {}),
        ...(bits & 2 ? { episema: true } : {}),
        ...(bits & 4 ? { verticalEpisema: true } : {}),
      });
  return result;
})();

/** A deep copy of a note's own appearance fields, for comparison. */
const marksOf = (note: ChantNote) => canonicalJson({ ...note });

describe('CN-5B-4 relaxed deletion (ADR 0031 decision 5)', () => {
  it('every equal-outer Torculus and Porrectus × every mark combination', () => {
    const failures: string[] = [];
    const counts = { sources: 0, succeeded: 0, rejected: 0 };
    for (const kind of ['torculus', 'porrectus'] as const)
      for (const outer of pitchWindow)
        for (const middle of pitchWindow) {
          if (kind === 'torculus' ? middle <= outer : middle >= outer) continue;
          for (const a of appearances)
            for (const b of appearances)
              for (const c of appearances) {
                const notes: ChantNote[] = [
                  { id: 'a', staffPosition: staffPosition(outer), ...a },
                  { id: 'b', staffPosition: staffPosition(middle), ...b },
                  { id: 'c', staffPosition: staffPosition(outer), ...c },
                ];
                // Only valid sources: the command's domain is valid documents.
                if (!isValidNeume(uncheckedNeume('g', kind, notes))) continue;
                counts.sources++;
                const document = deepFreeze(
                  documentOf([
                    { id: 'g', notes: [notes[0], notes[1], notes[2]] },
                  ]),
                );
                const label = `${kind} ${canonicalJson(notes)}`;
                const survivors = [notes[0], notes[2]];
                const expected = survivors.every(
                  (n) => !('mora' in n) && !('form' in n),
                );
                const disabled = off.deleteNoteResult(document, 'b');
                const enabled = on.deleteNoteResult(document, 'b');
                if (
                  canonicalJson(disabled) !== canonicalJson(enabled) ||
                  (disabled.document === document) !==
                    (enabled.document === document)
                )
                  failures.push(`states differ: ${label}`);
                const result = disabled.document;
                if (!expected) {
                  counts.rejected++;
                  if (result !== document) failures.push(`accepted: ${label}`);
                  continue;
                }
                counts.succeeded++;
                const group = result.neumes[0];
                if (
                  result === document ||
                  result.neumes.length !== 1 ||
                  group.id !== 'g' ||
                  Object.keys(group).sort().join() !== 'id,notes' ||
                  group.notes.length !== 2 ||
                  group.notes[0] !== notes[0] ||
                  group.notes[1] !== notes[2] ||
                  group.notes.some(
                    (n, i) => marksOf(n) !== marksOf(survivors[i]),
                  ) ||
                  kindOf(group) !== 'bistropha'
                ) {
                  failures.push(`result: ${label}`);
                  continue;
                }
                const history = off.applyDocumentEdit(
                  off.createDocumentHistory(document),
                  (d) => off.deleteNoteResult(d, 'b').document,
                );
                if (off.undoDocumentEdit(history).present !== document)
                  failures.push(`undo: ${label}`);
              }
        }
    expect(failures.slice(0, 10)).toEqual([]);
    expect(failures).toHaveLength(0);
    // 42 outer and middle pairs × 192 valid mark patterns. Valid sources carry
    // no form (a Torculus or Porrectus has none), so the deletion succeeds
    // exactly when the final note has no mora: 64 of 192 per pair.
    expect(counts).toEqual({
      sources: 8_064,
      succeeded: 2_688,
      rejected: 5_376,
    });
  });

  it('obeys the accidental guards: a survivor keeps its sign; a deleted owner takes its sign', () => {
    // C clef on line 3: B is position 3 (and 10, −4).
    const at = (
      positions: readonly [number, number, number],
      accidentals: ChantAccidental[],
    ) =>
      deepFreeze(
        documentOf(
          [
            {
              id: 'g',
              notes: [
                { id: 'a', staffPosition: staffPosition(positions[0]) },
                { id: 'b', staffPosition: staffPosition(positions[1]) },
                { id: 'c', staffPosition: staffPosition(positions[2]) },
              ],
            },
            { id: 'h', notes: [{ id: 'h0', staffPosition: staffPosition(3) }] },
          ],
          { accidentals },
        ),
      );
    for (const domain of [off, on]) {
      // The outer B owns the flat: it survives, owned and placed as before,
      // and every survivor's effective pitch is unchanged.
      const outer = at([3, 5, 3], [sign('s', 'flat', 'a')]);
      const before = domain.resolveEffectivePitches(outer);
      const kept = domain.deleteNoteResult(outer, 'b');
      expect(kept.rejection).toBeNull();
      expect(kindOf(kept.document.neumes[0])).toBe('bistropha');
      expect(kept.document.accidentals).toBe(outer.accidentals);
      const after = domain.resolveEffectivePitches(kept.document);
      for (const id of ['a', 'c', 'h0'])
        expect(after?.get(id)?.alteration).toBe(before?.get(id)?.alteration);
      // The deleted middle B owns the flat: deliberate deletion removes it,
      // and undo restores it.
      const middle = at([1, 3, 1], [sign('s', 'flat', 'b')]);
      const removed = domain.deleteNoteResult(middle, 'b');
      expect(removed.rejection).toBeNull();
      expect(removed.document.neumes[0].notes.map((n) => n.id)).toEqual([
        'a',
        'c',
      ]);
      expect(removed.document.accidentals).toEqual([]);
      const history = domain.applyDocumentEdit(
        domain.createDocumentHistory(middle),
        (d) => domain.deleteNoteResult(d, 'b').document,
      );
      expect(domain.undoDocumentEdit(history).present).toBe(middle);
      // A Porrectus whose outer B notes are flattened by the sign on the
      // first: the same.
      const porrectus = at([3, 1, 3], [sign('s', 'flat', 'a')]);
      const porrectusKept = domain.deleteNoteResult(porrectus, 'b');
      expect(kindOf(porrectusKept.document.neumes[0])).toBe('bistropha');
      expect(porrectusKept.document.accidentals).toBe(porrectus.accidentals);
    }
  });
});
