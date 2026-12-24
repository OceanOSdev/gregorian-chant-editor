import { describe, expect, it } from 'vitest';
import {
  hasValidAccidentals,
  resolveEffectivePitches,
} from '../domain/accidentals';
import {
  staffPosition,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { deleteNote } from './delete-note';
import { insertNoteInNeumeResult } from './insert-note-in-neume';
import { mergeNeumes, mergeNeumesResult } from './merge-neumes';
import { splitNeume, splitNeumeResult } from './split-neume';
import type { StructuralEditResult } from './structural-neume-edit';
import {
  canonicalJson,
  documentOf,
  persistsNatively as persists,
  expectedGroup,
  isUnnamedContour,
  keyInventory,
  notesAt,
  sequences,
  sign,
} from './structural-neume-test-support';
import {
  fixtureNeume,
  kindOf,
  uncheckedGroup,
} from '../domain/neume-test-support';

// T3 (CN-2 plan, section 10). C clef on line 3: G = 1, A = 2, B = 3, C = 4.
const [G, B] = [1, 3];
const signKinds = [null, 'flat', 'natural'] as const;
type NotationRejection = 'authored-notation';

interface T3Input {
  label: string;
  document: ChantDocument;
}

/**
 * Small documents `[c] [p] [t]`: an optional earlier B with a context sign,
 * a G or B punctum (a B may carry a sign), and a target neume of one to three
 * notes over A, B and C whose first B may carry a sign, by default or placed
 * above the punctum. Only valid inputs are kept.
 */
function t3Inputs(): T3Input[] {
  const inputs: T3Input[] = [];
  for (const context of signKinds)
    for (const [prefix, prefixSign] of [
      [G, null],
      ...signKinds.map((kind) => [B, kind] as const),
    ] as const)
      for (let length = 1; length <= 3; length++)
        for (const positions of sequences([2, 3, 4], length)) {
          const notes = notesAt(positions, 't');
          // Named targets only, as before CN-5B-8: the input space is fixed.
          const kind = expectedGroup(notes);
          if (kind === 'unnamed' || kind === 'authored-notation') continue;
          const owner = notes.find((note) => note.staffPosition === B);
          for (const targetSign of owner ? signKinds : [null])
            for (const placed of targetSign ? [false, true] : [false]) {
              const neumes = [
                ...(context
                  ? [fixtureNeume('punctum', 'c', notesAt([B], 'c'))]
                  : []),
                fixtureNeume('punctum', 'p', notesAt([prefix], 'p')),
                fixtureNeume(kind, 't', notes),
              ];
              const accidentals: ChantAccidental[] = [
                ...(context ? [sign('sc', context, 'c0')] : []),
                ...(prefixSign ? [sign('sp', prefixSign, 'p0')] : []),
                ...(owner && targetSign
                  ? [
                      sign(
                        'st',
                        targetSign,
                        owner.id,
                        placed ? 'p0' : undefined,
                      ),
                    ]
                  : []),
              ];
              const document = documentOf(neumes, { accidentals });
              if (
                !resolveEffectivePitches(document) ||
                !hasValidAccidentals(document)
              )
                continue;
              inputs.push({
                label: `${context ?? '-'} ${prefix}${prefixSign ?? ''} [${positions.join(',')}] ${targetSign ?? '-'}${placed ? '^' : ''}`,
                document,
              });
            }
        }
  return inputs;
}

type Expected =
  | { rejection: StructuralEditResult['rejection'] }
  | { rejection: null; document: ChantDocument };

/**
 * The expected outcome for a regrouping, computed without the finalizer and
 * without `canonicalBOwner`: a sign's canonical owner is the first note of
 * its owner's neume at the same staff position (no clef changes inside a
 * neume), then placement and pitches are compared with existing helpers.
 */
function expectedOutcome(
  before: ChantDocument,
  neumes: readonly NoteGroup[],
  ownership: 'fixed' | 'canonical',
): Expected {
  const owners = before.accidentals.map((accidental) => {
    const neume = neumes.find((x) =>
      x.notes.some((note) => note.id === accidental.ownerNoteId),
    );
    const owner = neume?.notes.find(
      (note) => note.id === accidental.ownerNoteId,
    );
    return neume?.notes.find(
      (note) => note.staffPosition === owner?.staffPosition,
    )?.id;
  });
  if (owners.some((owner) => owner === undefined))
    return { rejection: 'invalid-document' };
  if (
    ownership === 'fixed' &&
    owners.some((owner, i) => owner !== before.accidentals[i].ownerNoteId)
  )
    return { rejection: 'accidental-ownership-transfer' };
  if (new Set(owners).size !== owners.length)
    return { rejection: 'accidental-ownership-conflict' };
  const document: ChantDocument = {
    ...before,
    neumes: [...neumes],
    accidentals: before.accidentals.map((accidental, i) =>
      owners[i] === accidental.ownerNoteId
        ? accidental
        : { ...accidental, ownerNoteId: owners[i] ?? '' },
    ),
  };
  if (!hasValidAccidentals(document))
    return { rejection: 'accidental-placement' };
  const was = resolveEffectivePitches(before);
  const now = resolveEffectivePitches(document);
  if (
    !was ||
    !now ||
    [...was].some(([id, pitch]) => {
      const after = now.get(id);
      return (
        !after ||
        after.degree !== pitch.degree ||
        after.alteration !== pitch.alteration
      );
    })
  )
    return { rejection: 'accidental-pitch' };
  return { rejection: null, document };
}

/**
 * Regroups notes, the oracle deciding each group; a notation rejection if
 * any group fails. The expected result's model: its groups are the stored
 * `{ id, notes }`, unchecked, with no kind (CN-3d); their figure is the
 * oracle's by the notes.
 */
function regroup(
  groups: readonly (readonly [string, readonly ChantNote[]])[],
): NoteGroup[] | NotationRejection {
  const neumes: NoteGroup[] = [];
  for (const [id, notes] of groups) {
    const kind = expectedGroup(notes);
    if (kind === 'authored-notation') return kind;
    neumes.push(uncheckedGroup(id, notes));
  }
  return neumes;
}

/** Signs keep ID, kind and placement; an unchanged sign is reused. */
function signsPreserved(before: ChantDocument, after: ChantDocument): boolean {
  return (
    after.accidentals.length === before.accidentals.length &&
    after.accidentals.every((accidental, i) => {
      const original = before.accidentals[i];
      if (accidental.ownerNoteId === original.ownerNoteId)
        return accidental === original;
      return (
        accidental.id === original.id &&
        accidental.kind === original.kind &&
        canonicalJson(accidental.placement) ===
          canonicalJson(original.placement)
      );
    })
  );
}

/** Each note's effective degree and alteration, the pitch the plan compares. */
function soundingPitches(document: ChantDocument): string {
  const pitches = resolveEffectivePitches(document);
  return pitches
    ? canonicalJson(
        [...pitches].map(([id, pitch]) => [id, pitch.degree, pitch.alteration]),
      )
    : 'unresolved';
}

describe('structural commands: T3 accidentals', () => {
  const inputs = t3Inputs();
  const count = (tally: Map<string, number>, key: string) =>
    tally.set(key, (tally.get(key) ?? 0) + 1);

  /** Compares a result with the oracle; returns a failure message or null. */
  function compare(
    label: string,
    before: ChantDocument,
    result: StructuralEditResult,
    expected: Expected | NotationRejection,
  ): string | null {
    const want =
      typeof expected === 'string' ? { rejection: expected } : expected;
    if (result.rejection !== want.rejection)
      return `${label}: expected ${want.rejection}, got ${result.rejection}`;
    if (want.rejection !== null) {
      return result.document === before
        ? null
        : `${label}: rejected with a new document`;
    }
    if (!('document' in want)) return `${label}: no expected document`;
    if (canonicalJson(result.document) !== canonicalJson(want.document))
      return `${label}: result differs from the oracle`;
    if (!signsPreserved(before, result.document))
      return `${label}: a sign changed identity, kind or placement`;
    if (
      result.document.accidentals.every(
        (a, i) => a === before.accidentals[i],
      ) &&
      result.document.accidentals !== before.accidentals
    )
      return `${label}: unchanged accidentals array not reused`;
    if (!persists(result.document)) return `${label}: not persistable as v11`;
    return null;
  }

  it('covers the stated input space', () => {
    // Context {none, B♭, B♮} x punctum {G, B, B♭, B♮} x 39 unmarked target
    // sequences over A, B, C (supported only) x target sign {none, flat,
    // natural} on its first B x {default, above the punctum}, keeping the
    // inputs that resolve and satisfy hasValidAccidentals.
    expect(inputs).toHaveLength(834);
  });

  // Since CN-5B-8 an insertion whose notes form no figure is an unnamed
  // group, accepted unless an accidental refuses it. Every accepted result
  // is checked, persistence included; the inputs are split into chunks for
  // the hosted per-test budget, and the last test pins what they reached.
  const insertChunks = 3;
  const inserted = {
    outcomes: new Map<string, number>(),
    cases: 0,
    x1: 0,
    unnamed: [] as string[],
    chunks: 0,
  };
  it.each(Array.from({ length: insertChunks }, (_, chunk) => chunk))(
    'insertNoteInNeume: every position and pitch in {A, B, C}; delete inverse with no exception, chunk %i',
    (chunk) => {
      const failures: string[] = [];
      const { outcomes } = inserted;
      for (const [inputIndex, { label, document }] of inputs.entries()) {
        if (inputIndex % insertChunks !== chunk) continue;
        const target = document.neumes[document.neumes.length - 1];
        for (let index = 0; index <= target.notes.length; index++)
          for (const position of [2, 3, 4]) {
            inserted.cases++;
            const notes = [...target.notes];
            notes.splice(index, 0, {
              id: 'x',
              staffPosition: staffPosition(position),
            });
            const groups = regroup([['t', notes]]);
            const expected =
              typeof groups === 'string'
                ? groups
                : expectedOutcome(
                    document,
                    [...document.neumes.slice(0, -1), ...groups],
                    'fixed',
                  );
            const result = insertNoteInNeumeResult(
              document,
              't',
              target.notes[index]?.id ?? null,
              { id: 'x', staffPosition: staffPosition(position) },
            );
            const caseLabel = `insert ${label} +${position}@${index}`;
            const failure = compare(caseLabel, document, result, expected);
            if (failure) failures.push(failure);
            // The cases refused for their contour before CN-5B-8 are counted
            // apart, by their outcome since, so the named tallies stand.
            const unnamed = isUnnamedContour(notes);
            const outcome = result.rejection ?? 'accepted';
            count(outcomes, unnamed ? `${outcome}, unnamed contour` : outcome);
            if (result.rejection) continue;
            if (unnamed) inserted.unnamed.push(caseLabel);
            // Inverse level 2: delete restores the input. The former X1 cases
            // (deletion rejected) are counted: ADR 0031 decision 5 (CN-5B-4,
            // gate G-B) made them restore too.
            const deleted = deleteNote(result.document, 'x');
            if (
              !isUnnamedContour(notes) &&
              kindOf(target) === 'bistropha' &&
              index === 1 &&
              position !== target.notes[0].staffPosition
            )
              inserted.x1++;
            if (canonicalJson(deleted) !== canonicalJson(document))
              failures.push(`${caseLabel}: delete did not restore the input`);
          }
      }
      expect(failures).toEqual([]);
      inserted.chunks++;
    },
  );

  it('insertNoteInNeume: the chunks reached exactly the recorded outcomes', async () => {
    // Needs every chunk above (file order): a filtered run fails here.
    expect(inserted.chunks).toBe(insertChunks);
    // Placement and pitch rejections are unreachable here: the only explicit
    // anchor is the punctum before the target, and D2 fixes every owner. A7
    // covers insertion placement with a hand-built document. The named
    // tallies are those before CN-5B-8. The 4,752 cases then refused for
    // their contour are, with open groups enabled at the preactivation
    // implementation (master at 4856f73), 4,272 accepted and 480 refused
    // for an ownership transfer (8,028 accepted and 810 transfers in all);
    // the accepted ones are that implementation's recorded inventory of
    // case labels.
    expect({
      cases: inserted.cases,
      x1: inserted.x1,
      outcomes: Object.fromEntries(inserted.outcomes),
      unnamed: await keyInventory(inserted.unnamed),
    }).toEqual({
      cases: 8838,
      x1: 132,
      outcomes: {
        accepted: 3756,
        'accidental-ownership-transfer': 330,
        'accepted, unnamed contour': 4272,
        'accidental-ownership-transfer, unnamed contour': 480,
      },
      unnamed: {
        count: 4272,
        digest:
          'ae5c13a5349066315d8e3b250d4bd86b20c1f35c9ff0a3395340ca68a7673e33',
      },
    });
  });

  it('splitNeume: every boundary is accidental-neutral; merge restores the input', () => {
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    let cases = 0;
    for (const { label, document } of inputs) {
      const target = document.neumes[document.neumes.length - 1];
      for (let boundary = 1; boundary < target.notes.length; boundary++) {
        cases++;
        const groups = regroup([
          ['t', target.notes.slice(0, boundary)],
          ['r', target.notes.slice(boundary)],
        ]);
        const expected =
          typeof groups === 'string'
            ? groups
            : expectedOutcome(
                document,
                [...document.neumes.slice(0, -1), ...groups],
                'fixed',
              );
        const result = splitNeumeResult(
          document,
          't',
          target.notes[boundary].id,
          'r',
        );
        const caseLabel = `split ${label} /${boundary}`;
        const failure = compare(caseLabel, document, result, expected);
        if (failure) failures.push(failure);
        count(outcomes, result.rejection ?? 'accepted');
        if (result.rejection) continue;
        if (result.document.accidentals !== document.accidentals)
          failures.push(`${caseLabel}: split changed the accidentals`);
        if (
          canonicalJson(mergeNeumes(result.document, 't', 'r')) !==
          canonicalJson(document)
        )
          failures.push(`${caseLabel}: merge did not restore the input`);
      }
    }
    expect(failures).toEqual([]);
    // Split is accidental-neutral (plan, section 5): nothing rejects.
    expect({ cases, outcomes: Object.fromEntries(outcomes) }).toEqual({
      cases: 1278,
      outcomes: { accepted: 1278 },
    });
  });

  it('mergeNeumes: the punctum with the target; split inverse except X2', () => {
    const failures: string[] = [];
    const outcomes = new Map<string, number>();
    let cases = 0;
    let x2 = 0;
    for (const { label, document } of inputs) {
      const [prefix, target] = document.neumes.slice(-2);
      cases++;
      const merged = [...prefix.notes, ...target.notes];
      const groups = regroup([['p', merged]]);
      const expected =
        typeof groups === 'string'
          ? groups
          : expectedOutcome(
              document,
              [...document.neumes.slice(0, -2), ...groups],
              'canonical',
            );
      const result = mergeNeumesResult(document, 'p', 't');
      const caseLabel = `merge ${label}`;
      const failure = compare(caseLabel, document, result, expected);
      if (failure) failures.push(failure);
      const moved = result.document.accidentals.some(
        (a, i) => a !== document.accidentals[i],
      );
      // As for insertion: the former contour refusals are counted apart,
      // by their outcome since.
      const unnamed = isUnnamedContour(merged);
      const outcome =
        result.rejection ?? (moved ? 'accepted, owner moved' : 'accepted');
      count(outcomes, unnamed ? `${outcome}, unnamed contour` : outcome);
      if (result.rejection) continue;
      const back = splitNeume(result.document, 'p', target.notes[0].id, 't');
      if (moved) {
        // X2: everything is restored except the moved owners.
        if (!unnamed) x2++;
        const expectedBack = {
          ...document,
          accidentals: document.accidentals.map((a, i) =>
            a.ownerNoteId === result.document.accidentals[i].ownerNoteId
              ? a
              : {
                  ...a,
                  ownerNoteId: result.document.accidentals[i].ownerNoteId,
                },
          ),
        };
        if (canonicalJson(back) !== canonicalJson(expectedBack))
          failures.push(`${caseLabel}: X2 split-back differs beyond the owner`);
        if (soundingPitches(back) !== soundingPitches(document))
          failures.push(`${caseLabel}: X2 split-back changed a pitch`);
      } else if (canonicalJson(back) !== canonicalJson(document))
        failures.push(`${caseLabel}: split did not restore the input`);
    }
    expect(failures).toEqual([]);
    expect({ cases, x2, outcomes: Object.fromEntries(outcomes) }).toEqual({
      cases: 834,
      x2: 27,
      outcomes: {
        accepted: 288,
        'accepted, owner moved': 27,
        'accidental-ownership-conflict': 108,
        'accidental-pitch': 27,
        'accidental-placement': 90,
        // The cases refused for their contour before CN-5B-8, as the
        // preactivation implementation (master at 4856f73) with open groups
        // enabled reached them; their 24 moved owners are checked as X2
        // cases but not counted in x2, which keeps the named 27.
        'accepted, unnamed contour': 138,
        'accepted, owner moved, unnamed contour': 24,
        'accidental-ownership-conflict, unnamed contour': 96,
        'accidental-pitch, unnamed contour': 24,
        'accidental-placement, unnamed contour': 12,
      },
    });
  });
});
