import { beforeAll, describe, expect, it } from 'vitest';
import {
  groupNoteLimit,
  staffPosition,
  type ChantAccidental,
  type ChantDocument,
  type ChantNote,
  type NoteGroup,
} from '../domain/chant-document';
import { inSwitchState } from '../domain/open-groups-test-support';
import { selectNeume } from '../state/selection';
import {
  canonicalJson,
  deepFreeze,
  documentOf,
  persistsAtV10,
} from './structural-neume-test-support';

// CN-5B-4 verification gate: structural edits behind the switch. The
// technical-limit boundary and the operations at the limit, then a seeded
// property test over generated edits on decorated groups, run in both switch
// states, for no silent loss of marks, identity (ADR 0029), accidental
// ownership and effective pitch (ADR 0021), history and layout.

async function modules() {
  return {
    ...(await import('./insert-note-in-neume')),
    ...(await import('./split-neume')),
    ...(await import('./merge-neumes')),
    ...(await import('./delete-note')),
    ...(await import('./move-note')),
    ...(await import('./update-note-modifiers')),
    ...(await import('./musical-passage-clipboard')),
    ...(await import('../domain/neume')),
    ...(await import('../domain/accidentals')),
    ...(await import('../state/document-history')),
    ...(await import('../layout/layout-chant')),
  };
}
type Modules = Awaited<ReturnType<typeof modules>>;
let off: Modules;
let on: Modules;
beforeAll(async () => {
  off = await inSwitchState(false, modules);
  on = await inSwitchState(true, modules);
});

/**
 * An unnamed group of `length` notes at 0, 1, 2, 0, 1, 2, … (no B, so no
 * accidental rule applies). Every group of six or more notes is unnamed.
 */
function longGroup(id: string, length: number): NoteGroup {
  const notes = Array.from({ length }, (_, i): ChantNote => ({
    id: `${id}${i}`,
    staffPosition: staffPosition(i % 3),
  }));
  const [first, ...rest] = notes;
  if (!first) throw new Error('empty');
  return { id, notes: [first, ...rest] };
}
const fresh = (id = 'x', position = 1) => ({
  id,
  staffPosition: staffPosition(position),
});

describe('CN-5B-4 technical limit (enabled)', () => {
  it('insert: 254 → 255 is accepted, 255 → 256 is rejected unchanged', () => {
    expect(groupNoteLimit).toBe(255);
    const at254 = deepFreeze(documentOf([longGroup('g', 254)]));
    const to255 = on.insertNoteInNeumeResult(at254, 'g', null, fresh());
    expect(to255.rejection).toBeNull();
    expect(to255.document.neumes[0].notes).toHaveLength(255);
    expect(to255.document.neumes[0].id).toBe('g');
    const at255 = deepFreeze(to255.document);
    const to256 = on.insertNoteInNeumeResult(at255, 'g', 'g0', fresh('y'));
    expect(to256).toEqual({ document: at255, rejection: 'technical-limit' });
    expect(to256.document).toBe(at255);
  });

  it('merge: a sum of 255 is accepted, 256 is rejected unchanged', () => {
    const accepted = deepFreeze(
      documentOf([longGroup('l', 200), longGroup('r', 55)]),
    );
    const merged = on.mergeNeumesResult(accepted, 'l', 'r');
    expect(merged.rejection).toBeNull();
    expect(merged.document.neumes).toHaveLength(1);
    expect(merged.document.neumes[0].id).toBe('l');
    expect(merged.document.neumes[0].notes).toHaveLength(255);
    for (const [l, r] of [
      [200, 56],
      [255, 1],
      [1, 255],
    ]) {
      const document = deepFreeze(
        documentOf([longGroup('l', l), longGroup('r', r)]),
      );
      expect(on.mergeNeumesResult(document, 'l', 'r')).toEqual({
        document,
        rejection: 'technical-limit',
      });
    }
  });

  it('paste: a 255-note group is pasted; a 256-note template is refused unchanged', () => {
    const document = deepFreeze(documentOf([longGroup('g', 255)]));
    const copied = on.copyMusicalPassage(document, selectNeume('g'));
    if (!copied.clipboard) throw new Error('copy refused');
    const ids = (count: number) =>
      Array.from({ length: count }, (_, i) => `p${i}`);
    const pasted = on.pasteMusicalPassage(
      document,
      selectNeume('g'),
      copied.clipboard,
      ids(on.pasteIdCount(copied.clipboard)),
    );
    expect(pasted.rejection).toBeNull();
    expect(pasted.document?.neumes.map((n) => n.notes.length)).toEqual([
      255, 255,
    ]);
    // A snapshot one note longer than any valid group.
    const [event] = copied.clipboard.events;
    if (event?.type !== 'neume') throw new Error('no neume event');
    const { template, pitches } = event.neume;
    const longer = {
      ...copied.clipboard,
      noteCount: 256,
      events: [
        {
          type: 'neume' as const,
          neume: {
            template: {
              ...template,
              notes: [...template.notes, template.notes[0]] as const,
            },
            pitches: [...pitches, pitches[0]],
          },
        },
      ],
    };
    const before = canonicalJson(document);
    const refused = on.pasteMusicalPassage(
      document,
      selectNeume('g'),
      longer,
      ids(on.pasteIdCount(longer)),
    );
    expect(refused).toEqual({
      document: null,
      rejection: { kind: 'technical-limit' },
    });
    expect(canonicalJson(document)).toBe(before);
    expect(on.pasteRejectionMessage({ kind: 'technical-limit' })).toBe(
      "Cannot paste: a neume would exceed the editor's technical limit of 255 notes.",
    );
    // Disabled: the same snapshot keeps its invalid-music rejection.
    expect(
      off.pasteMusicalPassage(
        document,
        selectNeume('g'),
        longer,
        ids(off.pasteIdCount(longer)),
      ),
    ).toEqual({ document: null, rejection: { kind: 'invalid-music' } });
    // Unrelated rejections are unchanged when enabled: an unsafe pitch is
    // still reported first, and a disallowed appearance within the limit is
    // still invalid music.
    const unsafe = {
      ...longer,
      events: [
        {
          type: 'neume' as const,
          neume: {
            template: longer.events[0].neume.template,
            pitches: [
              ...pitches,
              { degree: Number.MAX_SAFE_INTEGER, alteration: 0 as const },
            ],
          },
        },
      ],
    };
    expect(
      on.pasteMusicalPassage(
        document,
        selectNeume('g'),
        unsafe,
        ids(on.pasteIdCount(unsafe)),
      ).rejection,
    ).toEqual({ kind: 'unsafe-pitch' });
    const [head, ...tail] = template.notes;
    const formed = {
      ...copied.clipboard,
      events: [
        {
          type: 'neume' as const,
          neume: {
            template: {
              ...template,
              notes: [{ ...head, form: 'virga' as const }, ...tail] as const,
            },
            pitches,
          },
        },
      ],
    };
    for (const domain of [on, off])
      expect(
        domain.pasteMusicalPassage(
          document,
          selectNeume('g'),
          formed,
          ids(domain.pasteIdCount(formed)),
        ).rejection,
      ).toEqual({ kind: 'invalid-music' });
  });

  it('at 255, moving, marking, deleting and splitting work; insertion refills to the limit once', () => {
    const at255 = deepFreeze(documentOf([longGroup('g', 255)]));
    const moved = on.moveNoteVertically(at255, 'g100', 1);
    expect(moved).not.toBe(at255);
    expect(moved.neumes[0].notes[100].staffPosition).toBe(2);
    const mora = on.updateNoteModifiers(at255, 'g254', {
      kind: 'mora',
      value: 1,
    });
    expect(mora.neumes[0].notes[254].mora).toBe(1);
    expect(
      on.updateNoteModifiers(mora, 'g254', { kind: 'mora', value: 0 }).neumes[0]
        .notes[254],
    ).not.toHaveProperty('mora');
    for (const kind of ['episema', 'verticalEpisema'] as const) {
      const set = on.updateNoteModifiers(at255, 'g7', { kind, value: true });
      expect(set.neumes[0].notes[7][kind]).toBe(true);
      expect(
        on.updateNoteModifiers(set, 'g7', { kind, value: false }).neumes[0]
          .notes[7],
      ).not.toHaveProperty(kind);
    }
    // A mora on a non-final note of an unnamed group is refused.
    expect(
      on.updateNoteModifiers(at255, 'g7', { kind: 'mora', value: 1 }),
    ).toBe(at255);
    const split = on.splitNeumeResult(at255, 'g', 'g128', 'h');
    expect(split.rejection).toBeNull();
    expect(split.document.neumes.map((n) => [n.id, n.notes.length])).toEqual([
      ['g', 128],
      ['h', 127],
    ]);
    const deleted = on.deleteNoteResult(at255, 'g9');
    expect(deleted.document.neumes[0].notes).toHaveLength(254);
    const refilled = on.insertNoteInNeumeResult(
      deleted.document,
      'g',
      null,
      fresh(),
    );
    expect(refilled.rejection).toBeNull();
    expect(refilled.document.neumes[0].notes).toHaveLength(255);
    expect(
      on.insertNoteInNeumeResult(refilled.document, 'g', null, fresh('y'))
        .rejection,
    ).toBe('technical-limit');
  });

  it('with the switch off, a sixth note is still a contour rejection', () => {
    const five = deepFreeze(
      documentOf([
        {
          id: 'g',
          notes: [0, 1, 2, 3, 4].map((p) => ({
            id: `g${p}`,
            staffPosition: staffPosition(p),
          })) as unknown as NoteGroup['notes'],
        },
      ]),
    );
    expect(off.insertNoteInNeumeResult(five, 'g', null, fresh('x', 5))).toEqual(
      { document: five, rejection: 'unsupported-contour' },
    );
    expect(
      on.insertNoteInNeumeResult(five, 'g', null, fresh('x', 5)).rejection,
    ).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Property test: generated edits on decorated groups.

/** A small deterministic generator (mulberry32). */
function random(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return {
    int: (below: number) => Math.floor(next() * below),
    chance: (p: number) => next() < p,
  };
}
type Random = ReturnType<typeof random>;

const markKeys = ['mora', 'episema', 'verticalEpisema', 'form'] as const;
const marksOf = (note: ChantNote) =>
  canonicalJson(Object.fromEntries(markKeys.map((k) => [k, note[k]])));
const markCount = (note: ChantNote) =>
  markKeys.filter((k) => note[k] !== undefined).length;

/**
 * A decorated document of one to three groups, valid in the given domain:
 * pitches around B (position 3 under the C3 clef), episemata anywhere, a
 * final mora sometimes, and a flat on a group's first B sometimes.
 */
function generateDocument(
  rng: Random,
  domain: Modules,
  seed: number,
): ChantDocument | null {
  const groups: NoteGroup[] = [];
  const accidentals: ChantAccidental[] = [];
  const count = 1 + rng.int(3);
  for (let g = 0; g < count; g++) {
    const length = 1 + rng.int(8);
    const notes = Array.from({ length }, (_, i): ChantNote => {
      const note: ChantNote = {
        id: `s${seed}g${g}n${i}`,
        staffPosition: staffPosition(rng.int(7)),
      };
      if (rng.chance(0.25)) note.episema = true;
      if (rng.chance(0.25)) note.verticalEpisema = true;
      if (i === length - 1 && rng.chance(0.3)) note.mora = 1;
      return note;
    });
    const [first, ...rest] = notes;
    if (!first) return null;
    const group: NoteGroup = { id: `s${seed}g${g}`, notes: [first, ...rest] };
    if (!domain.isValidGroup(group)) return null;
    groups.push(group);
    const b = notes.find((n) => n.staffPosition === 3);
    if (b && rng.chance(0.5))
      accidentals.push({
        id: `s${seed}a${g}`,
        kind: 'flat',
        ownerNoteId: b.id,
      });
  }
  const document = documentOf(groups, { accidentals });
  return domain.hasValidAccidentals(document) &&
    domain.resolveEffectivePitches(document)
    ? deepFreeze(document)
    : null;
}

type Edit =
  | {
      kind: 'insert';
      group: string;
      before: string | null;
      id: string;
      at: number;
    }
  | { kind: 'delete'; note: string }
  | { kind: 'split'; group: string; note: string; id: string }
  | { kind: 'merge'; left: string; right: string }
  | { kind: 'move'; note: string; delta: -1 | 1 }
  | {
      kind: 'mark';
      note: string;
      mark: 'episema' | 'verticalEpisema' | 'mora';
      on: boolean;
    };

function generateEdit(
  rng: Random,
  document: ChantDocument,
  step: string,
): Edit {
  const groups = document.neumes;
  const group = groups[rng.int(groups.length)];
  const note = group.notes[rng.int(group.notes.length)];
  switch (rng.int(6)) {
    case 0: {
      const index = rng.int(group.notes.length + 1);
      return {
        kind: 'insert',
        group: group.id,
        before: group.notes[index]?.id ?? null,
        id: `x${step}`,
        at: rng.int(7),
      };
    }
    case 1:
      return { kind: 'delete', note: note.id };
    case 2:
      return { kind: 'split', group: group.id, note: note.id, id: `y${step}` };
    case 3: {
      const index = groups.indexOf(group);
      const right = groups[index + 1] ?? groups[0];
      return { kind: 'merge', left: group.id, right: right.id };
    }
    case 4:
      return { kind: 'move', note: note.id, delta: rng.chance(0.5) ? 1 : -1 };
    default: {
      const marks = ['episema', 'verticalEpisema', 'mora'] as const;
      return {
        kind: 'mark',
        note: note.id,
        mark: marks[rng.int(3)],
        on: rng.chance(0.5),
      };
    }
  }
}

function apply(domain: Modules, document: ChantDocument, edit: Edit) {
  switch (edit.kind) {
    case 'insert':
      return domain.insertNoteInNeumeResult(document, edit.group, edit.before, {
        id: edit.id,
        staffPosition: staffPosition(edit.at),
      }).document;
    case 'delete':
      return domain.deleteNoteResult(document, edit.note).document;
    case 'split':
      return domain.splitNeumeResult(document, edit.group, edit.note, edit.id)
        .document;
    case 'merge':
      return domain.mergeNeumesResult(document, edit.left, edit.right).document;
    case 'move':
      return domain.moveNoteVertically(document, edit.note, edit.delta);
    case 'mark':
      return domain.updateNoteModifiers(
        document,
        edit.note,
        edit.mark === 'mora'
          ? { kind: 'mora', value: edit.on ? 1 : 0 }
          : { kind: edit.mark, value: edit.on },
      );
  }
}

const notesById = (document: ChantDocument) =>
  new Map(document.neumes.flatMap((g) => g.notes.map((n) => [n.id, n])));

/** The invariants of one accepted edit; empty when all hold. */
function check(
  domain: Modules,
  before: ChantDocument,
  edit: Edit,
  after: ChantDocument,
  tally: { lost: number; deliberate: number },
): string[] {
  const failures: string[] = [];
  const old = notesById(before);
  const now = notesById(after);
  for (const group of after.neumes)
    if (!domain.isValidGroup(group)) failures.push('invalid group');
  // No silent loss: every surviving note keeps its marks, except the one a
  // mark edit targets; its pitch changes only by a move of that note.
  for (const [id, note] of old) {
    const survivor = now.get(id);
    if (!survivor) {
      if (edit.kind !== 'delete' || edit.note !== id)
        failures.push(`note ${id} vanished`);
      else tally.deliberate += markCount(note);
      continue;
    }
    if (
      marksOf(survivor) !== marksOf(note) &&
      !(edit.kind === 'mark' && edit.note === id)
    ) {
      tally.lost++;
      failures.push(`marks of ${id} changed`);
    }
    if (
      survivor.staffPosition !== note.staffPosition &&
      !(edit.kind === 'move' && edit.note === id)
    )
      failures.push(`pitch of ${id} changed`);
  }
  // Identity (ADR 0029).
  const groupIds = (d: ChantDocument) => d.neumes.map((g) => g.id);
  const expectedGroups =
    edit.kind === 'split'
      ? groupIds(before).flatMap((id) =>
          id === edit.group ? [id, edit.id] : [id],
        )
      : edit.kind === 'merge'
        ? groupIds(before).filter((id) => id !== edit.right)
        : edit.kind === 'delete'
          ? groupIds(before).filter((id) =>
              after.neumes.some((g) => g.id === id),
            )
          : groupIds(before);
  if (canonicalJson(groupIds(after)) !== canonicalJson(expectedGroups))
    failures.push('group identity');
  const added = [...now.keys()].filter((id) => !old.has(id));
  if (
    canonicalJson(added) !==
    canonicalJson(edit.kind === 'insert' ? [edit.id] : [])
  )
    failures.push('note identity');
  if (edit.kind === 'delete' && after.neumes.length < before.neumes.length) {
    const removed = before.neumes.find(
      (g) => !after.neumes.some((h) => h.id === g.id),
    );
    if (removed?.notes.length !== 1)
      failures.push('removed a group of several notes');
  }
  // Accidentals (ADR 0021), for the structural commands (a pitch or mark
  // edit has its own, existing rules): a sign whose owner survives keeps its
  // ID and kind, and its owner (merge: only to the canonical owner, which
  // `hasValidAccidentals` checks); every surviving note keeps its effective
  // pitch, unless the edit deliberately deleted a sign's owner.
  if (!domain.hasValidAccidentals(after)) failures.push('accidentals invalid');
  if (edit.kind === 'move' || edit.kind === 'mark') return failures;
  const deletedOwner =
    edit.kind === 'delete' &&
    before.accidentals.some((a) => a.ownerNoteId === edit.note);
  for (const sign of before.accidentals) {
    const kept = after.accidentals.find((a) => a.id === sign.id);
    if (!now.has(sign.ownerNoteId)) {
      if (kept) failures.push(`sign ${sign.id} kept without its owner`);
      continue;
    }
    if (!kept) failures.push(`sign ${sign.id} lost`);
    else if (kept.kind !== sign.kind) failures.push(`sign ${sign.id} kind`);
    else if (kept.ownerNoteId !== sign.ownerNoteId && edit.kind !== 'merge')
      failures.push(`sign ${sign.id} owner moved`);
  }
  if (!deletedOwner) {
    const was = domain.resolveEffectivePitches(before);
    const is = domain.resolveEffectivePitches(after);
    for (const [id, pitch] of was ?? []) {
      const p = is?.get(id);
      if (!now.has(id)) continue;
      if (!p || p.degree !== pitch.degree || p.alteration !== pitch.alteration)
        failures.push(`effective pitch of ${id}`);
    }
  }
  return failures;
}

/** History: one entry per accepted edit, undone and redone exactly. */
function checkHistory(
  domain: Modules,
  before: ChantDocument,
  after: ChantDocument,
): string[] {
  const failures: string[] = [];
  const history = domain.applyDocumentEdit(
    domain.createDocumentHistory(before),
    () => after,
  );
  const undone = domain.undoDocumentEdit(history);
  if (undone.present !== before) failures.push('undo');
  if (domain.redoDocumentEdit(undone).present !== after) failures.push('redo');
  return failures;
}

// Fixed seeds; the tallies pin the generated workload. `deliberate` counts
// the marks removed with a deleted note (ADR 0021 deliberate deletion);
// marks lost on a surviving note are counted apart and must be none.
const expectedTallies = {
  enabled: {
    unnamed: 1_864,
    deliberate: 321,
    outcomes: {
      'delete:accepted': 600,
      'delete:rejected': 3,
      'insert:accepted': 582,
      'insert:rejected': 39,
      'mark:accepted': 214,
      'mark:rejected': 343,
      'merge:accepted': 176,
      'merge:rejected': 442,
      'move:accepted': 516,
      'move:rejected': 67,
      'split:accepted': 344,
      'split:rejected': 175,
    },
  },
  disabled: {
    unnamed: 0,
    deliberate: 322,
    outcomes: {
      'delete:accepted': 526,
      'delete:rejected': 7,
      'insert:accepted': 313,
      'insert:rejected': 183,
      'mark:accepted': 211,
      'mark:rejected': 274,
      'merge:accepted': 64,
      'merge:rejected': 446,
      'move:accepted': 466,
      'move:rejected': 61,
      'split:accepted': 225,
      'split:rejected': 280,
    },
  },
};

describe.each([
  ['enabled', true],
  ['disabled', false],
] as const)(
  'CN-5B-4 generated structural edits, switch %s',
  (state, active) => {
    it('no silent mark loss, identity, accidentals, history and layout', () => {
      const domain = active ? on : off;
      const failures: string[] = [];
      const tally = { lost: 0, deliberate: 0 };
      const outcomes: Record<string, number> = {};
      let documents = 0;
      let unnamed = 0;
      for (let seed = 1; documents < 300; seed++) {
        const rng = random(seed);
        const start = generateDocument(rng, domain, seed);
        if (!start) continue;
        documents++;
        let document = start;
        for (let step = 0; step < 12 && document.neumes.length; step++) {
          const edit = generateEdit(rng, document, `${seed}-${step}`);
          const after = apply(domain, document, edit);
          const key = `${edit.kind}:${after === document ? 'rejected' : 'accepted'}`;
          outcomes[key] = (outcomes[key] ?? 0) + 1;
          if (after === document) continue;
          for (const failure of [
            ...check(domain, document, edit, after, tally),
            ...checkHistory(domain, document, after),
          ])
            failures.push(`seed ${seed} step ${step} ${edit.kind}: ${failure}`);
          // Disabled: every group stays a named figure of at most five notes,
          // and the document round-trips through the v10 writer and reader
          // (the file's static, production modules).
          if (!active) {
            for (const group of after.neumes)
              if (!domain.validateGroup(group).figure)
                failures.push(
                  `seed ${seed}: unnamed group in the disabled state`,
                );
            if (!persistsAtV10(after))
              failures.push(`seed ${seed} step ${step}: not v10-expressible`);
          }
          if (after.neumes.some((g) => !domain.neumeFigure(g))) unnamed++;
          // Layout: every accepted document lays out in this domain.
          if (step % 4 === 0) domain.layoutChant(after);
          document = deepFreeze(after);
        }
      }
      expect(failures.slice(0, 10)).toEqual([]);
      expect(failures).toHaveLength(0);
      expect(tally.lost).toBe(0);
      expect({ unnamed, deliberate: tally.deliberate, outcomes }).toEqual(
        expectedTallies[state],
      );
    });
  },
);
