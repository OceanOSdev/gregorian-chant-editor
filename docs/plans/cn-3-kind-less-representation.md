# Plan: CN-3 kind-less internal representation

Branch: `docs/cn-3-kind-less-representation-plan` (this plan only)
Target: `master`, baseline `ce09695d59827e0eb32b16d06fb4e5689a49008d` (the
CN-2 merge, PR #167)
Status: **accepted and merged (PR #168, `523f7b6`).** Owner decisions O1–O11
are recorded in section 13; none is open. CN-3a.1 is merged (PR #169,
`3accee3`), CN-3a.2 with the approved refinement O12 (PR #170,
`df0961c`), and CN-3a.3 with its corrective CN-3a.2 commit and the
graphical-entry cardinality guard (PR #171, `33cf55e`, O13 and O14), and
CN-3a.4 (PR #172, `dd07acb`, O15), CN-3b (PR #174, `57af200`), CN-3c
(PRs #175–#177, `e98d3c0`) and CN-3d (PR #178, `2bed56c`, with its review
refinements). The owner accepted the CN-3d evidence for O4 and 7.4 step 4,
and CN-3e (retirement and closeout) is merged (PR #179, `f916f25`), which
closes CN-3. Evidence is in the
[CN-3a.1 record](../verification/compositional-neume-architecture/README.md#cn-3a1-domain-seam-and-baseline-evidence)
the
[CN-3a.2 record](../verification/compositional-neume-architecture/README.md#cn-3a2-explicit-figure-preserving-mapping)
the
[CN-3a.3 record](../verification/compositional-neume-architecture/README.md#cn-3a3-intent-bearing-constructors)
the
[CN-3a.4 record](../verification/compositional-neume-architecture/README.md#cn-3a4-reclassifying-commands-and-helper-removal)
the
[CN-3b record](../verification/compositional-neume-architecture/README.md#cn-3b-persistence-boundary)
the
[CN-3c record](../verification/compositional-neume-architecture/README.md#cn-3c-fixtures-and-test-inputs)
the
[CN-3d record](../verification/compositional-neume-architecture/README.md#cn-3d-representation-switch)
and the
[CN-3e record](../verification/compositional-neume-architecture/README.md#cn-3e-retirement-and-closeout).
CN-4 and every later milestone need their own authorization.

Parent plan: [compositional neume architecture](compositional-neume-architecture.md).
Decision record: [ADR 0029](../adrs/0029-derive-neume-figures-from-open-note-groups.md),
Accepted on 2026-12-16 under O10 with this plan's qualifications (the
direction only). Every accepted ADR stays in force, except for the
stored-representation requirements of ADRs 0004 and 0023–0025 that ADR 0029
supersedes. That includes, in particular,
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
invalidates an assumption of ADR 0029. It did find facts that the existing
plans did not record, and the design below depends on them (section 2.7:
items 1–7 from the first investigation, items 8–13 from the review of that
investigation).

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
| Move neume `commands/move-neume.ts:53` (`transposeNeume`)                         | `mapNeumeNotes`, with a `?? neume` fallback that a typed tuple never takes | Implicitly (exact transposition preserves contour; 2.7 item 10)                                                                    |
| Clef change `commands/edit-clef-change.ts:89`                                     | `transposeNeume` per neume, after a safe-integer check at `:77`            | Implicitly, the same way                                                                                                           |
| Form and modifiers `update-note-form.ts:28`, `update-note-modifiers.ts:38`, `:70` | `mapNeumeNotes`                                                            | No: staff positions are unchanged                                                                                                  |
| `allowsNotePatch` `domain/neume.ts:375`                                           | `mapNeumeNotes`                                                            | No: positions are unchanged                                                                                                        |
| Liquescence `commands/update-neume-liquescence.ts:43`                             | explicit `withLiquescence` per kind                                        | Uses the kind to pick the allowed values                                                                                           |
| Deletion `normalizeNeumeAfterNoteDeletion` `domain/neume.ts:279`                  | `classifyContour` + private `neumeOfKind` `:205`                           | Reads the _before_ kind for the repeated-note policy                                                                               |
| CN-2 insert, split, merge                                                         | `neumeOfContour` `:250` + `isValidNeume`                                   | No: already classification-first                                                                                                   |
| Copy `commands/musical-passage-clipboard.ts:125`                                  | `mapNeumeNotes` blanking the note IDs                                      | No: positions are unchanged                                                                                                        |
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
     (section 5).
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
     would then report candidate-only cases (section 9).
   - The parent plan expected the dump to need adapting "when the candidate
     no longer stores `kind`". It does not: the candidate is a figure, not a
     stored neume. The key-set comparison that the parent plan requires
     still applies.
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
8. **A `Neume` is structurally a `NoteGroup`.**
   - What it is: every figure interface has `id`, a 1–5 note tuple and at
     most a `liquescence`, so a classified figure is assignable to the plain
     `NoteGroup` of section 3.1 without a cast. Mutable tuples are assignable
     to readonly ones, so readonly does not change this.
   - Why it matters: after the switch `{ ...document, neumes: [figure] }`
     would compile and store a `kind` again. "No stored kind" would then be a
     convention, not a type fact.
   - Consequence: decision O9 (section 3.1).
   - Compiler settings: `tsconfig.app.json` enables neither `strict`,
     `strictNullChecks` nor `exactOptionalPropertyTypes`. Every type-level
     claim in this plan is made under those settings and is qualified
     accordingly (3.6). CN-3 does not change compiler settings.
9. **Validity reads `liquescence` as an own property.**
   - Where: `hasValidLiquescence` (`domain/liquescence.ts:84`) and the reader
     (`native-document.ts:104`) both test `Object.hasOwn`. An own
     `liquescence: undefined` is invalid today and fails to encode.
   - Consequence: group validation must read the own property, not compare
     with `undefined`. A command that clears the appearance must omit the
     field (section 3.2).
10. **`transposeNeume` is total, and has a second consumer.**
    - What it is: `mapNeumeNotes` never returns `null` for a typed tuple, so
      the `?? neume` fallback at `move-neume.ts:55` is dead code for valid
      input. `edit-clef-change.ts:89` relies on that totality.
    - Why it matters: a mapper that returns `null` on a change of figure
      would make the fallback live. An inexact transposition (sums beyond the
      safe-integer range) would then yield the _untransposed_ input, which is
      valid. `moveNeumeVertically` would return a new, equal document instead
      of the same reference, and a clef change would keep stale positions.
    - Consequence: the fallback is removed, not kept (sections 3.4 and 6).
11. **Tests reuse in-memory documents as wire JSON.**
    - Where: `persistsAtV10` (`commands/structural-neume-test-support.ts:309`)
      and the `envelope(document, version)` pattern, for example
      `domain/pes-subpunctis.test.ts:214`. 24 test and support files call
      `validateDocument` or `decodeDocument`.
    - Consequence: after the switch an in-memory document is no longer its
      own wire form. Section 8 (CN-3c) gives the disposition.
12. **`isValidNeume` accepts some sparse arrays; `classifyContour` rejects
    all of them** (issue #163, pinned by `classify-contour.test.ts:666`).
    - Consequence: group validation is stricter than `isValidNeume` on
      sparse arrays, which are outside the semantic domain and cannot come
      from JSON. The agreement claim in section 3.4 is stated over dense
      arrays. `isValidNeume` is not changed and issue #163 is not addressed
      here.
13. **Layout runs in render, and there is no error boundary.**
    - Where: `components/ChantEditor.tsx:242` calls `layoutChant` directly.
    - Consequence: the invariant error approved in O2 unmounts the editor,
      exactly as the existing geometry invariant errors do (item 6). The last
      autosave is kept, because encoding the same document also fails. This
      is recorded, not reopened.

### 2.8 Test fixtures and tools

- 73 of 129 Vitest files construct in-memory neumes with a literal kind (404
  occurrences). Ten non-test modules do too: 2 `*.test-cases.ts`, and the
  entry, layout and example modules listed above.
- 25 test files use casts or unchecked construction (`as Neume`,
  `as unknown as`, `uncheckedNeume`). These include the CN-2 support module
  `commands/structural-neume-test-support.ts:60` and the frozen reference in
  `domain/deletion-normalization.test.ts`. Most of them build
  **figure-shaped** values for figure-level subjects (`isValidNeume`, the
  rule tables, geometry) or for the classification oracle
  (`structural-neume-test-support.ts:82`, `classify-contour.test.ts:63`).
  Those stay figures (section 8, CN-3c).
- Several tests mutate a figure's tuple in place to malform it
  (`domain/neume.test.ts:125`, `domain/repeated-notes.test.ts:129`,
  `commands/climacus-porrectus.test.ts:134`). This compiles today because
  the figure tuples are mutable. Production code never mutates a note array
  in place and has no `ChantNote[]`-typed parameter.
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
  | readonly [ChantNote]
  | readonly [ChantNote, ChantNote]
  | readonly [ChantNote, ChantNote, ChantNote]
  | readonly [ChantNote, ChantNote, ChantNote, ChantNote]
  | readonly [ChantNote, ChantNote, ChantNote, ChantNote, ChantNote];

/** The bounded tuple over exactly these notes, or null for 0 or more than 5. */
export function groupNotes(notes: readonly ChantNote[]): GroupNotes | null;

/** Authored grouping: identity, ordered notes and neume-level appearance. */
export interface NoteGroup {
  readonly id: string;
  readonly notes: GroupNotes;
  readonly liquescence?: NeumeLiquescence; // type moved from liquescence.ts
  /** Never stored: the figure is derived. Excludes a classified `Neume`. (O9) */
  readonly kind?: never;
}

export interface ChantDocument {
  // … unchanged fields …
  neumes: NoteGroup[];
}
```

**Cardinality.** It is a bounded, non-empty tuple union, so neither "no
notes" nor "six notes" is representable. Within the bound, cardinality is
not tied to a figure; that is the figure's job.

**Readonly, and only here (decision O8).** The tuples and the three group
properties are readonly. Nothing else changes: `ChantNote`, the `Neume`
figure union, `ChantDocument` and its arrays keep their current mutability.

- _What readonly adds._ A mutable tuple type still has `push`, `pop` and
  `splice`, so `[ChantNote, ChantNote]` can be grown past its declared length
  without a cast; the tests in 2.8 do exactly that to figures. A readonly
  tuple has no mutating methods and no index assignment. Within type-checked
  code the 1–5 bound can then be broken only by a cast.
- _What it costs._ Nothing in production (2.8): no code mutates a note array
  in place, and no parameter is typed `ChantNote[]`. Every read
  (`map`, `filter`, `some`, `findIndex`, `entries`, destructuring) exists on
  readonly arrays. Commands already build new objects by spread.
- _Compatibility with the figure tuples._ A figure's mutable tuple is
  assignable to `GroupNotes`. For that reason a conversion must not hand the
  same array to both sides: the figure's side could still `push` to it, and
  the readonly group would change without a cast. Both conversions build a
  fresh tuple (3.2).
- _What it does not do._ Readonly is **shallow and compile-time only**. It
  covers the tuple and the three properties, not the note objects in the
  tuple, which stay mutable and shared. Nothing is frozen at run time, and a
  cast defeats it. Shared notes, documents and any other mutable alias are
  governed by the immutable-editing convention (3.6, class 3).

**`kind?: never` (decision O9, accepted).** A group must not carry the
figure that classification derives. Without this member a classified `Neume`
is a valid `NoteGroup` (2.7 item 8). With it, assigning an ordinary
kind-bearing figure to a `NoteGroup` is a compile error, and the CN-3d
switch becomes compiler-audited: every site that still puts a figure into a
document fails to build. It is not a brand, and it implies nothing about
validity.

What it is, exactly: a **compile-time exclusion of ordinary kind-bearing
figures**. It is not proof that a group has no own `kind` property at run
time:

- under the current compiler settings (2.7 item 8) an own `kind: undefined`
  type-checks, and so does any value behind a cast;
- the runtime safeguards therefore stay: every producer constructs a group
  explicitly from `id`, `notes` and the own `liquescence`, never by
  spreading a figure, and the encoder's strict shape rejects any own `kind`
  key, `undefined` included (5.2).

**Not the kind under another name.** The group stores nothing that
classification derives. **Not an unrestricted array.**

**Liquescence.** It is stored as authored appearance, not as a figure.
Because it is not tied to a figure in the type, a group can hold an
appearance that its derived figure cannot carry. That is a runtime-validated
invariant (3.6).

### 3.2 Derived: the classified figure view

`Neume`, the existing 14-interface discriminated union (decision O1), stays
**unchanged**, mutable tuples included:

- correlated tuples;
- liquescence only on Podatus/Clivis;
- every exhaustive switch.

It becomes a derived view: a fresh object, with a fresh tuple, over the same
note objects.

```ts
// domain/neume.ts
/**
 * The classified figure of a group, or null when its contour has no current
 * figure or it has a `liquescence` property that this figure cannot carry.
 * Classification and typed construction only. The result is NOT validated:
 * forms, marks and mora are decided by isValidNeume.
 */
export function neumeFigure(group: NoteGroup): Neume | null {
  const kind = classifyContour(group.notes);
  const figure = kind && neumeOfKind(group.id, kind, group.notes);
  if (!figure) return null;
  return Object.hasOwn(group, 'liquescence')
    ? withAppearance(figure, group.liquescence)
    : figure;
}

/**
 * The stored form of a figure: its id, a fresh tuple over the same note
 * objects, and its own liquescence. Never a `kind`. Total. Not validated.
 */
export function groupOfFigure(figure: Neume): NoteGroup;
```

- `neumeOfKind` (private) stays the single place that turns a kind and notes
  into a typed tuple.
- `withAppearance` is today's `withLiquescence`
  (`commands/update-neume-liquescence.ts:43`), moved into the domain. It
  returns `null` unless `isLiquescenceFor(figure.kind, value)`. It is called
  only when the group has the own property, so an own
  `liquescence: undefined` gives `null`, as it is invalid today (2.7
  item 9). It never drops a value silently.
- **Classification** stays `classifyContour`: positions only, kind or `null`.
- **Validity** stays `isValidNeume(figure)`, unchanged, **including its
  per-kind contour switch**. That switch is redundant after classification.
  It is kept because `isValidNeume` keeps its own contract: it is still
  called with figures that did not come from classification, by the wire
  reader, the geometry-baseline tool (2.7 item 4) and the figure-level tests
  (section 8, CN-3c).
- **Engraving** stays `geometryKindFor(figure)`.

**Tuple ownership.** Each side owns its tuple. Both conversions build a
**fresh bounded tuple over the same note objects**:

- `neumeFigure` does so through `neumeOfKind`, as today.
- `groupOfFigure` does so through one private helper that copies a bounded
  tuple by its length (`[a]`, `[a, b]`, … up to five). The length
  discriminates the tuple union, so the helper is total over `GroupNotes`
  and needs no assertion and no `null` branch; a figure's mutable tuple is
  assignable to its parameter. This was checked against the sketch types
  under the current compiler settings. The existing constructors
  (`monotonicNotes`, `pesSubpunctisNotes`, `fourNotes`, and the new
  `groupNotes`) return `null` for other lengths and stay the entry points
  for note lists of unknown length.
- `mapGroupNotes` builds its tuple from the mapped notes in the same way.

Notes are neither copied nor frozen: `group.notes[i] === figure.notes[i]`,
with every authored field and own property as it was. `groupOfFigure` copies
the `liquescence` only when the figure has it as an own property, so an own
`liquescence: undefined` stays an own property and is rejected later, as
today (2.7 item 9). Neither conversion mutates its input.

Consequently `figure.notes.push(c)` after `groupOfFigure(figure)` does not
change the group's cardinality or order.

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
  branch. In practice layout throws first in the same render (4.4). The same
  pattern covers `editor-session.ts:740` and
  `AccidentalPropertiesControls.tsx:24`. Ordered-group uses of the selection
  (`selectedNeume?.id`, `:712`, `:1303`) read the group.

- **(B) Lookups return the figure.** `findNote` would return
  `{ neume, figure, note, … }`.
  - _Rejected:_ most `findNote` callers are ordered-group consumers (2.5).
    They would pay for a classification they do not use, and they would
    begin to fail on unclassifiable groups, which changes their contract.

- **(C) Layout derives once per pass (recommended for layout).**

  ```ts
  // layout-chant.ts, prepareGeometryInputs (:275)
  const figures = document.neumes.map(figureOrThrow); // 4.4
  // figure-typed internals: geometryInput(figure), layoutCommittedNeume(figure, …);
  // accidentalNoteContext reads figures[c.neumeIndex].kind
  // (PitchContext already carries neumeIndex, domain/accidentals.ts:13)
  ```

- **(D) Every consumer classifies the contour itself**
  (`classifyContour(group.notes)` at each site).
  - _Rejected:_ it scatters classification and loses the typed tuple.

The rule tables, `isValidNeume`, the names and geometry keep their figure
signatures. They are not changed.

### 3.4 Validated construction

```ts
export type GroupRejection = 'unsupported-contour' | 'authored-notation';

/** The one group-level validity check: the group's figure, or why it has none. */
export function validateGroup(
  group: NoteGroup,
):
  | { figure: Neume; rejection: null }
  | { figure: null; rejection: GroupRejection };

/** validateGroup, and the figure is the named one. For intent-bearing producers. */
export function figureAs(kind: Neume['kind'], group: NoteGroup): Neume | null;

/**
 * One-to-one note mapping that keeps id, cardinality, appearance and figure.
 * Null if the mapped notes would classify differently. The result is a
 * CANDIDATE: it is not validated.
 */
export function mapGroupNotes(
  group: NoteGroup,
  map: (note: ChantNote, index: number) => ChantNote,
): NoteGroup | null;
```

What each function returns:

| Function        | Returns                     | Validated?                                                                                 |
| --------------- | --------------------------- | ------------------------------------------------------------------------------------------ |
| `groupNotes`    | a bounded tuple or `null`   | Cardinality only                                                                           |
| `neumeFigure`   | a figure or `null`          | **No.** Classified and typed only                                                          |
| `groupOfFigure` | a group with its own tuple  | **No.** It drops the kind, so it does not even keep the figure's stored-kind claim         |
| `mapGroupNotes` | a candidate group or `null` | **No.** Figure-preserving only. The caller must call `validateGroup`                       |
| `validateGroup` | the figure, or a rejection  | **Yes.** The single authority for group validity                                           |
| `figureAs`      | the figure or `null`        | **Yes.** `validateGroup`, and `figure.kind === kind`                                       |
| `isValidNeume`  | boolean, for a figure       | Figure validity. Unchanged. Its production callers are `validateGroup` and the wire reader |

- **`validateGroup`** is `neumeFigure` followed by `isValidNeume` on the
  result. It returns `unsupported-contour` when classification gives `null`,
  and `authored-notation` when the appearance does not fit or `isValidNeume`
  rejects. CN-2 keeps its own `liquescence` rejection, which it raises
  earlier (D-decisions unchanged).
  - It judges a group **on its own merits**. It knows no intended or
    stored kind.
- **Three distinct contracts.** They are stated over the supported input
  domain: one to five notes with no holes, staff positions as
  `staffPosition()` constructs them (the `classifyContour` contract,
  integers beyond the safe range included), and typed authored fields. They
  are not claimed for sparse arrays (2.7 item 12), non-integer positions or
  other malformed numeric data.
  1. _Validity of a group on its own merits:_ `validateGroup(group)`.
  2. _Agreement with an intended or stored kind:_ for every figure-shaped
     value `f` in the domain, of any kind, well-formed or not,

     ```ts
     isValidNeume(f) === (figureAs(f.kind, groupOfFigure(f)) !== null);
     ```

     This is the stored-kind agreement that the reader relies on (O7).
     `validateGroup` alone does **not** satisfy it: `groupOfFigure` drops a
     wrong kind, and the notes may then be a valid group of another figure.
     The named case: `{ kind: 'podatus' }` over two descending notes.
     `isValidNeume` rejects it; `validateGroup` of its group accepts it as a
     Clivis; `figureAs('podatus', group)` is `null`.

  3. _Round trip for valid figures:_ if `isValidNeume(f)`, then
     `neumeFigure(groupOfFigure(f))` deep-equals `f`, with the same note
     objects, the same kind and the same own liquescence. And for a group
     that `validateGroup` accepts, `groupOfFigure(neumeFigure(group))`
     deep-equals the group.

  `isValidNeume` and `classifyContour` are not changed by any of this.

- **`figureAs`.** Its callers are entry (the palette tool's figure), the
  native reader (the stored kind) and checked fixtures (the intended
  figure); until CN-3d, also the figure-preserving mapping paths and paste,
  which carry a stored kind (O12).
- **`mapGroupNotes`.** It replaces `mapNeumeNotes`.
  - For valid input, "`null` or rejected by `validateGroup`" is exactly
    today's "rejected by `isValidNeume`". Today a mapping keeps the stored
    kind, and `isValidNeume` then accepts only notes whose classification is
    that kind (CN-1a). So "same stored kind" ≡ "same classification".
  - It spreads the group, so appearance is always kept. Today's branches
    that drop neume-level fields are exactly the kinds that cannot carry
    them (`domain/neume.ts:319`–`:368`).
  - It needs no `?? group` fallback anywhere. `transposeNeume` returns the
    mapped group or `null`, and both callers reject on `null` (section 6).

**Which function establishes the document invariant.** A document is valid
when:

1. every group passes `validateGroup` (group validity), and
2. the document-level checks hold: unique IDs, lyric anchors, divisions,
   clef changes, accidentals.

Part 2 is unchanged and keeps its owners: `hasValidLyricAnchors`,
`hasValidDivisions` and `hasValidAccidentals` in the reader, the ID checks
in `insertNeume`, `reconcileAccidentals`, and `finalizeStructuralEdit`.
`validateGroup` does not check IDs: a clipboard template has blank note IDs
by design (`musical-passage-clipboard.ts:125`) and is a candidate, not a
document group.

Every producer (reader, command, entry, paste, checked fixture) calls
`validateGroup` or `figureAs` before a group enters a document. That is a
convention; no type records it (3.6).

### 3.5 Rejected type designs

| Design                                            | Why rejected                                                                                                                                                                                                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stored `kind` renamed (`figure`, `shape`)         | The kind under another name; two sources of truth                                                                                                                                                                                                           |
| `notes: ChantNote[]`                              | Unrestricted; loses non-emptiness and the bound                                                                                                                                                                                                             |
| Mutable `GroupNotes` tuples                       | The bound can be broken by `push` without a cast (3.1)                                                                                                                                                                                                      |
| Readonly `ChantNote`, `Neume` or `ChantDocument`  | A broad refactor for no CN-3 benefit. Commands and tests edit fresh note copies in place (`update-note-form.ts:22`); the figure union is typed against by the frozen reference and the geometry tool                                                        |
| Branded `ValidNoteGroup` with a total `figureOf`  | Reviewed and still rejected. The brand survives `{ ...group, notes }`, so it would claim validity for an unvalidated object. It also does not survive `structuredClone` or JSON, which tests use on documents. It would imply a guarantee it cannot enforce |
| A `NoteGroup` class with a private constructor    | Same objection, and worse: spread and `structuredClone` drop the prototype, history snapshots and `toEqual` rely on plain data, and the semantic document must stay plain serializable records (ADR 0002)                                                   |
| Validity registry (`WeakSet` of validated groups) | Hidden state, lost on structural copies, fails for test literals                                                                                                                                                                                            |
| Figure cached on the group or memoized per object | Reviewed and still rejected. A second source of truth with a stale-cache risk, for at most 4 comparisons per group                                                                                                                                          |
| `Object.freeze` on groups                         | A runtime cost and a behaviour change for no current failure; nothing mutates groups (2.8)                                                                                                                                                                  |
| `kind?` optional during migration                 | Weakens the type; two sources                                                                                                                                                                                                                               |
| Dropping `isValidNeume`'s contour switch          | Changes the figure validator's contract, which its remaining callers and tests rely on (3.2)                                                                                                                                                                |

### 3.6 Invariant contract

`NoteGroup` means "structurally a group". It does not mean "valid". This is
the strength of today's `Neume` (2.2), stated exactly:

**1. Enforced by the types** (absent a cast, and under the current
compiler settings, which do not exclude `null` or `undefined` from any
type):

- a group's tuple has one to five slots, and it cannot be grown, shrunk or
  index-assigned through the group;
- `id`, `notes` and `liquescence` cannot be reassigned on a group;
- `liquescence`, if present and defined, is one of the three authored
  values;
- an ordinary kind-bearing `Neume` is not assignable to `NoteGroup` (O9).
  This does not prove the absence of an own `kind` at run time (3.1);
- a figure's tuple length matches its kind (unchanged, ADR 0004).

Readonly is shallow: none of this covers the note objects.

**2. Validated at run time** by `validateGroup`:

- the contour is one of the 19 supported signatures, with no holes;
- a `liquescence` property is one that the derived figure carries;
- forms, marks, mora scope and the liquescent restrictions hold
  (`isValidNeume` on the derived figure).

And by the persistence boundary only: the stored kind equals the
classification (O7), the version gates, strict shapes, safe-integer
positions and the document-level checks on read; and on write, the strict
group shape, which rejects any own key other than `id`, `notes` and
`liquescence`.

**3. Preserved by convention** (no type or check enforces these):

- every producer validates before a group enters a document (3.4);
- documents, groups and notes that are reachable from a document or from
  history are never mutated; edits build new objects and share the untouched
  ones by reference. `ChantNote` is mutable in the type, and commands mutate
  only their own fresh copies;
- a rejected edit returns the same document reference, and deletion returns
  the same group reference;
- a figure is a transient view: it is derived, read and dropped, never
  stored. The type excludes the ordinary case (O9); explicit construction
  without `kind` covers the rest;
- a tuple has one owner. Conversions build fresh tuples (3.2), so no
  mutable alias of a group's tuple is created by the seam. Aliases that
  code creates by other means are covered by the first two points.

Class 3 is today's convention set. CN-3 moves "bounded tuple" and "no
ordinary figure stored" from class 3 into class 1 and moves nothing the
other way.

## 4. Helper responsibilities and dependency direction

### 4.1 Existing helpers

| Helper                                           | Today                                    | After CN-3                                                                                                                                   |
| ------------------------------------------------ | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `classifyContour` (`domain/classify-contour.ts`) | positions → kind or `null`               | Unchanged. The only classifier                                                                                                               |
| `neumeOfKind` (private)                          | kind + notes → typed figure or `null`    | Unchanged; used by `neumeFigure` only                                                                                                        |
| `neumeOfContour` (CN-2)                          | id + notes → figure or `null`            | Retired into `neumeFigure` (a group without appearance). CN-2 commands build groups and call `validateGroup`                                 |
| `isValidNeume`                                   | figure → boolean                         | Unchanged signature and body                                                                                                                 |
| `mapNeumeNotes`                                  | figure → figure, keeping the stored kind | Replaced by `mapGroupNotes` (explicit no-reclassification)                                                                                   |
| `transposeNeume`                                 | figure → figure, total                   | group → group or `null`; no fallback (2.7 item 10)                                                                                           |
| `normalizeNeumeAfterNoteDeletion`                | figure → figure or `null`                | group → group or `null`; the same policy. Before kind from `classifyContour(before.notes)`; result built as `{ id, notes }`, never by spread |
| `allowsNotePatch`                                | figure, via `mapNeumeNotes`              | group, via `mapGroupNotes` + `validateGroup`                                                                                                 |
| `neumeLiquescence(neume)`                        | figure → value                           | Unchanged for figures. Ordered-group consumers read `group.liquescence`                                                                      |

**Deletion details.**

- The before kind comes from `classifyContour(before.notes)`, not from
  `neumeFigure`. It is the same kind for every valid group, and it does not
  depend on the appearance, exactly as the stored kind does not today.
- The result is `{ id, notes }`. A spread would carry the liquescence over,
  which ADR 0027 D5 forbids.
- A before group with no classification is outside the valid domain. The
  function returns it unchanged. This is pinned as a malformed-input case
  (section 7.2), with no equivalence claim.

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
- **Validated construction:** `validateGroup` and `figureAs`. Then
  `groupOfFigure` for stored output where the producer holds a figure.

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
user input (decision O2):

- **Layout.** `figureOrThrow` at the layout entry throws an `Error` whose
  message names the group ID, its index and its note IDs. No note is
  omitted silently. It uses `neumeFigure`, not `validateGroup`: layout needs
  a figure, and geometry keeps its own checks (2.7 item 6). The consequence
  for the editor is recorded in 2.7 item 13.
- **Persistence.** Encoding fails (5.2), so a corrupt document is never
  written.
- **Lookups and UI.** `neumeFigure(...)` returns `null`. Sites fall into
  their existing "nothing selected" branch (3.3 A).
- **Session text.** `neumeFigure(…)?.kind` replaces the optional
  `…?.neume.kind` (`editor-session.ts:740`), so a `null` behaves exactly
  like today's missing neume.
- **Commands.** They reject and return the same document, as they do today
  for an invalid result.

## 5. Persistence mapping and native v10 compatibility

### 5.1 Reader

The reader is split into a wire stage and a mapping stage. The document
reader takes the function that reads one neume entry:

```ts
// persistence/native-document.ts (sketch)
type WireDocument = Omit<ChantDocument, 'neumes'> & { neumes: Neume[] };

/** Today's validateDocument body, unchanged, with the neume reader passed in. */
function readDocument(
  value: unknown,
  version: SchemaVersion,
  readNeume: (entry: unknown) => Neume,
): { wire: WireDocument; document: ChantDocument };

function groupFromStored(stored: Neume): NoteGroup {
  // `stored` has already passed this version's gates and isValidNeume.
  const group = groupOfFigure(stored);
  return figureAs(stored.kind, group)
    ? group
    : fail('Invalid neume contour, note form or rhythmic pattern.');
}

export function validateDocument(
  value: unknown,
  version = currentSchemaVersion,
) {
  return readDocument(value, version, (entry) => neume(entry, version))
    .document;
}
```

- `neume()` (`:101`) is **kept verbatim**:
  - the liquescence pre-check, which runs before the shape check and reads
    the stored `kind` (`:104`–`:111`);
  - the version gates;
  - the strict shapes;
  - the per-kind tuple construction;
  - `isValidNeume` at `:208`;
  - every error message.
- Each validated stored neume is mapped by `groupFromStored` at the same
  point, inside the `neumes:` property, so error precedence is unchanged:
  accidentals, title and clef errors still come before neume errors, and
  syllable, division and clef-change errors still come after.
- The explicit `figureAs` check (decision O7) accepts nothing that
  `isValidNeume` rejects, and for valid input the two agree (CN-1a). Its
  failure message is the one `isValidNeume` already produces at that point.
  It makes the rule visible at the boundary: **a stored kind that differs
  from the classification is rejected, never reinterpreted**, whatever other
  figure the notes might match.
- Document-level checks (`hasValidLyricAnchors`, `hasValidDivisions`,
  `hasValidAccidentals`) run on the mapped document, in today's order.
- `checkDraftModifiers` reads the wire neumes of its version-1 pass for
  `resolveMoraScope(neume.kind, …)` (`:346`). That expression is unchanged,
  still on stored v1 data. The draft-v2 order is unchanged: the complete
  strict v1 check first, then `IncompatibleDraftDocumentError`, then the
  version-2 read.
- `validateDocument(value, version): ChantDocument` keeps its name and
  meaning: raw wire value → document.

### 5.2 Writer

```ts
function storedEntry(group: NoteGroup): unknown {
  // Strict in-memory shape: an unknown own key (a stray `kind` included)
  // fails here, as an unknown neume field fails to encode today.
  shape(group, ['id', 'notes'], ['liquescence']);
  const kind = classifyContour(group.notes);
  return kind
    ? { ...group, kind }
    : fail('Invalid neume contour, note form or rhythmic pattern.');
}

export function encodeDocument(document: ChantDocument): string {
  const { wire } = readDocument(document, currentSchemaVersion, (entry) =>
    neume(storedEntry(entry), currentSchemaVersion),
  );
  const text = JSON.stringify(
    { format, version: currentSchemaVersion, document: wire },
    null,
    2,
  );
  decodeDocument(text);
  return text;
}
```

(`storedEntry` receives `unknown` from the document reader and narrows it;
the sketch shows the typed intent.)

- The kind is derived on encode, by classification alone. Every other check
  is the verbatim wire reader applied to the derived entry: the appearance
  pairing, the tuple shapes and `isValidNeume`. An appearance that does not
  fit therefore fails with the reader's own message, as today.
- The derivation runs **inside** the neume position of the document reader.
  The first version of this plan derived every figure before reading the
  document, which would have reported a neume error ahead of an accidental,
  title or clef error. This form keeps today's order.
- The bytes come from the objects that the reader constructs, as today, so
  key order and content are identical. Divisions and clef changes are passed
  through by reference, as today.
- `currentSchemaVersion` stays 10.

### 5.3 Contracts

**Decode equivalence.**

- For every input text, the new decoder accepts it exactly when the
  baseline decoder does.
- Accepted input maps to `groupOfFigure` of each baseline neume: the same
  IDs, deep-equal notes and the same liquescence. Everything else in the
  document is deep-equal.
- Rejected input produces the same error class and the same message.

**Encode equivalence: byte-identical, not semantic (decision O5).**

- **The contract.** For every valid baseline document `D`,
  `encode_new(toGroups(D))` equals `encode_old(D)` byte for byte.
- **Why bytes rather than semantics:**
  - autosave conflict detection compares strings (2.6);
  - the plan's "bundled example bytes" and "v10 output for unchanged
    documents" contracts;
  - byte identity is achievable at no cost (5.2).

**Encoding an invalid in-memory document.** It still throws
`DocumentValidationError`. The contract is narrower than for decoding,
because some of today's in-memory conditions no longer exist:

- document-level errors keep their messages and their order;
- a group-level condition that still exists (an invalid mark, form or mora
  pattern, an appearance that does not fit, an unknown key) keeps today's
  message;
- an unsupported contour is a new in-memory condition. It reports the
  existing "Invalid neume contour, note form or rhythmic pattern." message;
- a stored kind that disagrees with the notes or their count cannot be
  expressed in memory any more. Those messages remain reachable from wire
  input only. The three tests that assert an encode failure
  (`commands/mora-scope.test.ts:69`, `domain/pes-subpunctis.test.ts:216`,
  `domain/extended-scandicus-climacus.test.ts:257`) are reviewed case by
  case in CN-3c under this rule.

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
history snapshots. No transformation is added. The families are the
checkpoints of CN-3a (section 8).

| Family            | Command or consumer                                                           | Migration                                                                                                                                                                                                                                                                                                                                                                    | Preservation argument                                                                                                         |
| ----------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Figure-preserving | `moveNoteVertically`                                                          | `mapGroupNotes` + `figureAs(neume.kind, …)` until CN-3d (O12); `validateGroup` from CN-3d                                                                                                                                                                                                                                                                                    | Same accept set (3.4); same reconciliation call                                                                               |
| Figure-preserving | `moveNeumeVertically`, `transposeNeume`                                       | `mapGroupNotes` + `figureAs(neume.kind, …)` until CN-3d (O12); `null` rejects before the safe-integer check                                                                                                                                                                                                                                                                  | `null` arises only from inexact sums, which the safe-integer check rejects today (2.7.10)                                     |
| Figure-preserving | Clef change (`edit-clef-change.ts:89`)                                        | `transposeNeume`; a `null` returns the existing `overflow` rejection                                                                                                                                                                                                                                                                                                         | Unreachable after the safe-integer check at `:77`; never a silent fallback                                                    |
| Figure-preserving | `updateNoteForm`, `updateNoteModifiers`, `updateMoraScope`, `allowsNotePatch` | `mapGroupNotes` + `figureAs(neume.kind, …)` until CN-3d (O12); `validateGroup` from CN-3d                                                                                                                                                                                                                                                                                    | Positions unchanged                                                                                                           |
| Figure-preserving | Copy and paste                                                                | `template: Neume` until CN-3d (O12), `template: NoteGroup` from CN-3d; `mapGroupNotes`; `figureAs(template.kind, …)`, then `validateGroup` from CN-3d. The `unsafe-pitch` check stays first                                                                                                                                                                                  | Same `unsafe-pitch` and `invalid-music` rejections; the template's positions carry its figure                                 |
| Intent-bearing    | Entry `insertEditorNeume`                                                     | Build one group (`groupNotes`, the tool's appearance); `figureAs(semanticNeumeKind(tool), group)`; then `insertNeume` (CN-3a.3)                                                                                                                                                                                                                                              | Same rejection when entry pitches do not form the tool's figure                                                               |
| Intent-bearing    | `insertNeume` and the 8 typed wrappers                                        | While figures are stored (CN-3a): `figureAs(neume.kind, groupOfFigure(neume))` decides acceptance, after a one-to-five length check; the caller's figure is stored (CN-3a.3). From CN-3d: `insertNeume` takes a `NoteGroup` and calls `validateGroup`; the wrappers keep their figure parameter types, check `figureAs(figure.kind, …)` and store the group                  | Stored-kind agreement (3.4, contract 2). `validateGroup` alone would accept a mistyped figure whose notes form another figure |
| Intent-bearing    | `updateNeumeLiquescence`                                                      | `isLiquescenceFor(neume.kind, …)` as before. Build the group with the property set, or **omitted** to clear it; then `figureAs(neume.kind, group)` while figures are stored (O13), `validateGroup` from CN-3d. `withLiquescence` retired into `withAppearance`                                                                                                               | Same values per figure (`withAppearance`); no own `undefined` (2.7 item 9)                                                    |
| Reclassifying     | Delete note (CN-1b)                                                           | CN-3a.4: `classifyContour` → policy → `groupNotes` + `validateGroup`, in that order, with the figure signature and the stored kind's part in the policy kept. From CN-3d: group in and out (4.1)                                                                                                                                                                             | Unchanged policy; per-case digest and frozen reference (section 7)                                                            |
| Reclassifying     | CN-2 insert, split, merge                                                     | Build groups from slices (`regroup`: `groupNotes`, then `validateGroup`; no group is `unsupported-contour`, CN-3a.4); split keeps either part's contour before either part's notation; then `finalizeStructuralEdit` unchanged. Rejections map: `unsupported-contour` → `unsupported-contour`, `authored-notation` → `authored-notation`; `liquescence` stays a precondition | D1–D8, X1, X2 and the inverse contract unchanged; CN-2 suites unchanged                                                       |
| Ordered group     | `deleteNeume`, accidentals, playback, selection, history, anchors             | Type name only                                                                                                                                                                                                                                                                                                                                                               | No kind used                                                                                                                  |
| Derives a figure  | Layout                                                                        | Figures derived once per pass (3.3 C)                                                                                                                                                                                                                                                                                                                                        | Same geometry input                                                                                                           |
| Derives a figure  | UI and session                                                                | `neumeFigure` at the boundary (3.3 A)                                                                                                                                                                                                                                                                                                                                        | Same text and options                                                                                                         |

## 7. The frozen CN-1b reference

**What it is.** `deletion-normalization.test.ts`:

- source revision: `85eb637`, `src/editor/domain/neume.ts`;
- `legacyNormalizeNeumeAfterNoteDeletion` with its two helpers;
- an inventory of 29,183 valid neumes and 143,909 deletions;
- 134 malformed comparisons over 34 malformed inputs (`:519`), with 21
  recorded differences (`:1029`);
- named policy cases from `:798`.

**What it depends on.** It is typed against `Neume`, `isValidNeume`,
`monotonicNotes`, `pesSubpunctisNotes`, `fourNotes` and
`isCompoundDirectionalKind`, which are all figure-level APIs that stay
(3.2). It compiles after the switch. Through CN-3c the subject is still
figure-typed, so the file needs no adapter before CN-3d.

### 7.1 The adapter (CN-3d)

The first version of this plan converted the subject's result back to a
figure. That loses two things: a rejection would compare a _new_ figure with
the input, so rejection identity would be reported as a difference or, with
a looser comparison, not checked at all; and an unclassifiable result would
become `null`, which means "neume removed".

The adapter classifies the subject's outcome at group level, before any
conversion:

```ts
type SubjectOutcome =
  | { outcome: 'unchanged' } // the subject returned the input group itself
  | { outcome: 'removed' } // the subject returned null
  | { outcome: 'normalized'; group: NoteGroup; figure: Neume }
  | { outcome: 'unclassifiable'; group: NoteGroup }; // always a failure

function runSubject(group: NoteGroup, noteId: string): SubjectOutcome {
  const result = normalizeNeumeAfterNoteDeletion(group, noteId);
  if (result === group) return { outcome: 'unchanged' };
  if (result === null) return { outcome: 'removed' };
  const figure = neumeFigure(result);
  return figure
    ? { outcome: 'normalized', group: result, figure }
    : { outcome: 'unclassifiable', group: result };
}
```

One case: `figure` is the inventory neume, and
`group = groupOfFigure(figure)` is built once and passed to the subject. The
reference runs on `figure`. The comparison:

| Reference result         | Subject outcome must be | Also compared                                                                                                                                                                                                 |
| ------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `=== figure` (rejection) | `unchanged`             | Nothing else: identity is the assertion. An equal copy of the group is `normalized` and fails                                                                                                                 |
| `null` (removal)         | `removed`               | —                                                                                                                                                                                                             |
| a new figure             | `normalized`            | `figure.kind` equal; group ID equal; own keys of the group equal to the reference's own keys without `kind`; each note the same object as the reference's, in the same order; equal to the survivors in order |
| any                      | never `unclassifiable`  | Reported with the group, as a mismatch of its own                                                                                                                                                             |

Authored fields need no separate comparison: the notes are compared by
reference, so every form and mark is the same object's. The own-key rule
compares the neume-level field (no liquescence on a result).

### 7.2 The malformed-input comparisons

They are outside the equivalence claim today and are reported, not asserted
equal. Their 34 inputs fall into three classes once the kind is not stored:

| Class                                                                  | Inputs | Comparisons | Recorded differences | As a group                                                                                           |
| ---------------------------------------------------------------------- | ------ | ----------- | -------------------- | ---------------------------------------------------------------------------------------------------- |
| K1. Stored kind disagrees with the notes; the notes are another figure | 16     | 61          | 11                   | **A valid group.** The malformed condition does not exist. Example: `podatus` over `3,1` is a Clivis |
| K2. Stored kind disagrees; the notes are no figure, or six notes       | 6      | 34          | 2                    | Malformed, but differently: an unsupported contour or an over-long tuple, with no kind to disagree   |
| N. Malformed without reference to the kind                             | 12     | 39          | 8                    | The same malformation: 4 authored-notation inputs (14 comparisons), 8 duplicate-ID inputs (25)       |

(K1: 13 of the 18 wrong-contour inputs and 3 of the 4 wrong-count inputs.
K2: the other 5 wrong-contour inputs and the six-note Scandicus.)

**Disposition.**

- **Through CN-3c** all 134 run unchanged. The kind is still stored.
- **At CN-3d:**
  - **N (39) stays a reference comparison.** The reference runs on the
    figure-shaped input and the subject on an unchecked group with the same
    ID, notes and appearance. The expected differences are the same 8
    duplicate-ID rows. Any other difference is a stop condition.
  - **K1 and K2 (95) are retired as reference comparisons.** No adapter can
    preserve them: converting the input to a group discards the stored kind,
    which is the condition under test, and the reference's answer depends on
    it. The plan claims no equivalence for them.
  - **K2 (6 inputs) and the 4 authored-notation inputs gain group-level
    robustness cases** in their place: the subject does not throw, and it
    returns the input itself, `null`, or a group that passes
    `validateGroup`. Their outcomes are pinned as a reviewed list. This is a
    statement about the new function on its own, not a comparison.
  - **K1 needs no replacement.** Those note lists are valid groups and are
    covered by the valid inventory.
- **Evidence kept.** The verification README records the 34 inputs by name,
  the class of each, the 134 count, the 21 difference rows verbatim, the
  source revision `85eb637` and the last commit that ran all 134. The test
  source stays in Git history.

Retiring the 95 comparisons is decision O11 (accepted). The valid-domain
inventory of 143,909 cases is not affected by it.

### 7.3 Replacement evidence: a per-case outcome digest

Outcome counts cannot replace a per-case differential: two opposite changes
of acceptance cancel in a count. The replacement is a digest over one
canonical line per case.

**Cases.** The existing generator, unchanged: `buildInventory()` (`:394`)
in its loop order, then `deletionIds(neume)` (`:510`) in order. That is
143,909 cases in a deterministic order, and the count stays asserted. A
case's identity is its index together with its source text.

**The line.** `index|source|noteId|outcome`, where:

- `source` is the canonical text of the input: kind, liquescence, and each
  note as `id, staffPosition, form, mora, episema, verticalEpisema` in that
  fixed order, each field written only when it is an own property.
  Including it pins the inventory itself, so a changed generator cannot keep
  the digest.
- `outcome` is one of:
  - `unchanged` (the result is the input reference);
  - `removed` (the result is `null`);
  - `normalized:` followed by the canonical text of the result: its kind,
    its neume-level own keys and its notes in order, each with identity and
    every authored field.

**Which kind is written.** The canonical text has one documented form, and
each representation maps to it without repairing anything:

- **A kind-bearing value** (the baseline, the frozen reference, and
  production through CN-3c): the **actual stored kind**. The line never
  substitutes a derived kind, so a baseline result whose stored kind
  disagreed with its notes would be recorded as it is.
- **A group** (production from CN-3d): the kind of its derived figure,
  `neumeFigure(group).kind`. A result with no figure is the
  `unclassifiable` outcome of 7.1 and has no line.
- **Separately asserted, not folded into the text:** for every valid input
  and every accepted result that is kind-bearing, the stored kind equals
  `classifyContour(notes)`. The digest can cross the switch unchanged
  because of this assertion, not because the text hides a difference.

The serialization is deterministic: fixed field order, no dependence on
property enumeration order, fixed case order.

**The pinned values.** One SHA-256 per source variant (the 22 entries of
`expectedSources`, `:689`), each with its counts of `unchanged`, `removed`
and `normalized`, and one total. That is 22 short table rows, not a
generated fixture. A failure names the variant. To find the case, dump the
lines at the pinned revision and at the failing one and diff them; the line
generator is an ordinary exported test-support function.
`node:crypto` is already used this way (`geometry-baseline/dump.ts:9`).

**Established while the oracle exists.** The digest lands in CN-3a.1, with
no production change, in a test that asserts two things together:

1. for every case, the reference's line equals the subject's line;
2. the subject's digests equal the pinned constants.

The constants are therefore certified by the frozen oracle in the commit
that introduces them, and CI records it. From then on, assertion 2 is an
independent per-case regression check for every later milestone, including
the CN-3a checkpoints.

**Kept separately, not folded into the digest:**

- **Rejection identity.** For every case whose outcome is `unchanged`:
  `expect(result).toBe(input)`, on the group after CN-3d.
- **Note identity.** Every surviving note is the same object as the
  input's.
- **Immutability.** Each input is deep-frozen before the call. Test files
  are modules, so an attempted write throws.
- **Postconditions.** An accepted result keeps the ID, passes
  `validateGroup` and has no neume-level field. A Punctum's deletion gives
  `null`. A directional figure never becomes a Bistropha or a Punctum
  through equal survivors, checked from contour signatures without
  `classifyContour`.
- **The transition table** (`expectedTransitions`, `:643`) and the **named
  policy cases** (`:798`), kept as they are. They are the readable form of
  the policy.

**Changing the policy later.** A digest is opaque, so an intentional change
of deletion policy must be made explicit in the same PR:

1. the owning guide or ADR states the new policy;
2. the transition table, the per-variant counts or a named case changes
   visibly. A digest that changes while all three stay the same needs a
   written explanation;
3. the PR description carries the diff of outcome lines between its base
   and its head;
4. the verification README records the new pin and its revision.

A digest update without these is a stop condition for review.

### 7.4 Retirement sequence (decision O4)

1. **CN-3a.1.** The digest is pinned against the unchanged figure-based
   subject, certified by the reference (7.3).
2. **CN-3a–c.** Reference and digest both run on every change.
3. **CN-3d.** The subject becomes group-based. The reference runs through
   the adapter (7.1). The digest must be unchanged. The malformed
   comparisons are split (7.2). The evidence is recorded in the README.
4. **Independent acceptance.** The owner accepts the CN-3d evidence
   explicitly. Retirement is not part of CN-3d.
5. **CN-3e.** The frozen implementation, its helpers, the adapter and the N
   comparisons are removed. The pinned constants, the generator, the
   separate assertions, the transition table and the named cases are not
   touched; the PR diff must show that.

## 8. Milestones

The five milestones keep their purposes and stay separate reviews (decision
O6). CN-3a and CN-3b are not combined. A milestone may be split into
sub-PRs. Every commit on `master` builds and passes the code tier.

**Rule for pinned evidence.** A pinned value lands in a commit that changes
no production code, before the change it guards.

### CN-3a: Domain seam and explicit figure guards

**Stored representation:** unchanged. Commands still store figures, as
`validateGroup(…).figure`.

**Why this is not a rewrite.** The source shows that most producers already
have the post-switch logic:

- deletion and the three CN-2 commands are classification-first
  (`neumeOfContour` + `isValidNeume`);
- entry is intent-first (a literal kind checked by `isValidNeume`);
- liquescence is explicit per kind.

Only the callers of `mapNeumeNotes` rely on the stored kind implicitly (2.3).
CN-3a is ordered so that this one behaviour-sensitive step is isolated,
small, and verified per case.

| Checkpoint | Purpose                                | Production change                                                                                                                                                               |
| ---------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a.1        | The seam, and the baseline evidence    | **Additive only.** The types and functions of section 3. No existing call site changes                                                                                          |
| a.2        | Explicit figure-preserving mapping     | The `mapNeumeNotes` callers: move note, move neume, clef change, form, modifiers, mora scope, `allowsNotePatch`, copy, paste. `transposeNeume` loses its fallback               |
| a.3        | Intent-bearing constructors            | Entry and `insertNeume` through `figureAs`/`validateGroup`; `withLiquescence` moves to the domain as `withAppearance`                                                           |
| a.4        | Reclassifying commands; helper removal | CN-2 insert, split, merge and the deletion internals through `validateGroup`. Deletion keeps its figure signature until CN-3d. `mapNeumeNotes` and `neumeOfContour` are removed |

**PRs (decided).**

- **a.1 and a.2 are separate PRs.**
- a.1 is additive only: the seam APIs, type tests, contract tests and the
  baseline pins against unchanged production. It migrates **no** existing
  production call site.
- a.2 is the only checkpoint that replaces an implicit guard.
- a.3 and a.4 stay independently reviewable: separate PRs, or separate
  commits in this order within one PR. More PR boundaries are permitted
  where review size or risk warrants them.

**Verification per checkpoint.**

- **a.1.**
  - Seam contracts (3.4), over every kind × every dense note list of the
    CN-2 T1 inventory and its T2 marked variants, built with the existing
    figure-level `uncheckedNeume`:
    - stored-kind agreement:
      `isValidNeume(f) === (figureAs(f.kind, groupOfFigure(f)) !== null)`;
    - group validity on its own merits: `validateGroup(group)` accepts
      exactly when some kind `k` makes `isValidNeume` accept the same notes
      and appearance, and then its figure has that kind;
    - the round trips for valid figures and valid groups.
  - Named regression case, "a descending Podatus": `isValidNeume` is false;
    `validateGroup` of its group gives a Clivis; `figureAs('podatus', …)`
    is `null`; `figureAs('clivis', …)` is the Clivis.
  - Tuple ownership (3.2):
    - `groupOfFigure(f).notes !== f.notes`, and
      `neumeFigure(g).notes !== g.notes`;
    - corresponding notes are the same objects;
    - after `f.notes.push(extra)`, the converted group still has its
      original length and order;
    - neither conversion mutates its input (deep-frozen input does not
      throw; a snapshot taken before equals the input after);
    - an own `liquescence` is kept, an absent one is not added, and an own
      `liquescence: undefined` is rejected by `validateGroup`.
  - Sparse arrays, pinned as stricter than `isValidNeume` (2.7 item 12).
  - Type tests (`expectTypeOf` or `@ts-expect-error`), compiled under the
    application's own settings:
    - each of the 14 figure interfaces, and `Neume` itself, is not
      assignable to `NoteGroup`;
    - `NoteGroup` is not assignable to `Neume`;
    - a group tuple has no `push`, `pop`, `splice` or index assignment;
    - a six-note literal is not a `GroupNotes`;
    - recorded as a known limit, not as a guarantee: `kind: undefined`
      type-checks under the current settings.
  - **Pins against unchanged production:** the deletion digest (7.3), and
    one outcome digest per command family below. A family's line is the
    case, then the outcome category: `unchanged` (same document
    reference), or the canonical text of the affected neumes (identity,
    kind, own appearance, ordered notes with every authored field) and of
    the accidental entities (ID, kind, owner, placement). The kind follows
    the rule of 7.3: the actual stored kind while results are kind-bearing,
    the derived figure's kind from CN-3d, with stored-kind agreement
    asserted separately. Reference identity and immutability are direct
    assertions beside the pins, not part of them.

    | Family pin  | Cases, over the T1 inventory and its T2 variants                                                             |
    | ----------- | ------------------------------------------------------------------------------------------------------------ |
    | Move note   | every note × −1, +1                                                                                          |
    | Move neume  | every neume × −1, +1, +7, and one delta in each direction that makes a sum unsafe                            |
    | Form        | every note × each form and `undefined`                                                                       |
    | Modifiers   | every note × mora, episema, vertical episema, on and off; every mora scope; `allowsNotePatch` for each patch |
    | Liquescence | every neume × each value and `undefined`                                                                     |
    | Entry       | every palette tool × its entry forms × a fixed set of placements                                             |
    | Paste       | each neume copied alone, pasted at offsets −7, 0, +7                                                         |
    | Deletion    | 7.3                                                                                                          |
    | CN-2        | Not pinned again: T1–T6, the 2,247 inverse checks and `bundledOutcomes` already pin outcomes per case        |

- **a.2.** A direct differential, in the commit where both paths exist:
  `mapNeumeNotes` + `isValidNeume` against `mapGroupNotes` +
  `figureAs(kind, …)` (O12; `validateGroup` in the plan as first accepted)
  over the move, form and modifier cases above. It is deleted with
  `mapNeumeNotes` in a.4; the pins carry the evidence from then on. Family
  pins for move note, move neume, form, modifiers and paste unchanged. The
  clef-change suite (`clef-changes.test.ts`, `update-clef.test.ts`)
  unchanged.
- **a.3.** Entry and liquescence pins unchanged; the entry and liquescence
  suites unchanged.
- **a.4.** Deletion digest and reference unchanged; CN-2 suites unchanged.
  The test consumers of the removed helpers: the `neumeOfContour` cases run
  unchanged against `neumeFigure` over `groupNotes`; the CN-3a.2
  characterization and liquescence tests keep their assertions through a
  test-only copy of `mapNeumeNotes` frozen at `33cf55e`
  (`legacyMapNeumeNotes`).
- **Every checkpoint:** the full Vitest suite. **Each PR:** the full
  Playwright suite and the geometry baseline (no change expected).

**Invariants:**

- Kind is still stored and still the single stored source.
- Every write path derives the kind by classification and checks it against
  intent. Where a command stores a figure, its kind is the classification of
  its notes by construction.

**Not weakened:** stored-kind preservation (the reader and writer are
untouched in CN-3a), every editing policy, and every existing assertion.

### CN-3b: Persistence boundary

**Stored representation:** unchanged.

**First commit, no production change.** Pin the baseline values:

- SHA-256 of `encodeDocument(decodeDocument(source))` for each bundled
  example (10 when planned, 11 since PR #173);
- one accepted fixture per schema version 1–10, with its expected decoded
  JSON hash;
- a bounded wire inventory with its encoded-bytes hash and per-kind counts;
- a hash of `layoutChant` output for each bundled example under the
  existing test lyric measurer (used in CN-3d);
- an error matrix: for one invalid input per reader failure site, the exact
  message. It includes ordered pairs that fix precedence: a clef error with
  a neume error, a neume error with a syllable error, the liquescence
  pre-check with a missing key, and the draft-v2 cases.

**Changes:**

- `readDocument` with the neume reader passed in; `groupFromStored`
  (identity in this milestone, because stored = figure).
- The encoder derives the kind (5.2).

**Add:**

- one kind/contour-mismatch rejection per version gate. Examples: v1
  `clivis` with ascending notes; v7 `scandicus` with 4 notes; v10 `clivis`
  with `augmentative-descending`; the notes of one figure stored as another.
  Each asserts its exact message.
- the fixture page, in two steps:
  1. **Report only.** Run every spec that mounts through the dev fixture
     (16 spec files) with the page logging whether
     `validateDocument({ accidentals: [], ...document })` accepts. Record
     the result in the PR.
  2. **Enforce.** `mountChantFixture` validates and mounts the decoded
     document. The specs keep their kind-bearing fixtures as wire data.
  - A fixture that fails and was meant to be valid is a stop condition to
    report; it is not fixed silently.
  - A fixture that is malformed **on purpose** must still reach its
    subject. It is mounted through a second, explicitly named entry point
    that does not validate, and each use is listed in the PR. That entry
    point is added only if step 1 finds such a fixture.

**As implemented (CN-3b).** While figures are stored, two parts take a
transitional form, recorded here so that CN-3d replaces them deliberately:

- `groupFromStored` checks `figureAs(stored.kind, groupOfFigure(stored))`
  and returns the stored figure itself (its key order included).
- The encoder does not derive the kind before the wire reader, which would
  replace a stored kind that disagrees with its notes and change the
  message for in-memory tuples of the wrong size. The verbatim wire reader
  runs on the in-memory figure first; the classified kind must then equal
  the stored kind. CN-3d moves to the derivation of 5.2.

**Gate:**

- the pinned values are unchanged;
- `native-document`, `browser-document`, the liquescence persistence,
  bundled-example and draft-v2 suites;
- the full Playwright suite (the fixture page changes in this milestone).

### CN-3c: Fixtures and test inputs

**Also (O15):** reassess the consumers of the test-only `legacyMapNeumeNotes`
(the CN-3a.2 characterization tests and the liquescence tests); prefer
explicit figure fixtures for the liquescence tests where appropriate,
without weakening their validity assertions.

**Production code:** none.

The kind-bearing test values are not one population. Each use is classified
by the **subject it feeds**, and only then changed:

| Class                                                                                                                                                         | Examples                                                                                                                                     | Disposition                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F. Figure-level subject.** The value goes to `isValidNeume`, a rule table, a name helper, `geometryKindFor`, a geometry builder, or a classification oracle | `neume.test.ts`, `classify-contour.test.ts:48`, `liquescence.test.ts:102`, `structural-neume-test-support.ts:60`–`:82`, the geometry tests   | **Unchanged.** It stays a figure, malformed or not. A malformed classified figure is still a meaningful input to `isValidNeume`. `uncheckedNeume` keeps its name and its figure type                  |
| **W. Wire subject.** The value is serialized and decoded, or passed to `validateDocument`                                                                     | `native-document.test.ts`, `persistence/liquescence.test.ts:23`, the `envelope(…)` tests, `persistsAtV10`, payload mutations (`p.document…`) | **Stays kind-bearing, as wire data.** It is typed as a wire value, not as a `ChantDocument`. Where the same test also needs the in-memory document, it decodes the wire value to get it (2.7 item 11) |
| **G. Valid document input** to a command, layout, playback, selection or history                                                                              | most literals; the `as Neume` conveniences (`word-composition.test.ts:184`)                                                                  | The checked fixture constructor. The named figure stays visible and is now checked                                                                                                                    |
| **X. Malformed document input** to a command, layout or playback                                                                                              | `proofreading-performance.test.ts:526` (mora 2), unsupported contours, invalid marks                                                         | An **unchecked group builder**. Never the checked constructor: it would reject before the subject runs                                                                                                |
| **M. Malformed document input whose only fault is the stored kind**                                                                                           | a command test given `podatus` over descending notes                                                                                         | Decided per test, below                                                                                                                                                                               |

**Class M, per test.** The original contract decides, in this order:

1. If the test is really about the validator ("this kind rejects this
   contour"), it is class F and stays a figure test.
2. If it is about the file boundary, it is class W.
3. If it is about the subject tolerating _an_ invalid neume, it becomes
   class X with a malformation that a group can express, and the PR records
   the substitution.
4. Otherwise the condition no longer exists for that subject. The test is
   retired with a recorded mapping to the class-F or class-W test that still
   covers the rule. Each retirement is listed for the owner.

**Tools added (test-only, `src/editor/domain/neume-test-support.ts`):**

- `fixtureNeume('podatus', 'n1', [a, b])`: returns the stored type after
  asserting `figureAs`. For class G only.
- `uncheckedGroup(id, notes, liquescence?)`: no checks. For class X only.
  It returns the stored type through the one documented cast.
- `wireDocument(document)`: the kind-bearing wire form of a valid in-memory
  document, for class W tests of historical versions, which
  `encodeDocument` cannot produce.

`uncheckedNeume` (figure) is kept, in its two existing copies.

**Split** into several PRs by directory if review size demands it.

**Gate:**

- a table in each PR: file, count per class, and every class-M decision;
- the same test count, except for the listed class-M retirements;
- no assertion removed or weakened (diff review); no negative test turned
  into a constructor failure;
- the full Vitest suite; all pins unchanged.

**As implemented (CN-3c).** Recorded so that CN-3d changes it deliberately:

- Three PRs, by directory: CN-3c.1 the constructors with the domain and
  persistence suites; CN-3c.2 the command suites and the reassessment of
  `legacyMapNeumeNotes`; CN-3c.3 the layout, rendering, playback, state and
  interaction suites, the shared `*.test-cases.ts` modules and the
  verification fixture modules that tests import.
- A use is counted at its construction site, not per runtime value.
  Expected results (literals a subject's output is compared with) are not
  inputs: they are unchanged, and CN-3d rewrites the ones that state a
  stored kind.
- A neume valid on its own merits in a document that is malformed at
  document level (duplicate IDs, anchors, an unsafe pitch that
  `validateDocument` rejects and `isValidNeume` does not) is class G:
  `fixtureNeume` checks what the figure checks, so the subject still
  decides.
- An input to a function whose parameter becomes a group in CN-3d
  (`insertNeume`, `transposeNeume`, a clipboard template) is classified as a
  document input; a candidate of one of the eight typed wrappers stays a
  figure (class F), since they keep their figure parameters (section 6).
- A figure builder that feeds both figure-level subjects and documents
  stays a figure builder; its document uses go through `fixtureNeume` over
  the same note objects (`stored()`, `checked()`), or its checked twin
  (`fixtureAt` for `neumeAt`).
- A spread edit of a stored or decoded value (`{ ...neume, notes }`) is
  unchecked construction that does not depend on the representation and
  stays. Only a stated or overridden stored kind makes a use class M.
- `uncheckedGroup` stores the notes' classified contour while figures are
  stored; a note list with no classified contour (empty, six notes, an
  unsupported contour) cannot be expressed through it before CN-3d and is
  decided per test.
- **Class M is retained in CN-3c.** Every class-M use tests a stored-kind
  condition that the current representation still expresses and that
  production still checks (the encoder, `insertNeume`, paste and the
  figure-preserving paths; O12, O13). Each has a recorded CN-3d disposition
  in the verification record; none is retired before the representation
  changes.

**CN-3d requirements recorded in CN-3c:**

1. The decoded JSON hashes of the one-fixture-per-version pin are compared
   through an explicit compatibility projection of each decoded group into
   the figure-shaped form `{ id, kind, notes, liquescence? }`, never by
   regenerating them. The projection must not rely only on the production
   encoder under test. The encoded-byte hashes stay directly comparable.
2. Class W tests that compare a decoded document with its kind-bearing wire
   value (`toEqual(input)`, `toEqual(parsed.document)`) compare through the
   same projection.
3. `fixtureNeume` and `uncheckedGroup` return `NoteGroup`, `uncheckedGroup`
   stores no kind, and `wireDocument` names each figure with
   `validateGroup`.
4. Each class-M use takes its recorded disposition.
5. Test helpers whose parameters are typed `Neume` and that only build
   documents (`documentOf`, `documentWith`, `stripIds` and the like) take
   the stored type; the type probe described in CN-3c.2 finds them.

### CN-3d: Representation switch

**Precondition:** explicit owner acceptance of ADR 0029 (decision O10).
ADR 0029 stays Proposed through CN-3a–c.

**What that acceptance covers.** The architectural direction: the stored
value is an ordered note group and the figure is derived. It does not
complete the record's open-ended provisions. CN-3d keeps the one-to-five
bound, adds no open-ended group, no new construction and no authored
engraving relationship, and is never combined with vocabulary work. The
ADR's status text must say so.

**Changes:**

- `ChantDocument.neumes: NoteGroup[]`. Remove the stored kind.
- `groupFromStored` now drops it.
- Commands store groups: the `.figure` of CN-3a becomes the group. Deletion
  takes and returns groups (4.1).
- Layout derives figures once per pass. The UI and session derive at their
  boundary.
- The clipboard holds groups.
- The fixture constructors return `NoteGroup`.
- The frozen reference gets its adapter, and the malformed comparisons are
  split (7.1, 7.2).
- Reassess the transitional cardinality guards (O14: `hasGroupCardinality`
  at each conversion, and the narrow checks of CN-3a.3). Keep one only where
  the group representation still needs it; none is carried over by default.
- Update the domain model, the persistence and the commands-and-history
  guides in the same PR.
- Land ADR 0029's status change and the supersession notes below in the
  same PR.

**Supersession notes (planned from the ADR texts; only the stored
representation is replaced).**

| ADR  | Superseded by ADR 0029                                                                                                                                                      | Still in force                                                                                                                                                                                                              |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0004 | That the **stored** `Neume` is the discriminated union with a kind and a fixed tuple                                                                                        | The explicit kinds and their semantic note order; the discriminated union and its tuples, now as the derived figure; exhaustive handling by consumers; runtime validation of cardinality and order; the placement whitelist |
| 0023 | That the stored `pes-subpunctis` value carries the kind and the 4-or-5 tuple union                                                                                          | The family, its contour and cardinalities; the tuple union and `pesSubpunctisNotes` for the figure; no stored count or variant; entry variants as tool state; deletion outcomes; mora and form rules; v7 gating             |
| 0024 | That the stored `scandicus`/`climacus` value carries the kind and the 3–5 tuple union. Its named helper `mapNeumeNotes` is replaced by `mapGroupNotes` (already in CN-3a.4) | The cardinalities and strict contours; `MonotonicNotes` and `monotonicNotes` for the figure; one shared rebuilding helper with no truncation; cardinality-aware forms and mora; the amendment to ADR 0023; v8 gating        |
| 0025 | That the four compound kinds are stored with a kind and a four-note tuple                                                                                                   | The four contours with adjacent strictness; `FourNotes` for the figure; the engraving profiles; the deletion matrix; no stored count, variant, grouping or fusion field; v9 gating                                          |

Each note is a short "Subsequent evolution" entry that links ADR 0029. No
decision text is rewritten, and every ADR above stays Accepted.

ADR 0024 names `mapNeumeNotes`, which CN-3a.4 removes while ADR 0029 is
still Proposed. That is a rename of the helper, not a change of the
decision (one shared helper, no truncation). CN-3a.4 adds a one-line
evolution note to ADR 0024 naming the replacement.

The type change is compile-wide and cannot be split. With O9 the compiler
lists every remaining site that stores a figure.

**Invariants:** one stored source (notes), and figures are derived only.

**Gate:** all of section 9: every pin from a.1 and CN-3b unchanged, the
frozen reference green through the adapter, the full Playwright run, and
the geometry baseline against CN-3c with equal key sets.

**As implemented (CN-3d).** Recorded in the
[CN-3d record](../verification/compositional-neume-architecture/README.md#cn-3d-representation-switch):

- O14, per guard: the cardinality guard is removed from every group path
  (move note, move neume and `transposeNeume`, form, modifiers, mora scope,
  `allowsNotePatch`, copy, paste and liquescence), because `mapGroupNotes`
  and `validateGroup` classify first and reject any other length. It is
  kept in `insertFigure`, the typed wrappers' figure input, where
  `groupOfFigure` would throw. Palette entry keeps its entry-count guard and
  its `groupNotes` null check.
- The encoder's strict shape uses the reader's unknown-field message
  (`Expected fields: id, kind, notes.`) for any own key other than `id`,
  `notes` and `liquescence`, an own `kind` included.
- The CN-2 liquescence precondition reads the regrouped group's liquescence
  only for a Podatus or Clivis contour (`regroupedLiquescence`), exactly as
  `neumeLiquescence` read the figure, so malformed inputs are unchanged.
- The decoded-JSON pins and the class-W comparisons use
  `figureShapedDocument`, which takes the kind from `oracleKind`.

### CN-3e: Retirement and closeout

**Precondition:** the owner has accepted the CN-3d evidence (7.4).

**Changes:**

- Remove the frozen reference as in 7.4 step 5.
- Remove any transitional adapters.
- Retire the test-only `legacyMapNeumeNotes` (O15), if CN-3c has not.
- Record the CN-3 evidence in the verification README.
- Update the roadmap.

**As implemented (CN-3e).** Recorded in the
[CN-3e record](../verification/compositional-neume-architecture/README.md#cn-3e-retirement-and-closeout).
Test-only; the production bundle is byte-identical to CN-3d.

- The frozen implementation, its two helpers, the reference-only
  comparison helpers and the 39 N comparisons are removed (7.4 step 5).
  The pinned constants, the case generator, the transition table, the
  named cases and the identity, immutability and validity assertions are
  byte-identical in the diff, and now run on the production function
  alone.
- The group-level outcome classifier of 7.1 (`runSubject`,
  `subjectOutcomeOf`) stays. It is no longer an adapter: the robustness
  tests and the transition table read the subject through it.
- The subject-side checks of the N comparisons (no throw, no unclassifiable
  result, `validateGroup` on any new group) stay as a duplicate-ID
  robustness test over the same 25 deletions.
- `legacyMapNeumeNotes` was already retired in CN-3c (`7be3b96`). No other
  transitional adapter remains. The fixture constructors, the
  compatibility projection (`figureShapedDocument`) and the derived-figure
  APIs are permanent.

**Dual representation.** None at any step. Through CN-3c the kind is
stored, and every write derives the kind and checks it against intent.
After CN-3d it is derived only. Nothing ever holds both a stored figure and
a separately stored group.

**Independent migration.** Ordered-group consumers (accidentals, playback,
selection, history, anchors) need no change before CN-3d. In CN-3d they
change only their type names.

## 9. Verification

Existing infrastructure only, plus one small digest helper (7.3). Each
milestone runs the code tier (`format:check`, `lint`, `build`, `test`) and
the areas below. Every equivalence uses one case generator feeding both
sides.

| Area                               | Evidence                                                                                                                                                                                  | Milestones |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Seam contract and types            | Stored-kind agreement through `figureAs`, group validity, round trips, the descending-Podatus case, tuple ownership, own-`undefined` liquescence, sparse arrays, type tests (CN-3a, a.1)  | a          |
| Construction and classification    | `classify-contour.test.ts` and the figure-validator tests unchanged                                                                                                                       | a–e        |
| Command families                   | The family pins (CN-3a), established before any production change and unchanged afterwards; the a.2 direct differential                                                                   | a, d       |
| Persistence v10 and historical     | Pinned byte hashes, per-version fixtures, the error and precedence matrix, the mismatch-rejection matrix, the existing persistence suites, `local-persistence.spec.ts`                    | b, d       |
| Command suites                     | Existing command suites unchanged in assertions. CN-2: `structural-neume-contracts.test.ts` (T1–T6, 2,247 inverse checks, `bundledOutcomes`) unchanged                                    | a, d       |
| Identity, authored notation, pitch | CN-2 identity and accidental suites; `delete-note.test.ts`; `document-history.test.ts` (exact snapshots)                                                                                  | a, d       |
| Deletion                           | Per-case digest (from a.1, permanent); frozen-reference differential (to d, adapted in d, retired in e); identity, immutability and postcondition assertions; malformed disposition (7.2) | a–e        |
| History, selection, clipboard      | `selection.test.ts`, `range-selection.test.ts`, `musical-passage-clipboard.test.ts`, `passage-clipboard.test.ts`, `editor-session.test.ts`, `transition-precedence.test.ts`               | a, d       |
| Playback                           | `src/editor/playback/*.test.ts`                                                                                                                                                           | d          |
| Accessibility                      | `note-accessible-label.test.ts`; Playwright family specs (accessible names, `data-neume-kind`)                                                                                            | d          |
| Single-neume geometry              | `geometry-baseline.mjs` (2.7 item 4): identical per-kind compared counts, equal key sets, zero baseline-only and candidate-only keys, zero changed hashes                                 | a, d       |
| Whole-document layout              | `layout-chant.test.ts`, `multi-system-layout.test.ts`, `system-vertical-layout.test.ts`, `intra-syllable-spacing.test.ts`; the pinned `layoutChant` hash per bundled example (CN-3b)      | b (pin), d |
| Layout invariant error             | One test: a document with an unclassifiable group makes `layoutChant` throw, and the message names the group                                                                              | d          |
| Browser                            | Full Playwright (Chromium, Firefox) at each CN-3a PR, at b (the fixture page changes) and at d; smoke at c and e                                                                          | a–e        |

**Bounded inventories:**

- the CN-2 T1/T2 sets;
- the CN-1b inventory (permanent, as the digest's case generator);
- the bundled examples (11 since PR #173);
- one fixture per version;
- the geometry-baseline enumeration (unchanged).

No inventory grows past these.

## 10. Acceptance criteria

1. `ChantDocument` has no stored kind. The type rejects an ordinary
   kind-bearing figure (O9), producers construct groups without `kind`, and
   the encoder rejects an own `kind` key. Figures come only from
   `neumeFigure`.
2. There are no `any`, `unknown`-typed domain values, unchecked casts or
   non-null assertions in production. The test-only unchecked builders are
   the documented ones of CN-3c.
3. Every pinned byte, decode, error, layout, geometry, deletion and
   command-family value is unchanged from the commit that pinned it.
4. Every existing assertion is preserved, or moved or retired with a
   recorded mapping (CN-3c class M; section 7.2).
5. The CN-2 inventories and outcome tables are unchanged.
6. `isValidNeume`, the rule tables and the geometry APIs keep their
   signatures, and `isValidNeume` keeps its body.
7. The frozen reference has run green against the group-based production
   function (d) and is retired only after the owner accepts that evidence
   (e).
8. The documentation guides and the ADR statuses are updated in the PR that
   changes their contract.

## 11. Risks and stop conditions

| Risk                                                                   | Mitigation                                                                                                             |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| An implicit figure guard is missed, so a command silently reclassifies | 2.3 lists every path; a.2 isolates them; family pins per case; the stored kind still cross-checks through CN-3c        |
| A figure is stored after the switch                                    | O9 makes the ordinary case a compile error; explicit construction; the encoder rejects an own `kind`                   |
| A fallback hides a failed mapping                                      | `transposeNeume` has none (2.7 item 10); the move-neume pin includes the unsafe deltas                                 |
| Encoder bytes drift                                                    | The writer emits reader-constructed objects; hashes pinned before any change                                           |
| Reader or writer error precedence changes                              | `neume()` kept verbatim; mapping and derivation at the same point; the pinned error matrix                             |
| Fixture migration weakens or bypasses a test                           | CN-3c classifies by subject; negative inputs never go through a checked constructor; diff-reviewed; test count checked |
| Deletion evidence is lost with the reference                           | The digest is pinned and certified first, and it is permanent; retirement is a separate, accepted step                 |
| The geometry tool's inventory shifts                                   | `isValidNeume` is kept whole; keys and counts are compared                                                             |
| CN-3a becomes a speculative rewrite                                    | Four checkpoints; only a.2 changes a guard; a.1 is additive                                                            |
| The CN-3d PR is large                                                  | a–c leave only type substitution and derivation at the boundaries                                                      |
| Repeated classification cost                                           | ≤ 4 comparisons per group; once per layout pass; no cache. Measured on the largest bundled example in d                |

**Stop and report** if any of the following occurs:

1. A valid document is found whose stored kind differs from its
   classification. This would invalidate CN-1a.
2. A consumer needs information beyond the classified figure.
3. Any pinned value changes.
4. A test can pass only with a weakened assertion, a skip or a cast.
5. Error messages or precedence change.
6. The type switch needs a cast or `unknown` in production.
7. Any milestone needs an engraving, notation or editing-policy change.
8. A malformed comparison of class N (7.2) shows a difference outside its
   8 recorded rows.
9. A browser fixture that was meant to be valid fails validation.
10. A kind-bearing valid outcome is found whose stored kind differs from
    `classifyContour` of its notes while a pin is being established.
11. A seam conversion needs an assertion, a cast or a shared tuple.

## 12. Rejected alternatives

- **One CN-3 PR:** too large to review, and it would leave no
  stored-kind cross-check for the guard changes.
- **Switching the type first and fixing consumers afterwards:** this puts
  two sources of truth, or a broken build, between PRs.
- **Rewriting the reader per version, or adding migration functions:** not
  needed. The readers keep the stored kind as wire data.
- **Semantic-equality encoding:** weaker than the byte contract, and it
  risks autosave conflicts.
- **Deriving every figure before the document is read on encode:** it
  changes error precedence (5.2).
- **Converting the subject's deletion result back to a figure in the
  adapter:** it loses rejection identity and conflates an unclassifiable
  result with removal (7.1).
- **Adapting all 134 malformed comparisons:** 95 of them test a condition
  that a group cannot hold (7.2).
- **Outcome counts as the replacement evidence:** opposite changes cancel
  (7.3).
- **A committed file of 143,909 expected outcomes:** the per-variant
  digests give the same per-case protection in 22 rows.
- **Moving every kind/contour mismatch test to persistence:** the figure
  validator keeps its contract and its tests (CN-3c, class F).
- **Keeping the frozen reference indefinitely:** the digest carries the
  per-case protection.
- **Deleting it before CN-3d:** it would be gone exactly when it is needed.
- **The type designs in 3.5.**

## 13. Owner decisions

### Accepted (owner review of PR #168 at `9c4047b`)

| Decision | Outcome                                                                                                                                                                                                                 | Where    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| **O1**   | **Accepted.** `Neume` stays the derived classified-figure union. `NoteGroup` is the stored semantic group                                                                                                               | 3.1, 3.2 |
| **O2**   | **Accepted.** An unclassifiable group reaching layout is an invariant violation. Layout throws an informative error that identifies the group. No note is omitted silently                                              | 4.4      |
| **O3**   | **Accepted.** Fixture intent is preserved through typed fixture constructors                                                                                                                                            | CN-3c    |
| **O4**   | **Accepted conditionally.** The frozen CN-1b reference is kept through the representation switch. It is retired only with the stronger replacement evidence of section 7, after that evidence is independently accepted | 7        |
| **O5**   | **Accepted.** Canonical native v10 encoding stays byte-identical for the existing valid-document domain                                                                                                                 | 5.3      |
| **O6**   | **Decided.** CN-3a–e stay separate review milestones. a and b are not combined. A milestone may be split into smaller PRs where review size or migration risk warrants it                                               | 8        |
| **O7**   | **Accepted.** Strict stored-kind validation stays at the file boundary, including explicit agreement with the derived classification                                                                                    | 5.1      |
| **O8**   | **Accepted in principle.** The one-to-five bound is kept during CN-3. Qualification met by this revision: readonly tuples investigated and recommended, and the exact guarantees stated in three classes                | 3.1, 3.6 |

### Accepted (owner review of PR #168 at `2159fdc`)

| Decision | Outcome                                                                                                                                                                                                                                                                                                                                                                                 | Where              |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| **O9**   | **Accepted.** `readonly kind?: never` on `NoteGroup`, with the readonly bounded tuples and readonly group properties. Qualification: it is a compile-time exclusion of ordinary kind-bearing figures, not proof of runtime own-property absence. The encoder's strict shape and explicit construction without `kind` stay. Type tests are required. No compiler setting changes in CN-3 | 3.1, 3.6, 5.2, a.1 |
| **O10**  | **Accepted.** Explicit owner acceptance of ADR 0029 is a precondition of authorizing CN-3d. The status change and the supersession notes land in CN-3d. ADR 0029 stays Proposed through CN-3a–c. Acceptance of the direction is not completion of the open-ended provisions. Only replaced stored-representation requirements are superseded                                            | CN-3d              |
| **O11**  | **Accepted.** The 95 stored-kind malformed comparisons are retired at CN-3d with their evidence and dispositions preserved. The 39 others stay, with their expected historical differences. Group-level robustness cases are added. No equivalence is claimed where the malformed condition no longer exists. The 143,909-case valid inventory is unchanged                             | 7.2                |

**Alternatives that were considered** (kept for the record):

- O9: a plain `NoteGroup` with a runtime check only; a brand or class
  (3.5).
- O10: accepting ADR 0029 before CN-3a, or only in CN-3e. The latter would
  put `master` in conflict with accepted ADR 0004 between d and e.
- O11: keeping a figure-typed copy of the deletion function alive only to
  run the 95 comparisons.

### Accepted (owner reviews of the CN-3a.2 stop report and of PR #170)

| Decision | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Where      |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| **O12**  | **Approved refinement of CN-3a.2, not a change of target.** While figures are stored (until CN-3d), the figure-preserving mapping paths keep both the contour's classification (`mapGroupNotes`) and the declared kind (`figureAs(neume.kind, mapped)`), not `validateGroup` alone, which would discard the declared kind and reclassify a figure whose stored kind does not fit its notes. The clipboard template keeps its kind (`Neume`) until CN-3d, and paste checks it with `figureAs(template.kind, …)`. The extra source guard of Option 3 is not added. A move that used to repair a figure whose stored kind does not fit its notes is now rejected; this malformed-input difference is accepted, outside the valid-document equivalence contract. Any other malformed-input difference is reported for review   | 6, 8 (a.2) |
| **O13**  | **Accepted with PR #170, applied in CN-3a.3.** (1) The CN-3a.2 malformed-input dispositions are accepted, outside the valid-document equivalence contract: a figure whose stored kind does not fit its notes is rejected at copy as `invalid-source`; a two-note Punctum is rejected instead of truncated; neume-level fields outside the semantic contract are not propagated by mapping (supported authored information stays preserved; future authored fields must enter the conversion contracts when introduced). (2) Intent-bearing constructors keep the declared kind with `figureAs` while figures are stored, never `validateGroup` alone; a tuple that conversion would throw for is rejected by a narrow check where the path rejected it before. Not a blanket approval of other malformed-input differences | 6, 8 (a.3) |

### Accepted (owner review of PR #171 at `2d76331`)

| Decision | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Where      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| **O14**  | **Accepted with PR #171, outside the valid-document equivalence contract.** (1) The shared `hasGroupCardinality` predicate and every corrective CN-3a.2 call-site guard, mora scope included: a tuple outside one to five slots is rejected by each command's own contract, and `groupOfFigure` keeps its `RangeError`. (2) The reported malformed-input differences: rejection instead of truncation, no silent transposition fallback, and `invalid-music` for an empty paste template. (3) The graphical-entry guard on `entryNoteCount`, including the changed rejection of fixed-cardinality tools. (4) Sparse `insertNeume` candidates reject instead of sometimes throwing; a non-integer position in a four- or five-note entry throws `TypeError` like the shorter tools; a liquescence update builds a fresh tuple over the same note objects; the eight typed wrappers stay without a production caller. **CN-3d reassesses whether these cardinality guards are still needed; they are not carried into the final representation automatically** | 6, 8 (a.3) |

### Accepted (owner review of PR #172 at `928302b`)

| Decision | Outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Where         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| **O15**  | **Accepted with PR #172.** The test migrations with unchanged assertions, the retirement of the CN-3a.2 differential and the removal of `neumeOfContour` and `mapNeumeNotes` from production. The test-only `legacyMapNeumeNotes` is a **transitional historical reference, not a permanent test dependency**: CN-3c reassesses its consumers (explicit figure fixtures are preferred for the liquescence tests where appropriate, without weakening their validity assertions), and CN-3e retires it at the latest | 8 (a.4, c, e) |

### Open

None.

## 14. Review record

Changes made in response to the owner review of `9c4047b`:

| Review point                               | Change                                                                                                                                                                                                                  |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Decisions O1–O8                         | Recorded in 13 with their qualifications                                                                                                                                                                                |
| 2. Type and immutability guarantees        | Readonly `GroupNotes` and group properties (3.1); three invariant classes (3.6); the brand, class and cache rejections reviewed (3.5); which function validates what, and what establishes the document invariant (3.4) |
| 3. Frozen-reference adapter                | Group-level outcome adapter (7.1); the 134 malformed comparisons classified and dispositioned (7.2)                                                                                                                     |
| 4. Retirement                              | Per-case outcome digest, pinned and certified while the oracle exists; separate identity and immutability assertions; policy-change procedure; sequence (7.3, 7.4)                                                      |
| 5. CN-3a sequencing                        | Four checkpoints, sub-PRs, command-family pins (section 8)                                                                                                                                                              |
| 6. Fixture and malformed-test dispositions | Classification by subject; figure-validator tests kept; unchecked builders for negative inputs (CN-3c)                                                                                                                  |
| 7. Remaining plan                          | New facts 2.7 items 8–13; encode precedence and strict shape (5.2, 5.3); `transposeNeume` (3.4, 6); deletion details (4.1); fixture-page steps (CN-3b); O9–O11                                                          |

Changes made in response to the owner review of `2159fdc`:

| Review point                   | Change                                                                                                                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. O9–O11                      | Recorded as accepted with their qualifications (13). O9's limits under the current compiler settings stated (2.7 item 8, 3.1, 3.6). ADR supersession scope planned from ADRs 0004, 0023, 0024 and 0025 (CN-3d) |
| 2. `validateGroup` equivalence | The false claim is removed. Three contracts: group validity, stored-kind agreement through `figureAs`, round trips (3.4). Seam tests and the descending-Podatus case (a.1)                                     |
| 3. Tuple ownership             | Both conversions build fresh tuples over the same note objects; readonly stated as shallow and compile-time (3.1, 3.2, 3.6). Ownership tests (a.1)                                                             |
| 4. Baseline kinds in evidence  | The canonical text records the actual stored kind for kind-bearing results and the derived figure's kind for groups; agreement is asserted separately (7.3, a.1)                                               |
| 5. Sequencing                  | a.1 and a.2 are separate PRs; a.1 is additive only (section 8)                                                                                                                                                 |
