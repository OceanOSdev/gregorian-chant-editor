# Plan: CN-3 kind-less internal representation

Branch: `docs/cn-3-kind-less-representation-plan` (this plan only)
Target: `master`, baseline `ce09695d59827e0eb32b16d06fb4e5689a49008d` (the
CN-2 merge, PR #167)
Status: **investigation and migration plan, awaiting independent
architectural review.** No CN-3 implementation is authorized.

Parent plan: [compositional neume architecture](compositional-neume-architecture.md).
Decision record: [Proposed ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md),
which stays Proposed. Every accepted ADR stays in force, in particular
[ADR 0002](../adrs/0002-separate-semantic-and-derived-state.md) (semantic
versus derived state),
[ADR 0003](../adrs/0003-use-stable-semantic-identities.md) (stable IDs),
[ADR 0004](../adrs/0004-use-explicit-neume-types-and-ordered-tuples.md)
(explicit types and ordered tuples, kept here as the derived view),
[ADR 0021](../adrs/0021-author-b-accidentals-at-neume-boundaries.md)
(accidentals) and [ADR 0027](../adrs/0027-neume-level-liquescence.md)
(liquescence).

## Goal and scope

CN-3 migrates the internal semantic representation from stored-kind neumes
to note groups whose figure is derived from their ordered notes. It changes
the representation only:

- the vocabulary (14 kinds), cardinalities, valid domain and editing policies
  stay as they are;
- stable IDs, forms, marks, liquescence, accidentals, effective pitches,
  lyric anchors and syllable membership are preserved;
- rendering, layout, playback, selection, history, clipboard behaviour and
  native v10 bytes are unchanged.

Out of scope: open-ended groups, new constructions, new notation rules,
transcription UX, a v11 format, editor integration of the CN-2 commands, and
any testing-infrastructure change.

Alternative C is not reopened. The investigation found no concrete fact that
invalidates an assumption of ADR 0029. It did find seven facts that the
existing plans did not record, and the design below depends on them (section
2.7).

## 1. Baseline

`ce09695d59827e0eb32b16d06fb4e5689a49008d`, the merge of PR #167 into
`master`, synchronized with `origin/master`, clean tree. CN-0, CN-1a, CN-1b
and CN-2 are merged. Bundled examples: 10 files, 1,221 neumes (audit,
Appendix C). Vitest: 129 test files. Playwright: 40 spec files.

## 2. Inventory of the current representation and its consumers

### 2.1 Stored fields

`src/editor/domain/chant-document.ts`:

| Field              | Where                                                                    | Status                                                                         |
| ------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| `Neume.id`         | every interface, `:61`–`:212`                                            | Authored identity (ADR 0003)                                                   |
| `Neume.notes`      | correlated tuple per kind                                                | Authored; order is semantic                                                    |
| `Neume.kind`       | discriminant of the 14-interface union, `:240`                           | **Redundant.** Equal to `classifyContour(notes)` for every valid neume (CN-1a) |
| `liquescence`      | `PodatusNeume` `:78`, `ClivisNeume` `:86` only                           | Authored appearance (ADR 0027); allowed values depend on the kind              |
| `ChantNote` fields | `:55`: id, staffPosition, form, mora, episemata                          | Authored, unchanged by CN-3                                                    |
| Tuple types        | `MonotonicNotes` `:97`, `PesSubpunctisNotes` `:148`, `FourNotes` `:182`  | Cardinality guarantees tied to the kind                                        |
| Tuple constructors | `pesSubpunctisNotes` `:163`, `monotonicNotes` `:172`, `fourNotes` `:235` | Return the tuple or `null`; no assertion                                       |

No derived field is stored besides `kind`. Layout output carries derived
`NeumeLayout.kind` and `liquescentFigure`, and `AccidentalNoteContext.neumeKind`
(`layout/chant-layout-types.ts`). These are derived state and stay.

### 2.2 Kind invariants and tuple guarantees today

- **The type gives** the correlation kind ↔ cardinality: a Podatus has
  exactly two notes, and so on.
- **`isValidNeume` gives** the rest, `domain/neume.ts:67`–`176`:
  - field checks;
  - `hasValidNoteForms`, `hasValidLiquescence` and `getMoraScope`;
  - a per-kind contour switch at `:81`.
- **Contour is not a type guarantee.** It holds because every producer calls
  `isValidNeume` (readers, every command, paste). Today's "valid typed value"
  is therefore "typed tuple plus validated at the boundary"; it is not
  type-enforced. CN-3 keeps exactly this strength. It neither claims more nor
  gives any of it up.

### 2.3 Construction and mutation paths

| Path                                                                              | Constructs a `Neume` by                                                    | Relies on the stored kind to reject a change of figure?                                                                            |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Native reader `persistence/native-document.ts:101`                                | per-kind switch at `:132`, then `isValidNeume` at `:208`                   | Yes: the stored kind is checked against the notes                                                                                  |
| Entry `interaction/insert-editor-neume.ts:44`                                     | literal `{ kind, notes }` per palette tool, switch at `:57`                | Yes: a tool's figure is checked by `isValidNeume` in `insertNeume` (`commands/insert-neume.ts:21`)                                 |
| `insert-punctum.ts` … `insert-two-note-neume.ts` (8 files)                        | typed wrappers around `insertNeume`                                        | Yes, the same way                                                                                                                  |
| Move note `commands/move-note.ts:25`                                              | `mapNeumeNotes` keeps the stored kind, then `isValidNeume`                 | **Yes, implicitly.** A move that turns a Podatus into a Clivis is rejected only because `kind: 'podatus'` no longer fits the notes |
| Move neume `commands/move-neume.ts:53` (`transposeNeume`)                         | `mapNeumeNotes`                                                            | Implicitly (transposition preserves contour)                                                                                       |
| Form and modifiers `update-note-form.ts:28`, `update-note-modifiers.ts:38`, `:70` | `mapNeumeNotes`                                                            | No: staff positions are unchanged                                                                                                  |
| `allowsNotePatch` `domain/neume.ts:375`                                           | `mapNeumeNotes`                                                            | No: positions are unchanged                                                                                                        |
| Liquescence `commands/update-neume-liquescence.ts:43`                             | explicit `withLiquescence` per kind                                        | Uses the kind to pick the allowed values                                                                                           |
| Deletion `normalizeNeumeAfterNoteDeletion` `domain/neume.ts:279`                  | `classifyContour` + private `neumeOfKind` `:205`                           | Reads the _before_ kind for the repeated-note policy                                                                               |
| CN-2 insert, split, merge                                                         | `neumeOfContour` `:250` + `isValidNeume`                                   | No: already classification-first                                                                                                   |
| Paste `commands/musical-passage-clipboard.ts:286`                                 | `mapNeumeNotes` over `ClipboardNeume.template: Neume` (`:42`), then `:299` | Implicitly (uniform transposition)                                                                                                 |
| Examples `domain/example-document.ts`                                             | literals                                                                   | Not applicable                                                                                                                     |

### 2.4 Exhaustive switches over the kind (production)

- `domain/neume.ts`:
  - `:81` validity contour;
  - `:211` `neumeOfKind`;
  - `:333` `mapNeumeNotes`.
- `domain/mora.ts:25`: the mora rule table.
- `persistence/native-document.ts:132`: the reader.
- `interaction/insert-editor-neume.ts:57`: palette entry.
- `neume-entry-pitches.ts:182`, `:246`: the palette vocabulary.
- `layout/neume-geometry.ts:147`: `buildUnmodifiedGeometry`.
- `layout/neumes/shared.ts:68`, `:83`: `semanticGeometryKind`, `firstHeadHalfWidth`.
- `layout/neumes/compound-directional.ts:68`, `layout/neumes/liquescent.ts:57`.
- The geometry-baseline enumeration's
  `satisfies Record<Neume['kind'], …>` at
  `scripts/verification/geometry-baseline/enumeration.ts:16`.

All of these switch on a **classified figure** or a **geometry kind**, never
on stored data as such. They keep working unchanged once the figure is
derived (section 3).

### 2.5 Consumers: classified figure versus ordered group

**Need a classified figure (kind, typed tuple or both):**

| Consumer                                                                                                                                                           | Reads                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Rule tables `domain/mora.ts:15`, `:86`, `:103`; `domain/note-forms.ts:19`, `:33`; `domain/liquescence.ts:43`–`:114`                                                | kind and count                                                        |
| Validity `isValidNeume` `domain/neume.ts:67`                                                                                                                       | figure                                                                |
| Names `neumeDisplayName` `:296`, `neumeAppearanceName` `:312`                                                                                                      | kind and count                                                        |
| Geometry `geometryKindFor` `layout/neumes/shared.ts:62`, `buildNeumeGeometry` `layout/neume-geometry.ts:59`                                                        | geometry kind + positions (arrays, **not tuples**)                    |
| Layout entry `layout/layout-chant.ts:128` (`measureNeumeWidth`), `:275` (`prepareGeometryInputs`); `layout/horizontal-system-composition.ts:150` (`geometryInput`) | figure → geometry kind                                                |
| Assembly `layout/system-layout-assembly.ts:177` (`accidentalNoteContext`, reads `c.neume.kind`), `:188` (`layoutCommittedNeume`)                                   | kind, liquescent figure                                               |
| Accessibility `rendering/note-accessible-label.ts:15` (kind parameter), `components/AccidentalPropertiesControls.tsx:24`                                           | kind                                                                  |
| Toolbar `components/NoteContextToolbar.tsx:96`–`:527`, `components/ChantEditor.tsx:276`, `:359`                                                                    | kind, liquescence                                                     |
| Session rejection text `state/editor-session.ts:740`–`:800`                                                                                                        | kind of the present neume                                             |
| Draft-v2 check `persistence/native-document.ts:320` (`resolveMoraScope(neume.kind, …)`)                                                                            | kind                                                                  |
| Geometry-baseline dump `scripts/verification/geometry-baseline/dump.ts:47`–`:60`                                                                                   | figure-shaped candidate, through `isValidNeume` and `geometryKindFor` |

`rendering/NeumeControl.tsx:163` (`data-neume-kind`) and `:511` read
`NeumeLayout.kind`, which is derived layout output, so they need no change. The
8 Playwright specs that select `data-neume-kind` are unaffected.

**Need only an ordered note group (identity, notes, order):**

- `findNeume`, `findNote`, `countNotes` (`domain/neume.ts:33`, `:43`, `:59`);
- accidentals: `pitchContexts`, `canonicalBOwner`, effective pitches
  (`domain/accidentals.ts`; `PitchContext.neume` is used only for its ID and
  notes);
- the CN-2 finalizer `commands/structural-neume-edit.ts:86`;
- playback (`playback/performance*.ts`: notes and IDs only);
- selection (`state/selection.ts`: IDs only);
- history snapshots (document references);
- lyric anchors and divisions (neume IDs);
- `delete-neume.ts`.

### 2.6 Persistence, clipboard, history, selection

**Readers** (`native-document.ts`).

`decodeDocument` (`:356`) checks the size, the JSON and the envelope, then
the version (1–10). Version 2 first runs `checkDraftModifiers` (`:320`).
Then comes `validateDocument(value, version)` (`:234`). Per-version gates:

| Version | Adds                                                                                               |
| ------- | -------------------------------------------------------------------------------------------------- |
| 1       | Notes `{id, staffPosition}`; Punctum, Podatus, Clivis, Scandicus/Climacus (3), Torculus, Porrectus |
| 2       | `mora`, `episema` (draft-v2 mora 2 → `IncompatibleDraftDocumentError`)                             |
| 3       | `form`                                                                                             |
| 4       | `verticalEpisema`                                                                                  |
| 5       | required `accidentals` array                                                                       |
| 6       | Bistropha, Tristropha                                                                              |
| 7       | Pes subpunctis                                                                                     |
| 8       | Scandicus/Climacus with 4 or 5 notes                                                               |
| 9       | the four compound directional kinds                                                                |
| 10      | neume-level `liquescence` on Podatus/Clivis                                                        |

All the gates are keyed on the **stored** kind. "There are no migration
functions": every reader returns the current `ChantDocument` (audit,
section 5).

**Writer.** `encodeDocument` (`:389`) stringifies
`validateDocument(document)`, the _in-memory document passed through the
reader_. The output bytes therefore follow the **reader's construction
order**:

- neume `{id, kind, notes, liquescence?}`;
- note `{id, form?, staffPosition, mora?, episema?, verticalEpisema?}`.

The writer then decodes its own text.

**Autosave** (`persistence/browser-document.ts`):

- the key is `gregorian-chant-editor:active-document:v1` (`:10`);
- `load` only decodes and never rewrites;
- a failed load keeps the raw bytes in `recoverySource` (`:41`);
- `check` compares the stored string with `expected` (`:49`). Equal bytes
  for equal content therefore prevent spurious cross-tab conflicts while
  tabs on two builds are open.

**Clipboard.** It holds `ClipboardNeume.template: Neume` (`:42`). It is
in-memory session state only: no serialization, no system clipboard.

**History.** It keeps whole-document references.

**Selection.** It holds IDs only.

### 2.7 Facts that the design depends on

These are not recorded in ADR 0029 or the CN plan:

1. **Implicit figure guards.**
   - What it is: moving a note (and, trivially, moving a neume or pasting)
     rejects a change of figure only because the stored kind stops fitting
     the notes.
   - Why it matters: a kind-less model that simply re-classifies would
     silently accept a Podatus moved into a Clivis, which is a new
     transformation.
   - Consequence: CN-3 must make this guard explicit (section 4.3,
     `mapGroupNotes`).
2. **The writer re-reads.**
   - What it is: the writer passes the in-memory document through the
     reader.
   - Consequence: once the in-memory representation has no kind, the reader
     must be split into a wire stage (kind-bearing, strict) and a mapping
     stage. Encoding must go through the wire stage to keep the bytes
     (section 6).
3. **Version gates read the stored kind.**
   - Consequence: the readers keep parsing `kind` as wire data. Only after a
     neume has passed its version's rules is it mapped in.
4. **The geometry-baseline tool works on figures, not on stored documents.**
   - What it is: its `Candidate` is `{id, kind, notes, liquescence?}`, which
     it passes to `isValidNeume` and `geometryKindFor`.
   - Consequence: it needs no change, provided those two functions keep
     their figure signatures and `isValidNeume` keeps its per-kind contour
     check.
   - Watch for: removing that check as "redundant after classification"
     would make kind/contour mismatches valid in the candidate. The tool
     would then report candidate-only cases (section 10.5).
5. **Geometry consumes positions arrays.**
   - Recipes do not depend on tuples; tuples matter to the domain rules and
     to construction.
6. **Geometry already throws on figure inputs outside its contract.**
   - Where: for example `layout/neumes/podatus-clivis.ts:36` and
     `layout/neumes/authored-forms.ts:35`–`:50`.
   - Consequence: there is precedent for an invariant error at the layout
     entry (section 4.4).
7. **Browser fixtures bypass the reader.**
   - What it is: the dev fixture page `tests/e2e/fixtures/browser-fixture.html:20`
     (`mountChantFixture`, called by `tests/e2e/helpers/dev-fixture.ts:22`)
     hands an in-memory document straight to `ChantEditor`. It only defaults
     `accidentals`, and it validates nothing.
   - Who uses it: 16 spec files. Their neumes carry `kind`, either as
     literals or through `tests/e2e/helpers/punctum-score.ts`.
   - Consequence: after the switch these objects would carry a stale extra
     `kind` that nothing checks. CN-3b therefore routes fixture mounting
     through `validateDocument(document, currentSchemaVersion)`. The specs
     keep their kind-bearing fixtures unchanged, as wire data, and mapping
     happens at the boundary (section 8, CN-3b).

### 2.8 Test fixtures and tools

- 73 of 129 Vitest files construct in-memory neumes with a literal kind (404
  occurrences). Ten non-test modules do too: 2 `*.test-cases.ts`, and the
  entry, layout and example modules listed above.
- 25 test files use casts or unchecked construction (`as Neume`,
  `as unknown as`, `uncheckedNeume`). These include the CN-2 support module
  `commands/structural-neume-test-support.ts:60` and the frozen reference in
  `domain/deletion-normalization.test.ts`.
- 22 Playwright spec files contain stored-kind neume literals. 16 spec files
  mount in-memory documents through the dev fixture (2.7 item 7); the rest
  import native files or seed autosave, which is wire format.
- The bundled examples are wire format and are not rewritten.
- Tools:
  - `scripts/verification/geometry-baseline.mjs` with `dump.ts` and
    `enumeration.ts`; see 2.7 item 4.
  - `enumeration.ts` type-checks `Neume`, `PodatusLiquescence`,
    `ClivisLiquescence`, `NoteForm` and `NoteModifiers` from
    `domain/chant-document.ts` against the candidate revision. Renaming
    `Neume` would break it (decision O1).

## 3. Types

### 3.1 Stored: `NoteGroup`

```ts
// domain/chant-document.ts
/** One to five notes: the cardinality bound of the current vocabulary. */
export type GroupNotes =
  | [ChantNote]
  | [ChantNote, ChantNote]
  | [ChantNote, ChantNote, ChantNote]
  | [ChantNote, ChantNote, ChantNote, ChantNote]
  | [ChantNote, ChantNote, ChantNote, ChantNote, ChantNote];

export function groupNotes(notes: readonly ChantNote[]): GroupNotes | null;

/** Authored grouping: identity, ordered notes and neume-level appearance. */
export interface NoteGroup {
  id: string;
  notes: GroupNotes;
  liquescence?: NeumeLiquescence; // moved here from liquescence.ts, type only
}

export interface ChantDocument {
  // … unchanged fields …
  neumes: NoteGroup[];
}
```

**Cardinality.** It is a bounded, non-empty tuple union, so neither "no
notes" nor "six notes" is representable. Within the bound, cardinality is
not tied to a figure; that is the figure's job.

**Not the kind under another name.** The group stores nothing that
classification derives. **Not an unrestricted array.** The bound and
non-emptiness are type-level facts, and contour and authored notation are
established at the boundary (3.4).

**Liquescence.** It is stored as authored appearance, not as a figure.
Because it is not tied to a figure in the type, a group could hold an
appearance that its derived figure cannot carry. That case is handled in
3.2 and 3.4.

### 3.2 Derived: the classified figure view

`Neume`, the existing 14-interface discriminated union (the decision is O1),
stays **unchanged**:

- correlated tuples;
- liquescence only on Podatus/Clivis;
- every exhaustive switch.

It becomes a derived view: a fresh object over the same note objects, built
by one function.

```ts
// domain/neume.ts
/**
 * The classified figure of a group, or null when its contour has no current
 * figure or its authored appearance cannot be carried by that figure.
 * Classification and typed construction only: forms, marks and mora are
 * validity, decided by isValidNeume.
 */
export function neumeFigure(group: NoteGroup): Neume | null {
  const kind = classifyContour(group.notes);
  const figure = kind && neumeOfKind(group.id, kind, group.notes);
  return figure && withAppearance(figure, group.liquescence);
}

/** The stored form of a figure: identity, notes, appearance. Total. */
export function groupOfFigure(figure: Neume): NoteGroup;
```

- `neumeOfKind` (private, `domain/neume.ts:205`) stays the single place that
  turns a kind and notes into a typed tuple.
- `withAppearance` is today's `withLiquescence`
  (`commands/update-neume-liquescence.ts:43`), moved into the domain. It
  returns `null` when the value does not fit the figure (a Torculus with
  liquescence, or a Clivis with `augmentative-descending`). It never drops
  the value silently.
- **Classification** stays `classifyContour`: positions only, kind or
  `null`.
- **Validity** stays `isValidNeume(figure)`, unchanged, **including its
  per-kind contour switch**. That switch is redundant after classification,
  but it is kept as defence in depth and for the geometry-baseline tool
  (2.7 item 4).
- **Engraving** stays `geometryKindFor(figure)`.
- None of the three calls the others' layers.

`groupOfFigure` type-checks without casts: every figure tuple type is a
member of `GroupNotes`.

### 3.3 API alternatives for reaching a figure (source examples)

`NoteContextToolbar.tsx:96` today:

```ts
const moraOptions = moraChoices(neume.kind, neume.notes.length, liquescence);
```

- **(A) The consumer derives at its boundary (recommended for UI and the
  session).** The UI boundary is where `ChantEditor.tsx:247` resolves the
  selected neume through optional lookups. The derivation happens there,
  once, and the toolbar keeps its figure-typed `neume` prop, so its body
  (`:96`) does not change:

  ```ts
  // ChantEditor.tsx:247
  const selectedGroup =
    selection.kind === 'note'
      ? findNote(history.present, selection.noteId)?.neume
      : /* … unchanged … */ null;
  const selectedNeume = selectedGroup ? neumeFigure(selectedGroup) : null;
  // `selectedNeume?.kind` (:276) and the toolbar render guards (:1186) unchanged
  ```

  An unclassifiable group behaves like no selection, which is an existing
  branch. The same pattern covers `editor-session.ts:740` (section 4.4) and
  `AccidentalPropertiesControls.tsx:24`. Ordered-group uses of the
  selection (`selectedNeume?.id`, `:712`, `:1303`) read the group.

- **(B) Lookups return the figure.** `findNote` would return
  `{ neume, figure, note, … }`.
  - _Rejected:_ most `findNote` callers are ordered-group consumers (2.5).
    They would pay for a classification they do not use, and they would
    begin to fail on unclassifiable groups, which changes their contract.

- **(C) Layout derives once per pass (recommended for layout).**

  ```ts
  // layout-chant.ts, prepareGeometryInputs (:275)
  const figures = document.neumes.map(neumeFigure);
  // one invariant check (section 4.4), then figure-typed internals:
  // geometryInput(figure), layoutCommittedNeume(figure, …), and
  // accidentalNoteContext reads figures[c.neumeIndex].kind
  ```

- **(D) Every consumer classifies the contour itself**
  (`classifyContour(group.notes)` at each site).
  - _Rejected:_ it scatters classification and loses the typed tuple.

The rule tables, `isValidNeume`, the names and geometry keep their figure
signatures. They are not changed.

### 3.4 Validated construction

```ts
export type GroupRejection = 'unsupported-contour' | 'authored-notation';

/** Boundary check for any produced group: its figure, or why it has none. */
export function validateGroup(
  group: NoteGroup,
):
  | { figure: Neume; rejection: null }
  | { figure: null; rejection: GroupRejection };

/** The group's figure only if it is the named one: intent-bearing producers. */
export function figureAs(kind: Neume['kind'], group: NoteGroup): Neume | null;

/** One-to-one note mapping that keeps the figure; null if it would reclassify. */
export function mapGroupNotes(
  group: NoteGroup,
  map: (note: ChantNote, index: number) => ChantNote,
): NoteGroup | null;
```

- **`validateGroup`.** It returns `unsupported-contour` when `neumeFigure`
  gives `null` because of the contour. It returns `authored-notation` when
  the appearance does not fit, or when `isValidNeume` rejects. CN-2 keeps
  its own `liquescence` rejection, which it raises earlier (D-decisions
  unchanged).
- **`figureAs`.** Its callers are entry (the palette tool's figure), the
  native reader (the stored kind), test fixtures (the intended figure) and
  `normalizeNeumeAfterNoteDeletion`'s repeated-note policy (the _before_
  figure).
- **`mapGroupNotes`.** It replaces `mapNeumeNotes`. It returns `null` unless
  `classifyContour` of the mapped notes equals that of the input.
  - For valid input this is exactly today's behaviour. A mapping keeps the
    stored kind and then calls `isValidNeume`, which accepts only notes
    whose classification is that kind (CN-1a). So "same stored kind" ≡ "same
    classification".
  - It spreads the group, so liquescence is always kept. Today's branches
    that drop neume-level fields are exactly the kinds that cannot carry
    them (`domain/neume.ts:319`–`:368`). The behaviour is therefore equal.

**Rule.** Internal operations take a `NoteGroup` drawn from a document. The
document invariant holds that every group passes `validateGroup`. Every
producer of a group (reader, command, entry, paste, fixture helper)
establishes that invariant before the group enters a document.

### 3.5 Rejected type designs

| Design                                            | Why rejected                                                                                                                                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stored `kind` renamed (`figure`, `shape`)         | The kind under another name; two sources of truth                                                                                                                      |
| `notes: ChantNote[]`                              | Unrestricted; loses non-emptiness and the bound                                                                                                                        |
| Branded `ValidNoteGroup` with a total `figureOf`  | Unsound under spread: `{ ...group, notes }` keeps the brand in TypeScript. The total function then needs an invariant throw on every call site, not only at boundaries |
| Validity registry (`WeakSet` of validated groups) | Hidden state, lost on structural copies, fails for test literals                                                                                                       |
| Figure cached on the group or memoized per object | Stale-cache risk, a second source of truth, speculative (≤ 5 notes per classification)                                                                                 |
| `kind?` optional during migration                 | Weakens the type; two sources                                                                                                                                          |
| Dropping `isValidNeume`'s contour switch          | Loses defence in depth and breaks the geometry-baseline tool's case inventory                                                                                          |

## 4. Helper responsibilities and dependency direction

### 4.1 Existing helpers

| Helper                                           | Today                                    | After CN-3                                                                                                   |
| ------------------------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `classifyContour` (`domain/classify-contour.ts`) | positions → kind or `null`               | Unchanged. The only classifier                                                                               |
| `neumeOfKind` (private)                          | kind + notes → typed figure or `null`    | Unchanged; used by `neumeFigure` only                                                                        |
| `neumeOfContour` (CN-2)                          | id + notes → figure or `null`            | Retired into `neumeFigure` (a group without appearance). CN-2 commands build groups and call `validateGroup` |
| `isValidNeume`                                   | figure → boolean                         | Unchanged signature and body                                                                                 |
| `mapNeumeNotes`                                  | figure → figure, keeping the stored kind | Replaced by `mapGroupNotes` (explicit no-reclassification)                                                   |
| `normalizeNeumeAfterNoteDeletion`                | figure → figure or `null`                | group → group or `null`; the same policy, with the before kind from `neumeFigure(before)`                    |
| `allowsNotePatch`                                | figure, via `mapNeumeNotes`              | group, via `mapGroupNotes` + `validateGroup`                                                                 |
| `neumeLiquescence(neume)`                        | figure → value                           | Ordered-group consumers read `group.liquescence`                                                             |

### 4.2 Which APIs take what

- **Group:**
  - lookups;
  - accidentals, the CN-2 finalizer, playback, selection, history, anchors;
  - `delete-neume`;
  - every command's input and output;
  - `mapGroupNotes`, `validateGroup`, `figureAs` and `neumeFigure`.
- **Figure:**
  - `isValidNeume`, the rule tables and the names;
  - `geometryKindFor`, `geometryInput`, `measureNeumeWidth` and
    `layoutCommittedNeume`;
  - the accessible-label helpers;
  - the native wire stage.
- **Validated construction:** `validateGroup`, `figureAs` and
  `mapGroupNotes`. Then `groupOfFigure` for stored output.

### 4.3 Dependency direction

```text
chant-document.ts       types: ChantNote, GroupNotes, NoteGroup, Neume (figure), tuple constructors
  ↑
classify-contour.ts     positions → kind
  ↑
mora.ts, note-forms.ts, liquescence.ts   figure/kind rule tables (no classification)
  ↑
neume.ts                neumeFigure, groupOfFigure, isValidNeume, validateGroup, figureAs,
                        mapGroupNotes, deletion normalization, names
  ↑
commands/*, interaction/*, persistence/*     produce groups through validated construction
  ↑
layout/* (derives figures once per pass) → rendering/* (reads derived layout)
components/*, state/* (derive at their boundary, 3.3 A)
```

The rule tables never classify a group. Classification never reads rule
tables. Validity never classifies. There is no cycle, and this is today's
direction with group-level functions added to `neume.ts`.

### 4.4 Invariant violations

A group in a document that has no figure is an invariant violation, not
user input:

- **Lookups and UI.** `neumeFigure(...)` returns `null`. Sites fall into
  their existing "nothing selected" branch (3.3 A).
- **Session text.** `neumeFigure(…)?.kind` replaces the optional
  `…?.neume.kind` (`editor-session.ts:740`), so a `null` behaves exactly
  like today's missing neume.
- **Layout.** One check at the layout entry throws an invariant `Error`
  naming the group ID. This matches the geometry layer's existing invariant
  errors (2.7 item 6), and it raises the error where it can be diagnosed
  instead of deep inside a recipe. Decision O2.

## 5. Persistence mapping and native v10 compatibility

### 5.1 Reader

The reader is split into a wire stage and a mapping stage:

```ts
// persistence/native-document.ts (sketch)
type WireDocument = Omit<ChantDocument, 'neumes'> & { neumes: Neume[] };

/** Every current check, unchanged; neumes stay figure-shaped (stored kind). */
function readWire(
  value: unknown,
  version: SchemaVersion,
): {
  wire: WireDocument;
  document: ChantDocument;
};

function groupFromStored(stored: Neume): NoteGroup {
  // `stored` has already passed this version's gates and isValidNeume.
  const group = groupOfFigure(stored);
  return figureAs(stored.kind, group)
    ? group
    : fail('Invalid neume contour, note form or rhythmic pattern.');
}
```

- `neume()` (`:101`) is **kept verbatim**:
  - the version gates;
  - the strict shapes;
  - the per-kind tuple construction;
  - `isValidNeume` at `:208`;
  - every error message.
- Each validated stored neume is mapped by `groupFromStored` at the same
  point, so error precedence is unchanged.
- The explicit `figureAs` check accepts nothing that `isValidNeume` rejects;
  for valid input the two agree (CN-1a). It makes the rule visible at the
  boundary: **a stored kind that differs from the classification is
  rejected, never reinterpreted**, whatever another figure the notes might
  match.
- Document-level checks (`hasValidLyricAnchors`, `hasValidDivisions`,
  `hasValidAccidentals`) run on the mapped document, in today's order.
- `checkDraftModifiers` reads `readWire(…, 1).wire.neumes` for
  `resolveMoraScope(neume.kind, …)`. That expression is unchanged, still on
  stored v1 data.
- `validateDocument(value, version): ChantDocument` keeps its name and
  meaning: raw wire value → document.

### 5.2 Writer

```ts
export function encodeDocument(document: ChantDocument): string {
  const wire = {
    ...document,
    neumes: document.neumes.map((group) => {
      const figure = neumeFigure(group);
      return (
        figure ?? fail('Invalid neume contour, note form or rhythmic pattern.')
      );
    }),
  };
  const text = JSON.stringify(
    {
      format,
      version: currentSchemaVersion,
      document: readWire(wire, currentSchemaVersion).wire,
    },
    null,
    2,
  );
  decodeDocument(text);
  return text;
}
```

- The kind is derived on encode.
- The bytes come from `readWire`, the same reader-constructed objects as
  today, so key order and content are identical.
- `currentSchemaVersion` stays 10.

### 5.3 Contracts

**Decode equivalence.**

- For every input text, the new decoder accepts it exactly when the
  baseline decoder does.
- Accepted input maps to `groupOfFigure` of each baseline neume: the same
  IDs, deep-equal notes and the same liquescence. Everything else in the
  document is deep-equal.
- Rejected input produces the same error class and the same message.

**Encode equivalence: byte-identical, not semantic.**

- **The contract.** For every valid baseline document `D`,
  `encode_new(toGroups(D))` equals `encode_old(D)` byte for byte.
- **Why bytes rather than semantics:**
  - autosave conflict detection compares strings (2.6);
  - the plan's "bundled example bytes" and "v10 output for unchanged
    documents" contracts;
  - byte identity is achievable at no cost (5.2).

**Unchanged by construction.**

- The autosave key.
- No rewrite on load.
- `recoverySource` holding the original bytes.
- The draft-v2 classification and message.
- The size limit, the envelope checks and the unsupported-version message.
- The bundled files (never rewritten).

**History, IDs and authored data.** Neume IDs, note IDs and note objects
pass through unchanged. Liquescence is carried as authored appearance. No
field is added or dropped.

No v11 is designed. A future version would add a wire stage. It would not
change this mapping.

## 6. Command and consumer migration

Every command keeps its contract, its rejection identities and its exact
history snapshots. No transformation is added.

| Command or consumer                     | Migration                                                                                                                                                                                                                        | Preservation argument                                                   |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `moveNoteVertically`                    | `mapGroupNotes` + `validateGroup`                                                                                                                                                                                                | Same accept set (3.4); same reconciliation call                         |
| `moveNeumeVertically`, `transposeNeume` | `mapGroupNotes`; `?? neume` fallback unchanged                                                                                                                                                                                   | Translation keeps classification                                        |
| `updateNoteForm`, `updateNoteModifiers` | `mapGroupNotes` + `validateGroup`                                                                                                                                                                                                | Positions unchanged                                                     |
| `updateNeumeLiquescence`                | `neumeFigure` for `isLiquescenceFor(figure.kind, …)`; build `{ ...group, liquescence }` and validate                                                                                                                             | Same values per figure (`withAppearance`)                               |
| `insertNeume` and the 8 typed wrappers  | Take a `NoteGroup`. The typed wrappers keep their figure parameter types and store `groupOfFigure`                                                                                                                               | `validateGroup` ≡ `isValidNeume` on valid figures                       |
| Entry `insertEditorNeume`               | Build groups; `figureAs(toolKind, group)`                                                                                                                                                                                        | Same rejection when entry pitches do not form the tool's figure         |
| Delete note (CN-1b)                     | Group in and out. Repeated-note policy from `neumeFigure(before).kind`. `classifyContour` → policy → `validateGroup`, in that order                                                                                              | Unchanged policy; frozen-reference differential still runs (section 7)  |
| `deleteNeume`                           | Group only                                                                                                                                                                                                                       | No kind used                                                            |
| CN-2 insert, split, merge               | Build groups from slices; `validateGroup`; then `finalizeStructuralEdit` unchanged. Rejections map: `unsupported-contour` → `unsupported-contour`, `authored-notation` → `authored-notation`; `liquescence` stays a precondition | D1–D8, X1, X2 and the inverse contract unchanged; CN-2 suites unchanged |
| Copy and paste                          | `template: NoteGroup`; `mapGroupNotes` for transposition; `validateGroup`                                                                                                                                                        | Same `invalid-music` rejection                                          |
| Layout                                  | Figures derived once per pass (3.3 C)                                                                                                                                                                                            | Same geometry input                                                     |
| UI and session                          | `neumeFigure` at the boundary (3.3 A)                                                                                                                                                                                            | Same text and options                                                   |

## 7. The frozen CN-1b reference

**What it is.** `deletion-normalization.test.ts`:

- source revision: `85eb637`, `src/editor/domain/neume.ts`;
- `legacyNormalizeNeumeAfterNoteDeletion` with its two helpers;
- an inventory of 29,183 neumes and 143,909 deletions;
- 134 malformed comparisons;
- named expected cases from `:798`.

**What it depends on.** It is typed against `Neume`, `isValidNeume`,
`monotonicNotes`, `pesSubpunctisNotes`, `fourNotes` and
`isCompoundDirectionalKind`, which are all figure-level APIs that stay
(section 3.2). It therefore **compiles after the switch without keeping any
obsolete representation alive**. Only the subject needs a test-local adapter:

```ts
const subject: Normalize = (neume, noteId) => {
  const result = normalizeNeumeAfterNoteDeletion(groupOfFigure(neume), noteId);
  return result === null ? null : neumeFigure(result); // unclassifiable → reported as a mismatch
};
```

**Recommendation (decision O4).**

- Keep it, adapted, through the representation switch (CN-3d). That is the
  milestone in which deletion is rewritten from figures to groups, so it is
  exactly when a differential guard pays for itself.
- Retire it in CN-3e, after:
  1. it has run green in CN-3d against the group-based production function;
  2. the replacement tests below have landed.

**Replacement tests.** They are independent of any frozen implementation and
use the same inventory generator:

1. **Postconditions.** For every inventory deletion that is accepted:
   - the ID is kept;
   - the surviving note objects are kept by reference and in order;
   - the result passes `validateGroup`;
   - it carries no neume-level field;
   - a Punctum's deletion yields `null`.
2. **Rejection identity.** A rejection returns the input itself.
3. **The repeated-note policy.** A directional figure never reduces to a
   Bistropha or Punctum by equal survivors (a direct oracle from contour
   signatures, independent of `classifyContour`).
4. **Expected outcome counts per kind.** Pinned constants computed at
   CN-3d, the same method as CN-2's `bundledOutcomes`.
5. **The named expected cases**, kept as they are.

**Evidence preserved.**

- The verification README records the revision `85eb637`, the inventory
  counts and the last `master` commit that contains the reference.
- The source stays retrievable from Git history.
- The original audit is untouched.

## 8. Milestones

The type switch is compile-wide, so it cannot be split. The steps before it
remove every risk that can be removed in advance, which keeps the switch
mechanical. Each milestone is one PR and stops for review.

### CN-3a: Domain seam and explicit figure guards

**Stored representation:** unchanged.

**Changes:**

- Add `GroupNotes`, `groupNotes`, the `NoteGroup` type, `neumeFigure`,
  `groupOfFigure`, `validateGroup`, `figureAs`, `mapGroupNotes` and
  `withAppearance`.
- Move every producer to validated construction:
  - move, move neume, form, modifiers, `allowsNotePatch`, liquescence;
  - entry, `insertNeume`;
  - deletion, CN-2, paste.
- Commands still store figures, as `validateGroup(…).figure`.
- Retire `mapNeumeNotes` and `neumeOfContour`.

**Invariants:**

- Kind is still stored and still the single stored source.
- Every write path derives the kind by classification and checks it against
  intent, which is the post-switch logic.

**Gate:**

- A differential test: old `mapNeumeNotes` + `isValidNeume` against
  `mapGroupNotes` + `validateGroup` over the CN-2 T1/T2 inventories with
  every one-step move.
- The full Vitest and Playwright suites.
- The geometry baseline (no change expected).

### CN-3b: Persistence boundary

**Stored representation:** unchanged.

**Changes:**

- Split `readWire` from mapping.
- `groupFromStored` (identity in this milestone, because stored = figure).
- The encoder goes through `neumeFigure`.

**Before any code change,** pin the baseline values:

- SHA-256 of `encodeDocument(decodeDocument(source))` for each of the 10
  bundled examples;
- one accepted fixture per schema version 1–10, with its expected decoded
  JSON hash;
- a bounded wire inventory with its encoded-bytes hash and per-kind counts.

**Add:**

- validation in the dev fixture page: `mountChantFixture` passes
  `{ accidentals: [], ...document }` through `validateDocument` before
  mounting. Today every mounted document must already be valid, so a
  fixture that fails is a stop condition to report; it is not fixed
  silently.
- one kind/contour-mismatch rejection per version gate. Examples: v1
  `clivis` with ascending notes; v7 `scandicus` with 4 notes; v10 `clivis`
  with `augmentative-descending`; the notes of one figure stored as another.
  Each asserts its exact message.

**Gate:**

- the pinned values are unchanged;
- `native-document`, `browser-document`, the liquescence persistence,
  bundled-example and draft-v2 suites;
- the full Playwright suite (the fixture page changes in this milestone).

### CN-3c: Fixture constructors

**Production code:** none.

**Changes:**

- Add test-only figure constructors in
  `src/editor/domain/neume-test-support.ts`, for example
  `fixtureNeume('podatus', 'n1', [a, b])`. They return the stored type
  (today `Neume`) after asserting that `figureAs` and `validateGroup` accept
  the arguments.
- Migrate the 73 files' in-memory literals. Each test keeps its intent: the
  named figure is still visible and is now checked.
- Classify every cast or unchecked construction in the 25 files:
  - **(i) Still meaningful on groups:** an unsupported contour or an invalid
    mark. Keep it as an unchecked _group_.
  - **(ii) Meaningful only with a stored kind:** a kind/contour mismatch.
    Move it to the wire level (CN-3b tests) with a recorded mapping.
  - **(iii)** The frozen reference: unchanged.
- Split into several PRs by directory if review size demands it.

**Gate:**

- the same test count, except for documented moves;
- no assertion removed or weakened (diff review);
- the full Vitest suite.

### CN-3d: Representation switch

**Changes:**

- `ChantDocument.neumes: NoteGroup[]`. Remove the stored kind.
- `groupFromStored` now drops it.
- Layout derives figures once per pass. The UI and session derive at their
  boundary.
- The clipboard holds groups.
- The fixture constructors return `NoteGroup`.
- `persistsAtV10` in `commands/structural-neume-test-support.ts` stops
  calling `validateDocument` on the in-memory document as JSON. It checks
  `decodeDocument(encodeDocument(document))` instead; the assertions are
  unchanged.
- The frozen reference gets its adapter (section 7).
- Update the domain model, the persistence and the commands-and-history
  guides in the same PR.

**Invariants:** one stored source (notes), and figures are derived only.

**Gate:** all of section 9, including the full Playwright run and the
geometry baseline against CN-3c.

### CN-3e: Retirement and closeout

**Changes:**

- Land the replacement deletion tests (section 7), then remove the frozen
  reference.
- Remove any transitional adapters.
- Record the CN-3 evidence in the verification README.
- Update the roadmap.

ADR 0029 status is the owner's decision.

**Dual representation.** None at any step. Through CN-3c the kind is
stored, and every write derives the kind and checks it against intent.
After CN-3d it is derived only. Nothing ever holds both a stored figure and
a separately stored group.

**Independent migration.** Ordered-group consumers (accidentals, playback,
selection, history, anchors) need no change before CN-3d. In CN-3d they
change only their type names.

## 9. Verification

Existing infrastructure only. Each milestone runs the code tier
(`format:check`, `lint`, `build`, `test`) and the areas below. Every
equivalence uses one case generator feeding both sides.

| Area                               | Evidence                                                                                                                                                                                                                                                 | Milestones |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Construction and classification    | `classify-contour.test.ts` unchanged; new `neumeFigure`/`groupOfFigure` round-trip over the 19 signatures × marked variants; `validateGroup` agrees with `isValidNeume` over the same set                                                                | a          |
| Explicit figure guards             | Differential test of `mapGroupNotes` against the old path (CN-3a gate)                                                                                                                                                                                   | a          |
| Persistence v10 and historical     | Pinned byte hashes, per-version fixtures, the mismatch-rejection matrix, the existing persistence suites, `local-persistence.spec.ts`                                                                                                                    | b, d       |
| Command equivalence                | Existing command suites unchanged in assertions. CN-2: `structural-neume-contracts.test.ts` (T1–T6, 2,247 inverse checks, `bundledOutcomes`) unchanged                                                                                                   | a, d       |
| Identity, authored notation, pitch | CN-2 identity and accidental suites; `delete-note.test.ts`; `document-history.test.ts` (exact snapshots)                                                                                                                                                 | a, d       |
| Deletion                           | Frozen-reference differential (to d), then the replacement tests (e)                                                                                                                                                                                     | d, e       |
| History, selection, clipboard      | `selection.test.ts`, `range-selection.test.ts`, `musical-passage-clipboard.test.ts`, `passage-clipboard.test.ts`, `editor-session.test.ts`, `transition-precedence.test.ts`                                                                              | a, d       |
| Playback                           | `src/editor/playback/*.test.ts`                                                                                                                                                                                                                          | d          |
| Accessibility                      | `note-accessible-label.test.ts`; Playwright family specs (accessible names, `data-neume-kind`)                                                                                                                                                           | d          |
| Single-neume geometry              | `geometry-baseline.mjs` (2.7 item 4): identical per-kind compared counts, zero baseline-only and candidate-only keys, zero changed hashes                                                                                                                | a, d       |
| Whole-document layout              | `layout-chant.test.ts`, `multi-system-layout.test.ts`, `system-vertical-layout.test.ts`, `intra-syllable-spacing.test.ts`; plus a pinned hash of `layoutChant` output for each bundled example under the existing test lyric measurer, captured in CN-3b | b (pin), d |
| Browser                            | Full Playwright (Chromium, Firefox) at a, b (the fixture page changes) and d; smoke at c and e                                                                                                                                                           | a–e        |

**Bounded inventories:**

- the CN-2 T1/T2 sets;
- the CN-1b inventory (until e);
- 10 bundled examples;
- one fixture per version;
- the geometry-baseline enumeration (unchanged).

No inventory grows past these.

## 10. Acceptance criteria

1. `ChantDocument` has no stored kind. Figures come only from `neumeFigure`.
2. There are no `any`, `unknown`-typed domain values, unchecked casts or
   non-null assertions in production. Test-only unchecked group builders
   are documented.
3. Every pinned byte, decode, layout and geometry value is unchanged.
4. Every existing assertion is preserved, or moved with a recorded mapping.
5. The CN-2 inventories and outcome tables are unchanged.
6. `isValidNeume`, the rule tables and the geometry APIs keep their
   signatures.
7. The frozen reference has either run green against the group-based
   production function (d) or been retired with replacement tests and
   recorded evidence (e).
8. The documentation guides are updated in the PR that changes their
   contract.

## 11. Risks and stop conditions

| Risk                                                                   | Mitigation                                                                                              |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| An implicit figure guard is missed, so a command silently reclassifies | 2.3 lists every path; CN-3a makes the guards explicit while the stored kind can still cross-check them  |
| Encoder bytes drift                                                    | The writer goes through `readWire`; hashes pinned before any change                                     |
| Reader error precedence changes                                        | `neume()` kept verbatim; mapping at the same point                                                      |
| Fixture migration weakens assertions                                   | CN-3c is production-free, diff-reviewed and checked by test count                                       |
| The geometry tool's inventory shifts                                   | `isValidNeume` is kept whole; keys and counts are compared                                              |
| The CN-3d PR is large                                                  | a–c leave only type substitution and derivation at the boundaries                                       |
| Repeated classification cost                                           | ≤ 5 comparisons per group; once per layout pass; no cache. Measured on the largest bundled example in d |

**Stop and report** if any of the following occurs:

1. A valid document is found whose stored kind differs from its
   classification. This would invalidate CN-1a.
2. A consumer needs information beyond the classified figure.
3. Any pinned value changes.
4. A test can pass only with a weakened assertion, a skip or a cast.
5. Error messages or precedence change.
6. The type switch needs a cast or `unknown`.
7. Any milestone needs an engraving, notation or editing-policy change.

## 12. Rejected alternatives

- **One CN-3 PR:** too large to review, and it would leave no
  stored-kind cross-check for the guard changes.
- **Switching the type first and fixing consumers afterwards:** this puts
  two sources of truth, or a broken build, between PRs.
- **Rewriting the reader per version, or adding migration functions:** not
  needed. The readers keep the stored kind as wire data.
- **Semantic-equality encoding:** weaker than the byte contract, and it
  risks autosave conflicts.
- **Keeping the frozen reference indefinitely:** the replacement tests carry
  the protection.
- **Deleting it before CN-3d:** it would be gone exactly when it is needed.
- **The type designs in 3.5.**

## 13. Owner decisions required

**O1. Names.**

- _Recommended:_ keep `Neume` as the name of the derived figure union and
  add `NoteGroup` for the stored type.
- _Why:_ this keeps 2.4, the rule tables, the geometry-baseline
  `enumeration.ts` type check and the frozen reference unchanged.
- _Alternative:_ rename to `NeumeFigure`. That costs edits across about 30
  files and an adapted tool.

**O2. Layout invariant violation.**

- _Recommended:_ throw an invariant `Error` at the layout entry.
- _Alternative:_ skip the group in layout. That hides corruption.

**O3. Fixtures.**

- _Recommended:_ typed fixture constructors (CN-3c).
- _Alternative:_ mechanically delete the `kind:` lines. That loses the
  checked intent of each fixture.

**O4. The frozen reference.**

- _Recommended:_ retire it in CN-3e, after it has run against CN-3d.

**O5. The serialization contract.**

- _Recommended:_ byte-identical v10 output for every valid document (5.3).

**O6. Milestones.**

- _Recommended:_ the five PRs a–e.
- _Alternative:_ merge a and b, if review capacity favours fewer PRs.

**O7. Reader check.**

- _Recommended:_ add the explicit `figureAs(stored.kind, …)` in the reader.
- _Caveat:_ it is redundant with `isValidNeume`, but it makes the rule
  against reinterpretation visible at the boundary.

**O8. Cardinality.**

- _Recommended:_ the bounded tuple union `GroupNotes` (1–5).
- _Alternative:_ a non-empty array with the bound checked only by
  validation.
